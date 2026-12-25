const {test}=require('node:test'),assert=require('node:assert/strict');
const {extractLatestMatch}=require('./helpers/load-ts.cjs')()('lib/latest-match.ts');
const now=Date.parse('2026-11-30T09:00:00Z');
function fixture(){return {id:'123',date:'2026-11-29T18:00:00Z',competitions:[{status:{type:{completed:true,state:'post',name:'STATUS_FINAL'}},competitors:[{homeAway:'home',team:{displayName:'Al Ittihad'},score:'0'},{homeAway:'away',team:{displayName:'Al Hilal'},score:'2'}]}]};}
test('valid completed zero score is preserved',()=>assert.equal(extractLatestMatch(fixture(),'ksa.1','الاتحاد',now).homeScore,0));
test('missing and empty scores are never zero',()=>{for(const value of [null,undefined,'',false,{},-1]){const e=fixture();e.competitions[0].competitors[0].score=value;assert.equal(extractLatestMatch(e,'ksa.1','الاتحاد',now),null);}});
test('nonfinal, cancelled, wrong team, old and future events are rejected',()=>{for(const edit of [e=>e.competitions[0].status.type.completed=false,e=>e.competitions[0].status.type.name='STATUS_CANCELED',e=>e.competitions[0].status.type.name='STATUS_CANCELLED',e=>e.competitions[0].competitors[0].team.displayName='Al Ittihad Kalba',e=>e.date='2026-01-01T00:00:00Z',e=>e.date='2026-12-01T00:00:00Z']){const e=fixture();edit(e);assert.equal(extractLatestMatch(e,'ksa.1','الاتحاد',now),null);}});
