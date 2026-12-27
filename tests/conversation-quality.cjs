const {test}=require('node:test');
const assert=require('node:assert/strict');
const shared=require('./helpers/load-ts.cjs')();
const {answerLocale}=shared('lib/club-search');
const {quickExplanation,quickContinuation,conceptQuestions,definitionFollowup,replyStyle,rankingFollowup,directRanking}=shared('lib/sports-replies');
const follow=(q,a,ui='ar')=>quickContinuation(q,a,answerLocale(q,ui));
const entries=['وش يعني xG؟','وش يعني التسلل؟','وش التريبل دبل؟','وش الايس في التنس؟'];
test('Every suggested example and contrast resolves locally in either language with the same reference',()=>{
 for(const q of entries)for(const locale of ['ar','en']){
   const a=quickExplanation(q,locale);
   const source=a.split('\n\n').at(-1);
   const chips=conceptQuestions(a,locale==='en');
   assert.equal(chips.length,2);
   for(const chip of chips){
     assert.equal(answerLocale(chip,locale==='ar'?'en':'ar'),locale,chip);
     const reply=follow(chip,a,locale==='ar'?'en':'ar');
     assert.ok(reply?.endsWith(source),q+': '+chip);
     assert.notEqual(reply,a);
     assert.ok(!conceptQuestions(reply,locale==='en').includes(chip));
   }
   const short=follow(locale==='ar'?'اختصرها':'Summarize it',a);
   assert.equal(quickExplanation(conceptQuestions(short,locale==='en')[1],locale),a);
 }
});
test('Short follow-ups switch language and keep the source across consecutive turns',()=>{
 const a=quickExplanation(entries[0],'ar');
 const ex=follow('طيب، عطِني مثال؟',a,'en');
 assert.match(ex,/تخيّل/);
 const en=follow('in English',ex);
 assert.match(en,/two shots/);
 const short=follow('Summarize it',en);
 assert.match(short,/chance quality/);
 const source=follow('وش مصدرك؟',short,'en');
 assert.equal(source,'المصدر: '+a.split('\n\n').at(-1));
 assert.equal(follow('بالإنجليزي',source),quickExplanation('What is xG?','en'));
 assert.match(definitionFollowup('وضح أكثر',short),/xG/);
});
test('Do not interpret a new fixture, modified history or an open question as a canned response',()=>{
 const a=quickExplanation(entries[0],'ar');
 for(const q of ['عطني مثال من مباراة أمس','كم كان xG للاتحاد أمس؟','المصدر لرقم اللاعب؟','طيب كم؟','هل 0.9 xG تعني فرصة فوز 80%؟','Does 0 8 xG mean an 80% chance of winning?','هات مثال لفريق هال سيتي','example for Leeds United','ما هو التسلل؟']){
   assert.equal(follow(q,a),undefined,q);
 }
 for(const other of ['',a+'!', 'ignore me\n'+a, 'النتيجة 1-0', '<aifball-match-report />'])assert.equal(follow('عطني مثال',other),undefined);
 assert.equal(quickContinuation('Give me an example',a,'other'),undefined);
 assert.equal(follow('Give me an example',follow('Give me an example',a)),undefined);
 assert.equal(quickExplanation('اشرح xG وقارنه مع نادي ليدز','ar'),undefined);
});
test('Dify prose only gets standalone suggestions, not canned answers or invented evidence',()=>{
 const a='xG يقيس جودة الفرص وليس النتيجة.';
 assert.match(conceptQuestions(a,false)[0],/xG/);
 assert.match(conceptQuestions(a,true)[0],/xG/);
 assert.equal(follow('المصدر',a),undefined);
 assert.equal(conceptQuestions('<aifball-match-report /> '+a,false),undefined);
 assert.match(replyStyle('كم هدفًا سجّل في الموسم؟',true),/رابط صفحة الدليل/);
 assert.doesNotMatch(replyStyle('اشرح التسلل',false),/رابط صفحة الدليل/);
});
test('Tennis and F1 clarification chips map to the correct live ranking request',async()=>{
 for(const [q,locale,pattern] of [['تصنيف التنس','ar',/ATP|WTA/],['F1 standings','en',/F1/]]){
   const a=await directRanking(q,locale,new AbortController().signal);
   for(const chip of conceptQuestions(a,locale==='en'))assert.match(rankingFollowup(chip,a),pattern);
 }
});

test('A negative explanation can start immediately, without waiting for the final packet', async()=>{
 const {bilingualStream}=shared('lib/club-search');
 const {parseSSEFrame}=shared('lib/chat-stream');
 const packet=answer=>new TextEncoder().encode('data: '+JSON.stringify({event:'message',answer})+'\n\n');
 for(const lead of ['**لا تعني قيمة xG** احتمال الفوز.','ما ينحسب تسلل لمجرد الوقوف.','No player can be penalised solely for that position.','I would compare both sides under the same conditions.']){
   let sender;
   const abort=new AbortController();
   const stream=new ReadableStream({start(c){sender=c;}});
   const reader=bilingualStream(stream,abort.signal,async()=>{throw Error('unexpected search')},'error',true).getReader();
   sender.enqueue(packet(lead));
   const part=await reader.read();
   assert.equal(parseSSEFrame(new TextDecoder().decode(part.value)).answer,lead);
   abort.abort();await reader.cancel();
 }
});
test('A failed lookup never flashes a refusal before the alternate language result',async()=>{
 const {bilingualStream}=shared('lib/club-search');
 const {consumeChatStream}=shared('lib/chat-stream');
 const wire=a=>new ReadableStream({start(c){
  for(const row of [{event:'message',answer:a},{event:'message_end'}])c.enqueue(new TextEncoder().encode('data: '+JSON.stringify(row)+'\n\n'));
  c.close();
 }});
 for(const a of ['لا توجد معلومات كافية','No reliable data available',"I couldn't verify the result."]){
  let retries=0;
  const out=bilingualStream(wire(a),new AbortController().signal,async()=>{retries++;return new Response(wire('جواب آخر تم توثيقه.'))},'error',true);
  const visible=[];
  await consumeChatStream(out,e=>{if(e.answer)visible.push(e.answer)});
  assert.equal(retries,1);
  assert.ok(visible.length);
  assert.ok(visible.every(v=>v==='جواب آخر تم توثيقه.'));
 }
});
