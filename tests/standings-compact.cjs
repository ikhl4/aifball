const test = require('node:test');
const assert = require('node:assert/strict');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const load = require('./helpers/load-ts.cjs');

function renderStandings(source, rows, lang) {
  const result = { source, groups: [{ id: 'main', name: 'Overall', rows }] };
  // Render the loaded dashboard, not the initial network spinner.
  let loaded = false;
  const local = load({ react: {
    ...React,
    useState(initial) {
      if (initial === null && !loaded) { loaded = true; return [result, () => {}]; }
      if (initial === true) return [false, () => {}];
      return React.useState(initial);
    },
  } });
  const Dashboard = local('app/components/LeagueDashboard').default;
  const html = renderToStaticMarkup(React.createElement(Dashboard, { leagueCode: 'fra.1', lang }));
  return [html.match(/<section class="ask-ranks"[^>]*>(.*?)<\/section>/s)?.[1],
    html.match(/<tbody>(.*?)<\/tbody>/s)?.[1]];
}

test('compact and full standings render the same club crests beside the names', () => {
  const rows = [
    {id:'160', name:'Paris Saint-Germain', logo:'https://example.org/paris.png'},
    {id:'176', name:'Marseille', logo:null},
    {id:'790', name:'Shabab Al Ahli', logo:null},
    {id:'42', name:'Al Fateh', logo:null},
  ];
  for (const lang of ['ar','en']) {
    for (const html of renderStandings('ESPN', rows, lang)) {
      assert.ok(html);
      assert.match(html, /src="https:\/\/example.org\/paris.png"/);
      assert.match(html, /src="https:\/\/a.espncdn.com\/i\/teamlogos\/soccer\/500\/176.png"/);
      assert.match(html, /src="\/club-badges\/shabab-al-ahli.png"/);
      assert.match(html, /src="\/club-badges\/al-fateh.webp"/);
      assert.ok(html.includes(lang === 'ar' ? 'مارسيليا' : 'Marseille'));
    }
  }
});

test('a missing SAFF badge leaves the name and initials, not an unrelated ESPN crest', () => {
  for (const html of renderStandings('SAFF', [{id:'790', name:'نادي تجريبي', logo:null}], 'ar')) {
    assert.ok(html?.includes('نادي تجريبي'));
    assert.doesNotMatch(html, /<img/);
    assert.match(html, /aria-hidden="true"[^>]*>ن<\/span>/);
  }
});

test('standings use the selected language for ranks, points and signed differences in both layouts', () => {
  const rows = [{ id:'176', name:'Marseille', position:1, played:14, points:35, goalDifference:19, won:0 }];
  for (const lang of ['ar','en']) {
    for (const html of renderStandings('ESPN', rows, lang)) {
      const visible = html.replace(/<[^>]+>/g, ' ');
      for (const n of (lang === 'ar' ? ['١','١٤','٣٥','+١٩','٠'] : ['1','14','35','+19','0'])) {
        assert.ok(visible.split(/\s+/).includes(n), visible);
      }
      assert.doesNotMatch(visible, lang === 'ar' ? /[0-9]/ : /[٠-٩]/);
    }
  }
});

test('ranking formatting handles seasons, decimal percentages and missing values', () => {
  const { rankingNumber } = load()('lib/match-display-ar');
  for (const [raw, ar] of [['2026/27','٢٠٢٦/٢٧'],['-3','-٣'],['12.5%','١٢٫٥٪'],[8,'٨'],[0,'٠'],[null,'—']]) {
    assert.equal(rankingNumber(raw, true), ar);
    assert.equal(rankingNumber(raw, false), raw == null ? '—' : String(raw));
  }
});
