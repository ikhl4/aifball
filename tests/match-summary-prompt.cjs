const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ts=require('typescript');
function load(file){const path=require('node:path');const m={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:m.exports,module:m,URL,process,require: name=>name.startsWith('.')?load(path.resolve(path.dirname(file),name+'.ts')):require(name)});return m.exports;}
const prompt=load('lib/match-summary-prompt.ts');
const daily=load('lib/daily-match-highlights.ts');
const presentation=load('lib/summary-presentation.ts');
const competitions=load('lib/competitions.ts');
test('detects match summary requests and daily highlights without catching ordinary stats',()=>{
 assert.equal(prompt.isMatchSummaryRequest('أعطني ملخص مباراة الهلال والنصر'),true);
 assert.equal(prompt.isMatchSummaryRequest('show me match highlights'),true);
 assert.equal(prompt.isMatchSummaryRequest('إحصائيات الهلال والنصر'),false);
 assert.equal(prompt.isTodayHighlightsRequest('ملخصات مباريات اليوم'),true);
 assert.equal(prompt.isTodayHighlightsRequest('ملخص آخر مباراة'),false);
});
test('daily requests play video before its recap; a specific match recaps before its video',()=>{
 assert.equal(presentation.summaryPresentationMode('ملخصات مباريات الأمس'),'date');
 assert.equal(presentation.summaryPresentationMode('ملخصات اليوم'),'date');
 assert.equal(presentation.summaryPresentationMode('ملخصات مباريات الأمس'),'date');
 assert.equal(presentation.summaryPresentationMode('ملخص مباريات الامس'),'date');
 assert.equal(presentation.summaryPresentationMode('ملخص مباراة الهلال والنصر'),'single');
 assert.equal(presentation.summaryPresentationMode('إحصائيات الهلال والنصر'),'none');
 assert.equal(presentation.youtubeVideoId('https://youtu.be/abcdefghijk'),'abcdefghijk');
 assert.equal(presentation.youtubeVideoId('https://www.youtube.com/watch?v=abcdefghijk'),'abcdefghijk');
 assert.equal(presentation.youtubeVideoId('https://example.com/watch?v=abcdefghijk'),null);
 for(const value of ['order="video-first"','order="video-last"','video_url']) assert.ok(prompt.MATCH_SUMMARY_RULES.includes(value),value);
});
test('summary instructions prioritize latest finished match and all verified daily videos from the selected channels',()=>{
 for(const value of ['أحدث مباراة مكتملة','لا تختلق البيانات','DuckDuckGo Search','لا تعرض إلا فيديو من قناة رسمية','معرّف القناة','لا تدّعِ البحث','video_url','video_title','video_channel','video_source_url','aifball-summary','order="video-first"','order="video-last"']) assert.ok(prompt.MATCH_SUMMARY_RULES.includes(value),value);
 for(const channel of prompt.YOUTUBE_CHANNEL_SOURCES)assert.ok(prompt.MATCH_SUMMARY_RULES.includes(channel),channel);
 // A fixed sample video must never become the fallback for an unrelated match.
 assert.doesNotMatch(prompt.MATCH_SUMMARY_RULES,/youtu\.be\/[\w-]{11}/);

});
test('Jawwy U21 is recognized and standings requests stay on official search rather than ESPN widgets',()=>{
 assert.equal(prompt.isJawwyLeagueRequest('جدول دوري جوي للنخبة تحت 21'),true);
 assert.equal(prompt.isJawwyLeagueRequest('Jawwy Elite League U21 results'),true);
 assert.equal(competitions.COMPETITIONS['ksa.jawwy.u21'].searchOnly,true);
 assert.equal(competitions.resolveStandingsRequest('جدول دوري جوي للنخبة تحت 21 2026-2027').league,'ksa.jawwy.u21');
});

test('daily recap path catches today/yesterday lists but leaves a named match to Dify',()=>{
 assert.equal(daily.isDailyHighlightsRequest('ملخصات مباريات الأمس'),true);
 assert.equal(daily.isDailyHighlightsRequest('ملخصات مباريات اليوم'),true);
 assert.equal(daily.isDailyHighlightsRequest('ملخص مباراة الهلال والنصر'),false);
 assert.equal(daily.isDailyHighlightsRequest('ملخص مباراة اليوم'),false);
 assert.equal(daily.isDailyHighlightsRequest('إحصائيات مباريات الأمس'),false);
});
