import test from 'node:test';
import assert from 'node:assert/strict';
import {checks,probe} from '../scripts/availability.mjs';
const check = name => checks.find(row=>row[0]===name);
test('healthy quiet days are valid, partial boards are distinguished',async()=>{
  for (const partial of [true,false]){
    const r=await probe(check('fixtures'),async()=>Response.json({events:[],partial}),0);
    assert.equal(r.status,partial?'partial':'ok');
  }
});
test('reject HTTP 200 failed sources, broken chat streams and incorrect leagues',async()=>{
  for (const [key,payload] of [
    ['news',{posts:[],status:'upstream_unavailable'}],
    ['standings',{league:'eng.1',rows:[{},{}]}],
    ['fantasy-ksa',{league:'eng',players:[{}]}],
    ['fixtures',{error:'down'}],['home','maintenance'],
    ['chat','data: {"event":"message","answer":"1927"}\n\n']
  ]){
    const r=await probe(check(key),async()=>Response.json(payload),0);
    assert.equal(r.status,'invalid',key);
    assert.equal(r.attempt,2);
  }
});
test('retry transient failures once, never retry throttling or expose content',async()=>{
  let n=0;
  const r=await probe(check('news'),async()=>++n===1?new Response('private',{status:502}):Response.json({status:'ok',posts:[]}),0);
  assert.equal(r.attempt,2);
  assert.equal(r.status,'ok');
  const limit=await probe(check('home'),async()=>new Response('private',{status:429}),0);
  assert.equal(limit.attempt,1);
  assert.equal(limit.status,'http-429');
  assert.ok(!JSON.stringify(limit).includes('private'));
  const down=await probe(check('home'),async()=>{throw Error('private')},0);
  assert.equal(down.status,'network');
  assert.equal(down.attempt,2);
  assert.ok(!JSON.stringify(down).includes('private'));
});
test('only the fixed factual canary uses POST and a complete answer must arrive',async()=>{
  assert.equal(checks.filter(c=>c[3]?.method==='POST').length,1);
  const r=await probe(check('chat'),async()=>new Response('data: {"event":"message","answer":"1927"}\n\ndata: {"event":"message_end"}\n\n'),0);
  assert.equal(r.status,'ok');
});
