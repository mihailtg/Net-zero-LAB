const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

function environment() {
  let language = 'en';
  const nodes = new Map();
  const configs = new Map();
  const context = { console, document: { documentElement: { getAttribute: () => language }, addEventListener() {}, getElementById: (id) => nodes.get(id) || null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null }, getComputedStyle: () => ({ getPropertyValue: () => '' }),
    Chart: class { constructor(node, config) { Object.assign(this, config); configs.set(node.id, this); } update() {} destroy() {} },
  };
  context.window = context; vm.createContext(context);
  for (const file of ['core-i18n-bg.js', 'core-i18n.js', 'cluster-data.js', 'app.js']) vm.runInContext(read(file), context);
  const value = (expression) => JSON.parse(vm.runInContext(`JSON.stringify(${expression})`, context));
  return { context, value, nodes, configs, language: (lang) => { language = lang; } };
}

test('corrected 2023 and final 2024 IPPU values are shared by the application and JSON dataset', () => {
  const { context, value } = environment();
  const inventory = JSON.parse(JSON.stringify(context.getInfographicSourceData().inventory));
  assert.deepEqual(inventory, JSON.parse(read('db_data.json')));
  assert.equal(inventory.nat_2023.ippu, 3925.62);
  assert.equal(inventory.ippu_hist.find((row) => row.year === 2023).total, 3925.62);
  assert.equal(inventory.chemical_industry_emissions_trend.find((row) => row.year === 2023).value, 3925.62);
  assert.equal(inventory.ippu_hist.find((row) => row.year === 2022).total, 4554.75, 'earlier years must remain intact');
  assert.equal(inventory.ippu_hist.at(-1).year, 2024);
  assert.equal(inventory.ippu_hist.at(-1).total, 4096.25);
  assert.equal(inventory.chemical_industry_emissions_trend.at(-1).value, 4096.25);
  const latest = value('getIppuBreakdown()');
  assert.deepEqual(latest.rows.map((row) => row.value), [2039.82, 1076.03, 200.08, 14.17, null, 713.86, 52.29, null]);
  assert.deepEqual(latest.rows.map((row) => row.notation), [null, null, null, null, 'NO', null, null, 'IE,NA']);
  assert.ok(Math.abs(latest.sum - latest.total) < 1e-8);
  assert.equal(latest.difference, 0);
  assert.equal(value('getIppuBreakdown(2023)').difference, 69.97, 'no unsupported sector reassignment');
});

test('dashboard and emissions charts show the corrected totals, all eight latest categories and literal notations', () => {
  const { context, nodes, configs, value } = environment();
  for (const id of ['emissionsTrendChart', 'ipuPieChart', 'ippuTotalChart', 'ippu2023PieChart', 'ippuStackedChart', 'ippuDataTable', 'ippuReconciliation', 'ippuBreakdownTotal', 'chemicalIppuShare', 'chemicalIppuShareBar', 'chemicalIppuShareNote']) nodes.set(id, { id, innerHTML: '', textContent: '', style: {} });
  context.buildCharts(); context.buildIppuCharts(); context.updateDashboardWithDbData();
  for (const id of ['emissionsTrendChart', 'ippuTotalChart']) {
    const config = configs.get(id);
    const labels = Array.from(config.data.labels).map(Number);
    assert.equal(config.data.datasets[0].data[labels.indexOf(2023)], 3925.62);
    assert.equal(config.data.datasets[0].data[labels.indexOf(2024)], 4096.25);
  }
  const overview = configs.get('emissionsTrendChart');
  const overviewYears = Array.from(overview.data.labels, Number);
  const overviewValues = overview.data.datasets[0].data;
  assert.deepEqual(overviewYears, [1988, ...Array.from({ length: 35 }, (_, index) => 1990 + index)]);
  assert.equal(overviewValues[0], 13155.10);
  assert.equal(overviewValues[1], 9799.69);
  assert.deepEqual(Array.from(overviewValues.slice(overviewYears.indexOf(2012), overviewYears.indexOf(2018))),
    [4338.34, 4224.42, 4517.86, 5131.20, 5337.84, 5218.01]);
  assert.equal(overview.options.scales.x.type, 'linear');
  const tooltip = overview.options.plugins.tooltip.callbacks;
  const firstPoint = { dataset: overview.data.datasets[0], parsed: { x: 1988, y: overviewValues[0] } };
  assert.equal(tooltip.title([firstPoint]), '1988');
  assert.match(tooltip.label(firstPoint), /13,155\.10$/);
  for (const id of ['ipuPieChart', 'ippu2023PieChart']) {
    const config = configs.get(id);
    assert.deepEqual(Array.from(config.data.datasets[0].data), [2039.82, 1076.03, 200.08, 14.17, null, 713.86, 52.29, null]);
    assert.match(config.data.labels[4], /NO/); assert.match(config.data.labels[7], /IE,NA/);
    assert.match(config.options.plugins.tooltip.callbacks.label({ label: '2.B', parsed: 1076.03 }), /26.3%/);
  }
  const stack = configs.get('ippuStackedChart');
  assert.equal(stack.data.datasets.length, 9);
  assert.equal(stack.data.datasets[3].data.at(-1), 14.17);
  assert.equal(stack.data.datasets[4].data.at(-1), null);
  assert.equal(stack.data.datasets[7].data.at(-1), null);
  assert.equal(stack.data.datasets.at(-1).type, 'line');
  assert.equal(stack.data.datasets.at(-1).data.at(-1), 4096.25);
  assert.match(nodes.get('ippuDataTable').innerHTML, /NO/);
  assert.match(nodes.get('ippuDataTable').innerHTML, /IE,NA/);
  assert.match(nodes.get('ippuBreakdownTotal').textContent, /4,096.25/);
  assert.doesNotMatch(read('index.html'), /id="dashboardIppuNote"/);
  assert.match(nodes.get('ippuReconciliation').textContent, /69.97/);
  assert.equal(nodes.get('chemicalIppuShare').textContent, '26.3%');
});

test('overview switches between absolute emissions and the IPPU share while keeping the reduction tied to 1988–2024', () => {
  const { context, nodes, configs, language } = environment();
  const yearEvents = new Map();
  const nationalEvents = new Map();
  const shareEvents = new Map();
  const startYear = { value: '1988', valueAsNumber: 1988, validity: { valid: true },
    addEventListener: (event, listener) => yearEvents.set(event, listener) };
  const national = { checked: false, addEventListener: (event, listener) => nationalEvents.set(event, listener) };
  const share = { checked: false, addEventListener: (event, listener) => shareEvents.set(event, listener) };
  for (const id of ['emissionsTrendChart', 'overviewEmissionsUnit', 'dashboardEmissionsReduction', 'dashboardEmissionsEndpoints']) nodes.set(id, { id });
  nodes.set('overviewEmissionsStartYear', startYear);
  nodes.set('overviewEmissionsNational', national);
  nodes.set('overviewEmissionsShare', share);

  context.initOverviewEmissionsControls();
  context.updateOverviewEmissionsReduction();
  context.buildCharts();
  const chart = configs.get('emissionsTrendChart');
  assert.equal(nodes.get('dashboardEmissionsReduction').textContent, '68.86');
  assert.equal(nodes.get('dashboardEmissionsEndpoints').textContent, '13,155.10 → 4,096.25 Kt CO₂eq');
  assert.equal(chart.data.datasets.length, 1);

  national.checked = true;
  nationalEvents.get('change')();
  assert.equal(chart.data.datasets.length, 2);
  assert.equal(chart.data.datasets[1].data.length, 36);
  assert.equal(chart.data.datasets[1].data[0], 98324.32);
  assert.equal(chart.data.datasets[1].data.at(-1), 35398.79);
  assert.equal(chart.options.scales.y.beginAtZero, true);

  share.checked = true;
  shareEvents.get('change')();
  assert.equal(chart.data.datasets.length, 1);
  assert.equal(national.disabled, true);
  assert.equal(nodes.get('overviewEmissionsUnit').hidden, true);
  const shareDataset = chart.data.datasets[0];
  assert.equal(shareDataset.yAxisID, 'yShare');
  assert.equal(chart.options.scales.yShare.position, 'right');
  assert.equal(chart.options.scales.yShare.display, 'auto');
  assert.equal(chart.options.scales.yShare.min, 6);
  assert.equal(chart.options.scales.yShare.max, 16);
  assert.equal(chart.options.scales.y.display, 'auto');
  assert.equal(shareDataset.data.length, 36);
  assert.equal(shareDataset.data[0], 13155.10 / 98324.32 * 100);
  assert.equal(shareDataset.data[chart.data.labels.indexOf('1995')], 10257.08 / 56606.98 * 100);
  const tooltip = chart.options.plugins.tooltip.callbacks;
  assert.equal(tooltip.label({ dataset: shareDataset, parsed: { y: shareDataset.data[0] } }), 'IPPU share: 13.38%');

  startYear.valueAsNumber = 1989;
  yearEvents.get('input')();
  assert.equal(chart.options.scales.x.min, 1989);
  assert.equal(chart.data.labels[0], '1990');
  assert.equal(chart.data.datasets[0].data[0], 9799.69 / 83781.27 * 100);

  startYear.valueAsNumber = 2024;
  yearEvents.get('input')();
  assert.deepEqual(Array.from(chart.data.labels), ['2024']);
  assert.ok(chart.options.scales.x.max > chart.options.scales.x.min);
  assert.equal(chart.data.datasets[0].data[0], 4096.25 / 35398.79 * 100);

  startYear.value = '';
  startYear.validity.valid = false;
  yearEvents.get('input')();
  yearEvents.get('blur')();
  assert.equal(startYear.value, '2024');
  share.checked = false;
  shareEvents.get('change')();
  assert.equal(national.disabled, false);
  assert.equal(nodes.get('overviewEmissionsUnit').hidden, false);
  assert.equal(chart.data.datasets.length, 2);
  assert.equal(chart.data.datasets[0].data[0], 4096.25);
  assert.equal(chart.data.datasets[1].data[0], 35398.79);
  national.checked = false;
  nationalEvents.get('change')();
  assert.equal(chart.data.datasets.length, 1);
  assert.equal(chart.options.scales.x.min, 2024);
  assert.equal(nodes.get('dashboardEmissionsReduction').textContent, '68.86');
  language('bg');
  context.updateOverviewEmissionsReduction();
  assert.equal(nodes.get('dashboardEmissionsReduction').textContent, '68,86');
  assert.equal(context.translate('dashboard.emissions.showShare'), 'Дял на IPPU от общите емисии');
});

test('dataset tables preserve notations and update values and category labels in Bulgarian', () => {
  const { context, nodes, language } = environment();
  nodes.set('datasetStats', { innerHTML: '' }); nodes.set('datasetContent', { innerHTML: '' });
  context.renderDatasetTables();
  assert.match(nodes.get('datasetContent').innerHTML, /Industrial Processes and Product Use \(IPPU\) breakdown 2024/);
  assert.match(nodes.get('datasetContent').innerHTML, /NO/); assert.match(nodes.get('datasetContent').innerHTML, /IE,NA/);
  language('bg'); context.renderDatasetTables();
  assert.match(nodes.get('datasetContent').innerHTML, /Разбивка на индустриални процеси и използване на продукти \(IPPU\) 2024/);
  assert.match(nodes.get('datasetContent').innerHTML, /Електронна промишленост/);
  assert.match(nodes.get('datasetContent').innerHTML, /4096,25|4\s096,25/);
  assert.match(nodes.get('datasetStats').innerHTML, /2010-2024/);
  assert.doesNotMatch(nodes.get('datasetContent').innerHTML, /in-app dataset|app\.js|Database_01|предоставени от|supplied by/);
  assert.match(nodes.get('datasetContent').innerHTML, /https:\/\/unfccc.int\/documents\/656446/);
});
