const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
const media=fetch=>load({},{fetch})('lib/live-sports-media.ts');
const cdn='https://a.espncdn.com/i/';
test('live basketball uses only known league/team combinations and ESPN aliases',()=>{
  const {basketballLogo}=media();
  for (const [abbr,path] of [['MIL','mil'],['ORL','orl'],['GSW','gs'],['NYK','ny'],['WAS','wsh']])
    assert.equal(basketballLogo('NBA',abbr),cdn+'teamlogos/nba/500/'+path+'.png');
  assert.equal(basketballLogo('WNBA','LAS'),cdn+'teamlogos/wnba/500/la.png');
  assert.equal(basketballLogo('WNBA','MIL'),undefined);
  assert.equal(basketballLogo('NHL','NYK'),undefined);
  assert.equal(basketballLogo('NBA','../mil'),undefined);
});
test('live schedule maps Arabic team names by Apple manifest code without roster requests',async()=>{
  const now=Date.parse('2026-12-29T10:00Z');
  const groups={nba:{abbr:'NBA',cdn_id:'1'.repeat(32)}},teams={m:{abbr:'MIL',name:'باكس'},o:{abbr:'ORL',name:'ماجيك'}};
  const event={canonicalId:'umc.cse.abcdefgh1234',league:{abbreviation:'NBA'},sport:{name:'basketball'},
    schedule:{duration:{start:now/1000}},competitors:['m','o'].map(canonicalId=>({competitor:{canonicalId}}))};
  const calls=[];
  const {appleSchedule}=load({},{Date:class extends Date{static now(){return now}},fetch:async url=>{
    calls.push(url);
    return Response.json(url.includes('manifest')?{groups,teams}:{content:{events:[event]}});
  }})('lib/apple-sports.ts');
  const {matches}=await appleSchedule('basketball',0);
  assert.equal(calls.length,2);
  assert.equal(matches[0].sides[0].logo,cdn+'teamlogos/nba/500/mil.png');
  assert.equal(matches[0].sides[1].logo,cdn+'teamlogos/nba/500/orl.png');
});
test('roster portraits use exact team names, preserve scores and reject ambiguous or unrelated images',async()=>{
  const root=cdn+'headshots/nba/players/full/';
  const {addBasketballRosterMedia,basketballLogo}=media(async url=>{
    assert.match(url,/nba\/teams\/mil\/roster$/);
    return Response.json({athletes:['A Name','B Name','B Name','C Name'].map((displayName,i)=>({
      displayName,headshot:{href:(i===3?'https://invalid.test/':root)+i+'.png'}
    }))});
  });
  const players=['A Name','B Name','C Name','D Name'].map(englishName=>({englishName,name:'لاعب'}));
  const side={players,score:92,logo:basketballLogo('NBA','MIL')};
  await addBasketballRosterMedia({competition:'NBA',sides:[side]});
  assert.deepEqual(players.map(p=>p.photo),[root+'0.png',undefined,undefined,undefined]);
  assert.equal(side.score,92);
});
test('missing and malformed optional rankings do not break tennis results',async()=>{
  const photo=cdn+'headshots/tennis/players/full/296.png';
  const match={competition:'ATP',sides:[{englishName:'Novak Djokovic',score:2}]};
  for(const response of [()=>{throw Error('timeout')},()=>Response.json({rankings:[{ranks:{}}]}),
    ()=>Response.json({rankings:[{ranks:[{athlete:{displayName:'Novak Djokovic',headshot:photo}}]}]})]){
    await media(response).addScheduleMedia([match]);
    assert.equal(match.sides[0].score,2);
  }
  assert.equal(match.sides[0].photo,photo);
});
