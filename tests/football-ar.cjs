const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const moduleObject = { exports: {} };
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/football-names-ar.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, { module: moduleObject, exports: moduleObject.exports });
const { footballNameInArabic: name, footballGroupInArabic: group } = moduleObject.exports;

test('Arabic display names cover national teams and priority Asian clubs', () => {
  for (const [source, expected] of [['Saudi Arabia', 'السعودية'], ['Argentina', 'الأرجنتين'], ['Al Ittihad', 'الاتحاد'], ['Al Hilal', 'الهلال'], ['UAE', 'الإمارات'], ['Brazil', 'البرازيل'], ['South Korea', 'كوريا الجنوبية'], ['Kashima', 'كاشيما أنتلرز'], ['Shabab Al Ahli', 'شباب الأهلي'], ['CF Montreal', 'مونتريال']]) assert.equal(name(source), expected);
  assert.equal(name('  St. Vincent '), 'سانت فنسنت والغرينادين');
  assert.equal(name('UNLISTED TEAM'), null);
});

test('Arabic group labels retain regional and hierarchical distinctions', () => {
  assert.equal(group('East Region'), 'منطقة الشرق');
  assert.equal(group('West Region'), 'منطقة الغرب');
  assert.equal(group('2026 FIFA World Cup CAF Qualifying - Group A'), 'المجموعة A');
  assert.equal(group('League A, Group B'), 'المستوى A، المجموعة B');
  assert.equal(group('League B / Group 2'), 'المستوى B / المجموعة 2');
});

test('Tottenham Hotspur is translated for Arabic profile headings and competition rows', () => {
 assert.equal(name('Tottenham Hotspur'), 'توتنهام هوتسبير');
});

test('full provider labels preserve the original reverse search hint', () => {
  for (const [full, short, ar] of [
    ['Hull City', 'Hull', 'هال سيتي'],
    ['Leeds United', 'Leeds', 'ليدز يونايتد'],
    ['Ipswich Town', 'Ipswich', 'إيبسويتش تاون'],
  ]) {
    assert.equal(name(full), ar);
    assert.equal(name(short), ar);
    assert.equal(moduleObject.exports.footballNameForSearch(ar), short);
  }
  assert.equal(name(' HULL   CITY '), 'هال سيتي');
  assert.equal(name('Hull City U21'), null);
  assert.equal(name('Bristol City'), 'بريستول سيتي');
  assert.equal(name('Bristol Rovers'), 'بريستول روفرز');
});

test('all Roshn and Premier League provider labels resolve from the bundled schedules', () => {
  for (const league of ['ksa.1', 'eng.1']) {
    const { names, ar } = require('../lib/fixtures-2026/' + league + '.json');
    names.forEach((source, i) => {
      assert.ok(name(source), source);
      // The Premier League calendar uses a shorter label for Spurs.
      if (league === 'ksa.1') assert.equal(name(source), ar[i], source);
    });
  }
  assert.equal(name('Al-Hilal Saudi FC U21'), null);
  assert.equal(name('Al Ahli Doha'), null);
  assert.equal(name('Al-Ittihad Alexandria'), null);
  assert.equal(moduleObject.exports.footballNameForSearch('الاتحاد'), 'Al Ittihad');
  assert.equal(moduleObject.exports.footballNameForSearch('الهلال'), 'Al Hilal');
  assert.equal(moduleObject.exports.footballNameForSearch('كوفنتري سيتي'), 'Coventry');
});
