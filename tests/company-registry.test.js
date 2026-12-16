const test = require('node:test');
const assert = require('node:assert/strict');
const Registry = require('../company-registry-2025.js');
const Data = require('../cluster-data.js');
require('../cluster-i18n.js');
const Geography = require('../industrial-geography.js');

test('2025 direct employment preserves operator totals, shared-site scope and empty cells', () => {
  const staff = Registry.directEmployees2025ByOperator;
  assert.equal(Object.keys(staff).length, 52);
  assert.equal(Object.values(staff).filter(value => value != null).length, 46);
  assert.equal(Object.values(staff).reduce((sum, value) => sum + (value ?? 0), 0), 19506);
  assert.deepEqual(Object.entries(staff).filter(([, value]) => value === null).map(([id]) => id), [
    'industrial-solutions', 'tamara-2009', 'belovo-paper', 'keraminzhenering', 'keram-invest', 'zaharni-zavodi',
  ]);
  const roster = Data.createCompanyRoster();
  for (const [ids, count, operator] of [
    [['ba-glass-plovdiv', 'ba-glass-sofia'], 592, 'ba-glass'],
    [['znhv-puklina', 'ognyanovo-k'], 189, 'ognyanovo-k'],
  ]) {
    ids.forEach(id => {
      const row = roster.find(company => company.id === id);
      assert.equal(row.directEmployees2025, count);
      assert.equal(row.staffOperatorId, operator);
      assert.equal(row.staffSharedAcrossSites, true);
    });
  }
  assert.equal(roster.find(company => company.id === 'polysan').directEmployees2025, 1);
  assert.equal(roster.find(company => company.id === 'villeroy-boch').directEmployees2025, 2604);
  assert.equal(roster.find(company => company.id === 'lukoil').directEmployees2025, 1176);
  assert.equal(Registry.records.find(company => company.id === 'svilosa').directEmployees2025, 13);
  assert.ok(!roster.some(company => company.id === 'svilosa'));
  assert.ok(Registry.records.every(company => company.directEmployees2025 === null || Number.isInteger(company.directEmployees2025)));
});

test('the 2025 register retains exact totals, null cells and reported zeros', () => {
  assert.equal(Registry.records.length, 54);
  assert.equal(new Set(Registry.records.map(row => row.id)).size, 54);
  assert.equal(Registry.records.reduce((sum, row) => sum + (row.verifiedEmissions2025T ?? 0), 0), 6515116);
  assert.equal(Registry.records.reduce((sum, row) => sum + row.freeAllowances2025Eua, 0), 5735783);
  assert.deepEqual(Registry.records.filter(row => row.verifiedEmissions2025T === null).map(row => row.id), [
    'industrial-solutions', 'polysan', 'tamara-2009', 'belovo-paper', 'keram-invest', 'nikom-97',
  ]);
  assert.equal(Registry.records.filter(row => row.verifiedEmissions2025T === 0).length, 6);
  const plovdiv = Registry.records.find(row => row.id === 'ba-glass-plovdiv');
  const sofia = Registry.records.find(row => row.id === 'ba-glass-sofia');
  assert.deepEqual([plovdiv.verifiedEmissions2025T, plovdiv.freeAllowances2025Eua], [104645, 76129]);
  assert.deepEqual([sofia.verifiedEmissions2025T, sofia.freeAllowances2025Eua], [53901, 49128]);
});

test('expanded profiles preserve every 2024 baseline without inventing model scores', () => {
  const baseline = Data.createDefaultCompanies();
  const roster = Data.createCompanyRoster();
  assert.equal(roster.length, 57);
  assert.equal(roster.filter(row => row.registry2025Provided).length, 53);
  assert.ok(!roster.some(row => row.id === 'svilosa'));
  baseline.forEach(old => {
    const current = roster.find(row => row.id === old.id);
    assert.equal(current.emissions2024Kt, old.emissions2024Kt, old.id);
    assert.equal(current.emissionsKt, old.emissionsKt, old.id);
    assert.deepEqual(current.factors, old.factors, old.id);
  });
  assert.equal(roster.filter(row => !row.modelAssessed).length, 34);
  assert.ok(roster.filter(row => !row.modelAssessed).every(row => row.factors === undefined && row.emissions2024Kt === undefined));
  assert.ok(roster.filter(row => row.registry2025Provided).every(row => /[А-Яа-я]/.test(row.companyBg) && row.mainActivity.en && row.mainActivity.bg && row.registryInstallation.bg));
});

test('BG-45 has a single marker at the Gorna Oryahovitsa plant and its own activity', () => {
  const mapped = Geography.getCompanies(2025);
  const plant = mapped.find(row => row.id === 'zaharni-zavodi');
  assert.equal(plant.companyBg, 'Захарни заводи Етанол АД');
  assert.equal(plant.registryInstallation.bg, 'Захарни заводи АД');
  assert.equal(plant.mainActivityId, 'ethanol');
  assert.deepEqual([plant.verifiedEmissions2025T, plant.freeAllowances2025Eua], [22477, 17422]);
  assert.equal(plant.geography.regionId, 'BG32');
  assert.deepEqual([plant.geography.latitude, plant.geography.longitude], [43.1378, 25.71325]);
  const markers = Geography.mapTraces(mapped).filter(trace => trace.meta?.layer === 'analysis')
    .flatMap(trace => trace.customdata).filter(point => point[1] === plant.company);
  assert.equal(markers.length, 1);
  assert.deepEqual(markers[0].slice(2, 4), ['Gorna Oryahovitsa', 'Veliko Tarnovo']);
});

test('all new operators appear on the geography, with 2025 sums independent of historical emissions', () => {
  const mapped = Geography.getCompanies(2025);
  assert.equal(mapped.length, 54);
  assert.equal(mapped.filter(row => row.registry2025Provided).length, 53);
  assert.ok(Math.abs(Geography.sumEmissions(mapped) - 6508.565) < 1e-8);
  assert.ok(Math.abs(Geography.sumEmissions(Geography.getCompanies(2024)) - 6462.515) < 1e-8);
  const validRegions = new Set(Data.STATISTICAL_REGIONS.map(region => region.id));
  mapped.forEach(row => {
    assert.ok(validRegions.has(row.geography.regionId), row.id);
    assert.ok(row.geography.latitude > 41 && row.geography.latitude < 45, row.id);
    assert.ok(row.geography.longitude > 22 && row.geography.longitude < 29, row.id);
  });
  const model = Geography.bubbleModel(mapped, 'activity', undefined, { includeContext: false });
  assert.equal(model.groups.reduce((sum, group) => sum + group.count, 0), 54);
  assert.equal(model.positions.size, 54);
  assert.ok(model.groups.some(group => group.key === 'ceramics' && group.count === 15));
  assert.equal(model.groups.find(group => group.key === 'supplemental-amylum').emissionsText, 'Not available');
  const mixed = Geography.bubbleModel(mapped, 'region', undefined, { includeContext: true });
  assert.ok(Math.abs(mixed.groups.reduce((sum, group) => sum + group.emissionsKt, 0) - 6508.565) < 1e-8, '2024 energy context must not enter 2025 regional totals');
  assert.equal(mixed.groups.reduce((sum, group) => sum + group.contextCount, 0), 28);
  assert.equal(mapped.find(row => row.id === 'keraminzhenering').geography.locality, 'Bagrentsi');
  assert.equal(mapped.find(row => row.id === 'sma-mineral').geography.regionId, 'BG34');
  const traces = Geography.mapTraces(mapped).filter(trace => trace.meta?.layer === 'analysis');
  assert.equal(traces.reduce((sum, trace) => sum + trace.x.length, 0), 54);
  const unknown = traces.flatMap(trace => trace.marker.symbol).filter(symbol => symbol === 'circle-open');
  assert.equal(unknown.length, 7); // six empty 2025 cells plus the retained Amylum profile
});
