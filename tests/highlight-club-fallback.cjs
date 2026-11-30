const {test}=require('node:test'),assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs')();
const {matchesTeams,verifiedFixtureClub,searchDateMatches}=load('lib/highlight-video.ts');
const match={home:'Brighton & Hove Albion',away:'Newcastle United',date:'2026-11-29'};
test('club highlights match short names, not unrelated opponents',()=>{
 assert.equal(matchesTeams('HIGHLIGHTS | Brighton v Newcastle | Premier League',match),true);
 assert.equal(matchesTeams('Highlights Brighton vs Arsenal',match),false);
});
test('dynamic fallback accepts exact verified fixture club only',()=>{
 const id='UC'+'a'.repeat(22);
 const data={metadata:{channelMetadataRenderer:{externalId:id,title:'Official Brighton & Hove Albion FC'}},header:{metadataBadgeRenderer:{style:'BADGE_STYLE_TYPE_VERIFIED'}}};
 assert.equal(verifiedFixtureClub(data,id,match),data.metadata.channelMetadataRenderer.title);
 assert.equal(verifiedFixtureClub({...data,header:{}},id,match),null);
 assert.equal(verifiedFixtureClub(data,'UC'+'b'.repeat(22),match),null);
 data.metadata.channelMetadataRenderer.title='Brighton Fan TV';
 assert.equal(verifiedFixtureClub(data,id,match),null);
});
test('old uploads do not pass fixture date checks',()=>{
 assert.equal(searchDateMatches('9 hours ago',match.date,Date.parse('2026-11-30T07:00:00Z')),true);
 assert.equal(searchDateMatches('1 month ago',match.date,Date.parse('2026-11-30T07:00:00Z')),false);
});
