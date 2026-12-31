// Intentionally loopback-only. No deployment target, credentials or remote fetches.
const http=require('node:http');
const assert=require('node:assert/strict');
const load=require('../tests/helpers/load-ts.cjs');
const {setTimeout:pause}=require('node:timers/promises');
const row={name:'Al Ittihad',pos:1,played:30,won:22,draw:6,lost:2,pts:72,gf:60,ga:13,gd:47};
const table={league:'ksa.1',season:'2022',groupCount:1,rows:[row,{...row,name:'Al Hilal',pos:2}]};
let boards=0,tables=0,unexpected=0;
const routes=load({
  'next/server':{NextResponse:Response},
  '../app/api/standings/route':{GET:async request=>{
    assert.equal(new URL(request.url).searchParams.get('season'),'2022');
    tables++;await pause(40);return Response.json(table);
  }},
},{fetch:async url=>{
  if(!String(url).startsWith('https://site.api.espn.com/apis/site/v2/sports/soccer/ksa.1/scoreboard?')){
    unexpected++;throw Error('Unexpected outbound dependency');
  }
  boards++;await pause(40);return Response.json({events:[]});
}});
const chat=routes('app/api/chat/route.ts').POST;
const fixtures=routes('app/api/espn/route.ts').GET;
const server=http.createServer(async(req,res)=>{
  try {
    let body='';
    for await(const chunk of req) body+=chunk;
    const isChat=req.method==='POST';
    const request=new Request('http://localhost'+req.url,isChat?{method:'POST',body,headers:{'Content-Type':'application/json'}}:{});
    const reply=await (isChat?chat:fixtures)(request);
    res.writeHead(reply.status);
    res.end(await reply.text());
  }catch{res.writeHead(500);res.end();}
});
const cases=[
  ['متى تأسس الاتحاد؟','1927'],
  ['كم عدد نقاط الاتحاد السعودي موسم 2022/2023','72'],
  ['كم هدف استقبل الاتحاد السعودي موسم 2022/2023','13'],
  ['متى تأسس برشلونة؟','1899'],
  [null,null],
];
async function run(concurrency,requests){
  let count=0,failures=0;
  const starts=performance.now(),latencies=[],initialBoards=boards,initialTables=tables;
  const root='http://127.0.0.1:'+server.address().port;
  await Promise.all(Array.from({length:concurrency},async()=>{
    while(count<requests){
      const [query,expected]=cases[count++%cases.length];
      const start=performance.now();
      try{
        const response=await fetch(root+(query?'/api/chat':'/api/espn?league=ksa.1&date=today'),{
          ...(query?{method:'POST',body:JSON.stringify({query,language:'ar'})}:{}),
          redirect:'error',signal:AbortSignal.timeout(5000)});
        assert.equal(response.status,200);
        if(query){
          const frames=(await response.text()).split('\n').filter(x=>x.startsWith('data:')).map(x=>JSON.parse(x.slice(5)));
          assert.equal(frames.at(-1)?.event,'message_end');
          assert.ok(frames.some(f=>f.event==='message' && f.answer.includes(expected)));
        }else{
          const board=await response.json();
          assert.deepEqual(board.events,[]);assert.equal(board.partial,false);
        }
      }catch(e){if(!failures++)console.error(e.message)}
      latencies.push(performance.now()-start);
    }
  }));
  const seconds=(performance.now()-starts)/1000;
  latencies.sort((a,b)=>a-b);
  const pct=n=>Math.ceil(latencies[Math.ceil(requests*n)-1]);
  const result={concurrency,requests,failures,p50Ms:pct(.5),p95Ms:pct(.95),p99Ms:pct(.99),
    requestsPerSecond:Math.round(requests/seconds),fixtureReads:boards-initialBoards,tableReads:tables-initialTables};
  console.log(JSON.stringify(result));
  if(failures||result.p95Ms>=2000||unexpected)process.exitCode=1;
}
server.listen(0,'127.0.0.1',async()=>{
  try{
    await run(1,10);
    for(const n of [10,50,100])await run(n,500);
  }finally{server.close();server.closeAllConnections();}
});
