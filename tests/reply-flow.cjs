const {test} = require('node:test');
const assert = require('node:assert/strict');
const load = require('./helpers/load-ts.cjs');
const mod = load();
const {nextProseFrame, replyPhase, waitLabel} = mod('lib/reply-flow');
const {createChatAnswer, consumeChatStream, parseSSEFrame} = mod('lib/chat-stream');
const {bilingualStream} = mod('lib/club-search');
const end = {event:'message_end', conversation_id:'same'};
const msg = answer => ({event:'message',answer,conversation_id:'same'});
const packet = e => new TextEncoder().encode('data: '+JSON.stringify(e)+'\n\n');
const wire = events => new ReadableStream({start(c){for(const e of events)c.enqueue(packet(e));c.close()}});
const consume = async stream => {
  const a = createChatAnswer(), events = [];
  let value = '';
  await consumeChatStream(stream, e=>{events.push(e);value=a.apply(e)??value});
  return {events,value};
};

test('bursts advance monotonically without losing Arabic diacritics, whitespace or emoji',()=>{
  for(const full of ['هَذِهِ تمريرةٌ حاسمة ⚽️ تعني أن اللاعب مرّر الكرة لزميله ليسجل مباشرة.\n\nثم نكمل الشرح.', 'A short answer first. Then the reasoning, followed by an example.']){
    let seen='', frames=0;
    while(seen!==full){
      const step=nextProseFrame(seen,full);
      assert.ok(step.startsWith(seen)&&step.length>seen.length&&full.startsWith(step));
      assert.ok(step===full||/\s$/u.test(step));
      seen=step;
      assert.ok(++frames<15);
    }
    assert.ok(frames>1);
    assert.equal(nextProseFrame('',full,true),full);
    assert.equal(nextProseFrame('old text',full),full);
  }
});
test('short deltas and verified widgets, links, tables or corrections are not artificially delayed',()=>{
  for(const p of ['كرة القدم','<aifball-match-report match="one versus two" />','| الاسم | النقاط |\n| --- | --- |','[المصدر](https://example.org/official/1)','**حصيلة الجولة الأولى**']){
    assert.equal(nextProseFrame('',p),p);
  }
  assert.equal(nextProseFrame('رد قديم','تصحيح'),'تصحيح');
});
test('progress comes only from real events, never model reasoning or inputs',async()=>{
  const row={event:'agent_thought',tool:'ddgo_search',thought:'PRIVATE',observation:'SECRET',tool_input:'HIDDEN'};
  assert.equal(replyPhase(row),'search');
  assert.equal(replyPhase({...row,tool:'Web Scraper'}),'read');
  assert.equal(replyPhase({event:'ping'}),undefined);
  assert.equal(replyPhase({...row,tool:'other'}),undefined);
  assert.equal(replyPhase({event:'message',answer:'webscraper'}),undefined);
  assert.match(waitLabel('search',false),/المصادر/);
  assert.match(waitLabel('read',true),/source/);
  const next='رد متحقق بعد الاستعلام البديل.';
  const r=await consume(bilingualStream(wire([row,msg('AIFBALL_AR_SOURCE_MISS'),end]),new AbortController().signal,
    async()=>new Response(wire([msg(next),end])),'failed',true));
  assert.equal(r.value,next);
  assert.equal(r.events.map(replyPhase).filter(Boolean).join(','),'search,alternate');
  assert.doesNotMatch(JSON.stringify(r.events),/PRIVATE|SECRET|HIDDEN|SOURCE_MISS/);
});
test('first small piece and subsequent deltas arrive before completion, without surfacing split lookup controls',async()=>{
  let src;
  const reader=bilingualStream(new ReadableStream({start(c){src=c}}),new AbortController().signal,
    async()=>{throw Error('unexpected retry')},'failed',true).getReader();
  const take=async()=>parseSSEFrame(new TextDecoder().decode((await reader.read()).value));
  src.enqueue(packet(msg('هنا الجواب ')));
  assert.equal((await take()).answer,'هنا الجواب ');
  src.enqueue(packet(msg('المباشر ')));
  assert.equal((await take()).answer,'المباشر ');
  src.enqueue(packet({event:'message_replace',answer:'تصحيح'}));
  assert.equal((await take()).event,'message_replace');
  src.enqueue(packet(end));src.close();
  assert.equal((await take()).answer,'تصحيح');
  assert.equal((await take()).event,'message_end');
  assert.equal((await reader.read()).done,true);
  const output=await consume(bilingualStream(wire([msg('AIFBALL_AR'),msg('_SOURCE_MISS'),end]),new AbortController().signal,async()=>new Response(wire([msg('OK'),end])),'failed',true));
  assert.doesNotMatch(JSON.stringify(output.events),/AIFBALL_AR|SOURCE_MISS/);
});
test('an English user starts in English, switches once to Arabic only on missing evidence, and still gets English',async()=>{
  const queries=[];
  const {POST}=load({'next/server':{NextResponse:{json:(v,o)=>Response.json(v,o)}}},
    {process:{env:{DIFY_API_KEY:'test'}},fetch:async(url,opts)=>{
      queries.push(JSON.parse(opts.body).query);
      return new Response(wire([msg(queries.length===1?'AIFBALL_AR_SOURCE_MISS':'The confirmed answer in English.'),end]));
    }})('app/api/chat/route.ts');
  const res=await POST(new Request('https://local.invalid/api/chat',{method:'POST',body:JSON.stringify({query:'What are the latest Hull City team statistics?',language:'ar'})}));
  const r=await consume(res.body);
  assert.equal(queries.length,2);
  assert.match(queries[0],/search in English first/);
  assert.match(queries[1],/ابحث الآن بالعربية/);
  assert.match(queries[1],/Reply in English/);
  assert.equal(r.value,'The confirmed answer in English.');
});

test('a bold lead is visible before the rest of a paragraph without opening broken formatting',()=>{
  const answer='**الجواب القصير** ثم نوضح الفارق بمثال صغير ونكمل بقية التفاصيل التي طلبها السائل.';
  const first=nextProseFrame('',answer);
  assert.ok(first.startsWith('**الجواب القصير**')&&first.length<answer.length);
  assert.ok(answer.startsWith(first));
});
