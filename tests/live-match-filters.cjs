const {test}=require('node:test');
const assert=require('node:assert/strict');
const ts=require('typescript'),fs=require('node:fs'),vm=require('node:vm');
function load(path){const m={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,require:()=>load('lib/football-names-ar.ts')});return m.exports;}
const {filterLiveMatches,matchFilterState,matchesTeamSearch}=load('lib/live-match-filters.ts');
const event=(id,state='pre',name='Al Hilal',special='')=>({id,status:{type:{state,name:special}},competitions:[{competitors:[{homeAway:'home',team:{displayName:name,shortDisplayName:name,abbreviation:'HIL'}},{homeAway:'away',team:{displayName:'Al Nassr',shortDisplayName:'Al Nassr'}}]}]});
test('Arabic, English, diacritics, tatweel and abbreviations find either team',()=>{const e=event('1');for(const q of ['الهلال','الْهِلال','الـهلال','AL HILAL','al-hilal','النصر','HIL'])assert.equal(matchesTeamSearch(e,q),true,q);assert.equal(matchesTeamSearch(e,'Arsenal'),false);assert.equal(matchesTeamSearch({competitions:[]},''),false);});
test('league, team and state intersect; counts are scoped to league and search before state',()=>{const data={'ksa.1':[event('live','in'),event('pre'),event('post','post'),event('delay','pre','Al Hilal','STATUS_POSTPONED')],'eng.1':[event('eng','in','Arsenal')]};const r=filterLiveMatches(data,'ksa.1','الهلال','live');assert.equal(r.total,1);assert.equal(r.visible['ksa.1'][0].id,'live');assert.equal(JSON.stringify(r.counts),JSON.stringify({all:4,live:1,scheduled:1,finished:1}));assert.equal(data['ksa.1'].length,4);assert.equal(filterLiveMatches(data,'eng.1','الهلال','all').total,0);});
test('special and unknown states never masquerade as normal scheduled, live or finished',()=>{for(const state of ['pre','in','post'])for(const name of ['STATUS_POSTPONED','STATUS_CANCELED','STATUS_SUSPENDED','STATUS_DELAYED','STATUS_ABANDONED'])assert.equal(matchFilterState(event('s',state,'Al Hilal',name)),'other');assert.equal(matchFilterState({}),'other');assert.equal(matchFilterState(event('half','in','Al Hilal','STATUS_HALFTIME')),'live');});
test('empty response and refresh changes recompute without carrying old counts',()=>{assert.equal(filterLiveMatches({},'all','','all').total,0);assert.equal(filterLiveMatches({'ksa.1':[event('1','in')]},'all','','live').counts.live,1);assert.equal(filterLiveMatches({'ksa.1':[event('1','post')]},'all','','live').counts.live,0);});

test('full provider labels support Arabic search without changing the English fixture', () => {
  const fixture = event('hull', 'pre', 'Hull City');
  const before = JSON.stringify(fixture);
  for (const query of ['هال سيتي', 'هَال سـيتي', 'Hull City']) {
    assert.equal(matchesTeamSearch(fixture, query), true, query);
  }
  assert.equal(matchesTeamSearch(fixture, 'ليدز'), false);
  assert.equal(matchesTeamSearch(event('leeds', 'pre', 'Leeds United'), 'ليدز'), true);
  assert.equal(matchesTeamSearch(event('ipswich', 'pre', 'Ipswich Town'), 'ايبسويتش'), true);
  assert.equal(JSON.stringify(fixture), before);
});

test('Roshn search accepts Arabic against full feed labels on either side', () => {
  const match = event('derby', 'in', 'Al-Ittihad FC');
  match.competitions[0].competitors[1].team = { displayName: 'Al-Hilal Saudi FC' };
  const raw = JSON.stringify(match);
  for (const query of ['الاتحاد', 'الإتـحَاد', 'الهلال', 'الْهِلال', 'al ittihad', 'Al-Hilal Saudi FC']) {
    assert.equal(matchesTeamSearch(match, query), true, query);
  }
  assert.equal(matchesTeamSearch(match, 'النصر'), false);
  assert.equal(JSON.stringify(match), raw);
});
