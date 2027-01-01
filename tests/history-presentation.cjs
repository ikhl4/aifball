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
