const {test}=require('node:test');
const assert=require('node:assert/strict');
const createLoader=require('./helpers/load-ts.cjs');
const now=Date.parse('2026-12-31T22:00:00Z');
class Clock extends Date {
  constructor(...args){super(...(args.length ? args : [now]))}
  static now(){return now}
}
const event={id:'1',league:{slug:'ksa.1'},date:'2026-12-31T17:00Z',competitions:[{
  status:{type:{state:'post',completed:true}},competitors:[
    {team:{displayName:'Al Ittihad',id:'2276'},homeAway:'home',score:{value:2,displayValue:'2'}},
    {team:{displayName:'Al Taawoun'},homeAway:'away',score:{value:2,displayValue:'2'}}
  ]
}]};
const urls=[];
const load=createLoader({'next/server':{NextResponse:Response}},{Date:Clock,fetch:async url=>{
  urls.push(url);
  return Response.json({team:{id:2276},events:[event]});
}});
const {requestedTeam}=load('lib/latest-match');
const {resultScope,wantsNews}=load('lib/result-context');
const {POST}=load('app/api/chat/route');
const q='اخر مباراة للاتحاد ؟',next='لعب ضد التعاون بتاريخ ٣١ ديسمبر';
async function ask(query,prior_question=''){
 const response=await POST(new Request('https://example.org/api/chat',{method:'POST',body:JSON.stringify({query,prior_question,language:'ar'})}));
 return JSON.parse((await response.text()).split('\n')[0].slice(6)).answer;
}
test('Arabic match thread across Riyadh New Year, with no model conversation ID',async()=>{
 const follow=resultScope(next,q,requestedTeam);
 assert.equal(follow.day,'2026-12-31');
 const answer=await ask(q);
 assert.match(answer,/تعادل .*الاتحاد.*التعاون.*2–2/);
 assert.match(answer,/دوري روشن السعودي · الجولة 17 .*31 ديسمبر 2026/);
 assert.equal(await ask(next,q),answer);
 assert.equal(await ask(follow.query),answer);
 assert.equal(await ask('نادي الاتحاد اقصد',follow.query),answer);
 assert.equal(urls.length,4);
 assert.ok(urls.every(url=>url.endsWith('/all/teams/2276/schedule')));
});
test('never borrow a score from a different match or scope',async()=>{
 for(const text of ['ضد الهلال بتاريخ 31 ديسمبر','ضد التعاون يوم 30 ديسمبر','ضد التعاون يوم 31 ديسمبر 2025']){
   assert.doesNotMatch(await ask(text,q),/2–2/);
 }
 assert.equal(resultScope(next,'',requestedTeam),undefined);
 assert.equal(resultScope('نادي الهلال اقصد',q,requestedTeam),undefined);
 assert.equal(resultScope('ضد التعاون بتاريخ ٣١ فبراير',q,requestedTeam),undefined);
});
test('only news and transfer prompts request news cards',()=>{
 for(const text of [q,next,'نادي الاتحاد اقصد','أبرز فرص المباراة'])assert.equal(wantsNews(text),false);
 for(const text of ['آخر أخبار الاتحاد','انتقالات الهلال','transfer news'])assert.equal(wantsNews(text),true);
});
