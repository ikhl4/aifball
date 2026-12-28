const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
const date=class extends Date{constructor(){super('2026-12-28T00:00:00Z')}};
async function entry(code,data){
  const get=load({'next/server':{NextResponse:Response}},{Date:date, fetch:async()=>Response.json(data)})('app/api/other-sports-rankings/route.ts').GET;
  const response=await get(new Request('https://test.invalid/?code='+code));
  assert.equal(response.status,200);
  return (await response.json()).entries[0];
}
test('ATP and WTA retain separate headshot and country flag URLs', async()=>{
  for(const code of ['ATP','WTA']) {
    const athlete={displayName:'Test player',headshot:'https://test.invalid/photo.png',flag:{href:'https://test.invalid/flag.png'}};
    const player=await entry(code,{rankings:[{ranks:[{athlete,points:95,current:1}]}]});
    assert.equal(player.photo,athlete.headshot);
    assert.equal(player.logo,athlete.flag.href);
  }
});
test('ESPN team rankings handle a direct logo, multiple assets and overall-only records',async()=>{
  for(const code of ['NBA','WNBA','CBK','NFL','CFB','MLB','NHL']){
    const team={id:'12',displayName:'Team',logos:[{href:'http://invalid/'},{href:'https://test.invalid/logo.png'}]};
    if(code==='NFL')team.logo='https://test.invalid/primary.png';
    const row=await entry(code,{children:[{standings:{entries:[{team,stats:[{name:'overall',displayValue:'11-3'}]}]}}]});
    assert.equal(row.logo,team.logo||team.logos[1].href);
    assert.equal(row.value,'11-3');
  }
});
test('F1 assets are year and identity scoped; reserves keep the constructor logo',async()=>{
  const {formulaMedia}=load()('lib/sports-media.ts');
  const team={constructorId:'mercedes', name:'Mercedes'};
  const who={driverId:'russell',givenName:'George',familyName:'Russell'};
  const lists=[{season:'2026',DriverStandings:[{position:'1',points:'100',Driver:who,Constructors:[team]}],
    ConstructorStandings:[{position:'1',points:'100',Constructor:team}]}];
  const data={MRData:{StandingsTable:{StandingsLists:lists}}};
  const driver=await entry('F1_DRIVERS',data), club=await entry('F1_TEAMS',data);
  assert.match(driver.photo,/mercedesgeorus01right\.webp$/);
  assert.match(club.logo,/mercedeslogowhite\.webp$/);
  assert.equal(driver.logo,club.logo);
  assert.equal(formulaMedia(2026,'mercedes','reserve').photo,undefined);
  assert.equal(formulaMedia(2027,'mercedes','russell').photo,undefined);
  assert.equal(formulaMedia(2026,'constructor').logo,undefined);
});

test('new football portraits require a unique name and club, never change totals or cross seasons',async()=>{
  let calls=0;
  const stats=[{ParticipantName:'A Name',TeamName:'Brighton FC',ParticiantId:77,StatValue:42}];
  const {attachPortraits,completePortraits}=load({},{Buffer,fetch:async url=>{
    assert.equal(url.href,'https://data.fotmob.com/stats/47/season/36781/goals.json');
    calls++;
    return Response.json({TopLists:[{StatName:'goals',StatList:stats}]});
  }})('lib/leader-portraits.ts');
  const player={name:'A Name',team:'Brighton',value:5,photo:null,logo:'https://example.invalid/team'};
  const list=[player,{...player,team:'Other'}];
  assert.equal(await completePortraits(list,'eng.1',47,2027,'goals'),list);
  assert.equal(calls,0);
  const enriched=await completePortraits(list,'eng.1',47,2026,'goals');
  assert.equal(calls,1);
  assert.match(enriched[0].photo,/\/77.png$/);
  assert.equal(enriched[0].value,5);
  assert.equal(enriched[1].photo,null);
  assert.equal(player.photo,null);
  assert.equal(attachPortraits(list,[...stats,{...stats[0],ParticiantId:88}])[0].photo,null);
  assert.equal(attachPortraits([player,player],stats)[0].photo,null);
});

test('F1 upstream failure falls back to verified standings, not a partial table or a stale season',async()=>{
  const row=n=>`<tr><td>${n}</td><td><a href="/en/results/2026/team/team-${n}"><img src="https://media.formula1.com/image/upload/v1/common/f1/2026/team/2026teamlogowhite.webp">Team ${n}</a></td><td>${9-n}</td></tr>`;
  const table='<h1>2026 Teams&#x27; Standings</h1><table>'+[1,2,3,4,5].map(row).join('')+'</table>';
  const ld=load({'next/server':{NextResponse:Response}},{Date:date, fetch:async url=>
    String(url).startsWith('https://www.formula1.com/en/results/2026/team')?new Response(table):new Response('',{status:502})});
  const get=ld('app/api/other-sports-rankings/route.ts').GET;
  const result=await (await get(new Request('https://test.invalid/?code=F1_TEAMS&lang=en'))).json();
  assert.equal(result.source,'Formula 1');
  assert.equal(result.entries.length,5);
  assert.equal(result.entries[0].name,'Team 1');
  assert.match(result.entries[0].logo,/logowhite\.webp$/);
  const {officialFormulaRows}=ld('lib/official-formula-standings.ts');
  assert.equal(officialFormulaRows(table,2027,false).length,0);
  assert.equal(officialFormulaRows(table.replace(row(2),''),2026,false).length,0);
  assert.equal(officialFormulaRows(table.replace('media.formula1.com','malicious.invalid'),2026,false)[0].logo,undefined);
});
