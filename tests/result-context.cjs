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

test('match details follow only short questions and never override a new subject',()=>{
 const {resultDetail}=load('lib/result-context');
 for(const q of ['مين سجل؟','طيب ومن سجل الأهداف؟','من اللي سجل','من سجّل؟'])assert.equal(resultDetail(q),'goals',q);
 for(const q of ['متى كانت؟','الساعة كم بدت؟'])assert.equal(resultDetail(q),'time');
 for(const q of ['إحصائيات المباراة','ابي ارقامها','وإحصائياتها؟'])assert.equal(resultDetail(q),'stats');
 for(const q of ['كم انتهت؟','وش النتيجة؟'])assert.equal(resultDetail(q),'score');
 for(const q of ['مين سجل للهلال؟','متى مباراة النصر؟','كم انتهت أمس','إحصائيات ميسي'])assert.equal(resultDetail(q),undefined);
});

test('pin one verified event and reject stale identities, incomplete goals and missing stats',async()=>{
 const sides=[{homeAway:'home',team:{id:'2276',displayName:'Al Ittihad'},score:'1'},
              {homeAway:'away',team:{id:'18459',displayName:'Al Taawoun'},score:'0'}];
 const c={id:'1',date:event.date,competitors:sides,status:{type:{state:'post',completed:true}}};
 const data={header:{id:'1',league:event.league,competitions:[c]},keyEvents:[{type:{text:'Goal'},team:sides[0].team,clock:{displayValue:"90'+3'"},participants:[{athlete:{displayName:'Youssef En-Nesyri'}}]}],
  boxscore:{teams:sides.map(({team,score})=>({team,statistics:[{name:'totalShots',displayValue:score}]}))}};
 const api=createLoader({'next/server':{NextResponse:Response}},{Date:Clock,fetch:async url=>{
   if(url.endsWith('/all/teams/2276/schedule'))return Response.json({events:[{...event,competitions:[c]}]});
   assert.ok(url.endsWith('/ksa.1/summary?event=1'));return Response.json(data);
 }})('app/api/chat/route');
 async function turn(query,result_fixture){
   const response=await api.POST(new Request('https://example.org/api/chat',{method:'POST',body:JSON.stringify({query,result_fixture,language:'ar'})}));
   return JSON.parse((await response.text()).split('\n')[0].slice(6));
 }
 const first=await turn(q);
 assert.equal(first.result_fixture.event,'1');
 const goals=await turn('من سجل؟',first.result_fixture);
 assert.match(goals.answer,/90\+3.*يوسف النصيري/);
 const stats=await turn('إحصائيات المباراة',goals.result_fixture);
 assert.match(stats.answer,/التسديدات \| 1 \| 0/);
 assert.doesNotMatch(stats.answer,/الاستحواذ/);
 assert.match((await turn('متى كانت؟',stats.result_fixture)).answer,/31 ديسمبر 2026.*8:00/);
 assert.doesNotMatch((await turn('من سجل؟',{...first.result_fixture,date:'2026-12-30'})).answer,/النصيري/);
 sides[0].score='2';
 assert.doesNotMatch((await turn('من سجل؟',first.result_fixture)).answer,/النصيري/);
});
