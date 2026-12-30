const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
const id='12345678-1234-1234-1234-123456789abc';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(){
  const window=new EventTarget(), document=Object.assign(new EventTarget(),{hidden:false});
  const {pollVisibleChatJob}=load({},{window,document,navigator:{onLine:true}})('lib/visible-chat-job.ts');
  const owner=new AbortController(), calls=[], updates=[];
  let time=0;
  function run(){
    return pollVisibleChatJob(id,{signal:owner.signal,now:()=>time,onUpdate:job=>updates.push(job.answer),
      fetcher:async (url,options)=>{
        assert.equal(url,'/api/chat/jobs/'+id);
        assert.equal(options.method,undefined);
        calls.push(url);
        if(calls.length===1)return new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(Error('aborted'))));
        return Response.json({status:'completed',answer:'الجواب'});
      }});
  }
  function visibility(hidden){
    document.hidden=hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  }
  return {run,calls,updates,visibility,owner,event:name=>window.dispatchEvent(new Event(name)),advance:()=>time+=600000};
}
test('ten minutes frozen and overlapping Safari wake events resume exactly one GET',async()=>{
  const f=fixture(),result=f.run();
  f.visibility(true);f.event('pagehide');f.advance();await tick();
  assert.equal(f.calls.length,1);
  f.event('pageshow');f.visibility(false);f.event('online');f.event('pageshow');
  assert.equal(await result,'completed');assert.equal(f.calls.length,2);
  assert.deepEqual(f.updates,['الجواب']);
  f.event('pageshow');await tick();assert.equal(f.calls.length,2);
});
test('offline return waits for connectivity; rapid wake events do not race',async()=>{
  const f=fixture(),result=f.run();
  f.event('offline');f.visibility(true);f.visibility(false);await tick();
  assert.equal(f.calls.length,1);
  f.event('online');f.event('online');
  assert.equal(await result,'completed');assert.equal(f.calls.length,2);
});
test('stop or account change while hidden prevents further reads',async()=>{
  const f=fixture(),result=f.run();
  f.visibility(true);await tick();f.owner.abort();
  assert.equal(await result,'aborted');f.visibility(false);await tick();
  assert.equal(f.calls.length,1);assert.deepEqual(f.updates,[]);
});
test('rapid pagehide and pageshow before abort settles still recover',async()=>{
  const f=fixture(),result=f.run();f.event('pagehide');f.event('pageshow');
  assert.equal(await result,'completed');assert.equal(f.calls.length,2);
});
