const test = require('node:test');
const assert = require('node:assert/strict');
const load = require('./helpers/load-ts.cjs');
const local = load();
const { standingCrests, espnAlternate } = local('lib/standing-crests');
const { espnSoccerBadge } = local('lib/sports-media');
const { readLeaders, officialStatsUrl } = local('lib/leaderboard');

test('club crests exhaust unique, same-team alternatives, without guessing cross-provider ids', () => {
  const first = 'https://example.org/team.png';
  const next = 'https://example.org/alternate.png';
  const club = espnSoccerBadge(160);
  const options = standingCrests('ESPN','160','Paris Saint-Germain',first,next);
  assert.deepEqual([...options],[first,next,club,club.replace('/500/', '/500-dark/')]);
  assert.equal(standingCrests('ESPN','160','Paris Saint-Germain',club,club).length,2);
  assert.deepEqual([...standingCrests('ESPN','790','Shabab Al Ahli',first)].slice(0,2),
    ['/club-badges/shabab-al-ahli.png', first]);
  for(const source of ['SAFF','FotMob',null]) {
    assert.deepEqual([...standingCrests(source,'790','Team',first)], [first]);
  }
  assert.equal(espnAlternate('https://example.org/500/160.png'),undefined);
  assert.equal(espnAlternate(club+'?redirect=1'),undefined);
  assert.equal(standingCrests('ESPN','0','Unknown',null).length,0);
});

test('a failed request, unsupported league, empty list and valid zero are distinct', async () => {
  const read = response => readLeaders(response,'eng.1','assists');
  const error = await read(new Response('Unavailable',{status:503,headers:{'Retry-After':'60'}}));
  assert.equal(error.status,'error');
  assert.equal(error.retryAfter,60);
  assert.equal((await read(new Response('',{status:400}))).status,'unsupported');
  const data = {league:'eng.1',kind:'assists',season:2026,source:'ESPN',players:[]};
  assert.equal((await read(Response.json(data))).status,'empty');
  await assert.rejects(read(Response.json({...data, kind:'goals'})));
  await assert.rejects(read(Response.json({...data, league:'esp.1'})));
  await assert.rejects(read(Response.json({})));
  const row = {id:7,name:'A',team:'Club',value:0,logo:null,photo:null};
  assert.equal((await read(Response.json({...data, players:[row]}))).status,'ready');
  await assert.rejects(read(Response.json({...data,players:[{...row,value:-1}]})));
});

test('official statistics links follow the chosen competition, language and metric', () => {
  assert.match(officialStatsUrl('ksa.1','goals',true), /\/ar\/stats\/players$/);
  assert.match(officialStatsUrl('ksa.1','assists',false), /\/en\/stats\/players$/);
  assert.equal(officialStatsUrl('unknown','goals',true),undefined);
  for(const key of ['eng.1','esp.1','fra.1']) {
    const goals = new URL(officialStatsUrl(key,'goals',true));
    const assists = new URL(officialStatsUrl(key,'assists',true));
    assert.equal(goals.protocol,'https:');
    assert.equal(goals.host,assists.host);
    assert.notEqual(goals.href,assists.href);
  }
});

test('only a matching, explicitly empty provider list yields an empty success; outages stay retryable', async () => {
  let data = {currentSeasonId:111, currentStatName:'goals', statsData:[]};
  const {GET} = load({'next/server':{NextResponse:Response}},{
    Date:class extends Date {static now(){return Date.parse('2026-12-28T14:30:00Z')}},
    console:{warn(){}},fetch:async url => {
      if (url.hostname.includes('espn')) return new Response('',{status:502});
      return Response.json(url.searchParams.has('stat') ? data : {seasons:[{id:111,name:'2026/2027'}]});
    },
  })('app/api/football-leaders/route.ts');
  const run = () => GET(new Request('https://example.org/api/football-leaders?league=eng.1&kind=goals'));
  const empty = await run();
  assert.equal(empty.status,200);
  assert.equal((await readLeaders(empty,'eng.1','goals')).status,'empty');
  for(const invalid of [{...data,currentStatName:'goal_assist'}, {...data,currentSeasonId:112},
    {statsData:[]}, {...data,statsData:[{}]},{}]) {
    data = invalid;
    assert.equal((await run()).status,503);
  }
});

test('standing rows retain a distinct HTTPS alternate from the same provider entry', async () => {
  const entries = Array.from({length:18}, (_,i) => ({
    team:{id:String(160+i), name:'Club '+i,logos:[
      {href:'http://example.org/insecure.png'}, {href:'https://example.org/'+i+'.png'},
      {href:'https://example.org/'+i+'.png'}, {href:'https://example.org/'+i+'-dark.png'},
    ]},
    stats:['gamesPlayed','wins','ties','losses','pointsFor','pointsAgainst','pointDifferential','points','rank']
      .map((name, j)=>({name,value:[14,10,1,3,22,13,9,31,i+1][j]})),
  }));
  const {GET} = load({'next/server':{NextResponse:Response}},{
    console:{warn(){},log(){},info(){},error(){}},
    fetch:async()=>Response.json({standings:{entries}}),
  })('app/api/standings/route.ts');
  const response = await GET(new Request('https://example.org/api/standings?league=fra.1'));
  assert.equal(response.status,200);
  const data = await response.json();
  for (const row of data.rows) {
    const index=Number(row.id)-160;
    assert.equal(row.logo, 'https://example.org/'+index+'.png');
    assert.equal(row.alternateLogo, 'https://example.org/'+index+'-dark.png');
  }
});
