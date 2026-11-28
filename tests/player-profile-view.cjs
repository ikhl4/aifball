const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const identityModule = { exports: {} };
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/player-identity.ts', 'utf8'), {
 compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText, { exports: identityModule.exports, module: identityModule });

function renderProfile(status, requestQuery, sourceData = {}, playerName = 'خافي غيرا') {
  const qualifier=identityModule.exports.qualifiedPlayerLookup(requestQuery || '');
  const lookupName=qualifier ? `${qualifier.name} (${qualifier.club})` : identityModule.exports.retiredNoorLookup(requestQuery || '') || 'Javi Guerra';
  let hook = 0;
  const react = { ...React, useEffect() {}, useState(initial) {
    const value = hook++ === 1 && status !== 'pending' ? { key: status === 'stale' ? 'different-player' : lookupName + ':2026-2027', data: { status, rows: [], ...sourceData } } : initial;
    return [value, () => {}];
  } };
  const m = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync('app/components/PlayerProfile.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  vm.runInNewContext(code, { exports: m.exports, module: m, URL, URLSearchParams, AbortController,
    require(name) {
      if (name === 'react') return react;
      if (name.endsWith('player-identity')) return identityModule.exports;
      if (name === 'react/jsx-runtime') return require(name);
      if (name.endsWith('player-profile-status')) return require('./helpers/load-ts.cjs')()('lib/player-profile-status.ts');
      if (name.endsWith('football-names-ar')) return { footballNameInArabic: x => x };
      if (name.endsWith('competitions')) return { COMPETITIONS: {} };
      if (name.endsWith('SeasonText')) return { default: ({ children }) => children };
      return {};
    }
  });
  return renderToStaticMarkup(React.createElement(m.exports.default, {
    playerName, requestQuery, details: { lookup_name: 'Javi Guerra', current_season: '2026-2027',
      image_url: 'https://example.org/unverified.jpg', club: 'نادي غير محسوم',
      season_2026_2027_competitions: 'نادي|بطولة|https://example.org/stats|10|8|2|700|3|1|0|0' }
  }));
}

test('ambiguous source identity suppresses season controls, model facts and photo', () => {
  const html = renderProfile('ambiguous');
  assert.match(html, /توضيح هوية اللاعب/);
  assert.match(html, /أكثر من لاعب/);
  for (const text of ['<img', '<button', '<select', '<dd', 'نادي غير محسوم', 'example.org']) assert.ok(!html.includes(text), text);
});
test('a uniquely identified player retains normal season controls', () => {
  const html = renderProfile('found');
  assert.match(html, /نطاق إحصائيات اللاعب/);
  assert.match(html, /أرقام الموسم/);
});

test('a qualified identity with missing or conflicting source data does not ask the user to identify it again', () => {
 for (const status of ['not_found','ambiguous','unavailable']) {
  const html = renderProfile(status, 'نعم خافي غيرا لاعب فالنسيا');
  assert.match(html, /تم تحديد اللاعب والنادي/);
  assert.ok(!html.includes('الاسم يطابق أكثر من لاعب'));
  for (const marker of ['<img','<button','<select','<dd']) assert.ok(!html.includes(marker), marker);
 }
});

 test('a source conflict suppresses generated statistics and unverified media even without a club qualifier', () => {
  const html = renderProfile('conflict');
  assert.match(html, /حالة بيانات اللاعب/);
  assert.match(html, /بيانات متعارضة/);
  for (const marker of ['<img','<button','<select','<dd','example.org']) assert.ok(!html.includes(marker), marker);
 });

test('identity-only source results hide model facts, photos and season controls',()=>{
 const html=renderProfile('identified');
 assert.match(html,/هوية لاعب موثقة دون إحصاءات/);assert.match(html,/لن نستخدم أرقام لاعب آخر/);
 for(const marker of ['<img','<button','<select','example.org','نادي غير محسوم'])assert.ok(!html.includes(marker),marker);
});

test('qualified retired Noor shows source identity without current-season controls or model statistics',()=>{
 const html=renderProfile('identified','نعم محمد نور لاعب الاتحاد المعتزل',{careerStatus:'retired',sourceName:'سعوديبيديا'},'محمد نور');
 assert.match(html,/محمد نور/);assert.match(html,/سعوديبيديا/);assert.match(html,/لاعب معتزل/);assert.match(html,/لا نعرض له إحصاءات الموسم الحالي/);
 assert.doesNotMatch(html,/<select|<button|2026-2027|example.org/);
});


test('pending lookup and stale cached profile cannot flash model facts, photos or season controls', () => {
 for (const status of ['pending', 'stale']) {
  const html = renderProfile(status, 'محمد نور لاعب الاتحاد المعتزل', {}, 'محمد نور');
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /جاري التحقق/);
  assert.doesNotMatch(html, /<img|<button|<select|<dd|نادي غير محسوم|example.org|2026-2027/);
 }
});
test('unavailable and missing profiles never fall back to generated statistics or photos', () => {
 for (const status of ['unavailable', 'not_found', undefined]) {
  const html = renderProfile(status);
  assert.match(html, /إعادة جلب بيانات اللاعب/);
  assert.doesNotMatch(html, /<img|<select|<dd|نطاق إحصائيات|نادي غير محسوم|example.org|2026-2027/);
 }
});
