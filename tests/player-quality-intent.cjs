const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs')();
const {playerPromptIntent}=load('lib/chat-intent.ts');
test('the reported Bergvall season profile wording receives player evidence rules, including followups',()=>{
 const query='اعرض ملف لوكاس بيرغفال وإحصاءاته للموسم الحالي، وافصل كل بطولة';
 for(const conversationId of [undefined,'existing-conversation']) {
  const result=playerPromptIntent(query,{conversationId});
  assert.equal(result.playerCareer,true);assert.equal(result.nameOnlyPlayer,false);
 }
});
test('Arabic profile spellings with season scope receive the same player guidance',()=>{
 for(const query of ['أعطني بروفايل بيرغفال وأرقامه للموسم الحالي','اعرض ملف هاري كين واحصائيات كل بطولة']) assert.equal(playerPromptIntent(query).playerCareer,true);
});
test('match analysis, team standings, training and account files remain outside player profiles',()=>{
 for(const query of ['اعرض ملف تحليل مباراة توتنهام للموسم الحالي','جدول ترتيب توتنهام في الموسم الحالي','ملف تدريب للموسم الحالي','اعرض ملف حسابي','اعرض ملف صورة']) assert.equal(playerPromptIntent(query).playerCareer,false,query);
 assert.equal(playerPromptIntent('اعرض ملف لوكاس بيرغفال للموسم الحالي',{hasImage:true}).playerCareer,false);
});
