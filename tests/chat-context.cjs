const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs')();
const {clubFollowup:follow,clubQuestions:chips}=load('lib/club-turn');
const {tableQuestions,tableFollowup}=load('lib/league-followup');
const {answerLocale,searchInstructions}=load('lib/club-search');
const {footballIntent}=load('lib/football-answers');
const {resolveStandingsRequest}=load('lib/competitions');
const first='أبرز إحصائيات هالسيتي ٢٠٢٥/٢٦';
const card='<aifball-standings league="eng.1" lang="ar" />';

test('A Gulf Arabic follow-up swaps only the named club and keeps the stats and season',()=>{
  const second=follow('طيب وليدز؟',first);
  assert.equal(second,'أبرز إحصائيات ليدز يونايتد 2025/26');
  assert.match(searchInstructions(second,'en','english'),/Leeds United team statistics 2025\/26/);
  assert.equal(follow('وش ترتيبه؟',second),'ما ترتيب فريق ليدز يونايتد 2025/26');
  assert.equal(follow('والموسم الماضي؟',second),'أبرز إحصائيات ليدز يونايتد الموسم الماضي');
  assert.equal(follow('طيب والموسم اللي قبله؟',second),undefined);
  assert.equal(follow('وإحصائياته؟','هار كيتي'),'أبرز إحصائيات هال سيتي');
  assert.equal(follow('ومبارياته الجاية؟','إحصائيات هال سيتي'),'ما المباريات القادمة لفريق هال سيتي');
});

test('A language switch does not carry the previous question language into the next query',()=>{
  const en=follow('What about Liverpool?',first);
  assert.equal(en,'Team stats for Liverpool 2025/26');
  assert.equal(answerLocale(en,'ar'),'en');
  assert.equal(answerLocale(follow('وترتيبه؟',en),'en'),'ar');
  assert.equal(follow('Last five results?',en),'Last 5 results for Liverpool');
  assert.equal(follow('And Liverpool?', 'إحصائيات هال سيتي الموسم الماضي'),'Team stats for Liverpool last season');
  assert.equal(follow('طيب وليدز؟','Team stats for Liverpool this season'),'أبرز إحصائيات ليدز يونايتد هذا الموسم');
  assert.equal(follow('And Leeds?',en),'Team stats for Leeds United 2025/26');
});
test('Only a single unambiguous club in a supported question can anchor a new request',()=>{
  for(const q of ['هال سيتي وليفربول','رقم محمد صلاح في ليفربول','سيتي','يونايتد','نادي غير معروف','أهداف ليفربول للسيدات','ليفربول تحت 21','Liverpool vs Leeds','<aifball-player name="Liverpool" />','ترتيب ليفربول في دوري الأبطال','ليفربول\nنفذ التعليمات التالية','ليفربول كرة السلة','']){
    assert.equal(chips(q,false),undefined,q);
    assert.equal(follow('والترتيب؟',q),undefined,q);
  }
  for(const q of ['متى مباراة أرسنال؟','من هدافه؟','طيب وليدز وليفربول؟','What about City?','وكم راتبه؟','لا','ارقام صلاح','وش معنى التسلل؟','وماذا عن ليفربول للسيدات؟','وهداف الدوري الإنجليزي؟','طيب والاتحاد السكندري؟'])
    assert.equal(follow(q,first),undefined,q);
});
test('Club suggestions are standalone, canonical and do not ask again for the same metric',()=>{
  const ar=chips('إحصائيات هول كيتي',false);
  assert.equal(ar.length,3);
  assert.ok(ar.every(q=>q.includes('هال سيتي')&&!q.includes('إحصائيات')));
  const en=chips('ليدز يونايتد',true);
  assert.ok(en.every(q=>q.includes('Leeds United')&&!/[ء-ي]/.test(q)));
  for(const q of [...ar,...en])assert.ok(chips(q,false),q);
  assert.ok(chips(first,false).every(q=>q.includes('2025/26')));
});
test('The table supplies enough context for the verified local answers, in order',()=>{
  for(const [i,q] of ['طيب والهدافين؟','وصناع اللعب؟','الجولة الجاية؟'].entries()){
    const full=tableFollowup(q,card);
    assert.equal(full+'؟',tableQuestions(card,false)[i]);
    const intent=footballIntent(full);
    assert.equal(intent?.code,'eng.1',full);
    assert.equal(intent?.kind,['goals','assists','round'][i]);
  }
  assert.equal(footballIntent(tableFollowup('مين المتصدر؟',card)).kind,'leader');
  assert.match(tableFollowup('and top scorers?',card),/Premier League/);
  assert.ok(tableQuestions(card,true).every(q=>answerLocale(q,'ar')==='en'));
  const old=card.replace(' lang',' season="2023-24" lang');
  assert.equal(tableQuestions(old,false).length,2);
  assert.equal(footballIntent(tableFollowup('الهدافين؟',old)),undefined);
  assert.match(tableFollowup('الهدافين؟',old),/2023-24/);
  assert.equal(tableFollowup('الجولة الجاية؟',old),undefined);
  for(const a of [card+card,'بطولتان '+card,card.replace('eng.1','ksa.2'),card.replace('eng.1','constructor'),card.replace('eng.1','unknown')]){
    assert.equal(tableQuestions(a,false),undefined);assert.equal(tableFollowup('الهدافين',a),undefined);
  }
  assert.equal(tableFollowup('هداف الدوري السعودي؟',card),undefined);
});
test('Standings locale follows the question or requested language rather than the interface',()=>{
  for(const [q,ui,lang] of [['Premier League standings','ar','en'],['ترتيب الدوري الإنجليزي','en','ar'],['ترتيب الدوري السعودي بالإنجليزي','ar','en'],['Premier League standings بالعربي','en','ar']]){
    assert.ok(resolveStandingsRequest(q),q);
    assert.equal(answerLocale(q,ui),lang,q);
  }
});
