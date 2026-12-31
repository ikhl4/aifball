const test=require('node:test');
const assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
const ids=require('../lib/fixture-clubs-2026.json');
const local=load({'./fixture-clubs-2026.json':ids});
const {reconcileSaudi}=local('lib/saudi-fixture-refresh');
const now=Date.parse('2027-01-01T08:00Z');
const game={id:'17',round:17,home:{name:'Al-Ittihad FC'},away:{name:'Al Taawon'},state:'pre',time:now-7200000};
const saved={snapshot:true,season:2026,games:[game]};
const match={date:'2027-01-01T05:00Z',id:'23',season:{year:2026},status:{type:{name:'STATUS_FULL_TIME',state:'post',completed:true}},
competitions:[{competitors:[{homeAway:'away',team:{id:'18459',displayName:'Al Taawoun'},score:'1'},{homeAway:'home',team:{id:'2276',displayName:'Al Ittihad'},score:'2'}]}]};
test('Saudi schedule matches by team IDs, preserves round and rejects conflicts',()=>{
 const data=reconcileSaudi(saved,[match],now);
 assert.equal(data.refreshedCount,1);
 assert.equal(data.games[0].score,'2 - 1');
 assert.equal(data.games[0].round,17);
 assert.equal(data.games[0].time,Date.parse(match.date));
 const missing=structuredClone(match);delete missing.competitions[0].competitors[0].score;
 for(const rows of [[missing],[match,{...match,id:'24'}],[{...match,season:{year:2025}}],[{...match,date:'2027-01-02T08:00Z'}],[{}]])assert.equal(reconcileSaudi(saved,rows,now),saved);
});
test('concurrent reads share daily boards, tolerate one failure and never invent a kickoff score',async()=>{
 let calls=0;
 const {refreshSaudi}=load({'./fixture-clubs-2026.json':ids},{fetch:async url=>{
   calls++;
   const day=new URL(url).searchParams.get('dates');
   assert.match(day,/^\d{8}$/);
   if(day==='20261231')throw Error();
   return Response.json({events:day==='20270102'?[{...match,date:'2027-01-02T12:00Z',status:{type:{name:'STATUS_SCHEDULED',state:'pre'}}}]:[]});
 }})('lib/saudi-fixture-refresh');
 const [a,b]=await Promise.all([refreshSaudi(saved,now),refreshSaudi(saved,now)]);
 assert.equal(calls,5);
 for(const data of [a,b]){
  assert.equal(data.games[0].time,Date.parse('2027-01-02T12:00Z'));
  assert.equal(data.games[0].score,null);
 }
});
test('monitor retains only numeric totals across fragmented events, with no false zero cost',()=>{
 const {usageObserver}=local('lib/search-usage');
 const rows=[];
 const m=usageObserver('arabic',performance.now(),row=>rows.push(row));
 const bytes=new TextEncoder().encode('data: {"event":"message","answer":"private"}\r\n\r\ndata: {"event":"message_end","metadata":{"usage":{"total_tokens":453,"total_price":"0.15","currency":"USD","user":"private"}}}\n\n');
 for(const byte of bytes)m.chunk(Uint8Array.of(byte));
 m.end('incomplete');
 assert.equal(rows.length,1);assert.equal(rows[0].usd,0.15);assert.equal(rows[0].tokens,453);
 assert.equal(rows[0].highCost,true);assert.ok(!JSON.stringify(rows).includes('private'));
 usageObserver('english',performance.now(),row=>rows.push(row)).end('network_error');
 assert.equal(rows[1].usd,null);
});
test('a Saudi news brief needs a completed game and recent reporting on both clubs',async()=>{
 let title='التعاون أمام الاتحاد في دوري روشن';
 const {recentClubUpdate}=load({'./world-news-feed':{readSaudiHeadlines:async()=>[{topics:['السعودية'],publishedAt:'2027-01-01T07:00Z',text:title}]}},{fetch:async url=>Response.json({events:url.includes('dates=20270101')?[match]:[]})})('lib/news-live');
 const read=()=>recentClubUpdate('الاتحاد السعودي',new AbortController().signal,now);
 assert.match(await read(),/الاتحاد \(2\).*التعاون \(1\)/);
 title='الاتحاد المصري يعلن قرارًا';assert.equal(await read(),undefined);
});
