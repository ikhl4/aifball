const {test}=require('node:test'),assert=require('node:assert/strict');
const {careerCount,careerStats}=require('./helpers/load-ts.cjs')()('lib/retired-career.ts');
const source='https://example.com/player';
test('career contributions preserve confirmed zero and sum available values',()=>{const r=careerStats({matches:'100',goals:'20',assists:'30',source});assert.equal(r.matches,100);assert.equal(r.contributions,50);assert.equal(careerStats({goals:'0',assists:'0',source}).contributions,0);});
test('unknown or invalid figures never become zero or invented contributions',()=>{for(const x of ['',undefined,null,'—','-1','3.5','NaN','1,000','unknown'])assert.equal(careerCount(x),null);assert.equal(careerStats({goals:'20',assists:'',source}).contributions,null);});
test('missing or unsafe source suppresses every statistic',()=>{for(const source of ['', 'http://example.com', 'javascript:alert(1)','https://name:pass@example.com']){const r=careerStats({matches:'100',goals:'20',assists:'30',source});for(const k of ['matches','goals','assists','contributions'])assert.equal(r[k],null);}});
