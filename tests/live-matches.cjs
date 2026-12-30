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

test('center preserves unknown team spellings, isolates failures and keeps results during refresh', async () => {
  let fail = false;
  const app = mount('app/components/LiveMatchCenter.tsx', async () => {
    if (fail) throw new Error('offline');
    return { ok: true, json: async () => ({ matches: { 'ksa.1': [sample()] }, failed: 1 }) };
  });
  app.render({language:'ar'}); await settle();
  assert.match(app.text(), /Home/); assert.match(app.text(), /تعذّر تحديث/);
  fail = true; app.refresh();
  assert.match(app.text(), /Home/); assert.doesNotMatch(app.text(), /جاري جلب المباريات/);
  await settle(); assert.match(app.text(), /Home/); app.unmount();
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
  vm.runInNewContext(code, { module, exports: module.exports, require: id => id.includes('riyadh-fixtures') ? support('lib/riyadh-fixtures.ts') : id.includes('football-scoreboard') ? support('lib/football-scoreboard.ts') : id.includes('live-match-filters') ? support('lib/live-match-filters.ts') : ({ NextResponse: { json: (data, options) => ({ data, status: options?.status || 200 }) } }),
    fetch: fetcher, Date: Clock, Intl, URL, AbortController, AbortSignal, setTimeout, clearTimeout, console: { error() {} } });
  return date => module.exports.GET(new Request(`https://example.test/api/espn?${query}&date=${date}`));
}

test('Riyadh date handles midnight, month and year rollover', async () => {
  const urls = [];
  const get = route(async url => { urls.push(url); return response([]); });
  for (const day of ['yesterday', 'today', 'tomorrow']) assert.equal((await get(day)).status, 200);
  assert.deepEqual(urls.map(url => new URL(url).searchParams.get('dates')),
    ['20261231','20261230','20270101','20261231','20270102','20270101']);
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

test('Now retains an ongoing match at midnight; calendar tabs are disjoint by Riyadh kickoff', async () => {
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
  for (const [tab, ids] of [['now', ['in-progress']], ['today', ['upcoming']], ['yesterday', ['in-progress', 'final']]]) {
    const result = await get(tab);
    assert.equal(result.status, 200);
    assert.equal(JSON.stringify(result.data.matches['ksa.1'].map(match => match.id)), JSON.stringify(ids));
  }
});

test('extended days use Riyadh across year boundaries; reject arbitrary offsets', async () => {
  const dates=[];
  const get=route(async url=>{dates.push(new URL(url).searchParams.get('dates'));return response([])});
  for (const day of ['minus3','minus2','plus2','plus3']) assert.equal((await get(day)).status,200);
  assert.deepEqual(dates,['20261229','20261228','20261230','20261229','20270103','20270102','20270104','20270103']);
  assert.equal((await get('plus4')).status,400);
});


test('00:30 Riyadh belongs to one date, even across UTC boards and competition duplicates', async () => {
  for (const query of ['league=ksa.1','league=all&grouped=1']) {
    const read = route(async url => {
      if (!/\/(ksa\.1|all)\//.test(url)) return response([]);
      const d = new URL(url).searchParams.get('dates');
      if (d === '20270101') return response([
        { ...sample('late'), date:'2027-01-01T21:30Z' },
        { ...sample('before'), date:'2027-01-01T20:59:59Z' },
        { ...sample('bad'), date:'invalid' },
      ]);
      if (d !== '20261231') return response([]);
      return response([
        { ...sample('old','in'), date:'2026-12-31T20:59:59Z' },
        { ...sample('zero'), date:'2026-12-31T21:00Z' },
        { ...sample('half'), date:'2026-12-31T21:30Z' },
        { ...sample('half'), date:'2027-01-01T00:30:00+03:00' },
      ]);
    });
    for (const [day, expected] of [['yesterday',['old']],['today',['before','half','zero']],['tomorrow',['late']],['now',['old']]]) {
      const result = await read(day);
      const events = result.data.events ?? Object.values(result.data.matches).flat();
      assert.deepEqual(Array.from(events,e=>e.id).sort(),expected,query+' '+day);
    }
  }
});

test('one unavailable provider day still returns verified fixtures with partial coverage',async()=>{
  const read=route(async url=>{
    if(url.includes('dates=20270101'))throw Error('down');
    return response([{...sample('late'),date:'2026-12-31T21:30Z'}]);
  });
  const {data}=await read('today');
  assert.equal(data.partial,true);
  assert.equal(data.events[0].id,'late');
});

test('daily highlights include the previous UTC evening once, not the next Riyadh day',async()=>{
  const loader=require('./helpers/load-ts.cjs');
  const Clock=class extends Date { constructor(...args){super(...(args.length?args:['2027-01-01T01:55Z']));} };
  const side=(homeAway,displayName,score)=>({homeAway,team:{displayName},score});
  const event={id:'77',date:'2026-12-31T21:30Z',status:{type:{completed:true}},
    competitions:[{competitors:[side('home','Night Club','2'),side('away','Test Club','1')]}]};
  const fetch=async url=>{
    if (url.includes('/summary?'))return Response.json({});
    if (!url.includes('/eng.1/')) return Response.json({events:[]});
    const key=new URL(url).searchParams.get('dates');
    return Response.json({events:key==='20261231'?[event,event]:[{...event,id:'78',date:'2027-01-01T21:30Z'}]});
  };
  const {buildDailyHighlights}=loader({},{Date:Clock,fetch})('lib/daily-match-highlights');
  const answer=await buildDailyHighlights('ملخصات مباريات اليوم',{includeVideos:false});
  assert.equal(answer?.match(/event="77"/g)?.length,1);
  assert.doesNotMatch(answer,/event="78"/);
  assert.equal(await buildDailyHighlights('ملخصات مباريات أمس',{includeVideos:false}),null);
});
