(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./carbon-registry.js'));
  else root.CarbonModel = factory(root.CarbonRegistry);
})(globalThis, function (registry) {
  'use strict';
  const years = [2027, 2028, 2029, 2030, 2031];
  const extendedYears = [...years, 2032, 2033, 2034];
  const period = state => state.horizon === 2034 ? extendedYears : years;
  const baseYear = 2025;
  const firstYear = 2012;
  const finite = Number.isFinite;

  // Remaining percentage of the benchmark-based quantity for eligible production,
  // not a percentage of actual emissions. Directive 2003/87/EC, Arts 10a(1a), 10b(4).
  const factors = {
    cbam: [97.5, 95, 90, 77.5, 51.5, 39, 26.5, 14, 0],
    lessExposed: [30, 22.5, 15, 7.5, 0],
  };
  function factor(mode, year) {
    return factors[mode][Math.min(year - 2026, factors[mode].length - 1)];
  }

  // Infer a scenario split, never a legal classification. Use only 2028–30,
  // after the 2028 step in the process-emissions rules. Check both intervals
  // against the CBAM curve, allowing for whole-EUA rounding in the plan.
  function estimatedShare(plan) {
    const [a, b, c] = plan.slice(2);
    if (![a,b,c].every(finite) || c <= 0 || b <= c) return 0;
    const perPoint = (a - c) / (factor('cbam', 2028) - factor('cbam', 2030));
    const expected = c + perPoint * (factor('cbam', 2029) - factor('cbam', 2030));
    const covered = perPoint * factor('cbam', 2030);
    if (Math.abs(b - expected) > 1 || covered > c + 2) return 0;
    return Math.abs(c - covered) <= 2 ? 100 : Math.round(10000 * covered / c) / 100;
  }

  function allocation(state, year) {
    const { allocationMode, plan, cbamShare, benchmark } = state;
    if (allocationMode === 'manual') {
      return year === 2026 ? plan[0] ?? '' : state.allowances[year - 2027];
    }
    if (allocationMode !== 'plan') {
      const pct = factor(allocationMode, year);
      if (pct === 0) return 0;
      return finite(benchmark) && benchmark >= 0 ? Math.round(benchmark * pct / 100) : '';
    }
    // The published annual allocations already include the applicable factors.
    if (year <= 2030) return plan[year - 2026] ?? '';
    if (!finite(plan[4]) || !finite(cbamShare) || cbamShare < 0 || cbamShare > 100) return '';
    const covered = plan[4] * cbamShare / 100;
    const residual = state.residual === 'carry' ? plan[4] - covered : 0;
    return Math.round(residual + covered * factor('cbam', year) / factor('cbam', 2030));
  }

  function purchase(emissions, free, price) {
    if (![emissions, free, price].every(value => finite(value) && value >= 0)) return null;
    const required = Math.max(0, emissions - free);
    return { required, surplus: Math.max(0, free - emissions), cost: required * price };
  }

  function records(company, market, fromYear = 2020) {
    const [site, verified = [], allocated = [], plan = [], extra = []] = registry[company.id] || [];
    const history = market.filter(row => row.year >= Math.max(firstYear, fromYear) && row.year <= baseYear).map(({ year, priceEur }) => {
      const current = year === baseYear;
      const emissions = current ? company.verifiedEmissions2025T ?? extra[0] : verified[year - firstYear];
      const free = current ? company.freeAllowances2025Eua ?? extra[1] : allocated[year - firstYear];
      return { year, emissions, free, price: priceEur, purchase: purchase(emissions, free, priceEur) };
    });
    return { site, history, plan };
  }

  // Median of all pairwise annual log slopes. Use a constant baseline for short
  // series or shutdowns. Limit extrapolation of unusually volatile production.
  function trend(history) {
    const observed = history.filter(row => finite(row.emissions));
    const positive = observed.filter(row => row.emissions > 0);
    if (positive.length < 3 || observed.at(-1)?.year !== baseYear || !observed.at(-1)?.emissions) return null;
    const slopes = [];
    positive.forEach((b, index) => {
      for (const a of positive.slice(0, index)) {
        slopes.push(Math.log(b.emissions / a.emissions) / (b.year - a.year));
      }
    });
    slopes.sort((a, b) => a - b);
    const mid = Math.floor(slopes.length / 2);
    const median = (slopes[mid] + slopes[slopes.length - 1 - mid]) / 2;
    return Math.max(-10, Math.min(10, Math.round(Math.expm1(median) * 1000) / 10));
  }

  function defaults(record, prices) {
    const last = record.history.at(-1);
    const rate = trend(record.history);
    return {
      emissions: last.emissions ?? '', free: last.free ?? '', price: last.price,
      growth: rate ?? 0, scenario: 'base', horizon: 2031,
      prices: [...prices.base],
      allocationMode: record.plan.length === 5 && record.plan.every(finite) ? 'plan' : 'manual',
      plan: [...record.plan], cbamShare: estimatedShare(record.plan), residual: 'carry',
      benchmark: '', allowances: extendedYears.map(year => record.plan[year - 2026] ?? last.free ?? ''),
      technology: '', start: years[0], unit: 'percent', reduction: 15, capex: 0, opex: 0,
      importYear: years[0], imports: [], certificatePrice: '', otherMass: 0,
    };
  }

  function forecast(state) {
    const { emissions, growth, prices, reduction, start, unit, capex, opex } = state;
    const projection = period(state);
    const allowances = projection.map(year => allocation(state, year));
    if (![emissions, growth, reduction, capex, opex].every(finite) ||
        emissions < 0 || growth < -100 || growth > 100 || capex < 0 ||
        reduction < 0 || !extendedYears.includes(start) || (unit === 'percent' && reduction > 100)) return null;
    if (!projection.every((year, i) => [prices[i], allowances[i]].every(n => finite(n) && n >= 0))) return null;
    const totals = { emissions: 0, avoided: 0, cost: 0, afterCost: 0, saving: 0, net: 0, avoidedPurchases: 0 };
    const rows = projection.map((year, i) => {
      const price = prices[i];
      const free = allowances[i];
      const baseline = Math.round(emissions * (1 + growth / 100) ** (year - baseYear));
      const target = unit === 'percent' ? baseline * reduction / 100 : reduction;
      const avoided = year >= start ? Math.min(baseline, Math.round(target)) : 0;
      const after = baseline - avoided;
      const beforePurchase = purchase(baseline, free, price);
      const afterPurchase = purchase(after, free, price);
      const saved = beforePurchase.cost - afterPurchase.cost;
      const net = saved - (year >= start ? opex : 0) - (year === start ? capex : 0);
      totals.emissions += baseline;
      totals.avoided += avoided;
      totals.cost += beforePurchase.cost;
      totals.afterCost += afterPurchase.cost;
      totals.avoidedPurchases += beforePurchase.required - afterPurchase.required;
      totals.saving += saved;
      totals.net += net;
      return { year, price, free, baseline, avoided, after, beforePurchase, afterPurchase, saved, net };
    });
    return { totals, rows };
  }

  // Importer-wide threshold. Adjustments are expressed in certificates after
  // conversion under the applicable CBAM rules, not a flat share of EU ETS.
  const sectors = ['steel', 'aluminium', 'cement', 'fertilisers', 'hydrogen', 'electricity'];
  const massBased = sector => sector !== 'electricity' && sector !== 'hydrogen';
  function imports(lines, otherMass, price) {
    if (![otherMass, price].every(n => finite(n) && n >= 0) || !lines.length) return null;
    if (lines.some(line => !sectors.includes(line.sector) || line.quantity <= 0 ||
      ![line.quantity, line.intensity, line.adjustment, line.credit].every(n => finite(n) && n >= 0))) return null;
    const mass = lines.reduce((sum, line) => sum + (massBased(line.sector) ? line.quantity : 0), otherMass);
    const rows = lines.map(line => {
      const exempt = massBased(line.sector) && mass <= 50;
      const embedded = line.quantity * line.intensity;
      const certificates = exempt ? 0 : Math.max(0, embedded - line.adjustment - line.credit);
      return { exempt, embedded, certificates, cost: price * certificates };
    });
    const certificates = rows.reduce((sum, line) => sum + line.certificates, 0);
    return { rows, mass, certificates, cost: price * certificates };
  }

  return { years, extendedYears, period, factor, estimatedShare, allocation, baseYear, firstYear,
    purchase, records, trend, defaults, forecast, sectors, imports };
});
