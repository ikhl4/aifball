const { test } = require('node:test');
const assert = require('node:assert/strict');
const load = require('./helpers/load-ts.cjs')({}, { TextEncoder });
const { consumeChatStream } = load('lib/chat-stream.ts');
const { verifiedSummaryStream } = load('lib/verified-summary.ts');
const { groundedMatchStream } = load('lib/grounded-match-answer.ts');

const start = { event: 'workflow_started', workflow_run_id: 'w1' };
const end = { event: 'message_end', conversation_id: 'c1', message_id: 'm1' };
const finish = { event: 'workflow_finished', data: { status: 'succeeded' } };
const delta = answer => ({ event: 'message', conversation_id: 'c1', message_id: 'm1', answer });
const media = { event: 'message_file', type: 'image', id: 'file1' };

function wire(events, onCancel) {
  const bytes = new TextEncoder().encode(events.map(e => 'data: ' + JSON.stringify(e) + '\r\n\r\n').join(''));
  return new ReadableStream({
    start(c) {
      for (const byte of bytes) c.enqueue(Uint8Array.of(byte));
      if (!onCancel) c.close();
    },
    cancel: onCancel,
  });
}

// Stop where the chat page stops, not just at EOF.
async function receive(body) {
  const events = [];
  await consumeChatStream(body, e => {
    events.push(e);
    return e.event !== 'workflow_finished' && e.event !== 'error';
  });
  return events;
}
for (const [kind, wrapper] of [
  ['summary', body => verifiedSummaryStream(body, undefined, async text => 'verified: ' + text)],
  ['match', body => groundedMatchStream(body, 'تقرير المباراة')],
]) {
  test(kind + ': text and media arrive before completion, even with fragmented CRLF and UTF-8', async () => {
    const events = await receive(wrapper(wire([start, delta('هدف '), media, delta('⚽'), end, finish])));
    assert.deepEqual(events.map(e => e.event), ['workflow_started', 'message_file', 'message', 'message_end', 'workflow_finished']);
    assert.equal(events[1].id, 'file1');
    assert.equal(events[2].answer, (kind === 'summary' ? 'verified: ' : '') + 'هدف ⚽');
    assert.equal(events[2].conversation_id, 'c1');
    assert.equal(events[3].message_id, 'm1');
  });
  test(kind + ': failed and incomplete runs never release a buffered answer or successful end', async () => {
    for (const tail of [[end, {event: 'workflow_finished', data: {status: 'failed'}}],
                         [end], [finish], [{event: 'error', message: 'PRIVATE_PROVIDER_DETAILS'}, end, finish]]) {
      const events = await receive(wrapper(wire([start, delta('unverified'), ...tail])));
      assert.deepEqual(events.map(e => e.event), ['workflow_started', 'error']);
      assert.doesNotMatch(JSON.stringify(events), /unverified|PRIVATE_PROVIDER_DETAILS/);
    }
  });
}

test('direct replies finish at message_end without waiting for an open connection to close', async () => {
  let cancelled = false, calls = 0;
  const source = wire([delta('رد'), end], () => { cancelled = true; });
  const events = await receive(verifiedSummaryStream(source, undefined, async answer => { calls++; return answer; }));
  assert.equal(calls, 1);
  assert.equal(cancelled, true);
  assert.equal(source.locked, false);
  assert.deepEqual(events.map(e => e.event), ['message', 'message_end']);
});

test('a failed provider never verifies a fallback or discloses the provider error', async () => {
  let calls = 0;
  const events = await receive(verifiedSummaryStream(wire([delta('discard'), {event: 'error', message: 'private'}]),
    undefined, async () => { calls++; return 'fallback'; }));
  assert.equal(calls, 0);
  assert.deepEqual(events.map(e => e.event), ['error']);
  assert.doesNotMatch(JSON.stringify(events), /private|discard|fallback/);
});

test('cancelling the reader stops the upstream even while waiting for another frame', async () => {
  let cancelled = false;
  const upstream = wire([start], () => { cancelled = true; });
  const reader = verifiedSummaryStream(upstream).getReader();
  await reader.read();
  await reader.cancel();
  assert.equal(cancelled, true);
  reader.releaseLock();
});

test('aborting an in-flight verification never sends a completion event', async () => {
  const req = new AbortController();
  let started;
  const verifying = new Promise(resolve => { started = resolve; });
  const result = receive(verifiedSummaryStream(wire([delta('old'), end]), req.signal,
    (_, signal) => new Promise(resolve => {
      signal.addEventListener('abort', () => resolve('cancelled'));
      started();
    })));
  await verifying;
  req.abort();
  await assert.rejects(result, /ABORTED/);
});

test('file upload keeps 413 and 429 actionable without exposing the upstream body or retrying', async () => {
  for (const status of [413, 429, 500]) {
    let calls = 0;
    const { POST } = require('./helpers/load-ts.cjs')({
      'next/server': { NextResponse: Response },
    }, {
      process: {env: {DIFY_API_KEY: 'test-only'}}, File, FormData,
      fetch: async () => { calls++; return new Response('private provider detail', {status}); },
    })('app/api/files/upload/route.ts');
    const body = new FormData();
    body.append('file', new File(['test'], 'test.png', {type: 'image/png'}));
    const result = await POST(new Request('https://example.test/api/files/upload', { method: 'POST', body }));
    assert.equal(calls, 1);
    assert.equal(result.status, status === 500 ? 502 : status);
    assert.doesNotMatch(await result.text(), /private provider detail|test-only/);
  }
});
