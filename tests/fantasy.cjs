const test=require('node:test');
const assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs')();
const {board}=load('lib/fantasy-feed.ts');
const {suggestions}=load('lib/fantasy.ts');
const p={id:1,web_name:'Player',status:'a',total_points:50,event_points:0,form:'4.5',minutes:400,element_type:2,yellow_cards:4};
test('Saudi and English recommendations ignore flagged or unselectable players, not yellow totals',()=>{
  for(const league of ['eng','ksa']){
    const elements=[p,...['s','i','d','u','other'].map((status,i)=>({...p,id:i+2,status})),{...p,id:7,chance_of_playing_next_round:75},{...p,id:8,can_select:false}];
    const b=board(league,{elements,events:[{id:5,is_current:true}]});
    assert.equal(suggestions(b.players).length,1);
    assert.equal(b.players[0].round,0);
    assert.equal(b.players[1].status,'suspended');
    assert.equal(b.players[2].status,'injured');
    assert.equal(b.players[3].status,'doubtful');
    assert.equal(b.players[0].yellow,4);
  }
});
test('Spain uses last scored week and excludes managers and departed players',()=>{
  const es={id:'1',positionId:'3',points:21,playerStatus:'ok',nickname:'A',weekPoints:[{weekNumber:3,points:12},{weekNumber:2,points:9}]};
  const b=board('esp',{weekNumber:4,elements:[es,{...es,positionId:'5'},{...es,playerStatus:'out_of_league'},{...es,id:'2',weekPoints:[]}]});
  assert.equal(b.players.length,2);
  assert.equal(b.week,3);
  assert.equal(b.players[0].form,7);
  assert.equal(b.players[1].round,null);
  assert.equal(b.players[0].yellow,null);
});
test('Missing data is not a zero score',()=>{
  assert.throws(()=>board('eng',{elements:[{...p,total_points:null}]}));
  assert.equal(board('ksa',{elements:[p]}).players[0].round,null);
});
const {lineup,shapes}=load('lib/fantasy.ts');
const {arabicName,arabicNews}=load('lib/fantasy-ar.ts');
test('Arabic player labels and news',()=>{
  for(const [name,expected] of Object.entries({Samu:'سامو',Mailson:'مايلسون',Nacho:'ناتشو',Pululu:'بولولو'}))
    assert.equal(arabicName(name),expected);
  assert.equal(arabicNews('Knee injury - Expected back 2 Jan'),'إصابة في الركبة · العودة المتوقعة ٢ يناير');
  assert.doesNotMatch(arabicName('Ødegaard João Núñez'),/[a-z]/i);
});
test('Round XI maximizes real points without doubling and filters future risks only',()=>{
  const players=[1,2,3,4].flatMap(pos=>Array.from({length:6},(_,i)=>({
    id:pos+'-'+i,pos,eligible:true,status:i?'ok':'injured',form:6-i,round:pos*10-i,total:50,chance:null,minutes:180
  })));
  const best=lineup(players,false);
  assert.equal(best.code,'3-4-3');
  assert.equal(best.star.id,'4-0');
  assert.equal(best.points,best.lines.flat().reduce((n,p)=>n+p.round,0));
  for(const code of shapes){
    const team=lineup(players,true,code);
    assert.equal(team.lines.flat().length,11);
    assert.ok(team.lines.flat().every(p=>p.status==='ok'));
    assert.equal(team.lines.slice(1).map(l=>l.length).join('-'),code);
  }
  assert.equal(lineup(players.filter(p=>p.pos!==1),false),null);
  assert.equal(lineup(players.map(p=>({...p,round:null})),false),null);
});
test('Official portraits use provider IDs and ignore untrusted or temporary paths',()=>{
  const photo=(game,override)=>board(game,{elements:[{...p,nickname:'Player',positionId:2,points:9,code:123,...override}]}).players[0].photo;
  assert.match(photo('ksa'),/spl-ism-prd-01-assets\/p123\.png$/);
  assert.match(photo('eng'),/110x140\/123\.png$/);
  assert.equal(photo('eng',{has_temporary_code:true}),null);
  assert.equal(photo('esp',{image:'https://example.com/image.png'}),null);
  const image='https://assets-fantasy.llt-services.com/players/t174/p68/256x256/p68_t174_1_001_000.png';
  assert.equal(photo('esp',{image}),image);
});
