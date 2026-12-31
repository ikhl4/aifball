const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const load=require('./helpers/load-ts.cjs')();
const {pendingChatJob}=load('lib/pending-chat-job.ts');
const source=fs.readFileSync('app/page.tsx','utf8');
const handler=source.slice(source.indexOf('  const leaveChat ='),source.indexOf('  const startNewChat ='))+source.slice(source.indexOf('  const openSession ='),source.indexOf('\n  return (',source.indexOf('  const openSession =')));
function fixture({pending,active=false,owner='owner'}={}) {
 const controller=new AbortController(),latest={id:'session',conversationId:'conversation',messages:[{role:'assistant',content:'latest response'}]};
 const result={},calls=[];
 const context={streams:{current:new Map()},AbortController,pendingChatJob,user:{id:owner},DURABLE_JOB_KEY:'pending',localStorage:{getItem:()=>JSON.stringify(pending)},
  sessionsRef:{current:[latest]},activeRequest:{current:active?controller:null},activeRequestSession:{current:active?'session':null},durableJobRef:{current:null},
  pollDurableJob:async(...args)=>{calls.push(args);},
  ...Object.fromEntries(['CurrentSessionId','ConversationId','Messages','SidebarOpen','Loading'].map(k=>['set'+k,v=>{result[k]=v;}]))};
 vm.runInNewContext(ts.transpileModule(handler+'\nthis.leaveChat=leaveChat;this.openSession=openSession;', {compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText,context);
 return {context,result,calls,controller,open:context.openSession};
}
const pending={jobId:'12345678-1234-1234-1234-123456789abc',sessionId:'session',ownerId:'owner'};
test('opening active history preserves the running request and the latest streamed answer',()=>{
 const f=fixture({active:true,pending});f.open({id:'session',messages:[{content:'stale'}]});
 assert.equal(f.controller.signal.aborted,false);assert.equal(f.result.Messages[0].content,'latest response');assert.equal(f.calls.length,0);
});
test('reopening an interrupted history entry resumes only its existing owned job',async()=>{
 const f=fixture({pending});f.open({id:'session',messages:[]});
 assert.equal(f.result.Loading,true);assert.equal(f.calls.length,1);assert.equal(f.calls[0][0],pending.jobId);assert.equal(f.calls[0][2],'owner');
 await Promise.resolve();
});
test('history never resumes another account’s job or an unrelated conversation',()=>{
 for(const options of [{pending,owner:'other'},{pending:{...pending,sessionId:'other'}}]) {
  const f=fixture(options);f.open({id:'session',messages:[]});assert.equal(f.calls.length,0);
 }
});


test('guest stream remains attached to its original session until reopened',()=>{
 const f=fixture({active:true});
 const ctx=f.context;
 ctx.user=null;
 const saved=ctx.sessionsRef.current[0];
 saved.messages[0].streamOwner=null;
 ctx.streams.current.set('session',{controller:f.controller,owner:null,checkpoint:()=>{saved.messages[0].content='partial';}});
 ctx.leaveChat();
 assert.equal(f.controller.signal.aborted,false);
 assert.equal(ctx.activeRequest.current,null);
 f.open(saved);
 assert.equal(ctx.activeRequest.current,f.controller);
 assert.equal(f.result.Loading,true);
 assert.equal(f.result.Messages[0].content,'partial');
 assert.equal(f.calls.length,0);
});
