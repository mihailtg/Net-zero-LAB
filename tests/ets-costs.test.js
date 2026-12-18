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
  assert.equal(refinery.expense, 24923434.04);
  assert.equal(refinery.basis, 'net');
  assert.equal(row('lukoil',2021).expense, null);
  assert.equal(row('lukoil',2021).basis, 'principal');
  assert.equal(row('lukoil',2023).expense, 64911572.07);
  assert.equal(row('neochim',2025).paid, 3495191.30);
  assert.equal(row('neochim',2025).expense, 8670999.01);
  assert.equal(row('neochim',2024).paid, 0);
  assert.equal(row('neochim',2023).paid, 2372905.62);
  assert.equal(row('neochim',2023).expense, 0);
  assert.ok(row('neochim',2024).estimate > 0);
  assert.equal(row('agria',2025).estimate, null);
  assert.deepEqual(costs.summarize([refinery], 'paid'), {count:0, value:null});
  assert.deepEqual(costs.summarize([refinery,row('neochim',2024)], 'paid'), {count:1, value:0});
  for (const r of rows) {
    if (r.paid !== null || r.expense !== null) assert.match(r.source, /^https:\/\//);
  }
});

test('BA Glass cash is shared by both sites and counted once in every selection', () => {
  const sites = companies.filter(co => co.id.startsWith('ba-glass-'));
  assert.equal(sites.length,2);
  for (const roster of [sites, [...sites].reverse(), [sites[0]], [sites[1]]]) {
    const data = costs.buildRows(roster, auctionMarketData);
    assert.deepEqual(costs.summarize(data,'paid'), {count:2, value:16170117.04});
    assert.deepEqual(data.filter(r => r.joint).map(r => [r.year,r.paid]), [[2022,336430.06],[2023,15833686.98]]);
  }
});

test('partial purchases and reported expenses do not enter cash totals', () => {
  for (const r of rows.filter(r => r.scope)) {
    assert.equal(r.paid,null);
    assert.ok(Number.isFinite(r.purchases));
    assert.match(r.source,/^https:\/\//);
  }
  assert.equal(row('kcm',2024).purchases,0);
  assert.equal(row('kcm',2025).purchases,null);
  assert.equal(row('kcm',2025).expense,0);
  assert.equal(row('solvay',2024).purchases,1943420.44);
  assert.equal(row('solvay',2024).scope,'related');
  assert.equal(row('zaharni-zavodi',2024).purchases,202471.58);
  assert.equal(row('zaharni-zavodi',2025).purchases,506000);
  assert.equal(row('rubin',2024).expense,1942909.15);
  assert.equal(row('amylum',2022).expense,3764130.83);
  assert.equal(row('keros',2024).expense,2556.46);
  assert.deepEqual(costs.summarize(rows.filter(r => r.year === 2023),'paid'),{count:2,value:18206592.60});
});

test('EU estimates in euros and financial reports in BGN convert only once', () => {
  assert.equal(costs.toEuro(195583,'BGN'), 100000);
  assert.equal(costs.toEuro(506000,'EUR'), 506000);
  assert.equal(costs.toEuro(6836000,'BGN'), 3495191.30);
  assert.equal(costs.toEuro(0,'BGN'), 0);
  assert.equal(costs.toEuro(null,'BGN'), null);
});
