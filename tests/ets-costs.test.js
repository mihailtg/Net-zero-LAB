const test = require('node:test');
const assert = require('node:assert/strict');
const costs = require('../ets-costs');
const model = require('../carbon-model');
const { auctionMarketData } = require('../infographics');
const companies = require('../cluster-data').createCompanyRoster();
const rows = costs.buildRows(companies, auctionMarketData);
const row = (id, year) => rows.find(r => r.company.id === id && r.year === year);

test('one historical observation per company and price year, with no forecast or double counting', () => {
  const expected = companies.length * auctionMarketData.length;
  assert.equal(rows.length, expected);
  assert.equal(new Set(rows.map(r => r.company.id + ':' + r.year)).size, expected);
  assert.equal(row('lukoil',2012).free, 2491637);
  assert.equal(row('lukoil',2012).estimate, 0);
  assert.equal(row('lukoil',2020).free, 1107851 + 365525);
  assert.equal(row('lukoil',2020).estimate, 6990551.92);
  assert.equal(row('lukoil',2025).estimate, 20643676.60);
  const year = rows.filter(r => r.year === 2025);
  assert.deepEqual(costs.summarize(year, 'estimate'), {count:49, value:98359596.60});
  for (const co of companies) {
    const history = model.records(co, auctionMarketData).history;
    assert.equal(history[0].year, 2020);
    for (const r of history) {
      const observation = row(co.id, r.year);
      assert.equal(observation.shortfall, r.purchase?.required ?? null);
      assert.equal(observation.estimate, r.purchase ? Math.round(r.purchase.cost * 100) / 100 : null);
    }
  }
});

test('payments and accounting expenses are independently sourced and keep explicit zeros', () => {
  const refinery = row('lukoil',2025);
  assert.equal(refinery.paid, null);
  assert.equal(refinery.expense, 48746000);
  assert.equal(refinery.basis, 'net');
  assert.equal(row('lukoil',2021).expense, null);
  assert.equal(row('lukoil',2021).basis, 'principal');
  assert.equal(row('lukoil',2023).expense, 126956000);
  assert.equal(row('neochim',2025).paid, 6836000);
  assert.equal(row('neochim',2025).expense, 16959000);
  assert.equal(row('neochim',2024).paid, 0);
  assert.equal(row('neochim',2023).paid, 4641000);
  assert.equal(row('neochim',2023).expense, 0);
  assert.ok(row('neochim',2024).estimate > 0);
  assert.equal(row('agria',2025).estimate, null);
  assert.deepEqual(costs.summarize([refinery], 'paid'), {count:0, value:null});
  assert.deepEqual(costs.summarize([refinery,row('neochim',2024)], 'paid'), {count:1, value:0});
  for (const r of rows) {
    if (r.paid !== null || r.expense !== null) assert.match(r.source, /^https:\/\//);
  }
});

test('EU estimates in euros and financial reports in BGN convert only once', () => {
  assert.equal(costs.convert(195583,'BGN','EUR'), 100000);
  assert.equal(costs.convert(100000,'EUR','BGN'), 195583);
  assert.equal(costs.convert(6836000,'BGN','BGN'), 6836000);
  assert.equal(costs.convert(0,'BGN','EUR'), 0);
  assert.equal(costs.convert(null,'BGN','EUR'), null);
});
