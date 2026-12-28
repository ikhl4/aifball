const {test} = require('node:test');
const assert = require('node:assert/strict');
const load = require('./helpers/load-ts.cjs');
const server = {'next/server': {NextResponse: Response}};
const quiet = {warn() {}};

test('provider throttling honors Retry-After and recovers without blocking other hosts', async () => {
  let now = 100000, calls = 0;
  const {fetchLeaderProvider} = load({}, {
    Date: class extends Date {static now() {return now}},
    fetch: async () => ++calls === 1 ? new Response('', {status:429, headers:{'Retry-After':'120'}}) : Response.json({}),
  })('lib/leader-provider-backoff.ts');
  const url = new URL('https://v3.football.api-sports.io/players/topscorers');
  assert.equal((await fetchLeaderProvider(url, {})).status, 429);
  await assert.rejects(fetchLeaderProvider(url, {}), /cooling down/);
  await fetchLeaderProvider(new URL('https://www.fotmob.com/api/data/leagues'), {});
  now += 119999;
  await assert.rejects(fetchLeaderProvider(url, {}), /cooling down/);
  now += 1;
  assert.equal((await fetchLeaderProvider(url, {})).status, 200);
  assert.equal(calls, 3);
});

test('identical concurrent rankings share provider work and retain independent response bodies', async () => {
  const calls = [];
  const {GET} = load(server, {console:quiet, fetch:async url => {
    calls.push(url.hostname);
    await new Promise(resolve => setTimeout(resolve, 10));
    return new Response('', {status:403});
  }})('app/api/football-leaders/route.ts');
  const responses = await Promise.all(Array.from({length:30}, (_, i) => GET(new Request('https://example.test/?kind=goals&league=eng.1&extra='+i))));
  assert.deepEqual(calls, ['www.espn.com','www.fotmob.com']);
  for (const response of responses) {
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('retry-after'), '60');
    assert.equal((await response.json()).players.length, 0);
  }
  assert.equal((await GET(new Request('https://example.test/?league=eng.1&kind=goals'))).status, 503);
  assert.deepEqual(calls, ['www.espn.com','www.fotmob.com']);
});

test('failed pending rankings clear so a transient error can recover', async () => {
  const calls = [];
  const {GET} = load(server, {console:quiet, process:{env:{API_SPORTS_KEY:'test'}}, fetch:async url => {
    calls.push(url.hostname);
    if (String(url).includes('fotmob')) throw Error('temporary failure');
    return Response.json({response:[]});
  }})('app/api/football-leaders/route.ts');
  const request = () => new Request('https://example.test/?league=eng.1&kind=goals');
  await GET(request()); await GET(request());
  const round = ['www.espn.com','www.fotmob.com','v3.football.api-sports.io'];
  assert.deepEqual(calls, [...round, ...round]);
  assert.equal((await GET(new Request('https://example.test/?league=unknown&kind=goals'))).status, 400);
  assert.deepEqual(calls, [...round, ...round]);
});
