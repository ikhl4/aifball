const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const cp = require('node:child_process');
const load = require('./helpers/load-ts.cjs');
const { pendingChatJob } = load()('lib/pending-chat-job.ts');
const handle = { jobId: '12345678-1234-1234-1234-123456789abc', sessionId: 'local-session', ownerId: 'account-a' };
test('saved jobs resume only for the same account with valid bounded identifiers', () => {
  assert.equal(pendingChatJob(handle, 'account-a').jobId, handle.jobId);
  for (const owner of ['account-b', undefined, '']) assert.equal(pendingChatJob(handle, owner), null);
  for (const broken of [null, [], {}, { ...handle, jobId: '../other' }, { ...handle, sessionId: '' }, { ...handle, sessionId: 'a'.repeat(161) }, { jobId: handle.jobId, sessionId: handle.sessionId }]) {
    assert.equal(pendingChatJob(broken, 'account-a'), null);
  }
});
test('chat exceptions expose neither provider details nor credentials in response or logs', async () => {
  const marker = 'PRIVATE_UPSTREAM_ERROR_TEST';
  const logged = [];
  const { POST } = load({ 'next/server': { NextResponse: { json: (value, options) => Response.json(value, options) } } }, {
    process: { env: { DIFY_API_KEY: 'test-placeholder' } },
    fetch: async () => { throw Error(marker); },
    console: { log() {}, info() {}, warn() {}, error: (...args) => logged.push(args) },
  })('app/api/chat/route.ts');
  const res = await POST(new Request('https://example.test/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: 'اشرح مفهوم التمريرة القصيرة', language: 'ar' }) }));
  assert.equal(res.status, 500);
  assert.doesNotMatch(await res.text(), new RegExp(marker));
  assert.doesNotMatch(JSON.stringify(logged), new RegExp(marker));
  assert.ok(logged.length);
});
test('tracked application source contains no literal Dify app credentials', () => {
  const files = cp.execFileSync('git', ['ls-files', '-z', 'app', 'config', 'lib', 'service'], { encoding: 'utf8' }).split('\0').filter(Boolean);
  const offenders = files.filter(file => /\bapp-[A-Za-z0-9]{20,}\b/.test(fs.readFileSync(file, 'utf8')));
  assert.deepEqual(offenders, []);
});
test('legacy server integration reads Dify credentials from server environment only', () => {
  let args;
  load({ 'server-only': {}, '@/config': { API_URL: 'https://api.dify.ai/v1', APP_ID: 'test-app', APP_INFO: {} }, 'dify-client': { ChatClient: class { constructor(...value) { args = value; } } } }, { process: { env: { DIFY_API_KEY: ' server-test-value ' } } })('app/api/utils/common.ts');
  assert.deepEqual(args, ['server-test-value', 'https://api.dify.ai/v1']);
});
