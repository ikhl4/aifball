const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const cache=new Map();
function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,{module:m,exports:m.exports,require:n=>n.startsWith('.')?load(path.resolve(path.dirname(file),n+'.ts')):require(n),URL,process,fetch,AbortController,setTimeout,clearTimeout});return m.exports;}
const api=load('lib/football-history.ts');
const id='abcdefghijk',title='History of Football — Documentary',channel='FIFA';
const tag=kind=>`<aifball-documentary${kind==='offer'?'-offer':''} title="${title}" channel="${channel}" url="https://www.youtube.com/watch?v=${id}" />`;
const metadata=()=>`var ytInitialPlayerResponse = ${JSON.stringify({videoDetails:{videoId:id,title,author:channel,channelId:'UC'+'a'.repeat(22)},playabilityStatus:{status:'OK',playableInEmbed:false},microformat:{playerMicroformatRenderer:{ownerChannelName:channel}}})};</script>`;
test('history and documentary follow-ups do not hijack match summaries or new topics',()=>{
 assert.equal(api.historyMode('من اخترع كرة القدم؟'),'story');
 assert.equal(api.historyMode('متى تأسس الاتحاد؟'),'story');
 assert.equal(api.historyMode('من مؤسس كرة القدم؟'),'story');
 assert.equal(api.historyMode('من أسس نادي الاتحاد؟'),'story');
 assert.equal(api.historyMode('ملخص تاريخ كرة القدم'),'story');
 assert.equal(api.historyMode('متى تاريخ المباراة القادمة؟'),'none');
 assert.equal(api.historyMode('ملخص مباراة فياريال وباريس'),'none');
 assert.equal(api.historyMode('اجلبه','يتوفر وثائقي عن نشأة كرة القدم إذا رغبت'),'documentary');
 assert.equal(api.historyMode('نعم','يتوفر وثائقي عن نشأة كرة القدم إذا رغبت'),'documentary');
 assert.equal(api.historyMode('ابي ملخص مباراة باريس','يتوفر وثائقي إذا رغبت'),'none');
 assert.equal(api.historyMode('اجلبه'),'none');
});
test('a verified documentary follows the first story without a second prompt',async()=>{
 const result=await api.presentHistoryAnswer('قصة مختصرة.\n'+tag('offer'),'story',undefined,async()=>new Response(metadata()));
 assert.match(result,/قصة مختصرة/);assert.match(result,/قصة مختصرة\.\s+<aifball-documentary .*verified="true"/);
 assert.doesNotMatch(result,/إذا رغبت|iframe/);
});
test('explicit request gets a verified documentary, with a watch link when embedding is disabled',async()=>{
 const result=await api.presentHistoryAnswer(tag('video'),'documentary',undefined,async()=>new Response(metadata()));
 assert.match(result,/verified="true"/);assert.match(result,/embed="false"/);assert.match(result,/watch\?v=abcdefghijk/);
});
test('lookup failures and wrong publishers never create an availability claim or unverified video',async()=>{
 for(const body of ['',metadata().replace('"videoId":"abcdefghijk"','"videoId":"wrongvideo1"'),metadata().replaceAll('"FIFA"','"Fake FIFA"')]){
  const result=await api.presentHistoryAnswer('قصة مختصرة.\nيتوفر وثائقي جاهز.\n'+tag('offer'),'story',undefined,async()=>new Response(body));
  assert.equal(result.trim(),'قصة مختصرة.');
 }
});
test('unsolicited raw YouTube links are removed from historical answers',async()=>{
 const result=await api.presentHistoryAnswer('قصة مختصرة.\n[وثائقي](https://www.youtube.com/watch?v=abcdefghijk)','story');
 assert.doesNotMatch(result,/youtu|iframe/);
});
test('match recap renders ordinary prose and bullets before video without a score card',()=>{
 const Card=require('./helpers/load-ts.cjs')()('app/components/MatchHighlightCard.tsx').default;
 const html=renderToStaticMarkup(React.createElement(Card,{attrs:{home:'فياريال',away:'باريس سان جيرمان',home_score:'0',away_score:'6',summary:'قصة المواجهة',goals:'جواو نيفيز|9',video_status:'found',video_url:'https://www.youtube.com/watch?v=abcdefghijk',video_embed:'false'}}));
 assert.ok(html.indexOf('قصة المواجهة')<html.indexOf('ملخص المباراة بالفيديو'));
 assert.match(html,/<ul/);assert.match(html,/جواو نيفيز/);assert.doesNotMatch(html,/grid-cols-\[1fr_auto_1fr\]|bg-\[#101820\]/);
});

test('daily highlights put the verified video first while unverified URLs never render media',()=>{
 const Card=require('./helpers/load-ts.cjs')()('app/components/MatchHighlightCard.tsx').default;
 const attrs={home:'فريق أول',away:'فريق ثان',summary:'تفاصيل مكتوبة',order:'video-first',video_status:'found',video_url:'https://www.youtube.com/watch?v=abcdefghijk'};
 const html=renderToStaticMarkup(React.createElement(Card,{attrs}));
 assert.ok(html.indexOf('ملخص المباراة بالفيديو')<html.indexOf('تفاصيل مكتوبة'));
 assert.equal((html.match(/aria-label="تشغيل الفيديو داخل المحادثة"/g)||[]).length,1);
 const missing=renderToStaticMarkup(React.createElement(Card,{attrs:{...attrs,video_status:'unavailable'}}));
 assert.match(missing,/تفاصيل مكتوبة/);assert.doesNotMatch(missing,/i.ytimg.com|youtube.com|<iframe/);
});

test('story lookup prefers Arabic, then English, and only renders a matching publisher',async()=>{
 const local=require('./helpers/load-ts.cjs')()('lib/football-history');
 for(const q of ['وش صار بديسمبر ١٩٩٥؟','عطني قصص عن كرة القدم','احك لي قصة معجزة إسطنبول']) assert.equal(local.historyMode(q),'story');
 const ar='قانون بوسمان',en='Bosman ruling',body='قصة قانون بوسمان عام 1995.';
 const input=body+'\n<aifball-story-topic ar="'+ar+'" en="'+en+'" />';
 const channelId='UC'+'a'.repeat(22);
 for(const lang of ['ar','en','wrong','missing']){
   const calls=[];
   const name=lang==='ar'?'قصة '+ar:en+' documentary';
   const fetcher=async url=>{
     calls.push(url);
     if(url.includes('/results?')){
       const hit={videoRenderer:{videoId:id,title:{simpleText:name},ownerText:{runs:[{text:'FIFA',navigationEndpoint:{browseEndpoint:{browseId:channelId}}}]}}};
       return new Response('var ytInitialData = '+JSON.stringify({contents:lang==='missing'||lang!=='ar'&&url.includes('hl=ar')?[]:[hit]}));
     }
     return new Response(metadata().replace(title,name).replace('"author"','"lengthSeconds":"645","author"').replace('false','true').replace(channelId,lang==='wrong'?'UC'+'b'.repeat(22):channelId));
   };
   const progress=[];
   const result=await local.presentHistoryAnswer(input,'story',undefined,fetcher,x=>progress.push(x));
   assert.deepEqual(progress,[body]);
   assert.match(calls[0],/hl=ar/);
   assert.equal(calls.some(s=>s.includes('hl=en')),lang!=='ar');
   if(lang==='missing'||lang==='wrong') assert.equal(result,body);
   else {
     assert.match(result,/duration="10:45"/);
     assert.equal(result.split('<aifball-documentary ').length,2);
   }
   assert.equal(await local.presentHistoryAnswer(input,'story',undefined,fetcher,undefined,'بدون فيديو'),body);
 }
});
test('story card starts as thumbnail and respects YouTube embedding restrictions',()=>{
 const Card=require('./helpers/load-ts.cjs')()('app/components/DocumentaryVideo.tsx').default;
 const attrs={verified:'true',title,channel,duration:'12:01',url:'https://youtu.be/'+id};
 const html=embed=>renderToStaticMarkup(React.createElement(Card,{attrs:{...attrs,embed}}));
 assert.match(html('true'),/تشغيل الفيديو داخل المحادثة/);
 assert.match(html('true'),/hqdefault.jpg/);
 assert.match(html('true'),/12:01/);
 assert.doesNotMatch(html('false'),/<button|iframe/);
 assert.match(html('false'),/فتح في يوتيوب/);
 attrs.verified='false';assert.equal(html('true'),'');
});

test('automatic documentary follows prose for a bare name, retired player or historical event',async()=>{
 for(const [query,subject,prose] of [
   ['بوبي تشارلتون','بوبي تشارلتون',''],
   ['هيرنان كريسبو','هيرنان كريسبو','<aifball-player name="هيرنان كريسبو" status="retired" />هيرنان كريسبو مهاجم أرجنتيني لعب في إيطاليا ثم اعتزل كرة القدم وتولى التدريب.'],
   ['وش صار في كارثة ميونخ؟','كارثة ميونخ','وقعت كارثة ميونخ سنة 1958 وغيّرت تاريخ مانشستر يونايتد والفريق الذي أعاد بناءه بعد الحادث.'],
   ['نهائي إسطنبول 2005','نهائي إسطنبول 2005','شهد نهائي إسطنبول 2005 عودة ليفربول أمام ميلان بعد التأخر بثلاثة أهداف في الشوط الأول.\n<aifball-story-topic ar="نهائي إسطنبول 2005" en="Istanbul final 2005" />']
 ]){
  const name='وثائقي '+subject,channelId='UC'+'a'.repeat(22);
  const fetch=async(url,init)=>{
   if(!String(url).includes('youtube.com'))return new Response('data: '+JSON.stringify({event:'message',answer:prose})+'\n\ndata: {"event":"message_end"}\n\n');
   if(url.includes('/results?')){
    const hit={videoRenderer:{videoId:id,title:{simpleText:name},ownerText:{runs:[{text:channel,navigationEndpoint:{browseEndpoint:{browseId:channelId}}}]}}};
    return new Response('var ytInitialData = '+JSON.stringify({contents:[hit]}));
   }
   return new Response(metadata().replace(title,name));
  };
  const local=require('./helpers/load-ts.cjs')({'next/server':{NextResponse:Response}},{fetch,TransformStream,process:{env:{DIFY_API_KEY:'test'}}});
  const res=await local('app/api/chat/route').POST(new Request('https://local.invalid/api/chat',{method:'POST',body:JSON.stringify({query,language:'ar'})}));
  assert.equal(res.status,200,query);
  const frames=(await res.text()).trim().split('\n\n').map(f=>JSON.parse(f.slice(6)));
  const parts=frames.filter(f=>f.event==='message').map(f=>f.answer);
  assert.ok(parts[0]?.includes(subject),query);
  assert.equal(parts.length,2,query);
  assert.match(parts[1],/^\s*<aifball-documentary .*verified="true"/,query);
  assert.doesNotMatch(parts.join(''),/story-topic|lookup_pending/);
 }
});
test('skip opt-outs, stats, active cards and unrelated topics',async()=>{
 const plain='بوبي تشارلتون لعب في مانشستر يونايتد وكان من أبرز اللاعبين في تاريخ النادي الإنجليزي.';
 let calls=0;
 for(const [query,body] of [['بوبي تشارلتون بدون فيديو',plain],['كم سجل بوبي تشارلتون',plain],['بوبي تشارلتون','<aifball-player name="لاعب" />'+plain],['لاعب',plain+'<aifball-story-topic ar="لاعب آخر" />']]){
   const result=await api.autoDocumentary(body,query,new AbortController().signal,undefined,undefined,async()=>{calls++;throw Error()});
   assert.doesNotMatch(result,/story-topic|documentary/);
 }
 assert.equal(calls,0);
});
