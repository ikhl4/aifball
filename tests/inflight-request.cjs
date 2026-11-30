const {test}=require('node:test'),assert=require('node:assert/strict');
const {createInflightRequests}=require('./helpers/load-ts.cjs')()('lib/inflight-request.ts');
test('concurrent matching requests share work, later requests refresh',async()=>{const share=createInflightRequests();let count=0;const load=async()=>++count;assert.deepEqual(await Promise.all([share('ksa.1',load),share('ksa.1',load),share('eng.1',load)]),[1,1,2]);assert.equal(await share('ksa.1',load),3);});
test('failed requests are not retained',async()=>{const share=createInflightRequests();await assert.rejects(share('x',async()=>{throw Error('upstream');}));assert.equal(await share('x',async()=>42),42);});
