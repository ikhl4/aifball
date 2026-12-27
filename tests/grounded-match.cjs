const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
function load(file){const m={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:m.exports,module:m,require:n=>load(path.resolve(path.dirname(file),n)+'.ts'),Date,process:{env:{}},fetch:async()=>({ok:true,json:async()=>fixture()}),URL,AbortController,setTimeout,clearTimeout,ReadableStream,TextEncoder,TextDecoder});return m.exports;}
const api=load('lib/grounded-match-answer.ts');
function fixture(date='2025-10-26T15:00:00Z'){return {header:{id:'123',league:{slug:'esp.1'},competitions:[{id:'123',date,status:{type:{state:'post'}},competitors:[{homeAway:'home',team:{id:'1',displayName:'Real Madrid'},score:'0'},{homeAway:'away',team:{id:'2',displayName:'Barcelona'},score:'1'}]}]},boxscore:{teams:[{team:{id:'1'},statistics:[{name:'totalPasses',displayValue:'0'}]}]},rosters:[]};}
const tag='<aifball-match-report match="A B" event="123" league="esp.1" />';
test('model-generated numbers are replaced with exact source prose before visual tag',async()=>{const text=await api.groundedMatchAnswer('تمريرات 999\n'+tag,'إحصائيات مباراة',undefined,async()=>({ok:true,json:async()=>fixture()}));assert.ok(!text.includes('999'));assert.ok(text.includes('إجمالي التمريرات: ريال مدريد 0، مقابل برشلونة غير متاح'));assert.ok(text.indexOf('إحصائيات المباراة')<text.indexOf('<aifball-match-report'));});
test('unconfirmed player participation is removed rather than inherited from the model',async()=>{const text=await api.groundedMatchAnswer('شارك اللاعب بكل تأكيد '+tag.replace(' />',' player_name="Unknown" />'),'وفلان؟',undefined,async()=>({ok:true,json:async()=>fixture()}));assert.ok(!text.includes('شارك اللاعب بكل تأكيد'));assert.ok(text.includes('لن أنسب له مشاركة'));assert.ok(!text.includes('player_name='));});
test('future event, wrong event identity and source failure never emit a report',async()=>{for(const f of [async()=>({ok:true,json:async()=>fixture('2099-01-01T00:00:00Z')}),async()=>({ok:false}),async()=>({ok:true,json:async()=>({...fixture(),header:{id:'444'}})})])assert.ok(!(await api.groundedMatchAnswer(tag,'إحصائيات',undefined,f)).includes('<aifball-match-report'));});
test('SSE keeps message/conversation identity and emits verified text before message_end, including split UTF8 frames',async()=>{const events=[{event:'message',conversation_id:'c',message_id:'m',answer:'أرقام خاطئة 999 '+tag},{event:'message_end',conversation_id:'c',message_id:'m'}];const b=new TextEncoder().encode(events.map(e=>'data: '+JSON.stringify(e)+'\n\n').join(''));const upstream=new ReadableStream({start(c){for(let i=0;i<b.length;i+=7)c.enqueue(b.slice(i,i+7));c.close();}});const reader=api.groundedMatchStream(upstream,'إحصائيات').getReader();let text='';while(true){const r=await reader.read();if(r.done)break;text+=new TextDecoder().decode(r.value);}const result=text.trim().split('\n\n').map(s=>JSON.parse(s.slice(6)));assert.equal(result[0].message_id,'m');assert.equal(result[0].conversation_id,'c');assert.ok(!result[0].answer.includes('999'));assert.equal(result[1].event,'message_end');});

test('chat report respects a requested Riyadh date and admits explicit live analysis',async()=>{
 const f=fixture('2025-10-26T22:30:00Z');
 const fetcher=async()=>({ok:true,json:async()=>f});
 assert.match(await api.groundedMatchAnswer(tag,'إحصائيات مباراة 2025-10-27',undefined,fetcher),/<aifball-match-report/);
 assert.doesNotMatch(await api.groundedMatchAnswer(tag,'إحصائيات مباراة 2025-10-26',undefined,fetcher),/<aifball-match-report/);
 f.header.competitions[0].status.type.state='in';
 assert.match(await api.groundedMatchAnswer(tag,'حلل المباراة مباشر',undefined,fetcher),/إحصائيات مؤقتة/);
 assert.doesNotMatch(await api.groundedMatchAnswer(tag,'إحصائيات آخر مباراة',undefined,fetcher),/<aifball-match-report/);
});

const {matchCardDisplay}=load('lib/match-card-display.ts');
test('verified statistics render one card with the original answer as a load-error fallback',async()=>{
 const answer=await api.groundedMatchAnswer(tag,'إحصائيات مباراة',undefined,async()=>({ok:true,json:async()=>fixture()}));
 const result=matchCardDisplay(answer);
 assert.ok(result);
 assert.ok(result.tag.includes('event="123" league="esp.1"'));
 assert.ok(!result.tag.includes('إحصائيات المباراة من المصدر'));
 assert.equal(result.fallback+'\n\n'+result.tag,answer);
 assert.equal(matchCardDisplay(answer.replace(/\n/g,"\r\n"))?.tag,result.tag);
});
test('plain text, player reports, partial tags and separate analysis are never discarded',async()=>{
 const get=async(t)=>api.groundedMatchAnswer(t,'إحصائيات مباراة',undefined,async()=>({ok:true,json:async()=>fixture()}));
 const answer=await get(tag);
 for(const text of [answer.slice(0,-1),answer.split('<aifball-')[0],answer+'\nتحليل إضافي',tag,await get(tag.replace(' />',' player_name="Unknown" />')),answer+'\n'+tag])
   assert.equal(matchCardDisplay(text),undefined);
});
