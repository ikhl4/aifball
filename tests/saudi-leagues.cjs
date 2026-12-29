const { test } = require('node:test');
const assert = require('node:assert/strict');
const loader = require('./helpers/load-ts.cjs');
const load = loader();
const {COMPETITIONS,resolveStandingsRequest:resolve} = load('lib/competitions.ts');
const {saudiTable,saudiSchedule} = load('lib/saudi-leagues.ts');

test('Saudi senior leagues in order, alongside separate women and age divisions', () => {
  const catalog=Object.entries(COMPETITIONS).filter(([,c])=>c.saudiSection);
  const men=catalog.filter(([,c])=>c.saudiSection==='senior');
  assert.deepEqual(men.map(([id])=>id),['ksa.1','ksa.2','ksa.3','ksa.4','ksa.5']);
  assert.equal(catalog.length,32);
  assert.equal(new Set(catalog.slice(1).map(([,v])=>v.saffId)).size,31);
  assert.equal(catalog.filter(([,v])=>v.saffFixtures).length,24);
  for(const [code,c] of catalog){
    assert.equal(resolve('ترتيب '+c.ar)?.league,code,c.ar);
    assert.equal(resolve(c.en+' standings')?.league,code,c.en);
  }
  for (const [query,code] of [
    ['جدول دوري يلو','ksa.2'],['ترتيب الدرجة الأولى في السعودية','ksa.2'],
    ['ترتيب الدرجة الثانية','ksa.3'],['ترتيب دوري الدرجة الثالثة السعودي','ksa.4'],
    ['جدول ترتيب الدوري السعودي الدرجة الرابعة','ksa.5'],['Saudi Fourth Division standings','ksa.5'],
    ['ترتيب دوري الدرجة الثانية للسيدات','ksa.w.3'],['ترتيب دوري الدرجة الثانية تحت ١٧ سنة','ksa.u17.3']
  ]) assert.equal(resolve(query)?.league,code,query);
  assert.equal(resolve('ترتيب دوري الدرجة الثالثة المصري'),null);
  assert.equal(resolve('جدول مباريات دوري يلو'),null);
});

function group(i, count, start) {
  return {name_ar:'مجموعة '+i,name_en:'Group '+i,rows:Array.from({length:count},(_,n)=>({
    rank:n+1,team_id:start+n,team_ar:'فريق '+(start+n),team_en:'Team '+(start+n),
    played:2,won:1,drawn:1,lost:0,goals_for:3,goals_against:2,goal_difference:1,points:4,
    logo:'https://api.saff.sa/getPhoto?idClub=demo'+(start+n),
  }))};
}

test('SAFF groups remain independent: official rank, points deductions and logos',()=>{
  for(const [code,size,teams] of [['ksa.2',1,18],['ksa.3',2,32],['ksa.4',4,40],['ksa.5',18,61]]){
    const groups=Array.from({length:size},(_,n)=>group(n+1, Math.floor(teams/size)+(n<teams%size?1:0),1+n*20));
    groups[0].rows.at(-1).points=-1;
    groups[0].rows[1].logo='https://not-saff.example/logo.png';
    const data=saudiTable(code,groups);
    assert.equal(data.groupCount,size);
    assert.ok(data.groups.every(g=>g.rows[0].pos===1));
    assert.equal(data.groups.flatMap(g=>g.rows).length,teams);
    assert.equal(data.groups[0].rows.at(-1).pts,-1);
    assert.match(data.groups[0].rows[0].logo,/api\.saff\.sa/);
    assert.equal(data.groups[0].rows[1].logo,null);
    assert.equal(data.rows.length,size===1?teams:0);
    assert.equal(data.groups[0].rows[0].nameEn,'Team 1');
    assert.throws(()=>saudiTable(code,groups.slice(1)),/INCOMPLETE_TABLE/);
  }
  const a=group(1,16,1),b=group(2,16,17);
  b.rows[0].team_id=1;
  assert.throws(()=>saudiTable('ksa.3',[a,b]),/INVALID_ROW/);
  a.rows[0].played=3;
  assert.throws(()=>saudiTable('ksa.3',[a]),/INVALID_ROW/);
});

test('only the configured Saudi season and exact competition reach the feed, never an ESPN fallback',async()=>{
  const entry={competition_id:362,sport_en:'Grass',type_en:'League',code:'a%2Fb%3D',season:{year:'2026-2027'}};
  const calls=[];
  const get=loader({'next/server':{NextResponse:{json:(body,o)=>({body,status:o?.status||200})}}},{Error,fetch:async(url)=>{
    calls.push(url);
    if(calls.length===1)return Response.json({success:true,data:{records:[entry]}});
    assert.equal(new URL(url).pathname,'/api/v1/competitions/a%252Fb%253D/matches');
    return Response.json({success:true,data:{standings:[group(1,18,1)]}});
  }})('app/api/standings/route.ts').GET;
  const table=league=>get(new Request('https://example.org/api/standings?league='+league));
  assert.equal((await table('ksa.2&season=2025-2026')).status,404);
  assert.equal((await table('ksa.2&season=2026-2028')).status,400);
  assert.equal(calls.length,0);
  const r=await table('ksa.2&season=2026');
  assert.equal(r.status,200);assert.equal(r.body.source,'SAFF');assert.equal(r.body.rows.length,18);
  assert.equal(calls.length,2);
  assert.ok(calls.every(u=>new URL(u).hostname==='saff.com.sa'));
  const wrong=loader({},{fetch:async()=>Response.json({success:true,data:{records:[entry]}})})('lib/saudi-leagues.ts');
  await assert.rejects(wrong.saudiStandings('ksa.3',null),/MISMATCH/);
  entry.season.year='2025-2026';
  await assert.rejects(wrong.saudiStandings('ksa.2',null),/MISMATCH/);
});

test('Riyadh fixtures keep club names, official scores and no fabricated draws or rounds',()=>{
  const game={source_id:1,home:{name_ar:'العلا',name_en:'Al-Ula'},away:{name_ar:'جدة'},
    played_at:'2026-12-29T15:25:00',status:'upcoming',round:17,goal_home:0,goal_away:0};
  const finished={...game,source_id:2,status:'previous',played_at:'2026-12-25T15:05:00',round:null,goal_home:3};
  const result=saudiSchedule({records:[game,finished,game,{...game,source_id:3,home:{}},{...game,source_id:4,played_at:'2025-12-29T15:25:00'}],total:5},2026);
  assert.equal(result.partial,true);assert.equal(result.games.length,2);
  const [a,b]=result.games;
  assert.equal(a.score,'3 - 0');assert.equal(a.round,null);assert.equal(a.away.name,'جدة');
  assert.equal(b.score,null);assert.equal(b.round,17);assert.equal(b.home.arabic,'العلا');
  assert.equal(b.time,Date.parse('2026-12-29T12:25:00Z'));
});
