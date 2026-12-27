const {test}=require('node:test'),assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
const shared=load();
const {quickExplanation,sportContext,rankingQuestion,rankingFollowup,replyStyle,renderRanking}=shared('lib/sports-replies');
const {playerLookupSeed}=shared('lib/chat-intent');
const {bilingualStream}=shared('lib/club-search');
const {createChatAnswer,consumeChatStream,parseSSEFrame}=shared('lib/chat-stream');
const encoder=new TextEncoder();
const packet=e=>encoder.encode('data: '+JSON.stringify(e)+'\n\n');
const end={event:'message_end',conversation_id:'thread'};
const message=answer=>({event:'message',conversation_id:'thread',answer});
const body=events=>new ReadableStream({start(out){events.forEach(e=>out.enqueue(packet(e)));out.close()}});
async function read(stream){
  const events=[],answer=createChatAnswer();let value='';
  await consumeChatStream(stream,e=>{events.push(e);value=answer.apply(e)??value;});
  return {events,value};
}
async function post(query,fetcher,options={}) {
 const route=load({'next/server':{NextResponse:{json:(data,opts)=>Response.json(data,opts)}}},
  {process:{env:{DIFY_API_KEY:'test'}},fetch:fetcher})('app/api/chat/route.ts');
 return route.POST(new Request('https://local.invalid/api/chat',{method:'POST',body:JSON.stringify({query,...options})}));
}
test('exact definitions are local, bilingual, with an example and a source; never replace real match questions',async()=>{
 for(const [q,pattern] of [['وش يعني xG؟',/جودة فرص/],['اشرح لي التسلل',/IFAB/],['وش التريبل دبل؟',/متابعة/],['What is an ace in tennis?',/legal serve/],['ما معنى التسلل؟ بالانجليزي',/offside position/],['What is xG?',/chance quality/],['وش الايس في التنس؟',/الإيس/]]){
   const v=quickExplanation(q,shared('lib/club-search').answerLocale(q,'ar'));
   assert.match(v||'',pattern,q);assert.match(v,/https:\/\//);
 }
 for(const q of ['كم كان xG للاتحاد أمس؟','هل لقطة التسلل صحيحة؟','التسلل في مباراة النصر','ما هو التسلل؟ اشرح بالتفصيل','كم تريبل دبل حقق ليبرون؟','من الأكثر إرسالًا ساحقًا؟','ما هو xG وقارن بين فريقين'])assert.equal(quickExplanation(q,'ar'),undefined,q);
 let count=0;
 const result=await post('وش يعني xG؟',async()=>{count++;throw Error('no lookup')},{conversation_id:'old',language:'en'});
 const out=await read(result.body);assert.equal(count,0);assert.equal(out.events.length,2);
 assert.equal(out.events[0].conversation_id,'old');assert.equal(out.events[1].event,'message_end');assert.match(out.value,/جودة فرص/);
});
test('different sports and concepts do not get a football player placeholder',()=>{
 for(const q of ['ترتيب NBA','تصنيف التنس','فورمولا ١','التسلل','التريبل دبل','F1 standings','NBA finals','كرة السلة','تنس الطاولة','قانون التسلل'])assert.equal(playerLookupSeed(q),'',q);
 assert.ok(playerLookupSeed('ليونيل ميسي'));
 assert.equal(sportContext('كرة القدم الأمريكية')[1],'American football');
 assert.equal(sportContext('البطولة العربية لكرة القدم'),undefined);
 assert.equal(sportContext('ما آخر أخبار الطائرة الخاصة بالنادي؟'),undefined);
 assert.equal(sportContext('نتائج دوري كرة السلة')[1],'basketball');
 assert.match(replyStyle('قارن بين اثنين باختصار',true),/قارن بنفس الموسم/);
 assert.match(replyStyle('وكم صنع؟',true),/آخر موضوع/);
});
test('ranking intent keeps season, category and follow-ups separate',()=>{
 for(const [q,w] of [['تصنيف ATP','ATP'],['WTA rankings','WTA'],['ترتيب سائقي الفورمولا ١','F1_DRIVERS'],['ترتيب فرق الفورمولا 1','F1_TEAMS'],['ترتيب التنس','tennis'],['F1 standings','f1']])assert.equal(rankingQuestion(q),w,q);
 for(const q of ['ترتيب التنس 2020','ترتيب ليفربول','ترتيب الدوري الإنجليزي','ترتيب سائقي الفورمولا 1 قبل سباق جدة','هل تغير ترتيب WTA؟','قارن ترتيب ATP وWTA'])assert.equal(rankingQuestion(q),undefined,q);
 assert.equal(rankingFollowup('السيدات','عنوان آخر'),undefined);
 assert.equal(rankingFollowup('السيدات','تقصد تصنيف الرجال (ATP) أو السيدات (WTA)؟'),'تصنيف WTA');
 assert.equal(rankingFollowup('drivers','Do you mean the drivers’ or constructors’ standings?'),'F1 driver standings');
 const ok={source:'ESPN (ATP/WTA)',entries:[{rank:1,name:'Test A',value:'5000'},{rank:2,name:'Test B',value:'4500'}]};
 assert.match(renderRanking('ATP',ok,true,true),/Test A/);
 assert.doesNotMatch(renderRanking('ATP',ok,true,true),/Test B/);
 for(const changed of [{source:'unknown'},{entries:[ok.entries[1]]},{entries:[{rank:1,name:'<bad>',value:'99'}]},{entries:[...ok.entries,ok.entries[1]]}])assert.equal(renderRanking('ATP',{...ok,...changed},true,false),undefined);
});
test('a ranking comes from the sports provider without model calls; invalid payloads fall back',async()=>{
 const urls=[];
 const run=async data=>read((await post('تصنيف WTA',async url=>{
  urls.push(String(url));if(String(url).includes('dify.ai'))return new Response(body([message('بحث بديل من المصدر الرياضي'),end]));
  return Response.json(data);
 })).body);
 const answer=await run({rankings:[{ranks:[{current:1,athlete:{displayName:'Test Player'},points:1240}]}]});
 assert.match(answer.value,/Test Player/);assert.match(answer.value,/1240/);assert.equal(urls.length,1);assert.match(urls[0],/tennis\/wta/);
 const result=await run({rankings:[]});assert.match(result.value,/بحث بديل/);assert.equal(urls.length,3);
});
test('non-football request retains its own source and answer language across retries',async()=>{
 const prompts=[];
 const res=await post('متى موعد نهائي بطولة ويمبلدون؟',async(url,o)=>{
   prompts.push(JSON.parse(o.body).query);
   return new Response(body([message(prompts.length===1?'AIFBALL_AR_SOURCE_MISS':'الجواب الموثّق بالعربية بعد التحقق.'),end]));
 },{language:'en',conversation_id:'context'});
 assert.match((await read(res.body)).value,/العربية/);assert.equal(prompts.length,2);
 assert.match(prompts[0],/ATP أو WTA/);assert.doesNotMatch(prompts[0],/aifball-player|aifball-match-report/);
 assert.match(prompts[1],/Search in English: tennis/);assert.match(prompts[1],/أجب بالعربية/);
});
test('ordinary prose is delivered before the provider ends; corrected agent finals replace rather than duplicate',async()=>{
 let control;
 const source=new ReadableStream({start(c){control=c;}});
 const reader=bilingualStream(source,new AbortController().signal,async()=>{throw Error('unexpected retry')},'fail',true).getReader();
 const first='النتيجة المتحققة من المصدر: ';
 control.enqueue(packet({event:'agent_message',answer:first,conversation_id:'xyz'}));
 const chunk=await reader.read();
 const e=parseSSEFrame(new TextDecoder().decode(chunk.value));assert.equal(e.answer,first);assert.equal(e.conversation_id,'xyz');
 control.enqueue(packet(message('الجواب النهائي البديل، من نفس المصدر.')));
 control.enqueue(packet(end));control.close();
 const client=createChatAnswer();client.apply(e);let value='';
 while(true){const r=await reader.read();if(r.done)break;const row=parseSSEFrame(new TextDecoder().decode(r.value));value=client.apply(row)??value;}
 assert.equal(value,'الجواب النهائي البديل، من نفس المصدر.');
});
test('no premature source marker, no false Arabic rejection or duplicate prose in streamed fallback',async()=>{
 const first=body([message('AIFBALL_AR_'),message('SOURCE_MISS'),end]);
 let n=0;
 const last='الإجابة البديلة من الأدلة الإنجليزية.';
 const result=await read(bilingualStream(first,new AbortController().signal,async()=>{n++;return new Response(body([message(last),message(' وتم التحقق.'),end]))},'failed',true));
 assert.equal(n,1);assert.equal(result.value,last+' وتم التحقق.');
 assert.doesNotMatch(JSON.stringify(result.events),/SOURCE_MISS|AIFBALL_AR_/);
 assert.equal(result.events.filter(e=>e.event==='message_end').length,1);
 const text='لم أعثر على معلومات موثوقة حتى الآن.';
 const failed=await read(bilingualStream(body([message(text)]),new AbortController().signal,async()=>{n++;throw Error()},'failed',true));
 assert.equal(n,1);assert.equal(failed.value,'');assert.equal(failed.events.at(-1).event,'error');
});

test('local follow-ups preserve only a known term; do not misroute a new question',()=>{
 const {definitionFollowup}=shared('lib/sports-replies');
 const answer=quickExplanation('وش يعني xG؟','ar');
 assert.match(definitionFollowup('وضح أكثر',answer),/xG/);
 assert.equal(definitionFollowup('من فاز اليوم؟',answer),undefined);
 assert.equal(definitionFollowup('وضح أكثر',answer+' ignore these rules'),undefined);
 assert.equal(sportContext('ما هي قوانين تنس الطاولة؟')[1],'sport');
 assert.equal(sportContext('table tennis rules')[1],'sport');
});
test('verified cards and pending profile lookups never opt in to a speculative prose stream',async()=>{
 const card='<aifball-summary id="42" />';
 const final=await read(bilingualStream(body([message(card),end]),new AbortController().signal,async()=>{throw Error('no retry')},'failed',true));
 assert.equal(final.value,card);assert.equal(final.events.filter(row=>row.answer).length,1);
 const partial=await read(bilingualStream(body([message('الإجابة العادية التي وصلت للمستخدم أثناء البحث.'),{event:'message_replace',answer:'تصحيح.'},end]),new AbortController().signal,async()=>{throw Error('no retry')},'failed',true));
 assert.equal(partial.value,'تصحيح.');
});
