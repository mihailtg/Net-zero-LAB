const test = require('node:test');
const assert = require('node:assert/strict');
const model = require('../carbon-model.js');
const { auctionMarketData } = require('../infographics.js');
const companies = require('../cluster-data.js').createCompanyRoster();
const sites = companies.map(co => model.records(co, auctionMarketData));
const priceScenario = { base: [80, 90, 100, 110, 120] };

test('the calculator uses the active roster, matches published 2024 values and retains missing observations', () => {
  assert.equal(sites.filter(site => site.site).length, 55);
  assert.equal(sites.filter(site => site.history.at(-1).purchase).length, 49);
  for (const [i, company] of companies.entries()) {
    const site = sites[i];
    const last = site.history.at(-1);
    if (Number.isFinite(company.emissions2024Kt)) {
      assert.equal(site.history.at(-2).emissions, Math.round(company.emissions2024Kt * 1000));
    }
    if (company.registry2025Provided) {
      assert.equal(last.emissions ?? null, company.verifiedEmissions2025T);
      assert.equal(last.free, company.freeAllowances2025Eua);
    }
    const result = model.forecast(model.defaults(site, priceScenario));
    if (last.purchase) assert.equal(result.rows.length, 5);
    else assert.equal(result, null);
  }
  const plant = sites.find(row => row.site === 45);
  assert.deepEqual(plant.history.at(-1).purchase, { required:5055, surplus:0, cost:371037 });
  assert.deepEqual(model.defaults(plant,priceScenario).allowances, [15714,15681,15647,15614,15614]);
});

test('the trend is bounded and the baseline compounds over the 2026 bridge year', () => {
  const high = [200, 400, 800].map((emissions,i) => ({year:2023+i, emissions}));
  assert.equal(model.trend(high), 10);
  assert.equal(model.trend(high.slice(1)), null);
  assert.equal(model.trend([...high, {year:2025, emissions:0}]), null);
  const state = { ...model.defaults(sites[0], priceScenario), emissions:1000, growth:10, reduction:10, start:2029 };
  const { rows } = model.forecast(state);
  assert.deepEqual(rows.map(row => row.year), [2027,2028,2029,2030,2031]);
  assert.deepEqual(rows.map(row => row.baseline), [1210,1331,1464,1611,1772]);
  assert.deepEqual(rows.map(row => row.avoided), [0,0,146,161,177]);
});

test('savings stop at zero purchases, operating costs start at commissioning and CAPEX is counted once', () => {
  const state = { ...model.defaults(sites[0], priceScenario), emissions:100, growth:0, reduction:60,
    unit:'tonnes', allowances:[80,100,0,120,90], capex:1200, opex:100, start:2028 };
  const { rows, totals } = model.forecast(state);
  assert.deepEqual(rows.map(row => row.saved), [0,0,6000,0,1200]);
  assert.equal(totals.avoided, 240);
  assert.equal(totals.avoidedPurchases, 70);
  assert.equal(totals.saving, 7200);
  assert.equal(totals.net, 5600);
  assert.equal(rows.reduce((sum,r) => sum + r.net,0), totals.net);
  assert.equal(model.forecast({...state, reduction:500}).rows[1].after, 0);
  for (const invalid of [{growth:-101},{emissions:''},{unit:'percent', reduction:101},{start:2026},{prices:[]}]) {
    assert.equal(model.forecast({...state,...invalid}), null);
  }
});

test('CBAM combines mass across products, includes all tonnes above the threshold and exempts neither power nor hydrogen', () => {
  const cement = {sector:'cement',quantity:30,intensity:2,adjustment:10,credit:4};
  const steel = {...cement,sector:'steel',quantity:20};
  const electricity = {...cement,sector:'electricity',quantity:200,intensity:0.4,adjustment:0,credit:0};
  const hydrogen = {...electricity,sector:'hydrogen',quantity:1,intensity:3};
  const lines = [cement,steel,electricity,hydrogen];
  const below = model.imports(lines,0,80);
  assert.equal(below.mass,50);
  assert.equal(below.cost,83*80);
  const above = model.imports(lines,1,80);
  assert.equal(above.cost,(46+26+83)*80);
  assert.equal(model.imports([{...cement,quantity:55,credit:1000}],0,80).cost,0);
  assert.equal(model.imports([{...cement,intensity:''}],0,80),null);
});
