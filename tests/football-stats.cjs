const {test}=require('node:test'), assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
const local=load();
const {clubStatsIntent,statisticalTurn,statsInstructions}=local('lib/football-stats');
const {followupTopic,nextTopic}=local('lib/ask-context');
const {renderClubStats}=local('lib/club-stats');
const root='نعم الاتحاد روشن';
const question='الإحصاءات تعطيني إياها كامله من تسديد وتصديات وصناعة فرص والهدافين وما إلى ذلك كل شيء وعدد التمريرات وافضل ممرر';
const scope={code:'ksa.1',club:'الاتحاد',year:2026};
const row={name:'Al Ittihad',pos:1,played:3,won:1,draw:1,lost:1,pts:4,gf:4,ga:3,gd:1};
const table={league:scope.code,season:'2026-2027',groupCount:1,rows:[row,{...row,name:'Al Hilal',pos:2}]};
const game=(id,home,away,score)=>({id:String(id),time:id*1000,home:{name:home},away:{name:away},score,state:'final'});
const schedule={season:scope.year,partial:false,games:[
 game(1,row.name,'Al Hilal','3 - 0'),game(2,'Al Nassr',row.name,'1 - 1'),game(3,row.name,'Al Ahli','0 - 2')
]};
test('Roshn follow-ups retain the user subject but advanced requests bypass the summary',()=>{
 const prior=followupTopic('احصائياته',root);
 assert.equal(prior,root);
 assert.equal(clubStatsIntent('احصائياته',prior,new Date('2026-12-29')).club,scope.club);
 const next=nextTopic('احصائياته',prior);
 assert.equal(statisticalTurn(question),true);
 assert.equal(followupTopic(question,next),next);
 assert.equal(clubStatsIntent(question,next),undefined);
 assert.equal(clubStatsIntent('إحصائياته كاملة',root),undefined);
 assert.match(statsInstructions(question,next),/التمريرات/);
 assert.match(statsInstructions(question,next),/التصديات/);
 assert.match(statsInstructions(question,next),/روشن/);
 assert.equal(statsInstructions('أين يلعب؟'), '');
});
test('a new player, different period, venue or competition cannot be silently replaced by current club totals',()=>{
 for(const q of ['إحصائيات صلاح مع الاتحاد','إحصائيات الاتحاد 2024','قارن إحصائيات الاتحاد والهلال','إحصائيات الاتحاد في كل البطولات','إحصائيات الاتحاد السكندري']){
  assert.equal(followupTopic(q,root),undefined,q);
  assert.equal(clubStatsIntent(q,root),undefined,q);
 }
 for(const old of [root+' → خارج أرضه',root+' → الموسم السابق',root+' → آخر ٥ مباريات',root+' → كل البطولات'])
   assert.equal(clubStatsIntent('إحصائياته',old),undefined,old);
});
test('season report includes rates, clean sheets, home/away, form and correctly scoped names',()=>{
 const summary=renderClubStats(scope,table,schedule,{goals:[{name:'سالم',team:row.name,value:3},{name:'خالد',team:'Al Hilal',value:9}],assists:[]});
 assert.match(summary,/1\.33/); assert.match(summary,/\|شباك نظيفة\|1\|/);
 assert.match(summary,/خسارة، تعادل، فوز/); assert.match(summary,/سالم \(3\)/);
 assert.doesNotMatch(summary,/خالد|المصدر|https?:/);
 assert.ok(summary.split('\n').filter(l=>l.startsWith('|')).every(l=>l.split('|').length===4));
});
test('missing, repeated, conflicting and out-of-season fixtures never become team totals',()=>{
 for(const changes of [{partial:true},{snapshot:true},{season:2024},{games:schedule.games.slice(1)},{games:[schedule.games[0],schedule.games[0],schedule.games[2]]},{games:[...schedule.games.slice(1),game(1,row.name,'Al Hilal','4 - 0')]}])
  assert.doesNotMatch(renderClubStats(scope,table,{...schedule,...changes}),/شباك نظيفة/);
 for(const changes of [{season:2025},{league:'eng.1'},{groupCount:2},{rows:[row,row]},{rows:[{...row,gf:null},table.rows[1]]}])
  assert.equal(renderClubStats(scope,{...table,...changes}),undefined);
});
test('concurrent questions share league reads, repeat hits reuse verified rows and no request cookies are forwarded',async()=>{
 let calls=0;
 const {clubStatsAnswer}=load({
  '../app/api/standings/route':{GET:async r=>{calls++;assert.equal(r.headers.get('cookie'),null);return Response.json(table)}},
  '../app/api/league-fixtures/route':{GET:async()=>Response.json(schedule)},
  './espn-leaders':{espnLeaders:async()=>undefined}
 })('lib/club-stats');
 const ask=()=>clubStatsAnswer(scope,new AbortController().signal);
 const [a,b]=await Promise.all([ask(),ask()]);
 assert.match(a,/شباك نظيفة/);assert.equal(a,b);assert.equal(await ask(),a);assert.equal(calls,1);
 const stopped=new AbortController();stopped.abort();
 await assert.rejects(clubStatsAnswer(scope,stopped.signal),{name:'AbortError'});
});
test('a short ranking request only reads the table, and its cache cannot replace full statistics',async()=>{
 let tables=0,fixtures=0,leaders=0;
 const {clubStatsAnswer}=load({
   '../app/api/standings/route':{GET:async()=>{tables++;return Response.json(table)}},
   '../app/api/league-fixtures/route':{GET:async()=>{fixtures++;return Response.json(schedule)}},
   './espn-leaders':{espnLeaders:async()=>{leaders++;return undefined}}
 })('lib/club-stats');
 const signal=new AbortController().signal;
 const quick=await clubStatsAnswer(scope,signal,true);
 assert.match(quick,/المركز/);assert.doesNotMatch(quick,/المؤشر/);
 assert.equal(await clubStatsAnswer(scope,signal,true),quick);
 assert.deepEqual([tables,fixtures,leaders],[1,0,0]);
 assert.match(await clubStatsAnswer(scope,signal),/المؤشر/);
 assert.deepEqual([tables,fixtures,leaders],[2,1,1]);
});

test('chat replies share one verified league table but not the team, metric or season',async()=>{
 let reads=0,extras=0,prompt='';
 const requestedYears=[];
 const year=local('lib/league-fixtures').seasonFor('ksa.1',new Date());
 const route=load({
   'next/server':{NextResponse:{json:(data,opts)=>Response.json(data,opts)}},
   '../app/api/standings/route':{GET:async req=>{
     requestedYears.push(new URL(req.url).searchParams.get('season'));
     reads++;
     return Response.json({...table,season:String(year),rows:[row,{...row,name:'Al Hilal',pos:2,won:0,draw:0,lost:3,pts:0,gf:1,ga:6,gd:-5}]});
   }},
   '../app/api/league-fixtures/route':{GET:async()=>{extras++;return Response.json(schedule)}},
   './espn-leaders':{espnLeaders:async()=>{extras++;return undefined}},
 },{
   process:{env:{DIFY_API_KEY:'test'}},
   fetch:async(_,init)=>{
     prompt=JSON.parse(init.body).query;
     return new Response('data: {"event":"message","answer":"mock"}\n\ndata: {"event":"message_end"}\n\n',{headers:{'Content-Type':'text/event-stream'}});
   }
 })('app/api/chat/route');
 const ask=async(query,prior_question)=>{
   prompt='';
   const response=await route.POST(new Request('https://local.invalid/api/chat',{method:'POST',body:JSON.stringify({query,prior_question,language:'ar'})}));
   assert.equal(response.status,200);
   return response.text();
 };
 for(const [q,previous,expected] of [
   ['كم نقطة عند الاتحاد؟','',/النقاط: \*\*4\*\*/],
   ['كم نقطة عنده؟','وش علوم الهلال؟',/النقاط: \*\*0\*\*/],
   ['وكم سجل؟','كم عدد نقاط الهلال السعودي',/الأهداف المسجلة: \*\*1\*\*/],
   ['كم دخل عليهم؟','ما ترتيب فريق الهلال السعودي',/الأهداف المستقبلة: \*\*6\*\*/],
 ]){
   const answer=await ask(q,previous);
   assert.match(answer,expected);assert.doesNotMatch(answer,/المؤشر|mock/);assert.equal(prompt,'');
 }
 assert.equal(reads,1);
 await ask('كم نقطة عنده؟','إحصائيات نادي الهلال السعودي موسم 2024/25');
 assert.match(prompt,/كم عدد نقاط الهلال السعودي موسم 2024\/25/);
 await ask('كم نقطة عند الاتحاد السكندري؟','');
 assert.match(prompt,/Alexandria/);assert.doesNotMatch(prompt,/Saudi Arabia/);
 // One extra read for the requested archive. The current table was rejected.
 assert.deepEqual(requestedYears,[String(year),'2024']);
 assert.equal(reads,2);assert.equal(extras,0);
});
test('one-number replies also reject conflicting or wrong-season tables',()=>{
 for(const metric of ['points','scored','conceded']){
   for(const bad of [{...table,season:'2023-2024'},{...table,rows:[{...row,gd:77},table.rows[1]]},{...table,rows:[row,row]}])
     assert.equal(renderClubStats(scope,bad,undefined,undefined,metric),undefined);
 }
});
