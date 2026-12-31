const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
const query='احصائيات مباراة استون فيلا و ليفربول المقامه حاليا';
test('live match returns from background with one fresh read, never resubmits the chat', async()=>{
  const window=new EventTarget(),document={hidden:false};
  const calls=[];
  const api=load({},{window,document:Object.assign(new EventTarget(),document),navigator:{onLine:true},fetch:async(url,options)=>{
    calls.push([url,options.method||'GET']);
    if(calls.length===1)return new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(Error('hidden'))));
    return Response.json({answer:'محدّث'});
  }})('lib/live-stats-client.ts');
  const result=api.liveRead(query,new AbortController().signal);
  for(const event of ['pagehide','pageshow','pageshow'])window.dispatchEvent(new Event(event));
  assert.equal(await result,'محدّث');
  assert.equal(calls.length,2);
  assert.deepEqual(calls[0],calls[1]);
  assert.equal(calls[0][1],'GET');
  assert.match(calls[0][0],/^\/api\/live-stats\?team=/);
  assert.equal(new URL(calls[0][0],'https://example.org').searchParams.getAll('team').length,2);
});
test('only the same owner can reopen a recent live read',()=>{
  const {canResumeLive}=load()('lib/live-stats-client.ts');
  const pending={owner:'one',started:Date.now()};
  assert.ok(canResumeLive(pending,'one'));
  assert.ok(!canResumeLive(pending,'two'));
  assert.ok(!canResumeLive(pending,undefined));
  assert.ok(!canResumeLive({...pending,started:Date.now()-1800000},'one'));
  assert.ok(canResumeLive({...pending,owner:null},undefined));
});
test('a network rejection before pagehide does not finalize an error while leaving',async()=>{
  const window=new EventTarget(),document=Object.assign(new EventTarget(),{hidden:false});
  let count=0;
  const api=load({},{window,document,navigator:{onLine:true},fetch:async()=>{
    if(++count===1)throw Error('Load failed');
    return Response.json({answer:'محدّث'});
  }})('lib/live-stats-client.ts');
  const result=api.liveRead(query,new AbortController().signal);
  await new Promise(resolve=>setImmediate(resolve));
  window.dispatchEvent(new Event('pagehide'));
  await new Promise(resolve=>setTimeout(resolve,550));
  assert.equal(count,1);
  window.dispatchEvent(new Event('pageshow'));
  assert.equal(await result,'محدّث');
  assert.equal(count,2);
});
