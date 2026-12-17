(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(root, require('./carbon-model.js'));
  else root.EtsCosts = factory(root, root.CarbonModel);
})(globalThis, function (root, model) {
  'use strict';
  const bgnPerEuro = 1.95583;
  // Company disclosures in thousands of BGN. Cash paid, expense and the value
  // of the registry shortfall are distinct measures. Never fill one from another.
  const reports = {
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

  function buildRows(companies, market) {
    return companies.flatMap(company => {
      const { site, history } = model.records(company, market, model.firstYear);
      const disclosed = new Map();
      for (const [source, ...years] of reports[company.id] || []) {
        for (const [year, paid, expense, basis] of years) {
          disclosed.set(year, { source, paid: paid == null ? null : paid * 1000,
            expense: expense == null ? null : expense * 1000, basis });
        }
      }
      return history.map(({ year, price, emissions, free, purchase }) => ({
        company, site, year, price, emissions, free,
        shortfall: purchase?.required ?? null,
        estimate: purchase ? Math.round(purchase.cost * 100) / 100 : null,
        paid: null, expense: null, source: null, ...disclosed.get(year),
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
  let panel, rows, companies, years;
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
  const expenseLabel = row => row.basis === 'net' ? t('net','нетен')
    : row.basis === 'principal' ? t('settled by principal','за сметка на възложителя') : '';
  const labels = () => ({
    company:t('Company','Компания'), year:t('Year','Година'), paid:t('Cash paid','Платено за квоти'),
    expense:t('Reported expense','Отчетен разход'), estimate:t('Estimated cost','Оценка на разхода'),
    free:t('Free EUA','Безплатни квоти'), emissions:t('Emissions','Емисии'),
    shortfall:t('Shortfall','Недостиг'), source:t('Report','Отчет'),
    all:t('All companies','Всички компании'), period:t('All years','Всички години'),
  });
  function options(pairs, selected) {
    return pairs.map(([value, title]) =>
      `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(title)}</option>`).join('');
  }

  function filteredRows(allYears = false) {
    return rows.filter(r => (!state.company || state.company === r.company.id) &&
      (allYears || !state.year || state.year === r.year) && (!state.reportsOnly || r.source));
  }

  function summary(list) {
    const l = labels();
    return ['paid','expense','estimate'].map(key => {
      const { value, count } = summarize(list, key);
      const total = convert(value, origin(key), state.currency);
      const unit = state.year ? t('companies','компании') : state.company ? t('years','години') : t('records','записа');
      const coverage = !count ? t('No available data','Няма налични данни')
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
    const heading = labels()[metric] + (contributors.size === 1 ? ' · ' + esc([...contributors][0]) : '');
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
    const columns = [state.company ? l.year : l.company, money('paid'), money('expense'), l.source,
      money('estimate'), l.shortfall + ' · EUA', l.emissions + ' · t CO₂e', l.free + ' · EUA', '€/EUA'];
    const body = list.map(row => {
      const first = state.company ? row.year :
        `<button type="button" data-company="${esc(row.company.id)}">${esc(name(row.company))}</button>
        <small>${[!state.year ? row.year : '', row.site ? 'BG-' + row.site : ''].filter(Boolean).join(' · ')}</small>`;
      return `<tr><th scope="row">${first}</th>
        <td>${num(amount(row, 'paid'),2)}</td>
        <td>${num(amount(row, 'expense'),2)}${row.basis ? `<small>${expenseLabel(row)}</small>` : ''}</td>
        <td>${row.source ? link(row.source, l.source) : '—'}</td>
        <td>${num(amount(row, 'estimate'),2)}</td><td>${num(row.shortfall)}</td>
        <td>${num(row.emissions)}</td><td>${num(row.free)}</td><td>${num(row.price,2)}</td></tr>`;
    }).join('');
    return `<div class="ec-table" role="region" aria-label="${l.company} · EU ETS" tabindex="0">
      <table><thead><tr>${columns.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead>
      <tbody>${body}</tbody></table></div>`;
  }

  function methodology() {
    return `<details><summary>${t('How to read the figures and sources','Как да четете данните и източници')}</summary>
      <p>${t('Cash paid is the annual cash outflow for allowances disclosed by the company. Reported expense follows its income statement. LUKOIL reports a net expense for 2024–2025. In 2021 its processing principal bore the difference. The three columns measure different things and must not be added together.',
        '„Платено за квоти“ е паричният поток за покупка на квоти, оповестен от дружеството за годината. „Отчетен разход“ е стойността в отчета за доходите. „Лукойл“ публикува нетен разход за 2024–2025 г. През 2021 г. разликата е за сметка на възложителя по договора за преработка. Трите колони измерват различни величини и не се събират.')}</p>
      <p>${t('Estimated cost = max(0, verified emissions − total free allowances) × the annual average auction price from Infographics. The estimate covers the indicated installation for the emissions year. It excludes banked allowances, negotiated prices and payment timing. Company accounts may cover more installations.',
        'Оценката е недостигът на квоти по средната годишна тръжна цена от „Инфографики“. Недостигът е положителната разлика между верифицираните емисии и общото безплатно разпределение за посочената инсталация през годината на емисиите. Оценката не отчита натрупани квоти, договорени цени и момент на плащане. Фирменият отчет може да включва повече инсталации.')}</p>
      <p>${t('Reports are in thousands of BGN. Auction prices are in EUR. Values use 1 EUR = 1.95583 BGN. Totals include only available observations and coverage varies by year. The chart always shows all years for the selected company or the entire roster.',
        'Отчетите са в хиляди левове, а тръжните цени в евро. Преизчислението е по курс 1 евро = 1,95583 лв. Сумите включват само наличните данни и обхватът се променя по години. Графиката показва всички години за избраната компания или за целия списък.')}</p>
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
          ${t('Only rows with financial reports','Само редове с финансов отчет')}</label></div>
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
      t('Expense basis','Вид разход'),l.source,l.estimate + unit,l.shortfall + ' · EUA',
      l.emissions + ' · t CO₂e',l.free + ' · EUA','€/EUA'];
    const data = list.map(r => [name(r.company), r.site ? 'BG-' + r.site : '', r.year, amount(r,'paid'), amount(r,'expense'),
      expenseLabel(r), r.source, amount(r,'estimate'), r.shortfall, r.emissions, r.free, r.price]);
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
    state.year = value ? 0 : model.baseYear;
    state.reportsOnly = false;
    const history = filteredRows(true);
    state.metric = ['paid','expense'].find(key => history.some(r => Number.isFinite(r[key]))) || 'estimate';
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
    else if (button.id === 'ecReset') Object.assign(state, initial);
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
    rows = buildRows(companies, market);
    years = [...new Set(rows.map(r => r.year))].sort((a,b) => a - b);
    draw();
  }
  return { render, buildRows, summarize, convert };
});
