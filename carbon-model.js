(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./carbon-registry.js'));
  else root.CarbonModel = factory(root.CarbonRegistry);
})(globalThis, function (registry) {
  'use strict';
  const years = [2027, 2028, 2029, 2030, 2031];
  const baseYear = 2025;
  const finite = Number.isFinite;

  function purchase(emissions, free, price) {
    if (![emissions, free, price].every(value => finite(value) && value >= 0)) return null;
    const required = Math.max(0, emissions - free);
    return { required, surplus: Math.max(0, free - emissions), cost: required * price };
  }

  function records(company, market) {
    const [site, verified = [], allocated = [], plan = [], extra = []] = registry[company.id] || [];
    const history = market.filter(row => row.year >= 2020 && row.year <= baseYear).map(({ year, priceEur }) => {
      const current = year === baseYear;
      const emissions = current ? company.verifiedEmissions2025T ?? extra[0] : verified[year - 2020];
      const free = current ? company.freeAllowances2025Eua ?? extra[1] : allocated[year - 2020];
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
      growth: rate ?? 0, scenario: 'base',
      prices: [...prices.base],
      // Allocation after 2030 is a modelling assumption, not a registry entry.
      allowances: years.map(year => record.plan[Math.min(year, 2030) - 2026] ?? last.free ?? ''),
      technology: '', start: years[0], unit: 'percent', reduction: 15, capex: 0, opex: 0,
      importYear: years[0], imports: [], certificatePrice: '', otherMass: 0,
    };
  }

  function forecast(state) {
    const { emissions, growth, prices, allowances, reduction, start, unit, capex, opex } = state;
    if (![emissions, growth, reduction, capex, opex].every(finite) ||
        emissions < 0 || growth < -100 || growth > 100 || capex < 0 ||
        reduction < 0 || !years.includes(start) || (unit === 'percent' && reduction > 100)) return null;
    if (!years.every((year, i) => [prices[i], allowances[i]].every(n => finite(n) && n >= 0))) return null;
    const totals = { emissions: 0, avoided: 0, cost: 0, afterCost: 0, saving: 0, net: -capex, avoidedPurchases: 0 };
    const rows = years.map((year, i) => {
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
      totals.net += saved - (year >= start ? opex : 0);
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

  return { years, baseYear, purchase, records, trend, defaults, forecast, sectors, imports };
});
