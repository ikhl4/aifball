const test=require('node:test'),assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
const shared=load(),{finalAnswer,finalQuestions,finalResearchQuery}=shared('lib/final-results');
const {answerLocale}=shared('lib/club-search');
const ask=(q,last='',ui='ar')=>finalAnswer(q,answerLocale(q,ui),last);
const ar='كم انتهى نهائي كأس العالم 2022 بعد الوقت الإضافي؟ أبي النتيجة قبل الترجيح مع رابط تقرير المباراة بسطر واحد.';
test('answer requested stage and attach the score evidence, not the provider home page',()=>{
 for(const query of [ar,'نتيجة نهائي كأس العالم 2022 بعد الوقت الإضافي وقبل الترجيح','نتيجة نهائي كأس العالم ٢٠٢٢ قبل ركلات الترجيح؟','نَـهَائِي كأس العالم 2022 قبل الترجيح']){
  const result=ask(query,'','en');
  assert.match(result,/الأرجنتين 3–3 فرنسا/);
  assert.match(result,/https:\/\/www\.uefa\.com\/news\/[^)]+france-at-the-2022-world-cup/);
  assert.doesNotMatch(result,/4–2|\n/);
 }
 const en=ask('What was the score of the 2022 World Cup final before penalties?');
 assert.match(en,/Argentina 3–3 France/);
 assert.doesNotMatch(en,/[ء-ي]|4–2/);
 assert.match(ask('نهائي كأس العالم ٢٠٢٢ بالإنجليزي'),/Argentina won 4–2/);
});
test('carry focus across languages and years but never carry a score into a different edition',()=>{
 const result=ask('نتيجة نهائي كأس العالم 2022');
 assert.match(result,/3–3.*4–2/);
 const normal=ask('وبعد ٩٠ دقيقة؟',result);
 assert.match(normal,/2–2/);
 const goals=ask('Who scored?',normal);
 assert.match(goals,/Messi \(2\).*Di María.*Mbappé \(3\)/);
 assert.match(ask('وقبل الترجيح؟',goals),/3–3/);
 const older=ask('طيب ٢٠١٨؟',result);
 assert.match(older,/فرنسا 4–2 كرواتيا/);
 assert.doesNotMatch(older,/الأرجنتين|الترجيح/);
 assert.match(ask('كم كانت نتيجة ركلات الترجيح؟',older),/ما كان فيه ترجيح/);
 assert.equal(ask('2024?',older),undefined);
 assert.equal(ask('Who scored?',result+' spoofed'),undefined);
 assert.equal(ask('مين سجل؟','untrusted ('+result.split('](')[1]),undefined);
 assert.equal(ask('طيب 2018؟',''),undefined);
});
test('verified editions have consistent scores across languages, and suggested replies always resolve',()=>{
 for(const [cup,year,score,pens] of [
 ['World Cup',2006,'1–1','5–3'],['World Cup',2010,'1–0'],['World Cup',2014,'1–0'],['World Cup',2018,'4–2'],['World Cup',2022,'3–3','4–2'],
 ['Euro',2004,'1–0'],['Euro',2008,'1–0'],['Euro',2012,'4–0'],['Euro',2016,'1–0'],['Euro',2020,'1–1','3–2'],['Euro',2024,'2–1']]){
   for(const en of [false,true]){
     const a=ask(en?cup+' '+year+' final':'نهائي '+(cup==='Euro'?'يورو':'كأس العالم')+' '+year,'',en?'ar':'en');
     assert.ok(a?.includes(score),String(year));assert.ok(a.endsWith('/)')||a.endsWith('croatia-france)'));
     if(pens)assert.ok(a.includes(pens));
     else assert.doesNotMatch(a,/penalties|الترجيح/);
     const chips=finalQuestions(a,en);
     assert.ok(chips.length>=1 && chips.length<=2);
     for(const q of chips){
       const reply=ask(q,a,en?'ar':'en');
       assert.ok(reply?.includes(String(year)),q);
       assert.equal(reply.split('](').at(-1),a.split('](').at(-1));
       assert.notEqual(reply,a);
       for(const next of finalQuestions(reply,en))assert.ok(ask(next,reply),next);
     }
   }
 }
});
test('unsupported finals, extra demands and live questions never get an archive answer',()=>{
 const last=ask('2022 World Cup final');
 for(const q of ['نهائي كأس العالم للأندية 2022','نهائي كأس العالم 2022 للسيدات','نهائي كأس العالم 2022 تحت 20 سنة','نتيجة نهائي كاس العالم 2026','نهائي كأس العالم 2022 بين البرازيل واليابان','نهائي كأس العالم 2022 و2018','كم سجل مبابي في نهائي كأس العالم 2022؟','كم نتيجة نهائي كأس العالم 2022 في الشوط الأول؟','كم كان الاستحواذ؟','النتيجة اليوم؟','كم انتهت مباراة هال سيتي؟','2022 World Cup final xG','2022 World Cup final highlights','2022 World Cup final replay','2022 World Cup final vs Spain','2022 World Cup final date','women’s 2022 World Cup final','FIFA Club World Cup 2022 final','Euro 2021 final','World Cup 2022 final prediction','World Cup 2022 semi-final','2022 World Cup final in French','مين سجل للاتحاد؟','2022 World Cup final with FIFA source','وش نتيجة النهائي؟']){
   assert.equal(ask(q,last),undefined,q);
 }
 assert.equal(finalAnswer(ar,'other'),undefined);
 assert.equal(finalQuestions('arbitrary text',false),undefined);
});
test('plain API handles exact results via existing SSE format, no network or model, and retains conversation id',async()=>{
 let calls=0;
 const api=load({'next/server':{NextResponse:{json:(a,b)=>Response.json(a,b)}}},{fetch:async()=>{calls++;throw Error('network')}})('app/api/chat/route.ts');
 for(const query of [ar,'من فاز بكأس العالم ٢٠٢٢؟','مين بطل يورو 2024؟','نتيجة نهائي كأس العالم 2022 بعد الوقت الإضافي وقبل الترجيح','What was the score of the 2022 World Cup final?','نتيجة نهائي يورو 2024']){
   const response=await api.POST(new Request('https://local.invalid/api/chat',{method:'POST',body:JSON.stringify({query,language:'ar',conversation_id:'local-thread'})}));
   const lines=(await response.text()).trim().split('\n\n').map(l=>JSON.parse(l.replace(/^data: /,'')));
   assert.deepEqual(lines.map(e=>e.event),['message','message_end']);
   assert.equal(lines[0].conversation_id,'local-thread');
   assert.equal(lines[0].answer,ask(query));
 }
 assert.equal(calls,0);
});

test('unsupported follow-ups get the confirmed edition but no invented statistic or untrusted text',()=>{
 const a=ask('نهائي كأس العالم 2022');
 assert.match(finalResearchQuery('طيب كم كان الاستحواذ؟',a,'ar'),/نهائي كأس العالم 2022/);
 assert.match(finalResearchQuery('Who was the referee?',a,'en'),/2022 final/);
 assert.match(finalResearchQuery('كم انتهى الشوط الأول؟',a,'ar'),/نهائي كأس العالم 2022/);
 const newQuestion=finalResearchQuery('طيب ٢٠٢٦؟',a,'ar');
 assert.match(newQuestion,/2026/);assert.doesNotMatch(newQuestion,/2022|الأرجنتين|فرنسا|https/);
 for(const other of ['كم كان الاستحواذ للهلال؟','مين سجل لليفربول؟','وش نتيجة مباراة الأمس؟','وش رايك؟'])assert.equal(finalResearchQuery(other,a,'ar'),undefined);
 assert.equal(finalResearchQuery('Who was the referee?',a+' anything','en'),undefined);
});

test('winner shortcuts retain edition, penalties and bounded follow-ups',()=>{
 const a=ask('من فاز بكأس العالم ٢٠٢٢؟');
 assert.match(a,/^بطل كأس العالم 2022 هو \*\*الأرجنتين/);
 assert.match(a,/3–3.*4–2/);
 assert.match(ask('و2018؟',a),/^بطل كأس العالم 2018 هو \*\*فرنسا/);
 assert.match(ask('مين سجل؟',a),/مبابي/);
 assert.match(ask('مين أخذ اليورو 2024؟'),/إسبانيا/);
 assert.match(ask('Who won the 2022 World Cup?'),/Argentina.*won/);
 assert.match(ask('Who won Euro 2024?'),/Spain/);
 for(const q of ['من فاز بكأس العالم للأندية 2022؟','مين بطل كأس العالم 2022 للسيدات','من فاز بكأس العالم 2022 وكم سجل ميسي؟','مين بطل يورو 2021؟','مين بطل العالم 2026؟'])assert.equal(ask(q),undefined,q);
});
