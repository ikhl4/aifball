const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const load=require('./helpers/load-ts.cjs');
const shared=load();
const names=shared('lib/football-names-ar');
const display=shared('lib/match-display-ar');
const {teamMentioned}=shared('lib/single-match-highlights');
const {answerLocale,searchInstructions}=shared('lib/club-search');

test('active league rosters: no club falls through to character transliteration',()=>{
 for(const f of fs.readdirSync('lib/fixtures-2026').filter(x=>x.endsWith('.json'))){
  for(const source of require('../lib/fixtures-2026/'+f).names){
   assert.match(names.footballNameInArabic(source),/[ء-ي]/,source);
   assert.equal(display.footballDisplayName(source,'ar'),display.matchNameInArabic(source),source);
   assert.equal(display.footballDisplayName(source,'en'),source);
  }
 }
});
test('Arabic names are consistent across providers, chat, legacy spellings and team filters',()=>{
 for(const name of ['Hull','HULL CITY','Hull City AFC','Hull City F.C.','هول كيتي','هول سيتي','هالسيتي','هال سيتي']) {
  assert.equal(display.footballDisplayName(name,'ar'),'هال سيتي',name);
  assert.equal(teamMentioned('ملخص '+name+' ضد ليفربول','Hull City'),true,name);
 }
 for(const name of ['Leeds','Leeds Utd','Leeds United FC','ليدز يوناتيد','ليدس يونايتد'])assert.equal(display.footballDisplayName(name),'ليدز يونايتد',name);
 assert.equal(display.footballDisplayName('Future City FC'),'Future City FC');
 assert.equal(display.footballDisplayName('Hull City U21'),'هال سيتي تحت 21');
 assert.equal(teamMentioned('ملخص مانشستر سيتي وليفربول','Hull City'),false);
 assert.equal(teamMentioned('ملخص مانشستر يونايتد وليفربول','Leeds United'),false);
 assert.equal(names.clubMentions('أبرز إحصائيات هالسيتي وليفربول').map(c=>c.en).join('|'),'Hull City|Liverpool');
 assert.equal(names.clubMentions('هال سيتي وليدز يونايتد').map(c=>c.en).join('|'),'Hull City|Leeds United');
 assert.equal(names.clubMentions('إحصائيات هال سيتي ومانشستر سيتي').length,2);
 assert.equal(names.clubMentions('نتائج سيتي ويونايتد').length,0);
 assert.equal(shared('lib/chat-intent').playerLookupSeed('أبرز إحصائيات هالسيتي'),'');
 assert.equal(shared('lib/chat-intent').playerPromptIntent('إحصائيات ليدز يونايتد').playerCareer,false);
});
test('answer language is not the language of the search or the UI',()=>{
 for(const [q,ui,want] of [
  ['أبرز إحصائيات هالسيتي','en','ar'],['أبرز إحصائيات Hull City','en','ar'],
  ['أبرز إحصائيات هال سيتي، جاوب بالإنجليزي','ar','en'],['Hull City stats بالعربي','en','ar'],
  ['ابحث بالإنجليزي عن هال سيتي ورد بالعربي','en','ar'],
  ['ابحث بالعربي عن هال سيتي وجاوب بالإنجليزي','ar','en'],
  ['What are the statistics for هال سيتي?','ar','en'],
  ['Leeds United stats','ar','en'],['Hull City','ar','ar'],['Leeds United','en','en'],
  ['أبرز إحصائيات هال سيتي، جاوب بالإيطالية','ar','other']
 ])assert.equal(answerLocale(q,ui),want,q);
 assert.match(searchInstructions('ملخص هول كيتي وليفربول','en'),/هال سيتي = Hull City/);
});
function upstream(answer,complete=true){
 const events=[{event:'message',answer,conversation_id:'first'},...(complete?[{event:'message_end',conversation_id:'first'}]:[])];
 return new Response(events.map(e=>'data: '+JSON.stringify(e)+'\n\n').join(''));
}
async function run(query,language,answers){
 const calls=[];
 const {POST}=load({'next/server':{NextResponse:{json:(v,o)=>Response.json(v,o)}}},{
  process:{env:{DIFY_API_KEY:'test'}},fetch:async(url,opts)=>{
   calls.push(JSON.parse(opts.body));
   const response=answers.shift();
   if(!response)throw Error('unexpected call');
   return response;
  }
 })('app/api/chat/route.ts');
 const response=await POST(new Request('https://app.invalid/api/chat',{method:'POST',body:JSON.stringify({query,language})}));
 assert.equal(response.status,200);
 const out=await response.text();
 return {calls,out};
}
test('chat makes an English search on an Arabic miss, keeps scope and emits only the final Arabic reply',async()=>{
 const {calls,out}=await run('أبرز إحصائيات هالسيتي موسم 2025/26','en',[upstream('لم أجد إجابة.'),upstream('هذه الإحصائيات الموثّقة بالعربية.')]);
 assert.equal(calls.length,2);
 assert.match(calls[0].query,/بالأسماء العربية المصححة/);
 assert.match(calls[1].query,/Hull City team statistics 2025\/26/);
 assert.equal(calls[1].conversation_id,'first');
 assert.match(calls[1].query,/2025\/26/);
 assert.match(calls[1].query,/بحثاً جديداً بالإنجليزية/);
 assert.match(calls[1].query,/أجب بالعربية/);
 assert.doesNotMatch(out,/لم أجد|AIFBALL_AR_SOURCE_MISS|aifball-player/);
 assert.match(out,/هذه الإحصائيات/);
});
test('verified result stops, failed stream never redispatches, explicit language survives fallback',async()=>{
 const q='أبرز إحصائيات هال سيتي بالإنجليزي';
 const first=await run(q,'ar',[upstream('Verified stats from source')]);
 assert.equal(first.calls.length,1);assert.match(first.out,/Verified stats/);
 const other=await run(q,'ar',[upstream('AIFBALL_AR_SOURCE_MISS'),upstream('Verified English response')]);
 assert.equal(other.calls.length,2);assert.match(other.calls[1].query,/Reply in English/);assert.match(other.out,/Verified English response/);
 const failed=await run(q,'ar',[upstream('لم أجد',false)]);
 assert.equal(failed.calls.length,1);assert.doesNotMatch(failed.out,/لم أجد/);
});

test('club search is selected before any durable paid job is submitted',async()=>{
 const mocks={'../../../../lib/chat-jobs-server':{chatJobsAccess:async()=>({ok:true,userId:'owner',base:'https://invalid.local',token:'test'})},
  '@clerk/nextjs/server':{auth:async()=>({userId:'owner'})},'next/server':{NextResponse:{json:(value,options)=>Response.json(value,options)}}};
 let dispatched=0;
 const jobs=load(mocks,{fetch:async()=>{dispatched++;throw Error('unexpected job')}})('app/api/chat/jobs/route.ts');
 const resp=await jobs.POST(new Request('https://app.invalid/api/chat/jobs',{method:'POST',body:JSON.stringify({query:'أبرز إحصائيات هالسيتي',language:'ar',idempotency_key:'unique-hull-key'})}));
 assert.equal((await resp.json()).route,'direct_facts');
 const next=await jobs.POST(new Request('https://app.invalid/api/chat/jobs',{method:'POST',body:JSON.stringify({query:'من حكم نهائي كأس العالم 2010؟',language:'en',idempotency_key:'unique-official-key'})}));
 assert.equal((await next.json()).route,'direct_facts');assert.equal(dispatched,0);
});
test('video discovery tries Arabic, English then Italian and never accepts a bare City',async()=>{
 const {findHighlightVideo,matchesTeams}=shared('lib/highlight-video');
 const fixture={home:'Hull City',away:'Liverpool',date:'2026-10-01',competition:'Premier League'};
 const list=[];
 await findHighlightVideo(fixture,'',undefined,async input=>{
   const url=new URL(input);
   if(url.searchParams.has('q'))list.push(url.searchParams.get('q'));
   return new Response('');
 });
 assert.match(list[0],/ملخص مباراة هال سيتي ليفربول/);
 assert.ok(list.findIndex(q=>/Hull City Liverpool highlights/.test(q))>0);
 assert.ok(list.findIndex(q=>q.includes('sintesi'))>list.findIndex(q=>q.includes('highlights')));
 assert.ok(list.some(q=>q.includes('Premier League')));
 assert.equal(matchesTeams('Sintesi Hull City - Liverpool',fixture),true);
 assert.equal(matchesTeams('Manchester City vs Liverpool highlights',fixture),false);
});

test('research does not require a club: player, official, competition and follow-up',async()=>{
 for(const q of ['أبرز إحصائيات سالم الدوسري موسم 2025/26','من حكم نهائي كأس العالم 2010؟','كم تمريرة حاسمة له؟','من فاز بكأس آسيا عام 2019؟']){
  const {calls,out}=await run(q,'en',[upstream('عذرًا، لم أعثر على مصدر موثوق.'),upstream('الجواب بالعربية بعد التحقق.')]);
  assert.equal(calls.length,2,q);
  assert.ok(calls[1].query.includes(q));
  assert.match(calls[1].query,/بالإنجليزية/);
  assert.match(calls[1].query,/أجب بالعربية/);
  assert.match(out,/الجواب بالعربية/);
  assert.doesNotMatch(out,/لم أعثر/);
 }
});
test('unlisted team: no third attempt, no invented identity, preserves requested English',async()=>{
 const q='أرقام نادي وادي التجربة هذا الموسم، رد بالإنجليزي';
 const {calls,out}=await run(q,'ar',[upstream('ما لقيت مصدر.'),upstream('No reliable data available.')]);
 assert.equal(calls.length,2);assert.match(calls[1].query,/وادي التجربة/);
 assert.match(calls[1].query,/Reply in English/);assert.match(out,/No reliable data/);
});
test('non-research turns and valid negative facts are not retried',async()=>{
 const {researchQuestion}=shared('lib/club-search');
 for(const q of ['السلام عليكم','ترجم هذا','صمم لي بطاقة','شكراً','quiz'])assert.equal(researchQuestion(q),false,q);
 const {calls,out}=await run('من سجل في اللقاء؟','ar',[upstream('لم يسجل أي لاعب في اللقاء.')]);
 assert.equal(calls.length,1);assert.match(out,/لم يسجل/);
 const valid=await run('هل يوجد بطل مشترك؟','ar',[upstream('لا يوجد بطل مشترك وفق اللوائح.')]);
 assert.equal(valid.calls.length,1);assert.match(valid.out,/لا يوجد بطل/);
});
