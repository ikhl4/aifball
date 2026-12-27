const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function support(path) {
  const module = {exports:{}};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path, 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText, {module,exports:module.exports,require:()=>support('lib/football-names-ar.ts')});
  return module.exports;
}
const settle = () => new Promise(resolve => setImmediate(resolve));
const sample = (id = 'match', state = 'pre') => ({ id, date: '2026-11-02T18:00:00Z', status: { type: { state } }, competitions: [{ competitors: [
  { homeAway: 'home', team: { id: '1', shortDisplayName: 'Home' } },
  { homeAway: 'away', team: { id: '2', shortDisplayName: 'Away' } },
] }] });
const response = events => ({ ok: true, json: async () => ({ events }) });

// Minimal hook runner to exercise the components' actual request lifecycle.
function mount(path, fetcher) {
  const states = [], effects = [];
  let index = 0, tree, effectIndex = 0, props = {}, interval;
  const React = {
    createElement(type, props, ...children) { return { type, props: props || {}, children }; },
    useState(initial) { const slot = index++; if (!(slot in states)) states[slot] = initial;
      return [states[slot], value => { states[slot] = typeof value === 'function' ? value(states[slot]) : value; }]; },
    useEffect(fn, deps) { const slot = effectIndex++, previous = effects[slot];
      if (!previous || deps.some((value, i) => value !== previous.deps[i])) {
        previous?.cleanup?.(); effects[slot] = { deps, fn };
      }
    },
  };
  const module = { exports: {} };
  const source = fs.readFileSync(path, 'utf8') + (path.endsWith('/LiveMatchCenter.tsx') ? '\nmodule.exports.default = FootballMatchCenter;' : '');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true } }).outputText;
  vm.runInNewContext(code, { module, exports: module.exports, React, require: name => name.includes('football-scoreboard') ? support('lib/football-scoreboard.ts') : name.includes('live-match-filters') ? support('lib/live-match-filters.ts') : name.includes('football-names-ar') ? support('lib/football-names-ar.ts') : name.includes('match-display-ar') ? support('lib/match-display-ar.ts') : name.includes('official-club-badges') ? support('lib/official-club-badges.ts') : React, fetch: (...args) => fetcher(...args), AbortController, Intl, Date,
    setInterval: fn => { interval = fn; return 1; }, clearInterval() {}, console });
  function render(nextProps = props) { props = nextProps; index = 0; effectIndex = 0; tree = module.exports.default(props);
    effects.forEach(effect => { if (effect.fn) { const fn = effect.fn; effect.fn = null; effect.cleanup = fn(); } }); return tree; }
  return { render, refresh: () => interval(), unmount: () => effects.forEach(e => e.cleanup?.()), text: () => JSON.stringify(render()) };
}

test('center isolates league failures and retains results during refresh', async () => {
  let fail = false;
  const app = mount('app/components/LiveMatchCenter.tsx', async () => {
    if (fail) throw new Error('offline');
    return { ok: true, json: async () => ({ matches: { 'ksa.1': [sample()] }, failed: 1 }) };
  });
  app.render({language:'ar'}); await settle();
  assert.match(app.text(), /هومي/); assert.match(app.text(), /تعذّر تحديث/);
  fail = true; app.refresh();
  assert.match(app.text(), /هومي/); assert.doesNotMatch(app.text(), /جاري جلب المباريات/);
  await settle(); assert.match(app.text(), /هومي/); app.unmount();
});

test('live and completed match buttons open the report for their own event', async () => {
  const app = mount('app/components/LiveMatchCenter.tsx', async () => ({
    ok: true, json: async () => ({ matches: { 'uefa.nations': [
      sample('live-event', 'in'), sample('finished-event', 'post'), sample('scheduled-event'),
    ] }, failed: 0 }),
  }));
  const visit = node => Array.isArray(node) ? node.flatMap(visit)
    : node?.children ? [node, ...node.children.flatMap(visit)] : [];
  app.render({language:'ar'}); await settle();
  const reportButtons = () => visit(app.render()).filter(node =>
    node.type === 'button' && node.children.includes('التحليل والإحصائيات'));
  assert.equal(reportButtons().length, 2);
  reportButtons()[0].props.onClick();
  assert.ok(visit(app.render()).some(node => node.props.eventId === 'live-event' && node.props.refresh));
  reportButtons()[1].props.onClick();
  assert.ok(visit(app.render()).some(node => node.props.eventId === 'finished-event' && node.props.refresh === false));
  assert.ok(!visit(app.render()).some(node => node.props.eventId === 'live-event'));
  app.unmount();
});

test('widget shows a dash for scheduled games and labels tomorrow', async () => {
  const app = mount('app/components/LiveSportsWidget.tsx', async () => response([sample()]));
  app.render({ date: 'tomorrow' }); await settle();
  assert.match(app.text(), /—/); assert.match(app.text(), /غداً/); assert.doesNotMatch(app.text(), /0 - 0/); app.unmount();
});

test('old date response cannot replace newly selected day', async () => {
  let finish;
  const app = mount('app/components/LiveSportsWidget.tsx', url => url.includes('yesterday') ? Promise.resolve(response([sample('new')])) : new Promise(resolve => { finish = resolve; }));
  app.render({ date: 'today' }); app.render({ date: 'yesterday' }); await settle();
  finish(response([sample('old')])); await settle();
  assert.match(app.text(), /new/); assert.doesNotMatch(app.text(), /"old"/); app.unmount();
});

test('missing competitors do not crash either component', async () => {
  for (const path of ['LiveSportsWidget', 'LiveMatchCenter']) {
    const app = mount(`app/components/${path}.tsx`, async () => path === 'LiveMatchCenter'
      ? { ok: true, json: async () => ({ matches: { 'ksa.1': [{ id: 'incomplete' }] }, failed: 0 }) }
      : response([{ id: 'incomplete' }]));
    app.render(); await settle(); assert.doesNotThrow(() => app.render()); app.unmount();
  }
});

function route(fetcher, now = '2026-12-31T22:30:00Z', query = 'league=ksa.1') {
  const module = { exports: {} };
  class Clock extends Date { constructor(...args) { super(...(args.length ? args : [now])); } }
  const code = ts.transpileModule(fs.readFileSync('app/api/espn/route.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(code, { module, exports: module.exports, require: id => id.includes('inflight-request') ? support('lib/inflight-request.ts') : id.includes('football-scoreboard') ? support('lib/football-scoreboard.ts') : id.includes('live-match-filters') ? support('lib/live-match-filters.ts') : ({ NextResponse: { json: (data, options) => ({ data, status: options?.status || 200 }) } }),
    fetch: fetcher, Date: Clock, Intl, URL, AbortController, AbortSignal, setTimeout, clearTimeout, console: { error() {} } });
  return date => module.exports.GET(new Request(`https://example.test/api/espn?${query}&date=${date}`));
}

test('Riyadh date handles midnight, month and year rollover', async () => {
  const urls = [];
  const get = route(async url => { urls.push(url); return response([]); });
  for (const day of ['yesterday', 'today', 'tomorrow']) assert.equal((await get(day)).status, 200);
  assert.ok(urls[0].includes('dates=20261231')); assert.ok(urls[1].includes('dates=20270101')); assert.ok(urls[2].includes('dates=20270102'));
});

test('route distinguishes invalid requests and upstream failures from no games', async () => {
  assert.equal((await route(async () => { throw Error('offline'); })('today')).status, 502);
  assert.equal((await route(async () => ({ ok: true, json: async () => ({}) }))('today')).status, 502);
  assert.equal((await route(() => { throw Error('must not fetch'); })('invalid')).status, 400);
});


test('match details retain the last success on refresh failure and abort on close', async () => {
  let fail = false, signal;
  const app = mount('app/components/MatchSummary.tsx', async (url, options) => {
    signal = options.signal;
    if (fail) throw new Error('offline');
    return { ok: true, json: async () => ({ eventId: '123', league: 'ksa.1', home: {id:'1',name:'Al Hilal'}, away: {id:'2',name:'Al Nassr'}, state:'post', events: [{id:'e',label:'هدف موثّق',players:['Player'],teamId:'1'}], fetchedAt: '2026-11-02T10:00:00Z' }) };
  });
  app.render({eventId:'123',league:'ksa.1'}); await settle();
  assert.match(app.text(), /هدف موثّق/);
  fail = true; await app.refresh();
  assert.match(app.text(), /هدف موثّق/);
  assert.match(app.text(), /آخر تحديث/);
  app.unmount(); assert.equal(signal.aborted, true);
});

test('now and today retain a match still in progress across Riyadh midnight', async () => {
  const events = [
    { ...sample('in-progress', 'in'), date: '2026-12-31T20:00:00Z' },
    { ...sample('final', 'post'), date: '2026-12-31T19:00:00Z' },
    { ...sample('upcoming'), date: '2027-01-01T15:00:00Z' },
  ];
  const get = route(async url => {
    const date = new URL(url).searchParams.get('dates');
    assert.match(date, /^\d{8}$/);
    if (!url.includes('/ksa.1/')) return response([]);
    return response(events.filter(event => event.date.startsWith(date === '20261231' ? '2026-12-31' : '2027-01-01')));
  }, '2026-12-31T21:15:00Z', 'league=all&grouped=1');
  for (const [tab, ids] of [['now', ['in-progress']], ['today', ['upcoming', 'in-progress']], ['yesterday', ['in-progress', 'final']]]) {
    const result = await get(tab);
    assert.equal(result.status, 200);
    assert.equal(JSON.stringify(result.data.matches['ksa.1'].map(match => match.id)), JSON.stringify(ids));
  }
});

test('extended days use Riyadh across year boundaries; reject arbitrary offsets', async () => {
  const dates=[];
  const get=route(async url=>{dates.push(new URL(url).searchParams.get('dates'));return response([])});
  for (const day of ['minus3','minus2','plus2','plus3']) assert.equal((await get(day)).status,200);
  assert.deepEqual(dates,['20261229','20261230','20270103','20270104']);
  assert.equal((await get('plus4')).status,400);
});

test('a pending public board is shared only for the same league and day; refresh reads again', async () => {
  const calls = [];
  const get = route(async url => {
    calls.push(url);
    await settle();
    return response([sample(String(calls.length))]);
  });
  const replies = await Promise.all(Array.from({length:100}, () => get('tomorrow')));
  assert.ok(replies.every(r => r.status === 200 && r.data.events.length === 1));
  assert.equal(calls.length, 1);
  await get('tomorrow');
  assert.equal(calls.length, 2);
  await Promise.all([get('minus3'), get('plus3')]);
  assert.equal(new Set(calls).size, 3);
});

test('grouped dates share overlapping feeds and include both sides of Riyadh midnight', async () => {
  const urls = [];
  const get = route(async url => {
    urls.push(url);
    if (!url.includes('/ksa.1/')) return response([]);
    return response([
      { ...sample('before'), date: '2027-01-03T20:59:00Z' },
      { ...sample('inside'), date: '2027-01-03T21:00:00Z' },
      { ...sample('after'), date: '2027-01-04T21:00:00Z' },
    ]);
  }, '2026-12-31T22:30:00Z', 'league=all&grouped=1');
  const [{data, status}, near] = await Promise.all([get('plus3'), get('plus2')]);
  assert.equal(near.status, 200);
  assert.deepEqual(Array.from(near.data.matches['ksa.1'], game => game.id), ['before']);
  assert.equal(status, 200);
  assert.equal(data.failed, 0);
  assert.deepEqual(Array.from(data.matches['ksa.1'], game => game.id), ['inside']);
  const codes = support('lib/football-scoreboard.ts').footballLeagues.map(([code]) => code);
  assert.equal(Object.keys(data.matches).length, codes.length);
  for (const code of codes) {
    const dates = urls.filter(url => url.includes('/'+code+'/')).map(url => new URL(url).searchParams.get('dates'));
    assert.deepEqual(dates.sort(), ['20270102','20270103','20270104']);
  }
});

test('a malformed public response is shared as a failure and does not poison retry', async () => {
  let calls = 0;
  const get = route(async () => ++calls === 1 ? { ok: true, json: async () => ({}) } : response([]));
  const failed = await Promise.all([get('today'), get('today')]);
  assert.deepEqual(failed.map(r => r.status), [502,502]);
  assert.equal(calls, 1);
  assert.equal((await get('today')).status, 200);
  assert.equal(calls, 2);
});
