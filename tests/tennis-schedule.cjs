const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
const empty={matches:[],failed:[]};
function api(board, primary=async()=>empty, clock='2026-12-29T12:00Z') {
  const calls=[];
  const get=load({'next/server':{NextResponse:Response},'../../../lib/apple-sports':{appleSchedule:primary},
    './apple-sports':{appleSchedule:primary}},{
    Date:class extends Date{static now(){return Date.parse(clock)}},
    fetch:async url=>{
      const u=new URL(url),tour=u.pathname.split('/').at(-2),date=u.searchParams.get('dates');
      calls.push([tour,date]);
      return Response.json(board(tour,date));
    },
  })('app/api/apple-sports/route.ts').GET;
  return {calls,request:async params=>get(new Request('https://test.invalid/?'+params))};
}
const match=(id,date='2026-12-29T10:00Z',state='post')=>({
  id,date,status:{period:2,type:{state}},round:{displayName:'Final'},
  competitors:[{athlete:{displayName:'Carlos Alcaraz'},linescores:[{value:6},{value:0}]},
    {athlete:{displayName:'Jannik Sinner'},linescores:[{value:2},{value:6}]}]
});
const draw=(slug,competitions)=>({grouping:{slug},competitions});
const board=(...groupings)=>({events:[{name:'US Open',groupings}]});
test('major: only Riyadh-day matches, filter shared draws, deduplicate IDs and preserve zero scores',async()=>{
  const {request}=api(()=>board(
    draw('mens-singles',[match('11','2026-12-28T21:00Z'),match('12','2026-12-28T20:59Z'),match('13','2026-12-29T21:00Z')]),
    draw('womens-singles',[match('14','2026-12-29T20:59Z','in')]),
    draw('mixed-doubles',[{...match('15'),competitors:[{roster:{displayName:'A / B'}},{roster:{displayName:'C / D'}}]}])
  ));
  const {matches,failed}=await (await request('sport=tennis')).json();
  assert.deepEqual(failed,[]);assert.equal(matches.length,3);
  assert.deepEqual(matches.map(m=>m.competition),['ATP','ATP','WTA']);
  assert.equal(matches[0].sides[0].periods[1].score,0);
  assert.equal(matches[1].sides[0].name,'A / B');
  assert.equal(matches[2].status,'live');assert.equal(matches[2].period.index,2);
});
test('only fill missing tour and do not expose scheduled placeholder scores or unnamed draws',async()=>{
  const primary=async()=>({matches:[{competition:'ATP',id:'original',sides:[{},{}],start:'2026-12-29T10:00:00.000Z'}],failed:[]});
  const {calls,request}=api(()=>board(draw('womens-singles',[match('1',undefined,'pre'),
    {...match('2'),competitors:[{athlete:{displayName:'TBD'}},{}]}])),primary);
  const {matches}=await (await request('sport=tennis')).json();
  assert.ok(calls.every(([tour])=>tour==='wta'));assert.equal(matches.length,2);
  assert.equal(matches[0].id,'original');assert.equal(matches[1].status,'scheduled');
  assert.deepEqual(matches[1].sides[0].periods,[]);
});
test('uncovered dates stay empty; latest is explicit, dated and final-only per tour',async()=>{
  const {request}=api((tour,date)=>date?{events:[]}:board(draw(tour==='atp'?'mens-singles':'womens-singles',[
    match(tour,'2026-12-20T09:30Z'),match('77','2026-12-19T12:00Z'),match('88',undefined,'pre')
  ])),undefined,'2026-12-24T12:00Z');
  const yesterday=await (await request('sport=tennis&date=-1')).json();
  assert.deepEqual(yesterday.matches,[]);
  const {matches}=await (await request('sport=tennis&date=recent&lang=en')).json();
  assert.equal(matches.length,2);
  assert.ok(matches.every(m=>m.start.startsWith('2026-12-20') && m.status==='final'));
  assert.match(matches[0].englishName,/US Open · Men’s singles/i);assert.match(matches[0].name,/النهائي/);
  assert.equal((await request('sport=golf&date=recent')).status,400);
  assert.equal((await request('sport=tennis&date=recent&event=bad')).status,400);
});
test('partial and total upstream failures do not masquerade as empty draws',async()=>{
  const down=()=>{throw Error('offline')};
  const partial=api((tour,date)=>tour==='wta'||date==='20261229'?down():board(draw('mens-singles',[match('10','2026-12-28T22:00Z')])),async()=>down());
  const {matches,failed}=await (await partial.request('sport=tennis')).json();
  assert.equal(matches.length,1);assert.equal(failed.length,2);
  assert.equal((await api(down,async()=>down()).request('sport=tennis')).status,502);
  assert.equal((await api(()=>({}),undefined,'2026-12-24T12:00Z').request('sport=tennis&date=recent')).status,502);
});
test('a daily outage of the primary source still allows both tours, including a live match crossing midnight',async()=>{
  const {request}=api(tour=>board(draw(tour==='atp'?'mens-singles':'womens-singles',[
    match(tour,'2026-12-28T20:50Z','in'),match('later','2026-12-30T18:00Z','pre')
  ])),async()=>{throw Error('offline')});
  const {matches,failed}=await (await request('sport=tennis&date=0')).json();
  assert.deepEqual(failed,[]);assert.equal(matches.length,2);
  assert.ok(matches.every(m=>m.status==='live'));
});
test('latest backs up to the tour calendar when the new event has not started',async()=>{
  const {request,calls}=api((tour,d)=>d?board(draw('mens-singles',[match('5','2026-12-13T15:00Z')])):
    {events:[],leagues:[{calendar:['2026-12-13T08:00Z','2027-01-05T08:00Z']}]} ,undefined,'2026-12-24T12:00Z');
  const {matches}=await (await request('sport=tennis&date=recent')).json();
  assert.equal(matches.length,1);
  assert.ok(calls.some(([,d])=>d==='20261213'));assert.ok(!calls.some(([,d])=>d==='20270105'));
});

test('Riyadh 28 Dec: both Six Kings semifinals survive empty ATP/WTA boards and appear in latest', async()=>{
  const {request}=api(()=>({events:[]}));
  for (const date of ['-1','recent']) {
    const {matches}=await (await request('sport=tennis&date='+date)).json();
    assert.equal(matches.length,2);
    assert.ok(matches.every(m=>m.competition==='SIX_KINGS' && m.status==='final' &&
      m.start.startsWith('2026-12-28') && m.source.startsWith('https://www.spa.gov.sa/')));
    const musetti=matches.find(m=>m.sides[0].englishName==='Lorenzo Musetti');
    const djokovic=matches.find(m=>m.sides[0].englishName==='Novak Djokovic');
    assert.match(musetti.name,/نصف النهائي/);assert.equal(musetti.sides[1].englishName,'Carlos Alcaraz');
    assert.deepEqual(musetti.sides.map(s=>s.periods.map(p=>p.score)),[[6,7],[4,5]]);
    assert.equal(djokovic.sides[1].englishName,'Alexander Zverev');
    assert.deepEqual(djokovic.sides.map(s=>s.periods.map(p=>p.score)),[[6,6],[3,4]]);
    assert.ok(matches.every(m=>m.sides[0].winner&&!m.sides[1].winner));
  }
  assert.deepEqual((await (await request('sport=tennis&date=0')).json()).matches,[]);
});
test('Riyadh: final day contains the playoff and final; no fabricated score or live status after the scheduled start',async()=>{
  const emptyBoard=()=>({events:[]});
  const {request}=api(emptyBoard);
  const {matches}=await (await request('sport=tennis&date=1&lang=en')).json();
  assert.deepEqual(matches.map(m=>m.sides.map(s=>s.englishName)),[
    ['Carlos Alcaraz','Alexander Zverev'],['Novak Djokovic','Lorenzo Musetti']]);
  assert.deepEqual(matches.map(m=>m.start),['2026-12-30T16:30:00.000Z','2026-12-30T18:00:00.000Z']);
  assert.ok(matches.every(m=>m.status==='scheduled'&&m.sides.every(s=>!s.winner&&!s.periods.length)));
  const after=api(emptyBoard,undefined,'2026-12-30T19:05Z');
  assert.ok((await (await after.request('sport=tennis')).json()).matches.every(m=>m.status==='other'));
  const expired=api(emptyBoard,undefined,'2027-02-15T12:00Z');
  assert.deepEqual((await (await expired.request('sport=tennis&date=recent')).json()).matches,[]);
});
test('retain exhibition results during provider failures and deduplicate a reversed pairing reported by a tour',async()=>{
  const down=()=>{throw Error('offline')};
  const {request}=api(down,async()=>down());
  const result=await (await request('sport=tennis&date=-1')).json();
  assert.equal(result.matches.length,2);assert.equal(result.failed.length,2);
  const provider={id:'native-final',competition:'ATP',start:'2026-12-28T16:30Z',status:'final',
    sides:[{name:'Carlos Alcaraz'},{name:'Lorenzo Musetti'}]};
  const mixed=api(()=>({events:[]}),async()=>({matches:[provider,{...provider,id:'separate',sides:[{name:'A'},{name:'B'}]}],failed:[]}));
  const {matches}=await (await mixed.request('sport=tennis&date=-1')).json();
  assert.equal(matches.length,3);
  assert.equal(matches.find(m=>m.id==='native-final').competition,'SIX_KINGS');
  assert.ok(matches.some(m=>m.id==='separate'&&m.competition==='ATP'));
});
test('live cards identify singles, doubles partners and Riyadh players without treating a roster as an athlete',async()=>{
  const one=match('501'),pair=match('502');
  one.competitors[0].athlete.id='3782';
  pair.competitors[0]={id:'998',roster:{displayName:'A / B',athletes:[
    {displayName:'A',links:[{href:'https://www.espn.com/tennis/player/_/id/2012/a'}]},
    {displayName:'B',id:'invalid'}]}};
  const {request}=api(()=>board(draw('mens-singles',[one]),draw('mens-doubles',[pair])));
  const {matches}=await (await request('sport=tennis')).json();
  const single=matches.find(m=>m.sides[0].englishName==='Carlos Alcaraz').sides[0];
  const team=matches.find(m=>m.sides[0].englishName==='A / B').sides[0];
  assert.match(single.photo,/\/tennis\/players\/full\/3782.png$/);
  assert.equal(team.photo,undefined);assert.match(team.partners[0].photo,/\/2012.png$/);
  assert.equal(team.partners[1].photo,undefined);
  const yesterday=await (await request('sport=tennis&date=-1')).json();
  assert.deepEqual(yesterday.matches.flatMap(m=>m.sides.map(s=>s.photo.split('/').pop())),
    ['3764.png','3782.png','296.png','2375.png']);
});
