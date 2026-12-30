const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
const local=load();
const {parseNews,mergeNews}=local('lib/world-news-feed');
const {newsMatches,readBookmarks,dayMs,safeNewsUrl,newsSources}=local('lib/football-news');
const now=Date.parse('2026-12-30T10:00:00Z');
const wrap=items=>'<rss version="2.0"><channel>'+items.join('')+'</channel></rss>';
function story({title='تفاصيل انتقال لاعب الهلال السعودي إلى برشلونة',age=30000,link='https://arriyadiyah.com/8',img='https://arriyadiyah.com/photo.jpg',extra='',date}={}){
  return '<item><title><![CDATA['+title+']]></title><link>'+link+'</link><pubDate>'+
    (date??new Date(now-age).toUTCString())+'</pubDate><main_image>'+img+'</main_image>'+extra+'</item>';
}
const parse=(rows,source='riyadh')=>parseNews(wrap(rows),source,now);

test('direct Arabic headlines preserve source and image, remove the publisher suffix and match multiple topics',()=>{
  const [r]=parse([story({title:'تَفاصيل انتقال لاعب الهلال السعودي إلى برشلونة 2026 - الرياضية'})]);
  assert.equal(r.author,'الرياضية');
  assert.equal(r.text,'تَفاصيل انتقال لاعب الهلال السعودي إلى برشلونة 2026');
  assert.equal(r.images[0],'https://arriyadiyah.com/photo.jpg');
  assert.equal(r.classification,'unverified_report');
  for(const t of ['السعودية','أوروبا','الانتقالات'])assert.ok(newsMatches(r,'الهلال برشلونه',t));
  assert.equal(newsMatches(r,'٢٠٢٦ الرياضية','الكل'),true);
  assert.equal(newsMatches(r,'الهلال','المنتخبات'),false);
  assert.equal(newsMatches(r,'مانشستر','الكل'),false);
});
test('Saudi feeds with CDATA, taxonomies and embedded images do not inject markup or tracking pixels',()=>{
  const [record]=parse([story({title:'عقد جديد &amp; خطوة &#x0661; لحارس المرمى',img:'',link:'https://hihi2.com/soccer/2026/abc',
    extra:'<category><![CDATA[أخبار الانتقالات]]></category><category>ريال مدريد</category><content:encoded><![CDATA[<img width="800" src="https://sc1.hihi2.com/wp-content/image.jpg" />]]></content:encoded>'})],'europe');
  assert.match(record.text,/عقد جديد & خطوة ١/);
  assert.ok(record.topics.includes('الانتقالات') && record.topics.includes('أوروبا'));
  assert.equal(record.images[0],'https://sc1.hihi2.com/wp-content/image.jpg');
  const [untrusted]=parse([story({img:'https://tracker.invalid/x.jpg'})]);
  assert.equal(untrusted.images.length,0);
  for(const link of ['http://arriyadiyah.com/8','javascript:alert(1)','https://arriyadiyah.com.evil.test/8','https://evil@arriyadiyah.com/id','https://arriyadiyah.com:444/8']){
    assert.equal(parse([story({link})]).length,0);
    assert.equal(safeNewsUrl(link,[newsSources.riyadh.host]),undefined);
  }
});
test('only recent dated football reports in Arabic; reject fixture spam, bad links, unrelated results and non-Arabic Google publishers',()=>{
  assert.equal(parse([story({date:''}),story({date:'bad'}),story({age:dayMs+1000}),story({age:-360000}),
    story({title:'مباراة الهلال في كرة السلة وتحدي الكأس'}),story({title:'السينما السعودية في عام 2026'}),
    story({title:'بث مباشر مباراة الهلال السعودي'}),story({title:'Football transfer latest cutoff'})]).length,0);
  const article={link:'https://news.google.com/rss/articles/ABC?oc=5',extra:'<source url="https://publisher.test/">ناشر عربي</source>'};
  const [a]=parse([story({...article,title:'المنتخب السعودي يستعد لكأس العالم - ناشر عربي'}),
    story({...article,extra:'<source>懂球帝</source>'}),story({...article,link:'https://news.google.com/search'})],'search');
  assert.equal(a.text,'المنتخب السعودي يستعد لكأس العالم');
  assert.ok(a.topics.includes('المنتخبات'));
  assert.equal(a.images.length,0);
  assert.equal(parse([story({age:dayMs})]).length,1);
});
test('merge before pagination: newest first, no duplicate headline, URL or stale headlines',()=>{
  const merged=mergeNews(parse([story({age:22000}),story({age:5000,link:'https://arriyadiyah.com/2'}),
    story({age:3000,link:'https://arriyadiyah.com/3',title:'الهلال السعودي يعود إلى التدريبات'}),
    story({age:8000,link:'https://arriyadiyah.com/3',title:'الهلال السعودي يبدأ المعسكر'})]),now);
  assert.equal(merged.length,2);
  assert.equal(merged[0].url,'https://arriyadiyah.com/3');
  assert.equal(mergeNews(merged,now+dayMs).length,0);
});
test('bookmarks recover safely even after a story drops out of the 24-hour feed',()=>{
  const [s]=parse([story()]);
  assert.equal(readBookmarks('broken').length,0);
  assert.equal(readBookmarks(JSON.stringify([null,{...s,url:'javascript:alert(1)'},s])).length,1);
  const old={...s,publishedAt:'2024-07-08T10:00:00Z',images:['https://bad.test/a']};
  const restored=readBookmarks(JSON.stringify([old]));
  assert.equal(restored[0].id,s.id);
  assert.equal(restored[0].images.length,0);
});
test('world route retains good sources on failure, reports total outage and rejects invalid categories',async()=>{
  let calls=0,offline=false;
  const {GET}=load({'next/server':{NextResponse:{json:(v,o)=>Response.json(v,o)}}},{fetch:async url=>{
    calls++;
    if(offline || !url.includes(newsSources.riyadh.host))throw new Error('unavailable');
    return new Response(wrap([story({date:new Date(Date.now()-9000).toUTCString()})]));
  }})('app/api/football-news/route');
  const get=category=>GET({nextUrl:new URL('https://test.invalid/api/football-news?category='+category)});
  assert.equal((await get('invalid')).status,400);assert.equal(calls,0);
  const good=await (await get('world')).json();
  assert.equal(good.status,'partial');assert.equal(good.posts.length,1);
  assert.equal(good.windowHours,24);
  offline=true;
  const bad=await (await get('world')).json();
  assert.equal(bad.status,'upstream_unavailable');assert.equal(bad.posts.length,0);
});

test('story photos from media RSS, enclosures and lazy images use the publisher allowlist',()=>{
  const src='https://arriyadiyah.com/media/action.webp';
  for(const extra of [
    '<media:thumbnail url="'+src+'"/>',
    '<media:content medium="image" url="'+src+'"/>',
    '<enclosure url="'+src+'" type="image/webp"/>',
    '<img width="1" src="https://arriyadiyah.com/pixel"><img data-src="'+src+'">'
  ])assert.equal(parse([story({img:'https://example.org/ad',extra})])[0].images[0],src);
  assert.equal(parse([story({img:'',extra:'<enclosure type="video/mp4" url="https://arriyadiyah.com/media/a.mp4"/>'})])[0].images.length,0);
});
