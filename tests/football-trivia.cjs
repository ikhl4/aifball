const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const load=require('./helpers/load-ts.cjs');
const shared=load();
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
const {careerExample:reply,careerQuestions:chips,careerFollowup:follow}=shared('lib/football-trivia');
const {playerPromptIntent:intent,playerLookupSeed:seed}=shared('lib/chat-intent');
const {answerLocale}=shared('lib/club-search');
const three='عطني لاعب لعب في ٣ أندية فقط';
const prompt='عطني ٣ لاعبين لعبوا في ٥ أندية لكل لاعب';
test('distinguishes people from club counts, including Arabic numerals and Gulf Arabic',()=>{
 for(const [q,name,n] of [[three,'إنييستا',3],['أبي لاعب لعب لأربعة أندية','زيدان',4],['لاعب لعب لخمس أندية','هنري',5]]){
  const out=reply(q,'ar');
  assert.ok(out.includes(name),q);
  assert.equal(out.split(' — ')[1].split('. ')[0].split('، ').length,n);
  assert.equal((out.match(/https:/g)||[]).length,1);
 }
 for(const n of [3,4,5]){
  const out=reply('عطني '+n+' لاعبين لعبوا في 5 أندية','ar');
  assert.equal(new Set([...out.matchAll(/\*\*(.+?)\*\*/g)].map(m=>m[1])).size,n);
  assert.equal((out.match(/https:/g)||[]).length,n);
 }
 assert.equal(reply(prompt,'ar'),reply('عطني 3 لاعبين لعبوا في خمسة أندية','ar'));
});
test('matches the intersection, not one club; accepts joined prefixes and punctuation',()=>{
 for(const q of ['من لعب للهلال والاتحاد والشباب؟','من اللاعب اللي لعب للهلال، الاتحاد، الشباب؟','عطني لاعب لعب للاتحاد والهلال والشباب']){
  assert.match(reply(q,'ar'),/كريري/);
 }
 assert.match(reply('لاعب لعب لبرشلونة وريال مدريد وإنتر ميلان وميلان','ar'),/نازاريو/);
 assert.match(reply('Who played for Real Madrid and Barcelona?', 'en'),/Figo/);
 assert.equal((reply('Name three players who played for five clubs each','en').match(/Career record/g)||[]).length,3);
 assert.equal(answerLocale('Played for Real Madrid and Barcelona?','ar'),'en');
});
test('never erase a constraint, pad results, replace a quiz or turn a clue into a profile',()=>{
 for(const q of ['لاعب لعب لبرشلونة وريال مدريد وبايرن ميونخ','لاعب لعب في ٣ أندية بدون إعارات','عطني ٥ لاعبين لعبوا للهلال والاتحاد والشباب','عطني لاعب برازيلي لعب لأربعة أندية','لاعب لعب لبرشلونة وليس لريال مدريد','لاعب لعب في ثلاثة أندية عام ٢٠٢٠','اختبرني في لاعب لعب في ثلاثة أندية','محمد نور','بطاقة لاعب محمد نور','Name a retired Argentine player who played for three clubs','player who played for Real Madrid and Barcelona in that order','Name an NBA player who played for 4 teams'])assert.equal(reply(q,'ar'),undefined,q);
 for(const q of [three,prompt,'عطني خمسة لاعبين حققوا دوري الأبطال','من أول لاعب فاز بالكرة الذهبية؟','Name a Brazilian player who played for Chelsea','لاعب برازيلي لعب مع برشلونة']){
  assert.equal(intent(q).playerCareer,false,q);assert.equal(seed(q),'',q);
 }
 assert.equal(intent('مسيرة اللاعب محمد نور').playerCareer,true);
});
test('bounded follow-ups preserve the number of players and do not leak into other topics',()=>{
 const out=reply(prompt,'ar');
 assert.equal((reply(follow('طيب خمسة لاعبين؟',prompt,out),'ar').match(/https:/g)||[]).length,5);
 assert.equal(follow('طيب أربعة؟',prompt,out),'عطني 3 لاعبين لعبوا في 4 أندية');
 assert.ok(follow('بدون إعارات',prompt,out).includes(prompt));
 for(const q of ['ترتيب الأهلي','طيب خمسة أهداف؟','ملخص الهلال','٥ أهداف','بدون إعارات وبشرط'])assert.equal(follow(q,prompt,out),undefined);
 assert.equal(follow('طيب خمسة؟',three,'نتيجة أخرى'),undefined);
 assert.equal(follow('طيب خمسة؟','من لعب للهلال والاتحاد؟',reply('من لعب للهلال والاتحاد؟','ar')),undefined);
 for(const q of chips(three,reply(three,'ar'),false))assert.ok(reply(follow(q,three,reply(three,'ar'))??q,'ar'),q);
});
test('chat serves reviewed examples without an upstream lookup and uses the question language',async()=>{
 const {calls,out}=await run('Name a player who played for exactly four clubs','ar',[]);
 assert.equal(calls.length,0);assert.match(out,/Zidane/);assert.doesNotMatch(out,/aifball-player|aifball-standings/);
});
test('uncovered questions retain all conditions in both lookup passes',async()=>{
 const q='عطني لاعب برازيلي لعب للهلال والاتحاد بدون إعارات';
 const {calls,out}=await run(q,'ar',[upstream('لم أجد إجابة.'),upstream('تعذر تأكيد كل الشروط من المصادر.')]);
 assert.equal(calls.length,2);
 for(const c of calls){assert.ok(c.query.startsWith(q));assert.match(c.query,/عدد الأندية لكل لاعب/)}
 assert.match(calls[1].query,/Search: /);assert.doesNotMatch(out,/lookup_pending/);
});
test('club clues with declared counts and changes to the requested player count',()=>{
 const q='عطني لاعب لعب في ٣ أندية: الهلال والاتحاد والشباب';
 assert.match(reply(q,'ar'),/كريري/);
 assert.equal(reply(q.replace('٣','٤'),'ar'),undefined);
 const prior='من لعب لريال مدريد وبرشلونة؟';
 const next=follow('طيب عطني ٣ لاعبين؟',prior,reply(prior,'ar'));
 assert.equal((reply(next,'ar').match(/https:/g)||[]).length,3);
 const narrow=follow('أبيه برازيلي',prior,reply(prior,'ar'));
 assert.match(narrow,/مدريد وبرشلونة.*برازيلي/);assert.equal(reply(narrow,'ar'),undefined);
 for(const q of ['من أول منتخب عربي وصل لنصف نهائي كأس العالم؟','Which Arab team first reached a World Cup semi-final?'])
   assert.equal(intent(q).playerCareer,false);
});
