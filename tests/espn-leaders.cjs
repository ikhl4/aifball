const {test} = require('node:test');
const assert = require('node:assert/strict');
const load = require('./helpers/load-ts.cjs');
const {parseEspnLeaders} = load()('lib/espn-leaders.ts');
const {rankingAnswer, footballIntent} = load()('lib/football-answers.ts');
const {footballNameInArabic} = load()('lib/football-names-ar.ts');
const date = class extends Date {static now() {return Date.parse('2026-12-28T12:00:00Z')}};
const server = fetch => load({'next/server':{NextResponse:Response}}, {
  Date:date, fetch, console:{warn(){}}, process:{env:{RAPIDAPI_KEY:'unused'}},
})('app/api/football-leaders/route.ts').GET;
const req = (league='eng.1',kind='goals')=>new Request('https://test.invalid/?league='+league+'&kind='+kind);

function season(league='eng.1') {
  const table = (style, type) => ({style, headers: ['rank','athlete','team','appearances',type].map(type=>({type}))});
  const row = (rank,id,value) => [rank, {uid:'s:600~a:'+id,name:'Player '+id}, {name:'Al Ahli'},
    {isStats:true,value:'18'},{isStats:true,value:String(value)}];
  return {
    league:{slug:league}, currentSeason:'2026', dropdownYear:league==='usa.1'?2026:'2026-27', selectedView:'scoring',
    tables:[table('top-assists-table','goalAssists'),table('top-score-table','totalGoals')],
    tableRows:[[row(1,2,6),row(2,1,5)],[row(1,1,13),row(2,2,13)]],
  };
}
const html = statistics => "<script>window['__espnfitt__']="+JSON.stringify({page:{content:{statistics}}})+";</script>";

test('both rankings share one season fetch, identify the metric by header and avoid all credentialed calls',async()=>{
  let calls=0;
  const get=server(async (url,init)=>{
    calls++;
    assert.equal(url.href,'https://www.espn.com/soccer/stats/_/league/ksa.1/season/2026');
    assert.deepEqual(Object.keys(init.headers),['Accept']);
    return new Response(html(season('ksa.1')));
  });
  const [goals,assists]=await Promise.all(['goals','assists'].map(async kind=>(await get(req('ksa.1',kind))).json()));
  assert.equal(calls,1);
  assert.equal(goals.source,'ESPN');assert.equal(goals.season,2026);
  assert.deepEqual(goals.players.map(x=>x.value),[13,13]);
  assert.deepEqual(assists.players.map(x=>x.value),[6,5]);
  assert.equal(footballNameInArabic(goals.players[0].team),'الأهلي');
  const answer=rankingAnswer(footballIntent('هداف الدوري السعودي'),goals,2026);
  assert.match(answer,/Player 1/);assert.match(answer,/Player 2/);assert.match(answer,/ESPN/);
});

test('reject wrong season, competition, view, malformed or executable scripts',()=>{
  const parse = data => parseEspnLeaders(html(data),'eng.1',2026);
  for (const patch of [{dropdownYear:'2025-26'},{currentSeason:'2025'},{league:{slug:'ksa.1'}},{selectedView:'discipline'}])
    assert.equal(parse({...season(), ...patch}),undefined);
  assert.equal(parseEspnLeaders('<script>not a table</script>','eng.1',2026),undefined);
  assert.equal(parseEspnLeaders(html(season()).replace(';</script>',';doNotRun();</script>'),'eng.1',2026),undefined);
  assert.equal(parseEspnLeaders(html(season('usa.1')),'usa.1',2026).goals.length,2);
});

test('a bad row invalidates its metric without losing the other valid table',()=>{
  for (const change of [
    s=>s.tableRows[1][0][4].value='-1',
    s=>s.tableRows[1][0][4].value='3.5',
    s=>s.tableRows[1][1][4].value='15',
    s=>s.tableRows[1][1][1].uid=s.tableRows[1][0][1].uid,
    s=>s.tableRows[1][0][2]=null,
    s=>s.tableRows[1][1][0]=4,
    s=>s.tables[1].headers[4].type='goalAssists',
  ]){
    const data=season();change(data);
    const result=parseEspnLeaders(html(data),'eng.1',2026);
    assert.equal(result.goals.length,0);assert.equal(result.assists.length,2);
  }
});

test('403 from ESPN, no data from FotMob: still use the existing API-Football fallback',async()=>{
  const hosts=[];
  const get=server(async url=>{
    hosts.push(url.hostname);
    if (url.hostname==='www.espn.com')return new Response('',{status:403});
    if (url.hostname==='www.fotmob.com')return Response.json({});
    return Response.json({response:[{player:{id:1,name:'Player'},statistics:[
      {league:{id:39,season:2026},team:{name:'Team'},goals:{total:8,assists:3}}
    ]}]});
  });
  const result=await (await get(req('eng.1','assists'))).json();
  assert.equal(result.source,'API-Football');assert.equal(result.players[0].value,3);
  assert.deepEqual(hosts,['www.espn.com','www.fotmob.com','api-football-v1.p.rapidapi.com']);
});

test('scorers and providers keep club IDs distinct from athlete IDs on both boards',()=>{
  const data=season();
  for(const rows of data.tableRows){
    rows[0][1]={uid:'s:600~a:253989',name:'Erling Haaland'};
    rows[0][2]={name:'Manchester City',href:'https://www.espn.com/soccer/club/_/id/382/manchester-city'};
    // A matching name alone is not a cross-provider identity.
    rows[1][1]={uid:'s:600~a:99999999',name:'Erling Haaland'};
    rows[1][2]={name:'City',href:'https://invalid.example/soccer/club/_/id/382/'};
  }
  const parsed=parseEspnLeaders(html(data),'eng.1',2026);
  for(const [first,other] of [parsed.goals,parsed.assists]){
    assert.match(first.photo,/\/playerimages\/737066\.png$/);
    assert.match(first.logo,/\/soccer\/500\/382\.png$/);
    assert.equal(other.photo,null);
    assert.equal(other.logo,null);
    assert.equal(first.id,253989);
  }
});
