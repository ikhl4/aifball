const {test}=require('node:test'),assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
const shared=load();
const {sportContext}=shared('lib/sports-replies');
const {createChatAnswer,consumeChatStream}=shared('lib/chat-stream');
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
const {instantMath,mathTurn}=shared('lib/sports-math');
const {followupTopic,nextTopic,previousReferences,sportQuestions}=shared('lib/ask-context');
const {answerLocale}=shared('lib/club-search');
const local=(text)=>instantMath(text,answerLocale(text,'ar'));
const ten='لاعب سجل ١٠ أهداف في ٩٠٠ دقيقة كم معدله لكل ٩٠ دقيقة؟';
test('immediate arithmetic answers in the question language, with the correct units',()=>{
 for(const [q,result] of [[ten,'1 هدف لكل ٩٠ دقيقة'],['سجل 16 هدف في 20 مباراة كم معدله؟','0.8 هدف في المباراة'],['I made 7 of 8 shots what percentage?','87.5%'],['سجلت ٧ من أصل ٩ رميات كم النسبة؟','77.78%'],['I ran 5 km in 25 minutes what is my pace?','5:00 min/km'],['ركضت ٧ كم في ٣٠ دقيقة كم البيس؟','4:17'],['سبحت 2 كم خلال 40 دقيقة كم سرعتي؟','3 كم/ساعة'],['Scored 3 goals in 270 minutes per 90','1 goal per 90 minutes'],['28 points in 3 games per game','9.33 points per game']]){
  assert.ok(local(q)?.includes(result),q+' '+local(q));
 }
 assert.match(local('ركضت ٥ كم في ٢٥ دقيقة، كم البيس؟'),/5:00/);
 assert.match(local('I ran 5 km in 25 minutes. What is my pace?'),/5:00 min/);
 assert.match(mathTurn('in English',ten,local(ten),'en').answer,/per 90 minutes/);
 const n=ten+' الرقم فقط';assert.equal(local(n),'1');assert.match(mathTurn('كيف حسبتها؟',n,'1','ar').answer,/10 × 90 ÷ 900/);
 assert.equal(mathTurn('كيف حسبتها؟',n,'غير مطابق','ar'),undefined);
});
test('do not silently substitute invented data, a denominator or a rounded input',()=>{
 for(const q of ['كم معدل ميسي لكل 90؟','كم معدل ٥ أهداف في الدوري؟','سجل ٢ هدف في ١٩ مباراة من صنع الأهداف؟','ركضت ٥٫٥ كم في ٢٠ دقيقة كم البيس','1.5 goals in 9 matches per game','0 of 0 shots what percentage?','3 of 2 attempts what percentage?','Salah scored 21 goals in 17 games per game','12 goals in 10 games per 90','2 goals in 60 minutes per game','10 goals in 8 games yesterday', 'فاز بآخر ٣ مباريات ليه؟','سجل ٦ أهداف في ٨ مباريات كم معدله وهل يتفوق على ميسي؟'])assert.equal(local(q),undefined,q);
 assert.equal(instantMath(ten,'other'),undefined);
});
test('bounded same-thread followups keep a subject through one scope and metric, never a fresh topic',()=>{
 const q='كم سجل ليبرون جيمس في NBA؟';
 let t=q;
 for(const msg of ['طيب الموسم الماضي؟','وكم صنع؟','ليش؟','وش مصدرك؟','تأكد','And his assists?','Why?','Check again']){
   const prior=followupTopic(msg,t);assert.ok(prior?.includes('ليبرون'),msg);t=nextTopic(msg,prior);assert.ok(t.length<=300);
 }
 assert.equal(answerLocale('And his assists?','ar'),'en');
 for(const msg of ['وش معنى البادل؟','كم سجل ميسي؟','What is offside?','ترتيب روشن','تنس','كم صنع محمد صلاح؟','واحد يشرح لي السلة','شكرا'])assert.equal(followupTopic(msg,t),undefined,msg);
 for(const bad of [null,{},'','هلا','a'.repeat(301),'<aifball-player/>','test\nmore','https://example.org'])assert.equal(followupTopic('كم سجل؟',bad),undefined);
});
test('a source request can reuse only the exact links previously displayed',()=>{
 const a='[التقرير](https://www.fifa.com/report?id=2) [نفسه](https://www.fifa.com/report?id=2) ![صورة](https://a.test/logo.png) [x](http://untrusted.test)';
 const refs=previousReferences('وش مصدرك؟',a,'ar');
 assert.equal((refs.match(/https:/g)||[]).length,1);
 assert.match(refs,/fifa\.com\/report\?id=2/);assert.doesNotMatch(refs,/untrusted|\.png/);
 assert.equal(previousReferences('تأكد من الرقم',a,'ar'),undefined);
 assert.equal(previousReferences('sources?','No references','en'),undefined);
});
test('route specific sports and competition names, not football placeholders',()=>{
 for(const [q,k] of [['كرة الطائرة','volleyball'],['ترتيب كرة اليد','handball'],['كم نقطة سجل ليبرون؟','basketball'],['نتيجة الكريكيت','cricket'],['MLB scores','baseball'],['كيف يتأهل السباح في السباحة؟','swimming'],['كيف يتدرب ألكاراز؟','tennis'],['ترتيب UFC','combat sports'],['السباق القادم في MotoGP','MotoGP'],['السائق لويس هاميلتون','Formula 1'],['الماراثون','athletics'],['دوري الهوكي','ice hockey']]){
  assert.equal(sportContext(q)?.[1],k,q);
 }
 assert.equal(sportContext('كرة القدم السعودية'),undefined);assert.equal(sportContext('مباراة الاتحاد والهلال'),undefined);
 assert.ok(sportQuestions('basketball',false)[0].includes('السلة'));
});
test('immediate answers do not dispatch an external request, even without a provider key',async()=>{
 const route=load({'next/server':{NextResponse:{json:(v,o)=>Response.json(v,o)}}},{fetch:async()=>assert.fail('unexpected request')})('app/api/chat/route.ts');
 const response=await route.POST(new Request('https://local.test/api/chat',{method:'POST',body:JSON.stringify({query:ten,language:'en',conversation_id:'old'})}));
 const result=await read(response.body);assert.match(result.value,/٩٠/);assert.equal(result.events[0].conversation_id,'old');
});
test('Arabic followup keeps its sport on both source attempts and switches language without switching sports',async()=>{
 const prompts=[];
 const ask=async(q,prior_question,language,miss=false)=>{
  const res=await post(q,async(url,o)=>{
   prompts.push(JSON.parse(o.body).query);
   return new Response(body([message(miss&&prompts.length===1?'AIFBALL_AR_SOURCE_MISS':'نص مؤكد للاختبار.'),end]));
  },{prior_question,language});
  await read(res.body);
 };
 await ask('طيب وكم سجل؟','متى آخر مباراة لليبرون في NBA؟','en',true);
 assert.equal(prompts.length,2);
 for(const p of prompts){assert.ok(p.includes('ليبرون'));assert.match(p,/basketball/);assert.doesNotMatch(p,/aifball-player/)}
 assert.match(prompts[1],/Search in English: basketball/);assert.match(prompts[1],/أجب بالعربية/);
 await ask('And his assists?','متى آخر مباراة لليبرون في NBA؟','ar');assert.match(prompts.at(-1),/Answer in English/);
 await ask('من بطل ويمبلدون؟','نتائج NBA','ar');assert.doesNotMatch(prompts.at(-1),/نتائج NBA/);assert.match(prompts.at(-1),/tennis/);
});
test('a local what-if changes only the stated quantity and keeps further turns coherent',()=>{
 const prior='سجل 10 أهداف في 20 مباراة كم معدله؟';
 const current=mathTurn('طيب لو سجل 12 هدف؟',prior,local(prior),'ar');
 assert.match(current.answer,/0\.6 /);
 const games=mathTurn('ولو لعب ٢٤ مباراة؟',current.question,current.answer,'ar');
 assert.match(games.answer,/0\.5 /);
 assert.equal(mathTurn('بس الرقم',games.question,games.answer,'ar').answer,'0.5');
 assert.equal(mathTurn('طيب لو سجل 4 أهداف؟',prior,'old answer','ar'),undefined);
 for(const q of ['لو لعب ١٫٥ مباراة','الدوري السعودي','طيب لو لعب 10 دقائق','2025','وش رايك في 5 أهداف؟','طيب محمد صلاح كم سجل؟'])assert.equal(mathTurn(q,prior,local(prior),'ar'),undefined,q);
});

test('Gulf Arabic changes the metric, sample or tournament independently',()=>{
 const root='كم هدف سجل محمد صلاح؟';
 let topic=root;
 for(const q of ['طيب والموسم الماضي؟','بالدوري فقط؟','بدون البلنتيات؟','طيب وآخر ٥ مباريات؟','وكم صنع؟','رتبها بجدول','وش مصدرك؟']){
   assert.equal(followupTopic(q,topic),topic,q);
   topic=nextTopic(q,topic);
 }
 for(const part of [root,'الموسم الماضي','بالدوري فقط','بدون البلنتيات','٥ مباريات','وكم صنع'])assert.ok(topic.includes(part),part);
 assert.doesNotMatch(topic,/جدول|مصدرك/);
 for(const q of ['In the last 10 games?', 'هذا الموسم؟','في كل البطولات؟','And goals?']) {
   assert.equal(followupTopic(q,topic),topic,q);
   topic=nextTopic(q,topic);
 }
 assert.doesNotMatch(topic,/٥ مباريات|الموسم الماضي|بالدوري فقط|وكم صنع/);
 assert.match(topic,/بدون البلنتيات/);
 for(const q of ['كم صنع صلاح؟','آخر ٥ مباريات للاتحاد؟','آخر ٣ سباقات في الفورمولا ١','كم سجل ليبرون؟','ارقام الهلال','ترتيب التنس','آخر 0 مباريات','آخر ٥ مباريات وكم صنع ميسي؟'])assert.equal(followupTopic(q,topic),undefined,q);
 const long='س'.repeat(295);
 assert.equal(nextTopic('آخر ٥ مباريات؟',long),long);
 assert.equal(followupTopic('قارن بينهم؟','قارن ميسي ورونالدو'),'قارن ميسي ورونالدو');
});
test('the statistical suggestions can be sent directly, without losing the subject',()=>{
 for(const [sport,en,root] of [['basketball',false,'كم نقطة سجل ليبرون في NBA؟'],['basketball',true,'How many points did LeBron score?'],[undefined,false,'كم هدف سجل صلاح؟'],[undefined,true,'How many goals did Salah score?']]){
  const chips=sportQuestions(sport,en,root);
  assert.equal(chips.length,3);
  for(const q of chips){
   assert.equal(followupTopic(q,root),root,q);
   assert.equal(answerLocale(q,en?'ar':'en'),en?'en':'ar',q);
  }
  const next=sportQuestions(sport,en,nextTopic(chips[0],root));
  assert.ok(!next.includes(chips[0]));
  assert.ok(!next.some(q=>/تريبل|triple.double/.test(q)));
 }
 assert.equal(sportQuestions(undefined,false,'سجل ٥ أهداف في ١٠ مباريات كم معدله؟'),undefined);
 assert.equal(sportQuestions(undefined,false,'وش معنى التسلل؟'),undefined);
});
test('sum only supplied goal contributions and check the denominator before computing a rate',()=>{
 const q='سجل ٨ أهداف وصنع ٤ في ١٥ مباراة كم معدل مساهماته لكل مباراة؟';
 assert.match(local(q),/0\.8 مساهمة/);
 assert.match(mathTurn('ولو صنع ٧ أسيست؟',q,local(q),'ar').answer,/1 مساهمة/);
 assert.equal(local('سجل ٥ أهداف و٤ كم مساهمة؟'),undefined);
 assert.match(local('سجل ٨ أهداف و٤ أسيست كم مساهمة؟'),/8 \+ 4 = 12/);
 assert.match(local('سجل ٣ أهداف وصنع ٢ في ٦٠٠ دقيقة كم مساهمة لكل ٩٠؟'),/0\.75 /);
 assert.match(local('Scored 8 goals and 4 assists in 15 games goal contributions per game?'),/0\.8 goal contributions/);
 const revised=mathTurn('ولو لعب ٢٠ مباراة؟',q,local(q),'ar');
 assert.match(revised.answer,/0\.6 /);
 assert.match(mathTurn('ولو سجل ٦ أهداف؟',revised.question,revised.answer,'ar').answer,/0\.5 /);
 for(const bad of ['سجل ٥ أهداف وصنع ٤ في ١٠ مباريات كم مساهمة لكل ٩٠؟','سجل ٥ أهداف وصنع ٤ كم معدل مساهماته؟','سجل ٥ أهداف وصنع ٤ في ٠ مباراة كم مساهمة لكل مباراة؟','كم مساهمة لسالم؟','صلاح سجل ٥ أهداف وصنع ٤ كم مساهمة؟','1 goal and 5 assists per game','2 goals and 4 assists in 300 minutes goal contributions per match'])assert.equal(local(bad),undefined,bad);
});
test('distinguish racket and board sports without sending a football player card',()=>{
 assert.match(sportContext('كرة الطاولة')[2],/ITTF/);
 for(const [q,name] of [['وش نظام البادل؟','padel'],['تنس الطاولة','sport'],['كرة الطاولة','sport'],['تصنيف الشطرنج','chess'],['الريشة الطائرة','badminton'],['BWF rankings','badminton'],['FIDE ratings','chess'],['كرة المضرب','tennis']])assert.equal(sportContext(q)?.[1],name,q);
});
test('scope reaches the actual chat request and does not leak into a new sport',async()=>{
 const prompts=[];
 const send=async(query,prior_question)=>{
   const res=await post(query,async(url,o)=>{
    prompts.push(JSON.parse(o.body).query);
    return new Response(body([message('رد اختبار.'),end]));
   },{prior_question,language:'ar'});
   await read(res.body);
 };
 const t=nextTopic('في البلاي أوف؟','كم نقطة سجل ليبرون في NBA؟');
 await send('آخر ٥ مباريات؟',t);
 assert.match(prompts[0],/basketball/);assert.match(prompts[0],/البلاي أوف/);
 assert.match(prompts[0],/آخر ٥ مباريات/);assert.doesNotMatch(prompts[0],/aifball-player/);
 await send('وش الفرق بين التنس والبادل؟',t);
 assert.doesNotMatch(prompts.at(-1),/ليبرون/);
});
