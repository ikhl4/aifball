const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const source = ts.transpileModule(fs.readFileSync('lib/latest-match.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText;
function load(events, failed = false, league = 'esp.1') {
  const exports = {};
  vm.runInNewContext(source, {
    exports, require: () => ({ COMPETITIONS: {} }), AbortController, setTimeout, clearTimeout,
    fetch: async url => ({
      ok: !(failed && url.includes('uefa.champions/')), status: 503,
      json: async () => ({ events: url.includes('/'+league+'/') ? events : [] })
    })
  });
  return exports;
}
const final = { state: 'post', completed: true, name: 'STATUS_FINAL' };
function game(name = 'Real Madrid', score = '2', days = 1, id = '1') {
  return { id, date: new Date(Date.now() - days*86400000).toISOString(), status: { type: final },
    competitions: [{competitors: [
      {homeAway:'home', team:{displayName:name}, score},
      {homeAway:'away', team:{displayName:'Valencia'}, score:'0'}
    ]}] };
}
const lookup = (events, failed) => load(events, failed).latestVerifiedMatch('ريال مدريد');
for (const name of ['Madrid','Real Madrid Castilla','Real Madrid U19','Real Madrid Women','Real Madrid CF B']) {
  test('reject unrelated or non-senior side: '+name, async () => {
    const e = game(name);
    e.competitions[0].competitors[0].team.shortDisplayName = 'Real Madrid';
    assert.equal((await lookup([e])).match, null);
  });
}
for (const score of ['', '  ', -1, false, '2.5', null, {displayValue:'1',value:2}]) {
  test('reject invalid score '+JSON.stringify(score), async () => {
    assert.equal((await lookup([game(undefined,score)])).match, null);
  });
}
for (const type of [{state:'in'}, {state:'post',completed:false}, {name:'STATUS_POSTPONED',state:'post',completed:true}]) {
  test('reject conflicting status '+JSON.stringify(type), async () => {
    const e = game(); e.competitions[0].status = {type};
    assert.equal((await lookup([e])).match,null);
  });
}
test('ignore out-of-window and future results',async()=>{
  assert.equal((await lookup([game(undefined,1,60),game(undefined,1,-1)])).match,null);
});
test('do not promote an older score over a malformed final',async()=>{
  assert.equal((await lookup([game(undefined,'',1),game(undefined,1,3,'2')])).match,null);
});
test('conflicting scores for the same event are withheld',async()=>{
  const e=game(), other=JSON.parse(JSON.stringify(e));
  other.competitions[0].competitors[0].score='3';
  assert.equal((await lookup([e,other])).match,null);
});
test('accept real zero, keep away side and select newest regardless of order',async()=>{
  const e=game('Real Madrid CF',{value:0,displayValue:'0'});
  e.competitions[0].competitors.reverse();
  const r=await lookup([game(undefined,4,5,'2'),e]);
  assert.equal(r.match.homeScore,0); assert.equal(r.match.awayScore,0);
  assert.equal(r.complete,true);
});
test('partial coverage is disclosed',async()=>{
  const r=await lookup([game()],true);
  assert.equal(r.complete,false); assert.equal(r.match.homeScore,2);
});
test('explicitly scoped requests do not get an unrestricted senior result',()=>{
  const api=load([]);
  for(const q of ['آخر مباراة لريال مدريد للسيدات','آخر مباراة ريال مدريد تحت 19','آخر مباراة الأهلي المصري','آخر مباراة الاتحاد السكندري','آخر مباراة ريال مدريد ضد فالنسيا','آخر 5 مباريات ريال مدريد'])
    assert.equal(api.requestedTeam(q),null,q);
  assert.equal(api.requestedTeam('وش نتيجة آخر مباراة لريال مدريد؟'),'ريال مدريد');
});
test('accept a Saudi provider label without matching a different club', async()=>{
  const api = load([]);
  assert.equal(api.requestedTeam('آخر مباراة الهلال'), 'الهلال');
  assert.equal(api.requestedTeam('آخر مباراة الهلال في دوري أبطال آسيا'),null);
  assert.equal(api.requestedTeam('آخر مباراة الهلال عام 2022'),null);
  const e = game('Al Hilal Saudi FC');
  const r = await load([e],false,'ksa.1').latestVerifiedMatch('الهلال');
  assert.equal(r.match.homeScore,2);
  assert.equal((await load([game('Al Hilal Omdurman')],false,'ksa.1').latestVerifiedMatch('الهلال')).match,null);
});
test('identical duplicate events are harmless',async()=>{
  const e=game();
  assert.equal((await lookup([e,e])).match.homeScore,2);
});
test('missing timestamp on a matching final blocks claims about recency',async()=>{
  const e=game(); delete e.date;
  assert.equal((await lookup([e,game(undefined,1,3,'2')])).rejected,true);
});
