const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');

const exportsForTest = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/official-club-badges.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, { exports: exportsForTest });
const { standingsBadge } = exportsForTest;

test('ESPN Elite standings cover the missing crests in both regions with distinct local PNGs', () => {
  const clubs = {
    7525: 'esteghlal', 790: 'shabab-al-ahli', 21575: 'al-shamal',
    7530: 'neftchi-fergana', 20912: 'al-quwa-al-jawiya', 7123: 'pakhtakor', 15107: 'tractor',
    7119: 'jeonbuk', 133171: 'daejeon', 131375: 'cong-an-ha-noi',
  };
  const files = new Set();
  for (const [id, slug] of Object.entries(clubs)) {
    const badge = standingsBadge('ESPN', id);
    assert.equal(badge, '/club-badges/' + slug + '.png');
    const data = fs.readFileSync('public' + badge);
    assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.ok(data.readUInt32BE(16) >= 64 && data.readUInt32BE(20) >= 64);
    files.add(data.toString('base64'));
  }
  assert.equal(files.size, 10);
});

test('numeric team IDs are scoped to the provider; other badges stay untouched', () => {
  for (const source of ['FotMob', 'SAFF', null]) assert.equal(standingsBadge(source, '790'), undefined);
  for (const id of ['8346', '929', '7900', 'unknown', 'constructor']) assert.equal(standingsBadge('ESPN', id), undefined);
});
