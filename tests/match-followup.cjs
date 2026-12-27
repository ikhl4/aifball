const { test } = require('node:test');
const assert = require('node:assert/strict');
const load = require('./helpers/load-ts.cjs');
const modules = load();
const { statsFollowup, statsQuestion, summaryFixture } = modules('lib/match-followup.ts');
const { resolveSummaryReport } = modules('lib/dated-match-report.ts');

const summary = '<aifball-summary order="video-last" home="نيوكاسل يونايتد" away="مانشستر سيتي" date="2025-11-22" competition="الدوري الإنجليزي الممتاز" event="321" league="eng.1" video_url="https://youtu.be/abcdefghijk" summary="ignored" />';
const fixture = statsFollowup('احصائيات المباراة', summary);
const raw = {
  header: {id:'321',league:{slug:'eng.1'},competitions:[{
    id:'321',date:'2025-11-22T17:30:00Z',status:{type:{state:'post'}},
    competitors:[{homeAway:'home',team:{id:'1',displayName:'Newcastle United'},score:'1'},
      {homeAway:'away',team:{id:'2',displayName:'Manchester City'},score:'2'}],
  }]},
  boxscore:{teams:[{team:{id:'1'},statistics:[{name:'totalShots',displayValue:'14'}]}]},
};
test('Arabic stats after one highlight retain the fixture but not media or prior prose',()=>{
  for(const q of ['احصائيات المباراة','إحصائيات المباراة؟','إحصاءات المباراة','طيب وش أرقام اللقاء؟','عطني الإحصائيات','احصائيات المباراه']){
    const result=statsFollowup(q,'مقدمة\n'+summary+'\n');
    assert.equal(result?.event,'321',q);
    assert.equal(result.league,'eng.1');
    assert.equal(statsQuestion(result),'إحصائيات مباراة نيوكاسل يونايتد ضد مانشستر سيتي في الدوري الإنجليزي الممتاز بتاريخ 2025-11-22');
    assert.doesNotMatch(JSON.stringify(result),/youtube|youtu.be|ignored/);
  }
});
test('an explicit new subject, a different answer or several fixtures never selects the previous event',()=>{
  for(const q of ['إحصائيات مباراة الاتحاد والهلال','إحصائيات هالاند','إحصائيات المباراة أمس','ملخص المباراة','ترتيب الدوري'])assert.equal(statsFollowup(q,summary),undefined);
  assert.equal(statsFollowup('إحصائيات المباراة','رد آخر'),undefined);
  assert.equal(statsFollowup('إحصائيات المباراة',summary+'\n'+summary.replace('321','322')),'multiple');
});
test('older cards without event IDs keep the teams, date and competition; reports retain the verified event',()=>{
  const old=statsFollowup('ارقام المباراة',summary.replace('event="321" league="eng.1"',''));
  assert.equal(old.event,undefined);
  assert.match(statsQuestion(old),/نيوكاسل يونايتد ضد مانشستر سيتي.*2025-11-22/);
  const next=statsFollowup('الإحصائيات','<aifball-match-report match="نيوكاسل يونايتد ضد مانشستر سيتي · 2025-11-22" event="321" league="eng.1" />');
  assert.equal(next.event,'321');assert.equal(next.date,'2025-11-22');
});
test('the source must confirm match ID, teams, competition, completed state and Riyadh date',async()=>{
  const source=async()=>Response.json(raw);
  assert.equal((await resolveSummaryReport(fixture,undefined,source))?.report.eventId,'321');
  for(const patch of [{home:'ليفربول'},{away:'الاتحاد'},{date:'2025-11-23'},{event:'322'},{league:'esp.1'}])
    assert.equal(await resolveSummaryReport({...fixture,...patch},undefined,source),null);
  const live=structuredClone(raw); live.header.competitions[0].status.type.state='in';
  assert.equal(await resolveSummaryReport(fixture,undefined,async()=>Response.json(live)),null);
  assert.equal(summaryFixture({...fixture,home:'<script>'}),undefined);
  assert.equal(summaryFixture({...fixture,date:'2025-02-30'}),undefined);
  for(const patch of [{event:'../123'},{league:'constructor'},{league:'unknown.1'}])
    assert.equal(await resolveSummaryReport({...fixture,...patch},undefined,()=>assert.fail('Unexpected fetch')),null);
});
test('chat route answers the same match from source with no Dify key or conversation ID', async()=>{
 const requests=[];
 const {POST}=load({'next/server':{NextResponse:Response}},{fetch:async url=>{
   requests.push(String(url));return Response.json(raw);
 }})('app/api/chat/route.ts');
 const response=await POST(new Request('https://example.test/api/chat',{method:'POST',body:JSON.stringify({query:statsQuestion(fixture),summary_fixture:fixture,language:'ar'})}));
 assert.equal(response.status,200);
 const data=await response.text();
 assert.equal(requests.length,1);assert.match(requests[0],/eng\.1\/summary\?event=321$/);
 assert.match(data,/إحصائيات المباراة من المصدر/);
 assert.match(data,/نيوكاسل يونايتد 14/);
 assert.match(data,/aifball-match-report/);
 assert.doesNotMatch(data,/ما المباراة المقصودة/);
});

test('a summary without a provider ID resolves by competition, both teams and exact date', async()=>{
 const legacy = statsFollowup('احصائيات المباراة',summary.replace('event="321" league="eng.1"',''));
 const calls=[];
 const {POST}=load({'next/server':{NextResponse:Response}}, {fetch:async u=>{
   calls.push(String(u));
   if(String(u).includes('scoreboard?'))return Response.json({events:[{
     id:'321',date:'2025-11-22T17:30:00Z',status:{type:{state:'post'}},competitions:raw.header.competitions,
   }]});
   return Response.json(raw);
 }})('app/api/chat/route.ts');
 const response=await POST(new Request('https://example.test/api/chat',{method:'POST',body:JSON.stringify({query:statsQuestion(legacy),summary_fixture:legacy,language:'ar'})}));
 assert.equal(response.status,200);
 const frame=JSON.parse((await response.text()).split('\n')[0].slice(6));
 assert.match(frame.answer,/event="321" league="eng.1"/);
 assert.equal(calls.filter(c=>c.endsWith('summary?event=321')).length,1);
});

test('video-only messages keep their structured fixture, not an inferred video title',()=>{
 const title='🎬 عنوان الفيديو';
 assert.equal(statsFollowup('احصائيات المباراة',title,fixture)?.event,fixture.event);
 assert.equal(statsFollowup('احصائيات المباراة',title),undefined);
 assert.equal(statsFollowup('إحصائيات ليفربول',title,fixture),undefined);
});
