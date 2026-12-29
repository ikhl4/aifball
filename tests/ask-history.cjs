const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
const local=load();
const {fanTurn:turn}=local('lib/fan-language');
const {clubHistoryAnswer:archive,riyadhDateAnswer:date}=local('lib/club-history-facts');
const {historyMode}=local('lib/football-history');
const {playerLookupSeed}=local('lib/chat-intent');
const {wantsReferences}=local('lib/reply-display');

test('definitions, chronology, founding and the follow-up about a new club stay distinct',()=>{
 let prior='';
 for(const [input,kind,club] of [
   ['عطني معلومات عن الاتحاد','profile','الاتحاد السعودي'],
   ['والمعلومات والتاريخ؟','history','الاتحاد السعودي'],
   ['طيب متى تأسس؟','founded','الاتحاد السعودي'],
   ['والهلال؟','founded','الهلال السعودي'],
   ['وش قصته؟','history','الهلال السعودي'],
   ['لا أقصد السوداني','history','الهلال السوداني'],
   ['وش أخباره؟','news','الهلال السوداني'],
 ]){
   const t=turn(input,prior);
   assert.equal(t?.kind,kind,input);assert.equal(t.club.name,club);
   assert.equal(turn(t.query)?.query,t.query);
   prior=t.query;
 }
 for(const q of ['متى تأسس؟','وش تاريخه؟','المصادر؟']){
   assert.equal(turn(q),undefined);
   assert.equal(turn(q,'قارن الاتحاد بالهلال'),undefined);
   assert.equal(turn(q,'من هو محمد صلاح؟'),undefined);
 }
});
test('archived clubs return concise founding answers or dated milestones, not mutable totals',()=>{
 for(const [team,year,milestone] of [['الاتحاد','1927','2004'],['الهلال','1957','2019'],['النصر','1955','2000'],['الأهلي','1937','2025'],['برشلونة','1899','1992'],['ريال مدريد','1902','1956']]){
   const found=turn('وش تاريخ تأسيس نادي '+team+'؟');
   const story=turn('عطني معلومات تاريخية عن '+team);
   assert.equal(found?.kind,'founded',team);
   assert.equal(story?.kind,'history',team);
   const short=archive(found.club.name,found.kind);
   assert.ok(short.includes(year),team);assert.doesNotMatch(short,/\n|https:/);
   const timeline=archive(story.club.name,story.kind);
   assert.ok(timeline.startsWith(short));assert.ok(timeline.includes(milestone));
   assert.doesNotMatch(timeline,/https:|<aifball-|المدرب الحالي|آخر الأخبار/);
   const refs=turn('المصادر؟',story.query);
   assert.ok(wantsReferences(refs.query));assert.equal(turn(refs.query).query,refs.query);
   assert.match(archive(refs.club.name,refs.kind,true),/\]\(https:\/\//);
 }
 const conflicting=archive('الهلال السعودي','founded');
 assert.match(conflicting,/16 أكتوبر/);assert.match(conflicting,/14 أكتوبر/);
 assert.equal(archive('الأهلي المصري','history'),undefined);
 assert.equal(archive('الاتحاد السعودي','news'),undefined);
});
test('a different category, compound request or specific milestone cannot become a generic club timeline',()=>{
 for(const q of ['تاريخ مباراة الاتحاد','متى تأسس الاتحاد السكندري؟','تاريخ الأهلي المصري','تاريخ الاتحاد والهلال','تاريخ ميلاد صلاح','تاريخ الاتحاد في آسيا','تاريخ نادي الاتحاد للسيدات','تاريخ تعاقد الاتحاد مع بنزيما','تاريخ تأسيس الاتحاد السعودي لكرة القدم','كم بطولات الهلال عبر التاريخ؟','تاريخ الاتحاد عام ٢٠٠٥','تاريخ الاتحاد وموعد مباراته','موعد مباراة الأهلي اليوم','تاريخ برشلونة في دوري الأبطال','تاريخ الهلال تحت 19','تاريخ لاعب الأهلي','معلومات عن مدرب برشلونة','تاريخ ريال مدريد ضد برشلونة','تاريخ ميلاد ميسي','تاريخ الاتحاد لكرة السلة']){
   const t=turn(q,'الاتحاد');
   assert.equal(t && archive(t.club.name,t.kind),undefined,q);
 }
 assert.equal(turn('متى تأسس الاتحاد السكندري؟').club.name,'الاتحاد السكندري');
 assert.equal(turn('تاريخ الأهلي المصري').club.name,'الأهلي المصري');
});
test('use Riyadh midnight rather than the server timezone; leave Hijri and event dates alone',()=>{
 const before=date('وش تاريخ اليوم؟',new Date('2026-12-31T20:59:59Z'));
 const after=date('كم تاريخ اليوم بالميلادي؟',new Date('2026-12-31T21:00:00Z'));
 assert.match(before,/31 ديسمبر 2026/);assert.match(after,/1 يناير 2027/);
 for(const q of ['وش تاريخ اليوم هجري؟','تاريخ اليوم في لندن','تاريخ مباراة الاتحاد اليوم','تاريخ ميلاد لاعب','مباريات اليوم','التاريخ في السعودية عام ٢٠٠٢'])assert.equal(date(q),undefined,q);
});
test('do not turn birth, calendar and football history questions into a lookup for a player with that literal name',()=>{
 for(const q of ['تاريخ ميلاد ميسي','معلومات عن محمد صلاح','تاريخ اليوم','تاريخ كرة القدم','مسيرة ميسي','نبذة عن رونالدو','تاريخ مباراة النصر','المصادر؟'])assert.equal(playerLookupSeed(q,{}),'',q);
 assert.match(playerLookupSeed('محمد صلاح',{}),/محمد صلاح/);
 assert.equal(historyMode('تاريخ ميلاد ميسي'),'none');
 assert.equal(historyMode('وش تاريخ مباراة الاتحاد القادمة؟'),'none');
 assert.equal(historyMode('تاريخ كرة القدم'),'story');
 assert.equal(historyMode('وثائقي عن تاريخ الاتحاد'),'documentary');
});
test('chat API returns verified facts without external requests and preserves qualified names on fallback',async()=>{
 let calls=0,prompt='';
 const route=load({'next/server':{NextResponse:{json:(v,o)=>Response.json(v,o)}}},{
   process:{env:{DIFY_API_KEY:'test'}},
   fetch:async(_,init)=>{
     calls++;prompt=JSON.parse(init.body).query;
     return new Response('data: {"event":"message","answer":"mock"}\n\ndata: {"event":"message_end"}\n\n',{headers:{'Content-Type':'text/event-stream'}});
   }
 })('app/api/chat/route');
 const ask=async(query,prior_question='')=>{
   const res=await route.POST(new Request('https://local.invalid/api/chat',{method:'POST',body:JSON.stringify({query,prior_question,language:'ar'})}));
   assert.equal(res.status,200);
   return res.text();
 };
 const answer=await ask('متى تأسس؟','عطني معلومات عن الاتحاد');
 assert.match(answer,/26 ديسمبر 1927/);assert.doesNotMatch(answer,/https:|2004/);
 assert.match(await ask('تاريخ نادي الاتحاد السعودي مع المصادر'),/\]\(https:\/\//);
 assert.match(await ask('وش تاريخ اليوم؟'),/الرياض/);
 assert.equal(calls,0);
 await ask('تاريخ الاتحاد السكندري');
 assert.match(prompt,/Alexandria/);assert.doesNotMatch(prompt,/Saudi Arabia/);
 await ask('تاريخ ميلاد ميسي');
 assert.match(prompt,/تاريخ ميلاد ميسي/);assert.doesNotMatch(prompt,/أسلوب الأسئلة التاريخية/);
 assert.match(prompt,/الإعارة/);assert.match(prompt,/الموسم الحالي/);
 assert.equal(calls,2);
});
