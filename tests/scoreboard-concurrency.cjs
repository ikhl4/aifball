const test=require('node:test');
const assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
function setup(){
  const calls=[];
  let fail=false;
  const {GET}=load({'next/server':{NextResponse:Response}},{fetch:async url=>{
    calls.push(url);
    await new Promise(resolve=>setImmediate(resolve));
    if(fail)throw Error('provider down');
    return Response.json({events:[]});
  }})('app/api/espn/route.ts');
  return {calls,setFail:value=>fail=value,ask:(league='ksa.1',date='today')=>GET(new Request('https://local.invalid/api/espn?league='+league+'&date='+date))};
}
test('100 concurrent identical reads share two date buckets, with no stale cache',async()=>{
  const f=setup();
  const results=await Promise.all(Array.from({length:100},()=>f.ask()));
  for(const r of results){assert.equal(r.status,200);assert.equal((await r.json()).partial,false);}
  assert.equal(f.calls.length,2);
  await f.ask();
  assert.equal(f.calls.length,4);
});
test('league and date keys are separate and failed reads can recover',async()=>{
  const f=setup();
  f.setFail(true);
  const results=await Promise.all([f.ask(),f.ask(),f.ask('eng.1'),f.ask('ksa.1','plus2')]);
  assert.deepEqual(results.map(r=>r.status),[502,502,502,502]);
  assert.equal(new Set(f.calls).size,6);
  assert.equal(f.calls.length,6);
  f.setFail(false);
  assert.equal((await f.ask()).status,200);
  assert.equal(f.calls.length,8);
});
