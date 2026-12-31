const test=require('node:test'),assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
const club='الاتحاد السعودي', now=Date.now();
const event={date:new Date(now).toISOString(),status:{type:{state:'in',name:'STATUS_HALFTIME',completed:false}},competitions:[{competitors:[
 {homeAway:'away',team:{id:'18459',displayName:'Al Taawoun'},score:'0'},
 {homeAway:'home',team:{id:'2276',displayName:'Al Ittihad'},score:'1'}]}]};
test('club updates respect team identity, home order, phase and time',()=>{
 const {newsScore}=load()('lib/news-live');
 assert.match(newsScore([event],club,now),/بين الشوطين.*الاتحاد \(1\).*التعاون \(0\)/);
 for(const name of ['الاتحاد السكندري','الهلال السعودي'])assert.equal(newsScore([event],name,now),'');
 for(const events of [[event,event],[{...event,status:{type:{state:'post'}}}],[{...event,date:'2020-10-10'}]])assert.equal(newsScore(events,club,now),'');
 const final={...event,status:{type:{state:'post',name:'STATUS_FULL_TIME',completed:true}}};
 assert.match(newsScore([final],club,now),/انتهت/);
 assert.equal(newsScore([final],club,now+86400000),'');
 const missing=structuredClone(event);delete missing.competitions[0].competitors[0].score;
 assert.equal(newsScore([missing],club,now),'');
});
test('live score reaches news prompt, provider failure keeps normal news',async()=>{
 let prompt='',ok=true;
 const api=load({'next/server':{NextResponse:Response}},{process:{env:{DIFY_API_KEY:'test'}},fetch:async(url,opts)=>{
  if(String(url).includes('/ksa.1/scoreboard')){
   if(!ok)throw Error('offline');
   return Response.json({events:[event]});
  }
  prompt=JSON.parse(opts.body).query;
  return new Response('data: {"event":"message","answer":"تحديث"}\n\ndata: {"event":"message_end"}\n\n');
 }})('app/api/chat/route');
 for(ok of [true,false]){
  const res=await api.POST(new Request('https://local.invalid/api/chat',{method:'POST',body:JSON.stringify({query:'وش علوم الاتحاد؟',language:'ar'})}));
  await res.text();
  assert.match(prompt,/آخر أخبار نادي الاتحاد السعودي/);
  assert.equal(prompt.includes('بين الشوطين'),ok);
 }
});
