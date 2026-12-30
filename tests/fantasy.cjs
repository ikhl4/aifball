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
