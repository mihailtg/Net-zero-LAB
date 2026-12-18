(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(root, require('./carbon-model.js'));
  else root.EtsCosts = factory(root, root.CarbonModel);
})(globalThis, function (root, model) {
  'use strict';
  const bgnPerEuro = 1.95583;
  // Company disclosures in thousands of BGN. Cash paid, expense and the value
  // of the registry shortfall are distinct measures. Never fill one from another.
  const reports = {
    'ba-glass': [
      // Cash flows on p. 25 match note 7 on p. 58 for both years.
      ['https://portal.registryagency.bg/CR/api/Documents/e0358562346846f0ae7427fc7da1d91c#page=25',
        [2022, 658, null], [2023, 30968, null]],
    ],
    keros: [
      ['https://portal.registryagency.bg/CR/api/Documents/2b60ca93691b41b29053fa2cc6d493ca#page=17',
        [2023, null, 2, 'services'], [2024, null, 5, 'services']],
    ],
    rubin: [
      ['https://portal.registryagency.bg/CR/api/Documents/bb709a3997d4435d94c433b7940d52ae#page=27',
        [2021, null, 2577], [2022, null, 6050]],
      ['https://portal.registryagency.bg/CR/api/Documents/b713ea03e3464a089858ea0379706a84#page=20',
        [2023, null, 4187], [2024, null, 3800]],
    ],
    amylum: [
      ['https://portal.registryagency.bg/CR/api/Documents/66c4864579a34232acec5f14994c9387#page=56',
        [2021, null, 5113, 'production'], [2022, null, 7362, 'production']],
      ['https://portal.registryagency.bg/CR/api/Documents/aa8d753e8b044f348dea1852eb01d69c#page=57',
        [2023, null, 8008, 'production'], [2024, null, 5392, 'production']],
    ],
    kcm: [
      ['https://portal.registryagency.bg/CR/api/Documents/331b3bba9b0543cd9519ee5e9dd8438d#page=52',
        [2024, null, 0, 'surrender']],
      ['https://portal.registryagency.bg/CR/api/Documents/0862d6b52b864896860123c849208351#page=54',
        [2025, null, 0, 'surrender']],
    ],
    neochim: [
      ['https://www.neochim.bg/i/2015/4_Neochim%20Notes%20BG.pdf#page=27',
        [2014, null, 39], [2015, null, 2650]],
      ['https://www.neochim.bg/i/2017/4Neochim_FS_2017.pdf#page=35',
        [2016, null, 2496]],
      ['https://www.neochim.bg/i/2018/3Neochim_FS_2018_final.pdf#page=48',
        [2017, null, 3341]],
      ['https://www.neochim.bg/files/investors/OSA2020/6_GFO_Neochim_2019.pdf#page=42',
        [2018, 14469, 12802]],
      ['https://www.neochim.bg/files/investors/2021/5_GFO_Individualen_2020.pdf#page=38',
        [2019, 5528, 7063], [2020, 14125, 10087]],
      ['https://neochim.bg/files/investors/2023/7_GFO_Neochim_2022.pdf#page=45',
        [2021, 24952, 22377], [2022, 36965, 40003]],
      ['https://www.neochim.bg/i/OSA2025/7_Samost_GFO_Neochim_2024.pdf#page=37',
        [2023, 4641, 0], [2024, 0, 0]],
      ['https://financialfilings.com/filings/neochim-ad/annual-report/2026/34728448/',
        [2025, 6836, 16959]],
    ],
    lukoil: [
      ['https://portal.registryagency.bg/CR/api/Documents/b10956877e1043c9a93f9bb0c3d010d7#page=13',
        [2014, null, 28494], [2015, null, 20112]],
      ['https://portal.registryagency.bg/CR/api/Documents/82d22f7754394ce9984340839ae46e63#page=13',
        [2016, null, 20752], [2017, null, 21482]],
      ['https://portal.registryagency.bg/CR/api/Documents/f30b24f0ee2c4765910ef0260a6c2e03#page=14',
        [2018, null, 31941]],
      ['https://portal.registryagency.bg/CR/api/Documents/ca5c0f06b7a44735af0a2c7a2ddbb2b7#page=16',
        [2019, null, 65301], [2020, null, 51535]],
      // In 2021 the operator describes settlement by the processing principal.
      // Do not treat the gross provision as either the operator's payment or its net expense.
      ['https://portal.registryagency.bg/CR/api/Documents/dd50d28ea4ba4b318abf13a3953e41a9#page=18',
        [2021, null, null, 'principal']],
      ['https://portal.registryagency.bg/CR/api/Documents/dfd8a1a4af024fbead2ffa75aafe3ef1#page=16',
        [2022, null, 141883], [2023, null, 126956]],
      ['https://portal.registryagency.bg/CR/api/Documents/7033eb3df48c48139819c4c1c9f823a6#page=16',
        [2024, null, 75643, 'net'], [2025, null, 48746, 'net']],
    ],
  };

  // Subsets of purchases and purchases without an identified cash flow.
  // Original units, never folded into the company-wide cash or expense totals.
  const purchases = {
    'zaharni-zavodi': {
      2019: [2193851, 'BGN', 'chpSpent', 'https://www.dker.bg/uploads/reshenia/2020/res_c_28_20.pdf#page=158'],
      2020: [376000, 'BGN', 'chpSpent', 'https://www.dker.bg/uploads/reshenia/2021/res-c26-2021.pdf#page=195'],
      2021: [830000, 'BGN', 'chpSpent', 'https://www.dker.bg/uploads/_CGCalendar/2022/rep_prices_te_05_2022.pdf#page=121'],
      2022: [4974000, 'BGN', 'chpSpent', 'https://www.dker.bg/uploads/reshenia/2023/res-c12-2023.pdf#page=171'],
      2023: [2662000, 'BGN', 'chp', 'https://www.dker.bg/uploads/reshenia/2024/res-c-16-2024.pdf#page=199'],
      2024: [396000, 'BGN', 'chp', 'https://www.dker.bg/uploads/reshenia/2025/res-c-24-2025.pdf#page=205'],
      2025: [506000, 'EUR', 'chp', 'https://www.dker.bg/uploads/_CGCalendar/2026/rep_ceni_toplo_09062026.pdf#page=140'],
    },
    solvay: {
      2020: [8755000, 'BGN', 'related', 'https://portal.registryagency.bg/CR/api/Documents/7003e1351d944424a45eac3bd0d43ff3#page=74'],
      2021: [22373000, 'BGN', 'related', 'https://portal.registryagency.bg/CR/api/Documents/b817deac384440fa93e0a5a01f539677#page=78'],
      2022: [5766000, 'BGN', 'related', 'https://portal.registryagency.bg/CR/api/Documents/b817deac384440fa93e0a5a01f539677#page=78'],
      2023: [13965000, 'BGN', 'related', 'https://portal.registryagency.bg/CR/api/Documents/317841f9c789410cb8ad6db54ed41c32#page=78'],
      2024: [3801000, 'BGN', 'related', 'https://portal.registryagency.bg/CR/api/Documents/317841f9c789410cb8ad6db54ed41c32#page=78'],
    },
    kcm: {
      2024: [0, 'BGN', 'none', 'https://portal.registryagency.bg/CR/api/Documents/331b3bba9b0543cd9519ee5e9dd8438d#page=52'],
    },
  };

  const reportId = id => id === 'ba-glass-plovdiv' || id === 'ba-glass-sofia' ? 'ba-glass' : id;

  function buildRows(companies, market) {
    const seen = new Set();
    return companies.flatMap(company => {
      const { site, history } = model.records(company, market, model.firstYear);
      const disclosed = new Map();
      const id = reportId(company.id);
      // One financial statement covers both BA Glass installations.
      // Attach it once for the current selection regardless of the sort order.
      for (const [source, ...years] of seen.has(id) ? [] : reports[id] || []) {
        for (const [year, paid, expense, basis] of years) {
          disclosed.set(year, { source, paid: paid == null ? null : paid * 1000,
            expense: expense == null ? null : expense * 1000, basis, joint:id === 'ba-glass' });
        }
      }
      if (!seen.has(id)) {
        for (const [year, [value, unit, scope, source]] of Object.entries(purchases[id] || {})) {
          disclosed.set(+year, {source, ...disclosed.get(+year), purchases:convert(value,unit,'BGN'), scope});
        }
      }
      seen.add(id);
      return history.map(({ year, price, emissions, free, purchase }) => ({
        company, site, year, price, emissions, free,
        shortfall: purchase?.required ?? null,
        estimate: purchase ? Math.round(purchase.cost * 100) / 100 : null,
        paid: null, purchases: null, expense: null, source: null, ...disclosed.get(year),
      }));
    });
  }

  function summarize(rows, key) {
    const known = rows.map(r => r[key]).filter(Number.isFinite);
    const cents = known.reduce((sum, amount) => sum + Math.round(amount * 100), 0);
    return { value: known.length ? cents / 100 : null, count: known.length };
  }

  function convert(value, from, to) {
    if (!Number.isFinite(value)) return null;
    if (from === to) return value;
    return from === 'EUR' ? value * bgnPerEuro : value / bgnPerEuro;
  }

  const initial = { company: '', year: model.baseYear, currency: 'BGN', reportsOnly: false, metric:'paid' };
  const state = {...initial};
  let panel, rows, companies, years, marketData;
  const bg = () => root.getLanguage() === 'bg';
  const t = (en, bulgarian) => bg() ? bulgarian : en;
  const esc = value => root.escapeHtml(String(value ?? ''));
  const name = co => root.companyProfileText(root.companyDisplayName(co));
  const link = (url, title) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${title} ↗</a>`;
  const num = (x, decimals = 0) => Number.isFinite(x)
    ? x.toLocaleString(t('en-GB','bg-BG'), {useGrouping:'always', minimumFractionDigits:decimals, maximumFractionDigits:decimals}) : '—';
  const currency = () => state.currency === 'EUR' ? '€' : t('BGN', 'лв.');
  const origin = key => key === 'estimate' ? 'EUR' : 'BGN';
  const amount = (row, key) => convert(row[key], origin(key), state.currency);
  const expenseLabel = row => ({
    net:t('net','нетен'), principal:t('settled by principal','за сметка на възложителя'),
    production:t('cost of sales','в себестойността'), surrender:t('allowance write-off','за отписване'),
    services:t('external services','външни услуги'),
  })[row.basis] || '';
  const scopeLabel = row => ({
    related:t('Related parties only','Само свързани лица'),
    chpSpent:t('Spent by Gorna Oryahovitsa CHP','Изразходвани от ТЕЦ Горна Оряховица'),
    chp:t('Gorna Oryahovitsa CHP only','Само ТЕЦ Горна Оряховица'),
    none:t('No purchases','Без покупки'),
  })[row.scope] || '';
  const jointLabel = () => t('Total for Sofia and Plovdiv','Общо за София и Пловдив');
  const noteSource = row => row.joint ? row.source.split('#')[0] + '#page=58' : '';
  const labels = () => ({
    company:t('Company','Компания'), year:t('Year','Година'), paid:t('Cash paid','Платено за квоти'),
    expense:t('Reported expense','Отчетен разход'), estimate:t('Estimated cost','Оценка на разхода'),
    purchases:t('Disclosed purchases','Оповестени покупки'),
    free:t('Free EUA','Безплатни квоти'), emissions:t('Emissions','Емисии'),
    shortfall:t('Shortfall','Недостиг'), source:t('Report','Отчет'),
    all:t('All companies','Всички компании'), period:t('All years','Всички години'),
  });
  function options(pairs, selected) {
    return pairs.map(([value, title]) =>
      `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(title)}</option>`).join('');
  }

  function refreshRows() {
    const roster = state.company ? companies.filter(co => co.id === state.company) : companies;
    rows = buildRows(roster, marketData);
  }

  function filteredRows(allYears = false) {
    return rows.filter(r => (allYears || !state.year || state.year === r.year) && (!state.reportsOnly || r.source));
  }

  function summary(list) {
    const l = labels();
    const metrics = ['paid','expense','estimate'];
    if (state.company && rows.some(r => r.scope)) metrics.splice(1,0,'purchases');
    return metrics.map(key => {
      const { value, count } = summarize(list, key);
      const total = convert(value, origin(key), state.currency);
      const unit = state.year ? t('companies','компании') : state.company ? t('years','години') : t('records','записа');
      const coverage = !count ? t('No available data','Няма налични данни')
        : key === 'paid' && state.company && list.some(r => r.joint) ? jointLabel()
        : key === 'purchases' && list.length === 1 ? scopeLabel(list[0])
        : list.length === 1 ? (key === 'estimate' ? t('Registry estimate','По данни от регистъра') : t('Company report','Фирмен отчет'))
        : `${t('Data for', 'Данни за')} ${count} ${t('of','от')} ${list.length} ${unit}`;
      return `<button type="button" class="ec-stat" data-ec-metric="${key}" aria-pressed="${key === state.metric}">
        <span>${l[key]}</span>
        <strong>${total == null ? '—' : num(total, 2) + ' ' + currency()}</strong>
        <small>${coverage}</small></button>`;
    }).join('');
  }

  function annualChart() {
    const metric = state.metric;
    const selected = filteredRows(true);
    const contributors = new Set(selected.filter(row => Number.isFinite(row[metric])).map(row => name(row.company)));
    const series = years.map(year => {
      const { value, count } = summarize(selected.filter(r => r.year === year), metric);
      return { year, count, value:convert(value, origin(metric), state.currency) };
    });
    const peak = Math.max(1, ...series.map(point => point.value || 0));
    const scale = peak >= 1e6 ? 1e6 : peak >= 1000 ? 1000 : 1;
    const units = scale === 1e6 ? t('million ', 'млн. ') : scale === 1000 ? t('thousand ', 'хил. ') : '';
    const joint = metric === 'paid' && selected.some(r => r.joint);
    const scope = joint && state.company ? jointLabel() : metric === 'purchases'
      ? scopeLabel(selected.find(r => r.scope === 'chp') || selected.find(r => r.scope) || {}) : '';
    const heading = [labels()[metric], contributors.size === 1 && !joint && esc([...contributors][0]), scope].filter(Boolean).join(' · ');
    const chart = series.map(({year, count, value}) => {
      const title = year + ' · ' + (value == null ? t('No data','Няма данни') :
        num(value,2) + ' ' + currency() + ' · ' + t('Companies','Компании') + ' ' + count);
      const label = value > 0 && value / scale < 0.1 ? '&lt;' + num(0.1,1) : num(value == null ? null : value / scale, value ? 1 : 0);
      return `<button type="button" class="ec-bar" data-year="${year}" aria-pressed="${state.year === year}"
          title="${esc(title)}" aria-label="${esc(title)}">
          <span>${label}</span><i style="height:${value ? Math.max(1, value / peak * 72) : 0}%"></i><b>${year}</b></button>`;
    }).join('');
    return `<div class="ec-chart-heading"><h2>${heading} · ${units}${currency()}</h2>
      <small>${t('Select a measure above or a year below.', 'Изберете показател горе или година от графиката.')}</small></div>
      ${contributors.size ? `<div class="ec-chart" aria-label="${heading}" role="group">${chart}</div>`
        : `<div class="ec-empty">${t('No figures for this measure.', 'Няма данни за този показател.')}</div>`}`;
  }

  function table(list) {
    const l = labels();
    const unit = currency();
    const money = key => l[key] + ' · ' + unit;
    const columns = [state.company ? l.year : l.company, money('paid'), money('purchases'), money('expense'), l.source,
      money('estimate'), l.shortfall + ' · EUA', l.emissions + ' · t CO₂e', l.free + ' · EUA', '€/EUA'];
    const body = list.map(row => {
      const first = state.company ? row.year :
        `<button type="button" data-company="${esc(row.company.id)}">${esc(name(row.company))}</button>
        <small>${[!state.year ? row.year : '', row.site ? 'BG-' + row.site : ''].filter(Boolean).join(' · ')}</small>`;
      return `<tr><th scope="row">${first}</th>
        <td>${num(amount(row, 'paid'),2)}${row.joint ? `<small>${jointLabel()}</small>` : ''}</td>
        <td>${num(amount(row,'purchases'),2)}${row.scope ? `<small>${scopeLabel(row)}</small>` : ''}</td>
        <td>${num(amount(row, 'expense'),2)}${row.basis ? `<small>${expenseLabel(row)}</small>` : ''}</td>
        <td>${row.source ? link(row.source, row.scope?.startsWith('chp') ? t('EWRC','КЕВР') : l.source) : '—'}
          ${row.joint ? `<small>${link(noteSource(row),t('Note 7','Бел. 7'))}</small>` : ''}</td>
        <td>${num(amount(row, 'estimate'),2)}</td><td>${num(row.shortfall)}</td>
        <td>${num(row.emissions)}</td><td>${num(row.free)}</td><td>${num(row.price,2)}</td></tr>`;
    }).join('');
    return `<div class="ec-table" role="region" aria-label="${l.company} · EU ETS" tabindex="0">
      <table><thead><tr>${columns.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead>
      <tbody>${body}</tbody></table></div>`;
  }

  function methodology() {
    return `<details><summary>${t('How to read the figures and sources','Как да четете данните и източници')}</summary>
      <p>${t('Disclosed purchases may cover a subset of transactions or a different payment period. Solvay covers related parties only. The figures for the sugar factory are for Gorna Oryahovitsa CHP alone. They are excluded from the company payment totals. In 2022 and 2023 the BA Glass cash outflow for intangible assets matches the allowances acquired in note 7. Both sites share one annual payment, counted once.',
        'Оповестените покупки може да обхващат само част от сделките или да са платени през друга година. При „Солвей Соди“ са посочени само покупки от свързани лица. За „Захарни заводи“ са показани средства само за ТЕЦ „Горна Оряховица“. Тези суми са извън общите плащания. При „БиЕй Глас България“ паричният поток за покупка на нематериални активи през 2022 и 2023 г. съвпада изцяло с придобитите квоти в бележка 7. Сумата за двата завода се отчита веднъж.')}</p>
      <p>${t('Cash paid is the annual cash outflow for allowances disclosed by the company. Reported expense follows its income statement. LUKOIL reports a net expense for 2024–2025. In 2021 its processing principal bore the difference. The columns measure different things and must not be added together.',
        '„Платено за квоти“ е паричният поток за покупка на квоти, оповестен от дружеството за годината. „Отчетен разход“ е стойността в отчета за доходите. „Лукойл“ публикува нетен разход за 2024–2025 г. През 2021 г. разликата е за сметка на възложителя по договора за преработка. Колоните измерват различни величини и не се събират.')}</p>
      <p>${t('Estimated cost = max(0, verified emissions − total free allowances) × the annual average auction price from Infographics. The estimate covers the indicated installation for the emissions year. It excludes banked allowances, negotiated prices and payment timing. Company accounts may cover more installations.',
        'Оценката е недостигът на квоти по средната годишна тръжна цена от „Инфографики“. Недостигът е положителната разлика между верифицираните емисии и общото безплатно разпределение за посочената инсталация през годината на емисиите. Оценката не отчита натрупани квоти, договорени цени и момент на плащане. Фирменият отчет може да включва повече инсталации.')}</p>
      <p>${t('Disclosures are in BGN or EUR. Auction prices are in EUR. Values use 1 EUR = 1.95583 BGN. Totals include only available observations and coverage varies by year. The chart always shows all years for the selected company or the entire roster.',
        'Данните от отчетите са в левове или евро, а тръжните цени са в евро. Преизчислението е по курс 1 евро = 1,95583 лв. Сумите включват само наличните данни и обхватът се променя по години. Графиката показва всички години за избраната компания или за целия списък.')}</p>
      <div class="ec-links">${link(root.ClusterData.ETS_REGISTRY_URL,t('Union Registry','Регистър на ЕС'))}
        ${link('https://doi.org/10.5281/zenodo.24013118','J. Abrell · EU ETS Data Package · 06.11.2026')}
        ${link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}
        ${link('https://www.ecb.europa.eu/euro/changeover/bulgaria/html/index.en.html', t('ECB exchange rate', 'Курс на ЕЦБ'))}</div>
    </details>`;
  }

  function draw() {
    const l = labels();
    const list = filteredRows();
    if (state.company) list.sort((a,b) => b.year - a.year);
    else list.sort((a,b) => Number(!!b.source) - Number(!!a.source) || b.year - a.year ||
      (b.paid ?? -1) - (a.paid ?? -1) || (b.estimate ?? -1) - (a.estimate ?? -1));
    const selection = companies.find(co => co.id === state.company);
    const site = selection && rows.find(row => row.company.id === selection.id)?.site;
    const companyTitle = selection ? esc(name(selection)) + (site ? ' · BG-' + site : '') : l.all;
    const period = state.year || (years[0] + '–' + years.at(-1));
    const open = panel.querySelector('details')?.open;
    panel.innerHTML = `<div class="ec-card">
      <div class="ec-toolbar">
        <label>${l.company}<select id="ecCompany">${options([['', l.all], ...companies.map(co => [co.id, name(co)])], state.company)}</select></label>
        <label>${l.year}<select id="ecYear">${options([[0, l.period], ...years.slice().reverse().map(y => [y,y])], state.year)}</select></label>
        <label>${t('Currency','Валута')}<select id="ecCurrency">${options([['BGN',t('BGN','Лева')],['EUR',t('EUR','Евро')]],state.currency)}</select></label>
        <button type="button" class="cc-btn" id="ecReset">${t('Reset','Нулирай')}</button>
        <button type="button" class="cc-btn cc-primary" id="ecCsv" ${list.length ? '' : 'disabled'}>${t('Export CSV','Изтегли CSV')}</button>
      </div>
      <div class="ec-stats" aria-live="polite">${summary(list)}</div>
      ${annualChart()}
    </div>
    <div class="ec-card" id="ecBreakdown">
      <div class="ec-row"><h2>${companyTitle} · ${period}</h2>
        <label class="ec-check"><input id="ecReportsOnly" type="checkbox" ${state.reportsOnly ? 'checked' : ''}>
          ${t('Only rows with disclosures','Само с публикувани данни за разходите')}</label></div>
      ${list.some(r => r.scope) ? `<p>${t('Disclosed purchases are separate from cash payments. The scope is shown below each amount.', 'Оповестените покупки са отделно от плащанията. Под сумата е посочено какво обхваща тя.')}</p>` : ''}
      <p>${t('A dash means no data. A zero estimate means no shortfall. Select a company for all years.',
        'Тирето означава липса на данни. Нулева оценка означава, че няма недостиг. Изберете компания за всички години.')}</p>
      ${list.length ? table(list) : `<div class="ec-empty">${t('No matching disclosures.','Няма налични отчети за този избор.')}
        <button type="button" class="cc-link" id="ecAll">${t('Show all rows','Покажи всички редове')}</button></div>`}
      ${methodology()}
    </div>`;
    if (open) panel.querySelector('details').open = true;
    panel.querySelector('#ecCsv').onclick = () => exportCsv(list);
  }

  function exportCsv(list) {
    const l = labels();
    const unit = ' · ' + state.currency;
    const header = [l.company,t('Installation','Инсталация'),l.year,l.paid + unit,l.expense + unit,
      t('Expense basis','Вид разход'),l.purchases + unit,t('Scope','Обхват'),l.source,l.estimate + unit,l.shortfall + ' · EUA',
      l.emissions + ' · t CO₂e',l.free + ' · EUA','€/EUA',t('Additional source','Допълнителен източник')];
    const data = list.map(r => [name(r.company), r.site ? 'BG-' + r.site : '', r.year, amount(r,'paid'), amount(r,'expense'),
      expenseLabel(r), amount(r,'purchases'), r.joint ? jointLabel() : scopeLabel(r), r.source, amount(r,'estimate'), r.shortfall, r.emissions, r.free, r.price, noteSource(r)]);
    const cell = v => {
      if (typeof v === 'number') return v.toLocaleString(t('en-GB','bg-BG'), {useGrouping:false,maximumFractionDigits:2});
      return '"' + String(v ?? '').replace(/^[=+@-]/, match => "'" + match).replaceAll('"','""') + '"';
    };
    const csv = [header,...data].map(line => line.map(cell).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff',csv], { type:'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `EU-ETS-${state.company || 'all'}-${state.year || years[0] + '-' + years.at(-1)}-${state.currency}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function chooseCompany(value) {
    state.company = value;
    refreshRows();
    state.year = value ? 0 : model.baseYear;
    state.reportsOnly = false;
    const history = filteredRows(true);
    state.metric = ['paid','purchases','expense'].find(key => history.some(r => Number.isFinite(r[key]))) || 'estimate';
  }

  function handleChange(event) {
    const {id, value, checked} = event.target;
    if (id === 'ecCompany') chooseCompany(value);
    else if (id === 'ecYear') state.year = Number(value);
    else if (id === 'ecCurrency') state.currency = value;
    else if (id === 'ecReportsOnly') state.reportsOnly = checked;
    else return;
    draw();
    panel.querySelector('#' + id).focus({preventScroll:true});
  }

  function handleClick(event) {
    const button = event.target.closest('button');
    if (!button) return;
    const { year, company, ecMetric } = button.dataset;
    if (year) state.year = Number(year);
    else if (ecMetric) state.metric = ecMetric;
    else if (company) chooseCompany(company);
    else if (button.id === 'ecReset') {
      Object.assign(state, initial);
      refreshRows();
    }
    else if (button.id === 'ecAll') state.reportsOnly = false;
    else return;
    draw();
    if (ecMetric) panel.querySelector(`[data-ec-metric="${ecMetric}"]`).focus({preventScroll:true});
    else if (year) panel.querySelector(`[data-year="${year}"]`).focus({preventScroll:true});
    else if (company) {
      panel.scrollIntoView({block:'start'});
      panel.querySelector('#ecCompany').focus({preventScroll:true});
    }
  }

  function render(roster, market) {
    const node = document.getElementById('etsCosts');
    if (!node) return;
    if (node !== panel) {
      panel = node;
      panel.addEventListener('change', handleChange);
      panel.addEventListener('click', handleClick);
    }
    companies = [...roster].sort((a,b) => name(a).localeCompare(name(b),t('en','bg')));
    marketData = market;
    refreshRows();
    years = [...new Set(rows.map(r => r.year))].sort((a,b) => a - b);
    draw();
  }
  return { render, buildRows, summarize, convert };
});
