const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs')();
const {fanTurn}=load('lib/fan-language');
const {clubHistoryAnswer}=load('lib/club-history-facts');
const {liveStatsTeams}=load('lib/live-stats-intent');
const {liveStatsAnswer}=load('lib/live-stats');
const teams=['الاتحاد','الهلال','الأهلي','النصر','برشلونة','ريال مدريد'];
const years=['1927','1957','1937','1955','1899','1902'];
for(const [i,name] of teams.entries()){
 for(const ask of ['متى تأسس','عام كم تأسس','تاريخ','وش قصة']){
  const q=ask+' '+name+'؟';
  test(q,()=>{
   const t=fanTurn(q);
   assert.ok(clubHistoryAnswer(t.club.name,t.kind).includes(years[i]));
  });
 }
}
for(const club of teams.slice(0,4)){
 const prior='كم نقاط '+club+' موسم ٢٠٢٣/٢٠٢٤';
 for(const [q,kind] of Object.entries({
   'كم لهم من نقطة؟':'points','طيب كم نقطة معهم':'points','وكم عندهم نقطة':'points',
   'كم سجلوا من هدف':'scored','كم جابوا من هدف':'scored','كم هدف لهم':'scored',
   'كم دخل مرماهم':'conceded','وكم عليهم هدف':'conceded','كم تلقوا هدف':'conceded',
   'وش كان ترتيبهم':'rank','كم مركزهم':'rank','هم بأي مركز':'rank',
   'من يقابلون':'next','مين خصمهم الجاي':'next','وش سووا بآخر مباراة':'last'
 })){
  test(prior+' ثم '+q,()=>{
   const t=fanTurn(q,prior);
   assert.equal(t?.kind,kind);
   assert.equal(t.club.name,club+' السعودي');
   assert.equal(t.season,['next','last'].includes(kind)?undefined:'موسم 2023/2024');
   assert.equal(fanTurn(t.query)?.kind,kind);
  });
 }
 for(const [q,year] of [['طيب واللي قبله؟',2022],['والموسم اللي بعده',2024]]){
  test(prior+' ثم '+q,()=>{
   const t=fanTurn(q,prior);
   assert.equal(t?.season,'موسم '+year+'/'+(year+1));
   assert.equal(t.kind,'points');
  });
 }
}
for(const prior of ['نقاط الاتحاد موسم 2020/2024','ترتيب الاتحاد','آخر مباراة للهلال','كيف حالك']){
 test('لا نخمن الموسم بعد '+prior,()=>assert.equal(fanTurn('واللي قبله؟',prior),undefined));
}
for(const suffix of [' أمس',' موسم ٢٠٢٢',' في 2019',' للسيدات']){
 test('لا نستخدم بيانات مباشرة مع'+suffix,()=>assert.equal(liveStatsTeams('إحصائيات أستون فيلا وليفربول الآن'+suffix),undefined));
}
test('live match identity requires consistent ids, home/away and status',async()=>{
 const date='2026-12-30T20:15:00Z';
 const sides=['Aston Villa','Liverpool'].map((displayName,i)=>({team:{displayName,id:String(i+1)},homeAway:i?'away':'home'}));
 const status={type:{state:'in'}},event={id:'123',date,status,competitions:[{competitors:sides}]};
 for(const change of [game=>game.competitors[0].team.id='9',game=>game.competitors.reverse().forEach((s,i)=>s.homeAway=i?'away':'home'),game=>game.status.type.completed=true]){
  const game=structuredClone({id:'123',date,status,competitors:sides});
  change(game);
  const result=await liveStatsAnswer(['أستون فيلا','ليفربول'],new AbortController().signal,
    async url=>Response.json(url.includes('summary?')?{header:{id:'123',league:{slug:'eng.1'},competitions:[game]}}:{events:[event]}),Date.parse(date)+1000);
  assert.match(result,/تعذّر جلب/);
 }
});
test('a scoped season must agree with the league table and its label',()=>{
 const {seasonScope,renderClubStats}=load('lib/club-stats');
 const current={year:2026,code:'ksa.1',club:'الاتحاد'};
 for(const bad of ['موسم 2022','2023/2025','2028/29'])assert.equal(seasonScope(current,bad),undefined);
 assert.equal(seasonScope(current,'الموسم الماضي').year,2025);
 const scope=seasonScope(current,'موسم 2022/23');
 const row={name:'Al Ittihad',pos:1,played:30,won:22,draw:6,lost:2,pts:72,gf:60,ga:13,gd:47};
 const data={league:'ksa.1',season:'2022',seasonName:'2022-23 Saudi Pro League',groupCount:1,rows:[row,{...row,pos:2,name:'Al Hilal'}]};
 assert.match(renderClubStats(scope,data,null,null,'points'),/72/);
 assert.match(renderClubStats(scope,data,null,null,'conceded'),/13/);
 assert.equal(renderClubStats(current,data,null,null,'points'),undefined);
 assert.equal(renderClubStats(scope,{...data,seasonName:'2026-27 Saudi Pro League'},null,null,'points'),undefined);
});
