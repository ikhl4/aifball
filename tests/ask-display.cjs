const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
const {visibleAnswer,nextReplyFrame,answerPresentation}=load()('lib/reply-display');

test('hide linked attributions, not the number, scope or qualification',()=>{
  const answer='سجّل **14 هدفًا** في 21 مباراة حتى 21 ديسمبر، وفق [365Scores](https://www.365scores.com/player). ولا يغطي المصدر مبارياته اللاحقة.';
  assert.equal(visibleAnswer(answer),'سجّل **14 هدفًا** في 21 مباراة حتى 21 ديسمبر. ولا تشمل الإحصائية مبارياته اللاحقة.');
  assert.equal(visibleAnswer('يلعب في **ناديه**، وفق تقرير [USA TODAY](https://example.org/story) المنشور في 7 أغسطس.'),'يلعب في **ناديه**.');
  assert.equal(visibleAnswer('سجّل 3 أهداف، بحسب [موقع النادي](https://example.org/p).'),'سجّل 3 أهداف.');
  assert.equal(visibleAnswer('المصدر المباشر: [365Scores](https://example.org/1)؛ ولا تتضمن الصفحة الدقائق.'),'ولا تتضمن البيانات الدقائق.');
  assert.equal(visibleAnswer('**المصدر:** [رابط](https://example.org/1)\n**النتيجة:** لم تتأكد.'),'**النتيجة:** لم تتأكد.');
  assert.equal(visibleAnswer('They won, according to [ESPN](https://espn.com/x).'),'They won.');
  assert.equal(visibleAnswer('سجّل 4 أهداف.\n\n[تقرير تفصيلي](https://example.org/report)'),'سجّل 4 أهداف.');
});

test('an explicit follow-up can request links; shared text, media and card data remain intact',()=>{
  const raw='سجّل **هدفين**.\nالمصدر: [ESPN](https://example.org/a)';
  for(const ask of ['وش مصدرك؟','من وين جبتها؟','Sources?','الرابط']) {
    assert.equal(visibleAnswer(raw,ask),raw);
    assert.equal(answerPresentation(ask),'');
  }
  for(const ask of ['بدون ذكر المصادر','كم سجّل معهم؟','no sources please']) {
    assert.equal(visibleAnswer(raw,ask),'سجّل **هدفين**.');
    assert.ok(answerPresentation(ask));
  }
  const media='<aifball-player name="X" image="https://example.org/a.jpg" />\n\n![لاعب](https://example.org/photo.png)\nhttps://youtu.be/aaaaaaaaaaa';
  assert.equal(visibleAnswer(media),media);
  assert.equal(visibleAnswer('[ناديه](https://club.example/team) فاز 2-1.'),'ناديه فاز 2-1.');
});

test('no raw attribution or partial markdown link while packets arrive',()=>{
  const raw='سجل **14 هدفًا**، وفق [365Scores](https://example.org/path).';
  for(let i=1;i<raw.length;i++){
    const txt=visibleAnswer(raw.slice(0,i),'كم هدف؟',true);
    assert.doesNotMatch(txt,/\[|https|365|example/);
    assert.equal((txt.match(/\*\*/g)??[]).length%2,0);
  }
  assert.equal(visibleAnswer('سجل 3 أهداف، وفق [365','',true),'سجل 3 أهداف');
  assert.equal(visibleAnswer('هذا يعتمد على التوافق','',true),'هذا يعتمد على التوافق');
  assert.equal(visibleAnswer('جواب\n| البطولة | الأه','',true),'جواب');
  assert.equal(visibleAnswer('سجل 8 أهداف.\nالمصدر: [المو','',true),'سجل 8 أهداف.');
});

test('a coalesced answer advances progressively, preserving emphasis, header, divider and rows',()=>{
  const table=['| البطولة | الأهداف |','|---|---|','| الدوري | 11 |','| الكأس | 3 |','| الإجمالي | 14 |'].join('\n');
  const target=visibleAnswer('سجّل **14 هدفًا** في جميع البطولات خلال الموسم، وفق [365Scores](https://example.org/1).\n\n'+table);
  let view='',steps=0;
  while(view!==target && steps<60) {
    const next=nextReplyFrame(view,target);
    assert.ok(next.startsWith(view) && next.length>view.length && target.startsWith(next));
    assert.equal((next.match(/\*\*/g)??[]).length%2,0);
    if(next.includes('|'))assert.ok(next.includes('|---|---|'));
    steps++;view=next;
  }
  assert.ok(steps>4);
  assert.equal(view,target);
  assert.equal(nextReplyFrame('',target,true),target);
  assert.equal(nextReplyFrame('خطأ سابق',target),target);
  assert.equal(nextReplyFrame('', '<aifball-player name="اسم لاعب" />'),'<aifball-player name="اسم لاعب" />');
});

test('competition answers hide the whole trailing attribution unless requested',()=>{
 const {finalAnswer}=load()('lib/final-results');
 for(const [q,lang] of [['مين بطل يورو 2024؟','ar'],['Who won the 2022 World Cup?','en']]){
   const answer=finalAnswer(q,lang);
   assert.doesNotMatch(visibleAnswer(answer,q),/المصدر|UEFA|Source|·\s*$/i);
   assert.equal(visibleAnswer(answer,'مع المصدر'),answer);
 }
 assert.equal(visibleAnswer('دوري روشن · 2026/27 · المصدر ESPN'),'دوري روشن · 2026/27');
});
