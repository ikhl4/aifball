const {test}=require('node:test'),assert=require('node:assert/strict');
const api=require('./helpers/load-ts.cjs')()('lib/chat-followups.ts');
test('retired-player follow-ups cover career rather than active-season contracts in either language',()=>{
 for(const english of [false,true])for(const [query,answer]of [['محمد نور لاعب الاتحاد المعتزل',''],['نعم محمد نور لاعب الاتحاد المعتزل',''],['مسيرة لاعب','<aifball-player status="retired" />']]){
  const q=api.playerFollowUpQuestions(query,answer,english).join(' ');
  assert.doesNotMatch(q,/الموسم الحالي|راتب|عقد|this season|salary|contract/i);
  assert.match(q,english?/career/:/مسيرته/);
 }
 assert.match(api.playerFollowUpQuestions('Harry Kane','').join(' '),/الموسم الحالي/);
 assert.match(api.playerFollowUpQuestions('Harry Kane','',true).join(' '),/this season/);
});
test('profile media never triggers a second unverified image search; ordinary stories retain images',()=>{
 assert.equal(api.shouldFetchAutomaticImage('مسيرة محمد نور','<aifball-player name="محمد نور" />'),false);
 assert.equal(api.shouldFetchAutomaticImage('قصة ملعب','قصة موثقة عن الملعب'),true);
 assert.equal(api.shouldFetchAutomaticImage('مرحبا','مرحبا'),false);
});
