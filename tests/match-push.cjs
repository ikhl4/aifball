const assert = require('node:assert/strict');
const {test} = require('node:test');
const ts=require('typescript');
const source=require('fs').readFileSync('app/api/match-push/route.ts','utf8');
const code=ts.transpile(source,{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022});
const origin='https://aifball.com';
async function run(action, upstream, from=origin){
  const api={};
  const mock=async(url,opts)=>{
    assert.equal(url,'https://example.org/match-push/device');
    assert.equal(opts.headers.Authorization,'Bearer test-token');
    assert.equal(JSON.parse(opts.body).action,action);
    return Response.json(upstream);
  };
  new Function('exports','fetch','process',code)(api,mock,{env:{AIFBALL_RENDER_API_URL:'https://example.org',CHAT_JOBS_TOKEN:'test-token'}});
  return api.POST(new Request(origin+'/api/match-push',{method:'POST',headers:{origin:from,'content-type':'application/json'},body:JSON.stringify({action})}));
}
for(const action of ['save','remove'])test(action,async()=>{
  assert.deepEqual(await (await run(action,{ok:true,extra:1})).json(),{ok:true});
});
test('inactive device',async()=>assert.deepEqual(await (await run('status',{active:false})).json(),{active:false}));
test('malformed service reply',async()=>assert.equal((await run('save',{})).status,503));
test('cross origin',async()=>assert.equal((await run('remove',{ok:true},'https://example.org')).status,403));
test('invalid action',async()=>assert.equal((await run('other',{})).status,400));
test('key',async()=>assert.equal((await run('key',{key:'B'.repeat(87)})).status,200));
