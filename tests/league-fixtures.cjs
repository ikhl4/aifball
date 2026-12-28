const {test}=require('node:test');
const assert=require('node:assert/strict');
const ts=require('typescript'),fs=require('node:fs'),vm=require('node:vm');
const lib={};
function compile(path){return ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText}
vm.runInNewContext(compile('lib/league-fixtures.ts'),{exports:lib});
const {normalize,roundNumber,nextGame}=lib;
const fixture=(id,round,utcTime,status={})=>({id,round,home:{name:'Home',score:0},away:{name:'Away',score:0},status:{utcTime,...status}});
const season=2026,now=Date.parse('2026-12-26T10:00Z');
const past=fixture(1,12,'2026-12-21T15:00Z',{finished:true,scoreStr:'2 - 0'});
const future=fixture(2,'13','2026-12-28T15:00Z');
test('only explicit numeric rounds, no inference for cup or date',()=>{
  assert.equal(roundNumber('Regular Season - 19'),19);
  for(const s of [null,0,'Semi-finals','2026-12-31'])assert.equal(roundNumber(s),null);
});
test('chronological season, ids deduplicated, no fabricated prematch draw',()=>{
  const games=normalize([future,past,past,fixture(3,1,'2025-07-10T01:00Z')],'FotMob',season);
  assert.equal(games.length,2);assert.equal(games[0].score,'2 - 0');
  assert.equal(games[1].score,null);assert.equal(nextGame(games,now).round,13);
});
test('postponement and cancellation do not replace next match',()=>{
  const games=normalize([fixture(3,11,'2026-12-27T10:00Z',{postponed:true}),fixture(4,12,'2026-12-27T16:00Z',{cancelled:true}),future],'FotMob',season);
  assert.equal(nextGame(games,now).id,'2');
});
test('no future match selects latest completed game',()=>{
  assert.equal(nextGame(normalize([past],'FotMob',season),now).id,'1');
});
test('API Football supports round labels and real goalless draws',()=>{
  const [game]=normalize([{fixture:{id:15,date:past.status.utcTime,status:{short:'FT'}},league:{round:'Regular Season - 8'},teams:{home:past.home,away:past.away},goals:{home:0,away:0}}],'API-Football',season);
  assert.equal(game.score,'0 - 0');assert.equal(game.round,8);
});
test('ESPN fallback preserves home order and leaves unknown round empty',()=>{
  const [game]=normalize([{id:55,date:future.status.utcTime,status:{type:{state:'pre'}},competitions:[{competitors:[{homeAway:'away',team:past.away},{homeAway:'home',team:past.home}]}]}],'ESPN',season);
  assert.equal(game.round,null);assert.equal(game.home.name,'Home');assert.equal(game.score,null);
});
const dates={};
vm.runInNewContext(compile('lib/season-calendar.ts'),{
  exports:dates,require:id=>({default:require('../lib/'+id.slice(2))}),
  fetch:async()=>({ok:false}),AbortSignal,Intl,Date
});
for(const [league,teams,first] of [['ksa.1',18,17],['eng.1',20,17],['esp.1',20,18],['ita.1',20],['ger.1',18],['fra.1',18]]){
  test(league+' fallback covers every round with no duplicate pairings',async()=>{
    const {games}=await dates.calendar(league,2026);
    assert.equal(games.length,teams*(teams-1));
    assert.equal(new Set(games.map(g=>g.id)).size,games.length);
    for(let i=1;i<=2*(teams-1);i++){
      const items=games.filter(g=>g.round===i);
      assert.equal(items.length,teams/2);
      assert.equal(new Set(items.flatMap(g=>[g.home.name,g.away.name])).size,teams);
    }
    assert.ok(games.every(g=>Number.isFinite(g.time)));
    if(first)assert.equal(nextGame(games,now).round,first);
    assert.equal(await dates.calendar(league,2027),undefined);
  });
}
test('kickoffs respect Riyadh, London and Madrid local time',async()=>{
  for(const [league,time] of [['ksa.1','2026-12-31T13:10Z'],['eng.1','2026-12-26T12:30Z'],['esp.1','2027-01-02T13:00Z']]){
    const {games}=await dates.calendar(league,2026);
    assert.equal(nextGame(games,now).time,Date.parse(time));
  }
});
test('all 18 domestic competitions cover a full year, including leap day',()=>{
  assert.equal(Object.keys(lib.domestic).length,18);
  for(const code of Object.keys(lib.domestic)){
    const annual=['usa.1','arg.1','bra.1'].includes(code);
    assert.equal(lib.seasonFor(code,new Date('2027-01-03T12:00Z')),annual?2027:2026);
    const spans=lib.rangesFor(code,annual?2028:2027);
    assert.equal(spans.join(','),annual?'20280101-20280430,20280501-20280831,20280901-20281231':'20270701-20271031,20271101-20280229,20280301-20280630');
    assert.equal(normalize([fixture(1,1,'2026-03-04T01:00Z'),future],'FotMob',2026,code).length,annual?2:1);
  }
});
test('distinct Liga MX phases and knockout dates',()=>{
  const games=normalize(['Apertura - 1','Clausura - 1','Semi-finals'].map((round,i)=>({
    fixture:{id:i+1,date:future.status.utcTime},teams:{home:past.home,away:past.away},league:{round}
  })),'API-Football',2026,'mex.1');
  assert.equal(games[0].round,1);assert.notEqual(games[0].phase,games[1].phase);assert.equal(games[2].round,null);
});
test('SAFF matches require the correct edition and convert Saudi local time',()=>{
  const html='Jawwy Elite League U21 Round 10 Season 2026-2027<table><tr><td>Saturday 26-12-2026</td><td>6:00 PM</td><td>Al-Taawoun FC</td><td>X Stadium</td><td>Al-Jabalain</td></tr></table>';
  assert.equal(lib.jawwyMatches(html,2025).length,0);
  const [g]=lib.jawwyMatches(html,2026);
  assert.equal(g.round,10);assert.equal(g.time,Date.parse('2026-12-26T15:00Z'));
});
test('additional saved schedules are distinct and partial youth data stays labelled',async()=>{
  for(const [league,count] of [['por.1',306],['ned.1',306],['bra.1',380],['ksa.jawwy.u21',2]]){
    const d=await dates.calendar(league,2026);
    assert.equal(d.partial,league==='ksa.jawwy.u21');
    assert.equal(new Set(d.games.map(g=>g.id)).size,count);
    assert.ok(d.games.every(g=>Number.isFinite(g.time)&&g.round>0));
  }
});
test('all domestic leagues remain browsable without upstream services',async()=>{
  for(const league of Object.keys(lib.domestic)){
    const d=await dates.calendar(league,2026);
    assert.ok(d.games.length>0,league);
    assert.equal(new Set(d.games.map(g=>g.id)).size,d.games.length,league);
    assert.ok(d.games.every(g=>g.home.name&&g.away.name&&g.home.name!==g.away.name&&Number.isFinite(g.time)),league);
    assert.ok(d.snapshot);
    if(['usa.1','aus.1','tur.1','bel.1','sco.1','jpn.1','arg.1','mex.1'].includes(league))assert.ok(d.partial);
  }
});
test('saved international fixtures preserve local kickoffs and knockout rounds',async()=>{
  for(const [code,iso] of [['mex.1','2027-01-09T01:00:00Z'],['tur.1','2027-01-15T17:00:00Z'],['jpn.1','2027-02-13T04:00:00Z'],['bel.1','2026-12-26T12:30:00Z']]){
    assert.equal((await dates.calendar(code,2026)).games[0].time,Date.parse(iso),code);
  }
  assert.equal((await dates.calendar('arg.1',2026)).games.at(-1).round,null);
});

test('all saved calendars include both crests, even offline; Hull and Leeds are different clubs',async()=>{
  const fs=require('node:fs');
  for(const file of fs.readdirSync('lib/fixtures-2026').filter(n=>n.endsWith('.json'))){
    const league=file.slice(0,-5);
    const {games}=await dates.calendar(league,2026);
    const logos=new Map();
    for(const g of games)for(const side of [g.home,g.away]){
      assert.match(side.logo,/^https:\/\/(?:a\.espncdn\.com|images\.fotmob\.com)\//,league+': '+side.name);
      if(logos.has(side.name))assert.equal(logos.get(side.name),side.logo);
      logos.set(side.name,side.logo);
    }
    assert.equal(new Set(logos.values()).size,logos.size,league);
    if(league==='eng.1'){
      assert.match(logos.get('Hull City AFC'),/\/306\.png$/);
      assert.match(logos.get('Leeds United FC'),/\/357\.png$/);
    }
  }
});
test('scoreboard IDs never get used as another source’s IDs',()=>{
  const [game]=normalize([{id:31,date:past.status.utcTime,competitions:[{competitors:[
    {homeAway:'home',team:{displayName:'Hull City',id:'306'}},
    {homeAway:'away',team:{displayName:'Leeds',id:357,logos:[{href:'https://img.example/leeds.png'}]}},
  ]}]}],'ESPN',2026);
  assert.match(game.home.logo,/\/306\.png$/);
  assert.equal(game.away.logo,'https://img.example/leeds.png');
  const [fot]=normalize([{...past,home:{id:306,name:'Different'}}],'FotMob',2026);
  assert.match(fot.home.logo,/fotmob\.com\/.*306\.png$/);
});
