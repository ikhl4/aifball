const test=require('node:test'),assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs')();
const {liveStatsTeams}=load('lib/live-stats-intent.ts');
const {liveStatsAnswer}=load('lib/live-stats.ts');
const query='احصائيات مباراة استون فيلا و ليفربول المقامه حاليا';
const teams=liveStatsTeams(query);
const now=Date.parse('2026-12-30T21:00:00Z');
const event={id:'123',date:'2026-12-30T20:15:00Z',status:{type:{state:'in'}},competitions:[{competitors:['Aston Villa','Liverpool'].map((displayName,i)=>({homeAway:i?'away':'home',team:{displayName,id:String(i+1)},score:String(i)}))}]};
const summary={header:{id:event.id,league:{slug:'eng.1'},competitions:[{...event,...event.competitions[0]}]},boxscore:{teams:[1,2].map(id=>({team:{id},statistics:[{name:'totalShots',displayValue:String(id+5)}]}))}};
const run=(events,raw=summary)=>liveStatsAnswer(teams,new AbortController().signal,async url=>Response.json(url.includes('summary?')?raw:{events}),now);
test('live language matches both spellings, not archives or individual clubs',()=>{
 assert.equal(teams.join('/'),'أستون فيلا/ليفربول');
 assert.equal(liveStatsTeams('إحصائيات أستون فيلا وليفربول الآن').length,2);
 for(const q of ['احصائيات ليفربول الآن',query+' موسم ٢٠٢٠','إحصائيات مباراة أستون فيلا وليفربول أمس'])assert.equal(liveStatsTeams(q),undefined);
});
test('live report is built only from matching scoreboard and summary',async()=>{
 const result=await run([event]);
 assert.match(result,/أستون فيلا ضد ليفربول/);
 assert.match(result,/التسديدات/);
 assert.match(result,/جارية/);
});
test('never substitute old, completed, ambiguous or mismatched fixtures',async()=>{
 for(const events of [[],[{...event,status:{type:{state:'post'}}}],[{...event,date:'2026-12-29T20:15:00Z'}],[event,{...event,id:'124'}]]){
  assert.match(await run(events),/لم أتمكن من تأكيد/);
 }
 const bad=structuredClone(summary);bad.header.competitions[0].competitors[0].team.displayName='Fulham';
 assert.match(await run([event],bad),/تعذّر جلب/);
 assert.match(await liveStatsAnswer(teams,new AbortController().signal,async()=>{throw Error('down')},now),/تعذّر جلب/);
});
