const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
const {footballIntent:parse,rankingAnswer, scheduleAnswer}=load()('lib/football-answers.ts');
const {resolveStandingsRequest}=load()('lib/competitions.ts');
const {requestedTeam}=load()('lib/latest-match.ts');
const now=Date.parse('2026-12-26T21:15Z');
const game={id:'10',home:{name:'Al Hilal',arabic:'الهلال'},away:{name:'Al Nassr',arabic:'النصر'},time:now+60000,state:'pre',score:null,round:17};
const schedule={source:'Test',season:2026,games:[game],partial:false};
test('league questions route by metric, relative day, Arabic numeral and Saudi wording',()=>{
  assert.equal(parse('متى يلعب الهلال في دوري روشن؟').team,'الهلال');
  assert.equal(parse('متى مباراة الهلال القادمة في الدوري السعودي؟').team,'الهلال');
  assert.equal(parse('جدول الجولة القادمة لدوري روشن').kind,'round');
  assert.equal(parse('وش مباريات اليوم في الدوري السعودي').number,0);
  assert.equal(parse('مين هداف الدوري الإنجليزي؟').kind,'goals');
  assert.equal(parse('ترتيب صناع اللعب في الدوري الإسباني').kind,'assists');
  assert.equal(parse('جدول الجولة ١٧ في الدوري السعودي').number,17);
  assert.equal(resolveStandingsRequest('جدول الجولة القادمة الدوري السعودي'),null);
  assert.equal(resolveStandingsRequest('جدول ترتيب الدوري السعودي').league,'ksa.1');
});
test('never replace other scopes or club identities with a domestic default',()=>{
  for(const q of ['مباريات اليوم','هداف الدوري الإنجليزي 2021','متى يلعب الهلال','قارن الدوري السعودي والدوري الإسباني','صمم جدول الجولة 17 في الدوري السعودي','حلل مباريات اليوم في الدوري السعودي','مين هداف الدوري السعودي الموسم الماضي'])assert.equal(parse(q),undefined,q);
  for(const q of ['آخر مباراة الهلال أم درمان','آخر مباراة الاتحاد الليبي','آخر مباراة النادي الأهلي القطري','آخر مباراة الهلالية'])assert.equal(requestedTeam(q),null,q);
});
test('Riyadh midnight, home score order, complete phase and stale schedule protections',()=>{
  const q=parse('مباريات اليوم الدوري السعودي');
  assert.match(scheduleAnswer(q,schedule,now),/00:16/);
  assert.equal(scheduleAnswer({...q,number:-1},schedule,now),undefined);
  const final={...game,state:'final',score:'0 - 3',time:now-1};
  assert.match(scheduleAnswer(q,{...schedule,games:[final]},now),/الهلال \(0\) – النصر \(3\)/);
  const round=parse('الجولة 17 الدوري السعودي');
  assert.equal(scheduleAnswer(round,{...schedule,games:[game,{...game,phase:'playoffs'}]},now),undefined);
  assert.equal(scheduleAnswer(q,{...schedule,season:2025},now),undefined);
  assert.equal(scheduleAnswer(q,{...schedule,snapshot:true,games:[{...game,state:'live'}]},now),undefined);
});
test('no promoted postponed matches, ambiguous teams, guessed kickoff or scores',()=>{
  const q=parse('متى يلعب الهلال في الدوري السعودي');
  const games=[{...game,state:'postponed'},{...game,state:'tbd',time:now+600000}];
  const answer=scheduleAnswer(q,{...schedule,games,partial:true,snapshot:true},now);
  assert.match(answer,/جزئية/);assert.match(answer,/غير محدد/);assert.match(answer,/محفوظ/);
  assert.doesNotMatch(answer,/00:16|0 - 0/);
  assert.equal(scheduleAnswer(q,{...schedule,games:games.slice(0,1)},now),undefined);
});
test('top lists preserve ties and reject mismatched seasons, stats or duplicate players',()=>{
  const q=parse('من هداف الدوري الإنجليزي');
  const players=[8,8,7,6,5,5].map((value,id)=>({id:id+1,name:'Player '+id,value}));
  const stats={players,source:'FotMob',kind:'goals',league:'eng.1',season:2026};
  assert.match(rankingAnswer(q,stats,2026),/Player 5/);
  for(const wrong of [{season:2025},{kind:'assists'},{league:'esp.1'},{players:[players[0],players[0]]}])
    assert.equal(rankingAnswer(q,{...stats,...wrong},2026),undefined);
});
test('do not name a leader when groups or points contradict the ranking',()=>{
  const q=parse('مين متصدر الدوري السعودي');
  const table={league:'ksa.1',season:'2026-2027',groupCount:1,source:'ESPN',rows:[{name:'Team',pts:10,played:4,pos:1},{name:'B',pts:8,pos:2}]};
  assert.match(rankingAnswer(q,table,2026),/10 نقطة/);
  assert.equal(rankingAnswer(q,{...table,groupCount:2},2026),undefined);
  table.rows[1].pts=12;assert.equal(rankingAnswer(q,table,2026),undefined);
});
test('football leaders reject wrong API season and multiple club rows',async()=>{
  const one={league:{id:39,season:2026},goals:{total:5},team:{name:'T'}};
  let statistics=[one];
  const route=load({'next/server':{NextResponse:Response}},{
    Date:class extends Date{static now(){return now}},process:{env:{API_SPORTS_KEY:'test'}},
    console:{warn(){}},fetch:async url=>String(url).includes('fotmob')?Response.json({}):Response.json({response:[{player:{id:1,name:'A'},statistics}]})
  })('app/api/football-leaders/route.ts');
  const run=()=>route.GET(new Request('https://example.test/?league=eng.1&kind=goals'));
  assert.equal((await run()).status,200);
  statistics=[one,one];assert.equal((await run()).status,503);
  statistics=[{...one,league:{id:39,season:2025}}];assert.equal((await run()).status,503);
});
test('Arabic league names work across all supported domestic schedules',()=>{
  const {COMPETITIONS}=load()('lib/competitions.ts');
  const {domestic}=load()('lib/league-fixtures.ts');
  for(const code of Object.keys(domestic))assert.equal(parse('مباريات الجولة القادمة في '+COMPETITIONS[code].ar).code,code);
});
test('direct chat SSE uses the same league schedule without a model call',async()=>{
  const {POST}=load({'next/server':{NextResponse:Response},'../app/api/league-fixtures/route':{GET:async req=>{
    assert.equal(new URL(req.url).searchParams.get('league'),'ksa.1');
    return Response.json(schedule);
  }}},{Date:class extends Date{static now(){return now}},fetch:async()=>{throw Error('unexpected fetch')}})('app/api/chat/route.ts');
  const r=await POST(new Request('https://example.test/api/chat',{method:'POST',body:JSON.stringify({query:'مباريات الجولة القادمة في الدوري السعودي',language:'ar',conversation_id:'demo'})}));
  const events=(await r.text()).trim().split('\n\n').map(x=>JSON.parse(x.slice(6)));
  assert.match(events[0].answer,/الجولة 17/);assert.match(events[0].answer,/Test/);
  assert.equal(events[0].conversation_id,'demo');assert.equal(events[1].event,'message_end');
});
const {leagueFollowup}=load()('lib/league-followup.ts');
test('short follow-ups resolve only inside the last structured league response',()=>{
  const a=scheduleAnswer(parse('الجولة 17 الدوري السعودي'),{...schedule,snapshot:true},now);
  const resolve=q=>leagueFollowup(q,a,new Date(now));
  assert.equal(parse(resolve('والجولة اللي بعدها؟')).number,18);
  assert.equal(parse(resolve('طيب واللي قبلها؟')).number,16);
  assert.equal(parse(resolve('والجولة ٢١؟')).number,21);
  assert.equal(parse(resolve('وبكرة؟')).number,1);
  assert.equal(parse(resolve('والهدافين؟')).kind,'goals');
  assert.equal(parse(resolve('وصناع اللعب؟')).kind,'assists');
  for(const q of ['الجولة 3 الدوري الإسباني','من فاز في نهائي الكأس؟','رتبها لي','وش آخر خبر؟'])assert.equal(resolve(q),q);
  assert.equal(leagueFollowup('وبكرة؟','الجولة 17'), 'وبكرة؟');
  assert.match(leagueFollowup('واللي بعدها؟',a,new Date('2028-01-03')),/موسم 2026\/27/);
});
test('ranking follow-ups keep the competition without including previous player data',()=>{
  const a=rankingAnswer(parse('هداف الدوري الإنجليزي'),{kind:'goals',league:'eng.1',players:[{id:1,name:'Example',value:8}],source:'FotMob',season:2026},2026);
  const q=leagueFollowup('وصناع اللعب؟',a,new Date(now));
  assert.equal(parse(q).code,'eng.1');assert.equal(parse(q).kind,'assists');assert.doesNotMatch(q,/Example/);
});
test('penalty totals are attributed to each team separately from the draw',()=>{
  const g={...game,time:now-1000,state:'final',score:'0–0 (2–4 PEN)'};
  const answer=scheduleAnswer(parse('مباريات اليوم الدوري السعودي'),{...schedule,games:[g]},now);
  assert.match(answer,/الهلال \(0\) – النصر \(0\).*الهلال \(2\) – النصر \(4\)/);
});

test('full Roshn feed names also resolve Arabic next-match questions without a translated side', ()=>{
  const q=parse('متى يلعب الاتحاد في دوري روشن؟');
  const g={...game,home:{name:'Al-Ittihad FC'},away:{name:'Al-Hilal Saudi FC'}};
  assert.match(scheduleAnswer(q,{...schedule,games:[g]},now),/الاتحاد × الهلال/);
  const youth={...g,home:{name:'Al-Ittihad FC U21'}};
  assert.equal(scheduleAnswer(q,{...schedule,games:[youth]},now),undefined);
});

test('goals and assists use distinct official destinations; standings and other leagues are not relabelled',()=>{
  const {officialPlayerStats:link}=load()('lib/competitions.ts');
  assert.equal(new URL(link('ksa.1','goals')).hostname,'www.spl.com.sa');
  assert.match(link('ksa.1','assists','en'),/\/en\/stats\/players$/);
  assert.notEqual(link('eng.1','goals'),link('eng.1','assists'));
  assert.equal(new URL(link('eng.1','assists')).hostname,'www.premierleague.com');
  assert.equal(link('ksa.1','standings'),undefined);
  assert.equal(link('esp.1','goals'),undefined);
});

test('when both providers deny access, chat returns a useful official link, not invented totals',async()=>{
  let calls=0;
  const {footballAnswer}=load({'next/server':{NextResponse:Response}},{
    process:{env:{API_SPORTS_KEY:'test'}},console:{warn(){}},
    fetch:async()=>{calls++;return new Response(null,{status:403});}
  })('lib/football-answers.ts');
  for(const [query,domain] of [
    ['مين هداف الدوري السعودي','www.spl.com.sa'],['صناع اللعب في الدوري السعودي','www.spl.com.sa'],
    ['هداف الدوري الإنجليزي','www.premierleague.com'],['صناع اللعب في الدوري الإنجليزي','www.premierleague.com']
  ]){
    const answer=await footballAnswer(parse(query),new AbortController().signal);
    assert.match(answer,/تعذّر تأكيد/);
    assert.ok(answer.includes('https://'+domain+'/'));
    assert.doesNotMatch(answer,/403|API-Football|FotMob|test-key|^- /m);
  }
  assert.equal(calls,8);
});

test('verified scorer data wins over navigation, and an invalid table cannot become a player list',async()=>{
  let json;
  const {footballAnswer}=load({
    '../app/api/football-leaders/route':{GET:async url=>{
      json.season=Number(new URL(url.url).searchParams.get('season'));
      return Response.json(json);
    }}
  })('lib/football-answers.ts');
  const q=parse('مين هداف الدوري السعودي؟');
  json={source:'FotMob',league:'ksa.1',kind:'goals',players:[{id:42,name:'Player',value:8}]};
  const ask=()=>footballAnswer(q,new AbortController().signal);
  assert.match(await ask(),/Player · 8/);
  json.kind='assists';
  assert.doesNotMatch(await ask(),/Player/);
  assert.match(await ask(),/spl\.com\.sa/);
});
