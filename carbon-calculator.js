(function (root, model) {
  'use strict';
  const years = model.extendedYears;
  const scenarios = new Map();
  let selected = 'zaharni-zavodi';
  let panel, roster, market, prices, company, record, state;
  let metric = 'cost';
  const find = id => panel.querySelector('#' + id);
  const bg = () => root.getLanguage() === 'bg';
  const t = (en, bulgarian) => bg() ? bulgarian : en;
  const esc = value => root.escapeHtml(value ?? '');
  const displayName = co => root.companyProfileText(root.companyDisplayName(co));
  const fmt = (n, decimals = 0) => Number.isFinite(n)
    ? n.toLocaleString(t('en-GB', 'bg-BG'), { maximumFractionDigits: decimals, useGrouping: 'always' }) : '—';
  const euros = n => Number.isFinite(n) ? fmt(n, 2) + ' €' : '—';
  function short(n) {
    if (!Number.isFinite(n)) return '—';
    if (Math.abs(n) >= 1e9) return fmt(n / 1e9, 2) + t(' bn', ' млрд.');
    if (Math.abs(n) >= 1e6) return fmt(n / 1e6, 2) + t(' M', ' млн.');
    if (Math.abs(n) >= 1e4) return fmt(n / 1e3, 1) + t(' k', ' хил.');
    return fmt(n, 2);
  }
  const link = (url, label) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
  const labels = () => ({
    base: t('Without technology', 'Без технология'),
    after: t('With technology', 'С технология'),
    cost: t('ETS cost', 'Разходи за квоти'), emissions: t('Emissions', 'Емисии'),
    purchases: t('EUA to buy', 'Квоти за покупка'),
    savings: t('ETS savings', 'Спестени разходи'), free: t('Free allowances', 'Безплатни квоти'),
    year: t('Year', 'Година'), estimate: t('Estimated cost', 'Оценка на разхода'),
    technology: t('Technology', 'Технология'), price: t('Price', 'Цена'),
    net: t('Net effect', 'Нетен ефект'), avoided: t('Avoided emissions', 'Спестени емисии'),
  });
  const sectors = () => ({
    steel: t('Iron and steel', 'Желязо и стомана'), aluminium: t('Aluminium', 'Алуминий'),
    cement: t('Cement', 'Цимент'), fertilisers: t('Fertilisers', 'Торове'),
    hydrogen: t('Hydrogen', 'Водород'), electricity: t('Electricity', 'Електроенергия'),
  });
  const options = (pairs, current) => pairs.map(([key, label]) =>
    `<option value="${esc(key)}" ${key === current ? 'selected' : ''}>${esc(label)}</option>`).join('');
  const yearOptions = list => list.map(y => [y, y]);
  function select(key, title, pairs, current) {
    return `<label>${title}<select data-field="${key}">${options(pairs, current)}</select></label>`;
  }
  function input(key, title, value, { min = 0, max = 1e12, placeholder = '', optional = false, step = 'any' } = {}) {
    return `<label>${title}<input type="number" data-field="${key}" min="${min}" max="${max}" step="${step}"
      value="${esc(value)}" placeholder="${esc(placeholder)}" ${optional ? '' : 'required'}></label>`;
  }
  function textField(key, title, value, placeholder) {
    return `<label>${title}<input type="text" data-field="${key}" maxlength="100" value="${esc(value)}" placeholder="${esc(placeholder)}"></label>`;
  }
  function stat(label, value, sub, accent = false) {
    return `<div class="cc-stat${accent ? ' cc-accent' : ''}"><span>${label}</span><strong>${value}</strong><small>${sub}</small></div>`;
  }
  function table(head, rows, caption) {
    return `<div class="cc-scroll" role="region" aria-label="${esc(caption)}" tabindex="0">
      <table><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(row => `<tr><th scope="row">${row[0]}</th>${row.slice(1).map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table>
      </div>`;
  }

  function historyPanel() {
    const l = labels();
    const max = Math.max(1, ...record.history.map(row => row.emissions || 0));
    const historyTitle = t('Installation history', 'История на инсталацията');
    const historyTable = table([l.year, l.emissions + ' · t CO₂e', l.free, l.purchases, '€/EUA', l.estimate],
      record.history.map(r => [r.year, fmt(r.emissions), fmt(r.free), fmt(r.purchase?.required), fmt(r.price, 2), euros(r.purchase?.cost)]), historyTitle);
    const latest = record.history.at(-1);
    const noData = !Number.isFinite(latest.emissions) || !Number.isFinite(latest.free);
    return `<div id="ccStats" class="cc-stats"></div>
      <details id="ccHistory" ${noData ? 'open' : ''}>
        <summary>${historyTitle} · 2020–2025</summary>
        <div class="cc-inset">
          ${record.site ? `<div class="cc-history">
            <div class="cc-series" aria-label="${l.emissions}">${record.history.map(row =>
              `<div><span>${fmt(row.emissions)}</span><div><i style="height:${(row.emissions || 0) / max * 100}%"></i></div><b>${row.year}</b></div>`).join('')}</div>
            ${historyTable}</div>` : ''}
          <p>${t('Estimated expenditure uses the platform’s annual average auction price. Actual trades, hedges and banked allowances may change the amount paid. A dash indicates missing data.',
            'Оценката използва средната годишна тръжна цена от платформата. Реално платената сума зависи от сделките, хеджирането и наличните квоти от минали години. Тирето означава липса на данни.')}</p>
          <div class="cc-links">${link(root.ClusterData.ETS_REGISTRY_URL, t('Union Registry', 'Регистър на ЕС'))}
            ${link('https://doi.org/10.5281/zenodo.24013118', 'J. Abrell · EU ETS Data Package · 06.11.2026')}
            ${link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}</div>
          <small>${t('Selected data for the indicated installation. The platform register takes precedence for 2025. Prices from the auction series in Infographics.', 'Извадка за посочената инсталация. Данните от регистъра на платформата са с приоритет за 2025 г. Цените са от серията за търговете в „Инфографики“.')}</small>
        </div>
      </details>
      <details id="ccBaseInputs" ${noData ? 'open' : ''}>
        <summary>${t('Adjust the 2025 baseline', 'Промени базата за 2025 г.')}</summary>
        <div class="cc-inset">
          ${noData ? `<p class="cc-warning">${t('Incomplete registry data. Enter the installation’s covered emissions and free allowances. Use 0 only for a confirmed zero. Check EU ETS coverage before modelling.', 'Данните са непълни. Проверете обхвата на EU ETS и въведете емисиите и безплатните квоти на инсталацията. Въведете 0 само при потвърдена нулева стойност.')}</p>` : ''}
          <div class="cc-three">
            ${input('emissions', l.emissions + ' · t CO₂e', state.emissions)}
            ${input('free', l.free + ' · EUA', state.free)}
            ${input('price', t('Purchase price', 'Цена на покупка') + ' · €/EUA', state.price)}
          </div>
        </div>
      </details>`;
  }

  function updateStats() {
    const l = labels();
    const latest = record.history.at(-1);
    const purchase = model.purchase(state.emissions, state.free, state.price);
    const edited = Number.isFinite(state.emissions) && state.emissions !== latest.emissions;
    const status = edited ? t('Input', 'Въведени') : Number.isFinite(latest.emissions) ? t('Verified', 'Верифицирани') : t('Missing', 'Липсват данни');
    const priceLabel = state.price === latest.price ? t('Average', 'Средно') : t('Input', 'Зададена');
    const coverage = state.emissions > 0 && Number.isFinite(state.free) && state.free >= 0
      ? fmt(100 * state.free / state.emissions, 1) + '% ' + t('coverage', 'покритие') : 'EUA';
    const balance = purchase?.surplus ? fmt(purchase.surplus) + t(' surplus EUA', ' EUA излишък') : 'EUA';
    find('ccStats').innerHTML = [
      stat(l.emissions + ' · 2025', fmt(state.emissions), status + ' · t CO₂e'),
      stat(l.free, fmt(state.free), coverage),
      stat(l.purchases, fmt(purchase?.required), balance),
      stat(l.estimate + ' · 2025', euros(purchase?.cost), priceLabel + ' ' + fmt(state.price, 2) + ' €/EUA'),
    ].join('');
  }

  function technology() {
    const l = labels();
    const percent = state.unit === 'percent';
    return `<div class="cc-card cc-settings">
      <h2>${t('Reduction technology', 'Технология за редукция')}</h2>
      ${textField('technology', t('Name', 'Наименование'), state.technology, t('e.g. heat recovery', 'напр. оползотворяване на топлина'))}
      <div class="cc-two">
        ${select('start', t('Start year', 'Година на пуск'), yearOptions(years), state.start)}
        ${select('unit', t('Unit', 'Мярка'), [['percent', '%'], ['tonnes', t('t CO₂e/year', 't CO₂e/год.')]], state.unit)}
      </div>
      <div class="cc-reduction">
        ${input('reduction', percent ? t('Annual reduction (%)', 'Годишна редукция (%)') : t('Annual reduction (t CO₂e)', 'Годишна редукция (t CO₂e)'), state.reduction, {max:percent ? 100 : 1e12})}
        ${percent ? `<input type="range" min="0" max="100" step="0.1" value="${state.reduction}" data-field="reduction" aria-label="${t('Reduction percentage', 'Процент на редукция')}">` : ''}
        <small>${t('Illustrative input applied each year from commissioning.', 'Примерна стойност за всяка година от пуска нататък.')}</small>
      </div>
      ${input('growth', t('Annual emissions trend (%)', 'Годишна промяна на емисиите (%)'), state.growth, {min:-100, max:100})}
      <small id="ccTrend"></small>
      <details id="ccFinance">
        <summary>${t('Investment and operating costs', 'Инвестиция и текущи разходи')}</summary>
        <div class="cc-stack">
          ${input('capex', t('Investment at start (€)', 'Инвестиция при пуск (€)'), state.capex)}
          ${input('opex', t('Extra operating cost (€/yr)', 'Промяна в разходите (€/год.)'), state.opex, {min:-1e12})}
          <small>${t('Enter operating savings as negative values.', 'За икономии от експлоатация въведете отрицателна стойност.')}</small>
          <strong id="ccNet"></strong>
        </div>
      </details>
    </div>`;
  }

  const allocationModes = () => ({
    plan: t('Installation plan + projection', 'План за инсталацията и прогноза'),
    cbam: t('CBAM production', 'Производство по CBAM'),
    lessExposed: t('Lower leakage risk · Art. 10b(4)', 'По-нисък риск · чл. 10б, пар. 4'),
    manual: t('Manual by year', 'Ръчно по години'),
  });
  const hasPlan = () => record.plan.length === 5 && record.plan.every(Number.isFinite);
  const changeLabel = () => t('Change vs 2026', 'Промяна спрямо 2026 г.');
  const shareLabel = () => t('CBAM share of 2030 EUA (%)', 'Дял на CBAM от квотите за 2030 г. (%)');
  const residualOptions = () => ({
    carry: t('Keep the 2030 amount', 'Запази количеството от 2030 г.'),
    zero: t('Zero from 2031 · stress test', 'Нула от 2031 г. · стрес тест'),
  });
  function allocationChange(year) {
    const ref = model.allocation(state, 2026);
    const amount = model.allocation(state, year);
    return ref > 0 && Number.isFinite(amount) ? 100 * (amount - ref) / ref : null;
  }
  function sourceLabel(year) {
    if (year === 2026 && state.allocationMode === 'manual') return hasPlan() ? t('Plan', 'План') : '—';
    if (state.allocationMode === 'manual') return t('Manual', 'Ръчно');
    if (state.allocationMode === 'plan' && year <= 2030) return t('Plan', 'План');
    return t('Scenario', 'Сценарий');
  }
  function allocationFields() {
    switch (state.allocationMode) {
      case 'plan':
        return state.plan[4] > 0 ? `${input('cbamShare', shareLabel(), state.cbamShare, {max:100})}
          ${select('residual', t('Other production after 2030', 'Други дейности след 2030 г.'), Object.entries(residualOptions()), state.residual)}` : '';
      case 'manual': return '';
      default: return input('benchmark', t('Annual quantity before factor (EUA)', 'Годишна база преди коефициента (EUA)'), state.benchmark);
    }
  }
  function allocationNote() {
    if (state.allocationMode === 'manual') return t('Enter the final free allocation for each year. Missing plan values initially use the 2025 allocation if known. No further reduction is applied.',
      'Въведете крайния брой безплатни квоти за всяка година. При липса на план началните стойности са от 2025 г., ако има данни. Допълнителна редукция не се прилага.');
    if (state.allocationMode !== 'plan') return t('Use the eligible annual quantity based on activity and the EU benchmark before the factor. The model holds this quantity constant and applies the selected percentage once.',
      'Въведете годишното количество, изчислено по нивото на активност и показателя на ЕС преди редукцията. Моделът запазва тази база и прилага избрания коефициент веднъж.');
    const plan = t('The 2026–2030 plan already reflects the reductions. Activity changes may alter final allocations.',
      'Планът за 2026–2030 г. вече отчита редукциите. При промени в дейността разпределението може да се коригира.');
    if (!state.plan[4]) return plan;
    const estimate = fmt(model.estimatedShare(state.plan), 2) + '%';
    return plan + ' ' + t(`The initial CBAM share (${estimate}) is a model estimate from the pattern of changes in 2028–2030. Check it against sub-installation data. After 2030 the model scales that share by the year’s CBAM factor divided by 51.5%. The rest follows your scenario.`,
      `Началният дял по CBAM (${estimate}) е оценка по изменението на квотите през 2028–2030 г. Сверете го с данните за подинсталациите. След 2030 г. умножаваме тази част по коефициента за годината, разделен на 51,5%. Остатъкът следва избрания сценарий.`);
  }
  function priceSettings() {
    const l = labels();
    const modes = allocationModes();
    if (!hasPlan()) delete modes.plan;
    const title = t('Free allocation and EUA prices by year', 'Безплатни квоти и цени по години');
    const grid = table([l.year, l.free + ' · EUA', changeLabel(), t('Source', 'Основание'), '€/EUA',
      t('CBAM remaining', 'Остатък по CBAM'), t('CBAM reduction', 'Редукция по CBAM'), t('Art. 10b(4) remaining', 'Остатък по чл. 10б, пар. 4')],
      [2026, ...years].map((year, index) => {
        const i = index - 1;
        const active = year > 2026 && year <= state.horizon;
        const editable = active && state.allocationMode === 'manual';
        const visible = year <= state.horizon || state.allocationMode !== 'manual';
        return [year, editable ? input('allowances.' + i, year + ' · EUA', state.allowances[i], {step:1})
          : visible ? `<b id="ccFree${year}"></b>` : '—',
          visible ? `<span id="ccChange${year}"></span>` : '—', visible ? sourceLabel(year) : '—',
          active ? input('prices.' + i, year + ' · €/EUA', state.prices[i]) : '—',
          fmt(model.factor('cbam', year), 1) + '%', fmt(100 - model.factor('cbam', year), 1) + '%',
          fmt(model.factor('lessExposed', year), 1) + '%'];
      }), title);
    const missing = model.period(state).some(y => !Number.isFinite(model.allocation(state, y)));
    return `<details id="ccPrices" class="cc-card" ${missing ? 'open' : ''}>
      <summary>${title}</summary>
      <div class="cc-inset">
        <div class="cc-three">
          ${select('allocationMode', t('Free allocation method', 'Метод на разпределение'), Object.entries(modes), state.allocationMode)}
          ${allocationFields()}
        </div>
        <p>${allocationNote()}</p>
        <div class="cc-rates">${grid}</div>
        <p>${t('The last three columns are reference rates relative to the eligible benchmark quantity. Free allocation for CBAM goods ends in 2034. For sectors at lower carbon leakage risk it ends in 2030, except district heating. Neither deadline applies universally. Prices use the ROI scenarios.',
          'Последните три колони са за справка. Процентите са спрямо допустимата база по показателя на ЕС. За стоките по CBAM квотите отпадат през 2034 г. За секторите с по-нисък риск от изместване на въглеродни емисии срокът е 2030 г., с изключение на централното отопление. Няма общ срок за всички инсталации. Цените са от сценариите за възвръщаемост.')}</p>
        <div class="cc-links">
          ${link('https://eur-lex.europa.eu/legal-content/DE/TXT/PDF/?uri=OJ%3AC_202605089#page=22', t('EC · 2026–2030 plan', 'ЕК · План за 2026–2030 г.'))}
          ${link('https://eur-lex.europa.eu/eli/dir/2003/87/2024-03-01/' + t('eng','bul'), t('Directive 2003/87/EC · Arts 10a–10b','Директива 2003/87/ЕО · чл. 10а–10б'))}
          ${link('https://eur-lex.europa.eu/eli/reg_del/2019/331/oj/' + t('eng','bul'), t('Regulation 2019/331 · Annex V', 'Регламент 2019/331 · приложение V'))}
          ${link('https://eur-lex.europa.eu/eli/dec_del/2019/708/oj/' + t('eng','bul'), t('Carbon leakage list', 'Сектори в риск'))}
        </div>
        <button type="button" class="cc-btn" data-act="constant">${t('Use baseline allocation for all years', 'Приложи базовите квоти за всички години')}</button>
      </div>
    </details>`;
  }

  function planSummary() {
    const pct = fmt(state.cbamShare, 2) + '%';
    if (!state.plan[4]) return t('No planned allocation in 2030. The forecast keeps it at zero.', 'За 2030 г. планът е нула. Прогнозата запазва тази стойност.');
    if (!Number.isFinite(state.cbamShare) || state.cbamShare < 0 || state.cbamShare > 100) return t('Enter the CBAM share from 0 to 100%.', 'Въведете дял по CBAM от 0 до 100%.');
    if (state.cbamShare === 100) return t('The model assigns 100% of the 2030 allocation to CBAM production. Free allocation ends in 2034.', 'Моделът отнася 100% от квотите за 2030 г. към производство по CBAM. Те отпадат през 2034 г.');
    if (state.residual === 'zero' && state.cbamShare === 0) return t('Stress test only. This scenario assumes no free allowances from 2031.', 'Стрес тест с нулеви квоти от 2031 г. Това е сценарно допускане.');
    if (state.residual === 'zero') return t('Stress test from 2031. Only the CBAM portion continues to decline until 2034.', 'Стрес тест от 2031 г. Остава само частта по CBAM, която отпада през 2034 г.');
    if (state.cbamShare > 0) return t(`CBAM share of 2030 EUA in this scenario is ${pct}. It falls to zero in 2034. Other allocation stays flat.`,
      `Приетият дял по CBAM е ${pct} от квотите за 2030 г. Тази част отпада през 2034 г. Останалата е постоянна.`);
    if (record.site === 112) return t('Refining is on the EU carbon leakage list through 2030. From 2031 the scenario assumes unchanged allocation.',
      'Нефтопреработването е сред секторите в риск от изместване на емисии до 2030 г. От 2031 г. приемаме непроменено количество за целите на прогнозата.');
    return t('Plan through 2030. The scenario holds 2030 allocation constant afterwards. No universal end date applies.',
      'План до 2030 г. След това сценарият запазва количеството от 2030 г. Няма общ срок за отпадане на всички квоти.');
  }

  function updateAllocation() {
    const active = model.period(state);
    for (const year of [2026, ...years]) {
      const free = find('ccFree' + year);
      if (free) free.textContent = fmt(model.allocation(state, year));
      const cell = find('ccChange' + year);
      const delta = allocationChange(year);
      if (cell) cell.textContent = delta == null ? '—' : fmt(delta, 2) + '%';
    }
    const mode = state.allocationMode;
    const last = mode === 'manual' ? active.at(-1) : 2034;
    const milestones = [2026, 2030, last].map(year =>
      `<span>${year} <b>${fmt(model.allocation(state, year))}</b>
        <small>${sourceLabel(year)}</small></span>`).join('');
    let note = allocationModes()[mode];
    if (mode === 'plan') {
      const residual = panel.querySelector('[data-field="residual"]');
      if (residual) residual.disabled = state.cbamShare === 100;
      note = planSummary();
    } else if (mode !== 'manual') {
      note += ' · ' + t('Zero from ', 'Нула от ') + (mode === 'cbam' ? 2034 : 2030) + t('', ' г.');
    }
    find('ccPolicy').innerHTML = `<div class="cc-row"><strong>${labels().free} · EUA</strong>
      <button type="button" class="cc-link" data-act="allocation">${t('Schedule and assumptions', 'График и допускания')} ↓</button></div>
      <div class="cc-milestones">${milestones}</div><small>${note}</small>
      ${state.start > state.horizon ? `<br><small>${t('Commissioning falls outside the selected period.', 'Пускът на технологията е след края на избрания период.')}</small>` : ''}`;
  }

  function resultsPanel() {
    const l = labels();
    return `<div class="cc-card cc-comparison">
      <div class="cc-row">
        <h2>${t('EU ETS forecast', 'Прогноза за EU ETS')}</h2>
        ${select('horizon', t('Period', 'Период'), [[2031, '2027–2031'], [2034, '2027–2034']], state.horizon)}
        ${select('scenario', t('EUA price', 'Цена на EUA'), [
          ['low', t('Low', 'Ниска')], ['base', t('Base', 'Базова')], ['high', t('High', 'Висока')],
          ['custom', t('Custom', 'Собствена')]], state.scenario)}
      </div>
      <div id="ccTotals" aria-live="polite"></div>
      <div id="ccPolicy"></div>
      <div class="cc-switch">${['cost', 'emissions', 'purchases', 'free'].map(key =>
        `<button type="button" data-metric="${key}" aria-pressed="${key === metric}">${l[key]}</button>`).join('')}</div>
      <div id="ccChart"></div>
      <div id="ccInsight"></div>
    </div>`;
  }

  function plot(result) {
    const l = labels();
    const pairs = result.rows.map(row => {
      if (metric === 'free') return [row.baseline, row.free];
      if (metric === 'emissions') return [row.baseline, row.after];
      if (metric === 'purchases') return [row.beforePurchase.required, row.afterPurchase.required];
      return [row.beforePurchase.cost, row.afterPurchase.cost];
    });
    const unit = {cost:'€', emissions:'t CO₂e', purchases:'EUA', free:'t CO₂e / EUA'}[metric];
    const [firstLabel, secondLabel] = metric === 'free' ? [l.emissions, l.free] : [l.base, l.after];
    const max = Math.max(...pairs.flat());
    if (max === 0) {
      const covered = result.rows.every(r => r.beforePurchase.required === 0);
      let note = t('All projected values are zero.', 'Всички прогнозни стойности са нулеви.');
      if (metric !== 'emissions' && covered && result.totals.emissions > 0) {
        note = t('Free allowances cover emissions in both scenarios over the entire period.', 'Безплатните квоти покриват емисиите и при двата сценария за целия период.');
      }
      return `<div class="cc-empty"><strong>0 ${unit}</strong>${note}</div>`;
    }
    const magnitude = 10 ** Math.floor(Math.log10(max));
    const scale = Math.ceil(2 * max / magnitude) * magnitude / 2;
    const series = pairs.map(([before, after], i) => {
      const first = fmt(before, 2) + ' ' + (metric === 'free' ? 't CO₂e' : unit);
      const second = fmt(after, 2) + ' ' + (metric === 'free' ? 'EUA' : unit);
      return `<div class="cc-group" tabindex="0" aria-label="${years[i]} · ${firstLabel} ${first} · ${secondLabel} ${second}">
        ${before === 0 ? '<span class="cc-zero">0</span>' : ''}
        <div class="cc-bar" style="height:${100 * before / scale}%"></div>
        <div class="cc-bar cc-green" style="height:${100 * after / scale}%"></div>
        <b>${years[i]}</b>
        <div class="cc-tip"><strong>${years[i]} · ${fmt(result.rows[i].price, 2)} €/EUA</strong>
          <div>${firstLabel} · ${first}</div><div>${secondLabel} · ${second}</div>
          <div>${metric === 'free' ? l.purchases + ' · ' + fmt(result.rows[i].beforePurchase.required) + ' EUA'
            : t('Difference', 'Разлика') + ' · ' + fmt(before - after, 2) + ' ' + unit}</div>
        </div></div>`;
    });
    return `<div class="cc-legend"><span>${firstLabel}</span><span>${secondLabel}</span><b>${unit}</b></div>
      <div class="cc-plot${pairs.length > 5 ? ' cc-extended' : ''}" role="group" aria-label="${l[metric]}">
        ${[0,1,2,3,4].map(tick => `<div class="cc-gridline" style="bottom:${tick * 25}%"><span>${short(tick * scale / 4)}</span></div>`).join('')}
        ${series.join('')}
      </div>`;
  }

  function updateResults() {
    const l = labels();
    updateStats();
    updateAllocation();
    const auto = model.trend(record.history);
    const expected = Number.isFinite(state.emissions) && Number.isFinite(state.growth)
      ? Math.round(state.emissions * (1 + state.growth / 100)) : null;
    const trendLabel = auto == null ? t('Flat baseline', 'Постоянна база') : t('Historical trend', 'Исторически тренд') + ' ' + fmt(auto, 1) + '%';
    find('ccTrend').innerHTML = `${trendLabel} · <button type="button" class="cc-link" data-act="trend">${t('Apply', 'Приложи')}</button>
      <br>${t('2026 estimate', 'Оценка за 2026 г.')} · ${fmt(expected)} t CO₂e`;
    const result = model.forecast(state);
    const invalid = panel.querySelector('input:invalid:not([data-field^="imports."]):not([data-field="otherMass"]):not([data-field="certificatePrice"])');
    const problem = !result || invalid;
    find('ccExport').disabled = !!problem;
    find('ccChart').innerHTML = problem ? '' : plot(result);
    find('ccNet').textContent = problem ? '' : l.net + ' · ' + euros(result.totals.net);
    if (problem) {
      find('ccTotals').innerHTML = `<p class="cc-warning">${t('Check the marked fields in the baseline, technology and annual assumptions.', 'Проверете маркираните полета за базата, технологията и годишните допускания.')}</p>`;
      find('ccInsight').innerHTML = '';
      find('ccAnnual').innerHTML = '';
      return;
    }
    const a = result.totals;
    const pct = a.cost > 0 ? fmt(100 * a.saving / a.cost, 1) + '%' : '—';
    const name = state.technology.trim() || t('Illustrative scenario', 'Примерен сценарий');
    find('ccTotals').innerHTML = `<div class="cc-stats">
      ${stat(l.base, short(a.cost) + ' €', result.rows.length + t(' years', ' години'))}
      ${stat(l.after, short(a.afterCost) + ' €', esc(name))}
      ${stat(l.savings, short(a.saving) + ' €', pct, true)}</div>`;
    find('ccInsight').innerHTML = `<span>${l.avoided} <b>${fmt(a.avoided)} t CO₂e</b></span>
      <span>${t('Avoided allowance purchases', 'По-малко закупени квоти')} <b>${fmt(a.avoidedPurchases)} EUA</b></span>
      ${state.capex || state.opex ? `<span>${l.net} <b>${euros(a.net)}</b></span>` : ''}
      ${a.avoided > a.avoidedPurchases ? `<small>${t('Some reductions create surplus allowances. Savings count only purchases avoided.', 'Част от редукцията води до излишък на квоти. Икономията обхваща само избегнатите покупки.')}</small>` : ''}`;
    const heading = t('Annual comparison', 'Сравнение по години');
    const cells = result.rows.map(r => [r.year, fmt(r.price, 2), fmt(r.free), fmt(r.baseline), fmt(r.after),
      fmt(r.beforePurchase.required), fmt(r.afterPurchase.required), euros(r.beforePurchase.cost), euros(r.afterPurchase.cost),
      `<b>${euros(r.saved)}</b>`, euros(r.net)]);
    const columns = [l.year,'€/EUA',l.free, t('Baseline t CO₂e', 'База t CO₂e'), t('With tech t CO₂e', 'С технология t CO₂e'),
      t('Base purchases (EUA)', 'Покупки без техн. (EUA)'), t('With tech (EUA)', 'Покупки с техн. (EUA)'),
      t('Base cost', 'Базов разход'), l.after, l.savings];
    if (state.capex || state.opex) columns.push(l.net);
    else cells.forEach(row => row.pop());
    find('ccAnnual').innerHTML = `<div class="cc-card"><div class="cc-row"><h2>${heading}</h2>
      <small>${t('All costs in EUR', 'Всички разходи са в евро')}</small></div>
      ${table(columns, cells, heading)}</div>`;
  }

  function importRow(row, i) {
    const key = 'imports.' + i + '.';
    const unit = row.sector === 'electricity' ? 'MWh' : 't';
    return `<div class="cc-import-row">
      <div class="cc-row"><h3>${t('Product', 'Стока')} ${i + 1}</h3>
        <button type="button" class="cc-link" data-remove="${i}">${t('Remove', 'Премахни')}</button></div>
      <div class="cc-three">
        ${select(key + 'sector', t('Sector', 'Сектор'), Object.entries(sectors()), row.sector)}
        ${textField(key + 'name', t('CN code / origin', 'Код по КН / произход'), row.name, t('Optional', 'По избор'))}
        ${input(key + 'quantity', t('Annual imports', 'Годишен внос') + ' · ' + unit, row.quantity, {min:0.000001})}
        ${input(key + 'intensity', t('Embedded emissions', 'Вложени емисии') + ' · t CO₂e/' + unit, row.intensity)}
        ${input(key + 'adjustment', t('Free allocation adjustment (cert.)', 'Корекция за безплатни квоти (бр.)'), row.adjustment)}
        ${input(key + 'credit', t('Carbon price credit (cert.)', 'Приспадане за платена въглеродна цена (бр.)'), row.credit)}
      </div>
      <div class="cc-line-result"></div></div>`;
  }

  function importPanel() {
    return `<details id="ccImports" class="cc-card">
      <summary>${t('CBAM · Cost of imports', 'CBAM · Разходи при внос')}<span id="ccImportSummary"></span></summary>
      <div class="cc-inset">
        <p>${t('Include only goods in scope for which this company is the importer. Check the CN code and country of origin. The model calculates a separate budget for one year using an assumed average price per certificate.',
          'Включете само стоки в обхвата на CBAM, за които дружеството е вносител. Проверете кода по КН и страната на произход. Моделът изчислява отделен годишен бюджет при прогнозна средна цена на сертификат.')}</p>
        <div class="cc-three">
          ${select('importYear', t('Year of import', 'Година на вноса'), yearOptions(years), state.importYear)}
          ${input('certificatePrice', t('€/certificate', '€/сертификат'), state.certificatePrice, {optional:true,placeholder:t('EUA scenario', 'Цена на EUA')})}
          ${input('otherMass', t('Other imports towards threshold (t)', 'Друг внос за прага (т)'), state.otherMass)}
        </div>
        <p>${t('The 50 t annual threshold applies jointly to iron and steel, aluminium, cement and fertilisers per importer. Above 50 t the full volume counts. Hydrogen and electricity are assessed at any quantity. Other imports only count towards the threshold.',
          'Годишният праг от 50 т се прилага общо за желязо и стомана, алуминий, цимент и торове на един вносител. Над 50 т се включва целият обем. Водородът и електроенергията се оценяват при всяко количество. Полето за друг внос участва само в проверката на прага.')}</p>
        <div id="ccGoods">${state.imports.map(importRow).join('')}</div>
        <button type="button" class="cc-btn" data-act="add">+ ${t('Add product', 'Добави стока')}</button>
        <div id="ccImportResult" aria-live="polite"></div>
        <p>${t('Enter both deductions as the total number of certificates for the line after applying the relevant rules. Zero gives an estimate before deductions. The annual price defaults to the EUA scenario as a proxy for weekly certificate prices from 2027.',
          'Въведете двете приспадания като общ брой сертификати за реда след прилагане на съответните правила. При нули получавате оценка преди приспаданията. По подразбиране моделът използва цената на EUA като ориентир за седмичните цени на сертификатите от 2027 г.')}</p>
        <div class="cc-links">
          ${link('https://taxation-customs.ec.europa.eu/carbon-border-adjustment-mechanism_en',t('CBAM scope', 'Обхват на CBAM'))}
          ${link('https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32025R2620',t('Free allocation adjustment', 'Корекция за безплатни квоти'))}
          ${link('https://taxation-customs.ec.europa.eu/carbon-border-adjustment-mechanism/price-cbam-certificates_en',t('Certificate prices', 'Цени на сертификатите'))}
        </div>
      </div>
    </details>`;
  }

  function importPrice() {
    return state.certificatePrice === '' ? state.prices[years.indexOf(state.importYear)] : state.certificatePrice;
  }
  function updateImports() {
    const price = importPrice();
    const result = model.imports(state.imports, state.otherMass, price);
    const incomplete = state.imports.length && (!result || find('ccImports').querySelector('input:invalid'));
    find('ccImportSummary').textContent = result && !incomplete ? state.importYear + ' · ' + euros(result.cost) : '';
    find('ccExport').disabled ||= !!incomplete;
    panel.querySelectorAll('.cc-line-result').forEach((el, i) => {
      const line = result?.rows[i];
      el.textContent = !line || incomplete ? '' : line.exempt ? t('Within the annual exemption', 'Под или на годишния праг')
        : fmt(line.embedded, 3) + ' t CO₂e · ' + fmt(line.certificates, 3) + t(' certificates · ', ' сертификата · ') + euros(line.cost);
    });
    find('ccImportResult').innerHTML = incomplete ? `<p class="cc-warning">${t('Complete all import rows and check the price.', 'Попълнете всички редове за внос и проверете цената.')}</p>`
      : result ? `<div class="cc-stats">
        ${stat(t('Mass for threshold', 'Общо за прага'), fmt(result.mass, 3) + ' t', t('Annual threshold 50 t', 'Годишен праг 50 т'))}
        ${stat(t('Certificates', 'Сертификати'), fmt(result.certificates, 3), euros(price) + t(' per certificate', ' за сертификат'))}
        ${stat('CBAM · ' + state.importYear, euros(result.cost), t('Budget estimate', 'Бюджетна оценка'), true)}</div>` : '';
  }

  function methods() {
    return `<details class="cc-card" id="ccMethod"><summary>${t('Method and assumptions', 'Метод и допускания')}</summary>
      <div class="cc-inset">
        <p>${t('Forecast emissions = 2025 emissions × (1 + annual growth) raised to the number of years since 2025. The 2026 estimate connects the last verified year to the selected budget period. The default trend is the median compound annual change across pairs of positive observations in 2020–2025, capped at ±10%. Fewer than three positive observations or a missing or zero 2025 value gives a flat starting path.',
        'Емисиите за 2025 г. се умножават по (1 + годишна промяна) на степен броя години след 2025 г. Оценката за 2026 г. свързва отчетната година с избрания прогнозен период. Началният тренд е медианата на годишните темпове на изменение за всички двойки положителни наблюдения през 2020–2025 г., с ограничение ±10%. При по-малко от три положителни наблюдения или липсваща или нулева стойност за 2025 г. началният тренд е 0%.')}</p>
        <p>${t('The technology reduces each year’s baseline by the chosen percentage or a fixed amount, starting in its first full year. Emissions are rounded to tonnes and cannot fall below zero. Both scenarios use the same free allocation. Cost = max(0, emissions − free allowances) × EUA price. There is no revenue from surpluses or carry-over. Net effect equals avoided purchases in euros less investment at start and annual additional operating cost, without discounting.',
        'От първата пълна година на работа технологията спестява посочения процент от базовите емисии за всяка година или фиксиран брой тонове. Емисиите се закръглят до тон с долна граница нула. Безплатните квоти са еднакви за двата сценария. Разходът е по-голямата стойност между 0 и разликата „емисии минус безплатни квоти“, умножена по цената на EUA. Моделът изключва продажби и прехвърляне на излишъка. Нетният ефект е икономията от квоти минус инвестицията при пуск и годишните допълнителни разходи, без дисконтиране.')}</p>
        <p>${t('CBAM budget = estimated certificates after deductions × scenario price. Assumes current coverage and thresholds throughout the projection. For budgeting only. Use verified inputs and applicable rules for declarations.',
        'Бюджетът за CBAM е прогнозният брой сертификати след приспаданията по сценарната цена. Допуска се запазване на текущия обхват и прагове. За декларации се прилагат действащите правила и проверени данни.')}</p>
      </div></details>`;
  }

  function build() {
    const open = Array.from(panel.querySelectorAll('details[open]'), el => el.id);
    const list = roster.map(co => [co.id, displayName(co)]).sort((a,b) => a[1].localeCompare(b[1],t('en','bg')));
    const meta = [record.site ? t('Installation', 'Инсталация') + ' BG-' + record.site : t('Manual input', 'Ръчно въвеждане'),
      root.companyProfileText(company.mainActivity), root.companyProfileText(company.location)].filter(Boolean);
    if (selected === 'biovet') meta.push(t('Biovet JSCo only, excluding the separate CHP plant BG-43', 'Само BG-42, без отделната когенерация BG-43'));
    panel.innerHTML = `<div class="cc-card cc-overview">
        <div class="cc-toolbar">
          <div class="cc-company">
            ${select('company', t('Company / installation','Компания / инсталация'), list, selected)}
            <small>${esc(meta.join(' · '))}</small>
          </div>
          <div class="cc-actions">
            <button type="button" class="cc-btn" data-act="imports">CBAM ↓</button>
            <button type="button" class="cc-btn" data-act="reset">${t('Reset','Нулирай')}</button>
            <button type="button" class="cc-btn cc-primary" id="ccExport" data-act="export">${t('Export CSV','Изтегли CSV')}</button>
          </div>
        </div>
        ${historyPanel()}
      </div>
      <div class="cc-work">${technology()}${resultsPanel()}</div>
      ${priceSettings()}
      <div id="ccAnnual"></div>
      ${importPanel()}${methods()}`;
    for (const id of open) if (find(id)) find(id).open = true;
    update();
  }

  function update() {
    updateResults();
    updateImports();
  }

  function choose(id) {
    company = roster.find(co => co.id === id) || roster[0];
    selected = company.id;
    record = model.records(company, market);
    if (!scenarios.has(selected)) scenarios.set(selected, model.defaults(record, prices));
    state = scenarios.get(selected);
    build();
  }

  function handleField(event) {
    const el = event.target;
    const field = el.dataset.field;
    if (!field) return;
    if (field === 'company') return choose(el.value);
    const numeric = el.type === 'number' || el.type === 'range' || ['start','importYear','horizon'].includes(field);
    const value = numeric && el.value !== '' ? Number(el.value) : el.value;
    const path = field.split('.');
    const key = path.pop();
    const target = path.reduce((row, part) => row[part], state);
    if (field === 'allocationMode' && value === 'manual') {
      state.allowances = years.map(year => model.allocation(state, year));
    }
    target[key] = value;
    if (field === 'horizon' || field === 'allocationMode') return build();
    if (field === 'start' && value > state.horizon) {
      state.horizon = 2034;
      return build();
    }
    if (field === 'unit') {
      state.reduction = value === 'percent' ? 15 : '';
      build();
      return;
    }
    if (field === 'scenario') {
      if (value !== 'custom') state.prices = [...prices[value]];
      build();
      if (value === 'custom') find('ccPrices').open = true;
      return;
    }
    if (key === 'sector') {
      target.quantity = '';
      target.intensity = '';
      target.adjustment = 0;
      target.credit = 0;
      find('ccGoods').innerHTML = state.imports.map(importRow).join('');
    }
    if (field.startsWith('prices.')) {
      state.scenario = 'custom';
      panel.querySelector('[data-field="scenario"]').value = 'custom';
    }
    if (field === 'reduction') {
      panel.querySelectorAll('[data-field="reduction"]').forEach(item => {
        if (item !== el) item.value = value;
      });
    }
    update();
  }

  function showImports() {
    const section = find('ccImports');
    section.open = true;
    section.scrollIntoView({block:'start'});
    section.querySelector('summary').focus({preventScroll:true});
  }
  function handleButton(event) {
    const btn = event.target.closest('button');
    if (!btn) return;
    if (btn.dataset.metric) {
      metric = btn.dataset.metric;
      panel.querySelectorAll('[data-metric]').forEach(item => item.setAttribute('aria-pressed', String(item === btn)));
      update();
      return;
    }
    if (btn.dataset.remove != null) {
      state.imports.splice(Number(btn.dataset.remove), 1);
      find('ccGoods').innerHTML = state.imports.map(importRow).join('');
      update();
      return;
    }
    switch (btn.dataset.act) {
      case 'reset':
        scenarios.delete(selected);
        metric = 'cost';
        choose(selected);
        break;
      case 'trend':
        state.growth = model.trend(record.history) ?? 0;
        panel.querySelector('[data-field="growth"]').value = state.growth;
        update();
        break;
      case 'constant':
        state.allocationMode = 'manual';
        state.allowances = years.map(() => state.free);
        build();
        break;
      case 'allocation':
        find('ccPrices').open = true;
        find('ccPrices').scrollIntoView({block:'start'});
        find('ccPrices').querySelector('summary').focus({preventScroll:true});
        break;
      case 'imports': showImports(); break;
      case 'add':
        state.imports.push({ sector:'steel', name:'', quantity:'', intensity:'', adjustment:0, credit:0 });
        find('ccGoods').innerHTML = state.imports.map(importRow).join('');
        find('ccGoods').lastElementChild.querySelector('select').focus();
        update();
        break;
      case 'export': exportScenario(); break;
    }
  }

  function exportScenario() {
    const { rows, totals } = model.forecast(state);
    const l = labels();
    const data = [
      [t('Company','Компания'), displayName(company), record.site ? 'BG-' + record.site : ''],
      [l.technology, state.technology, t('Start','Пуск'), state.start],
      [t('Annual change (%)','Годишна промяна (%)'),state.growth, t('Reduction','Редукция'), state.reduction, state.unit === 'percent' ? '%' : 't CO₂e'],
      ['CAPEX €', state.capex, 'Δ OPEX €/yr', state.opex],
      [t('Baseline','База'), 2025, 't CO₂e', state.emissions, l.free, state.free, '€/EUA', state.price, l.estimate, model.purchase(state.emissions, state.free, state.price)?.cost],
      [l.free, allocationModes()[state.allocationMode], '2026 EUA', model.allocation(state, 2026)],
      ...(state.allocationMode === 'plan' ? [[shareLabel(), state.cbamShare, t('Other production after 2030','Други дейности след 2030 г.'), residualOptions()[state.residual]]]
        : state.allocationMode === 'manual' ? [] : [[t('Base before factor (EUA)', 'База преди коефициента (EUA)'), state.benchmark]]),
      [l.year,'€/EUA',l.free,l.base + ' t CO₂e',l.after + ' t CO₂e',l.avoided,l.base + ' EUA',l.after + ' EUA',l.base + ' €',l.after + ' €',l.savings + ' €',l.net + ' €'],
      ...rows.map(r => [r.year,r.price,r.free,r.baseline,r.after,r.avoided,r.beforePurchase.required,r.afterPurchase.required,r.beforePurchase.cost,r.afterPurchase.cost,r.saved,r.net]),
      ['2027–' + state.horizon,'','',totals.emissions,totals.emissions - totals.avoided,totals.avoided,'','',totals.cost,totals.afterCost,totals.saving,totals.net],
      [], [l.year, l.free, changeLabel() + ' (%)', t('Source', 'Основание'), t('CBAM remaining (%)','Остатък по CBAM (%)'),
        t('CBAM reduction (%)','Редукция по CBAM (%)'), t('Art. 10b(4) (%)', 'Чл. 10б, пар. 4 (%)')],
      ...[2026, ...model.period(state)].map(year => [year, model.allocation(state, year), allocationChange(year),
        sourceLabel(year), model.factor('cbam', year), 100 - model.factor('cbam', year), model.factor('lessExposed', year)]),
    ];
    const result = model.imports(state.imports, state.otherMass, importPrice());
    if (result) {
      data.push([],['CBAM',state.importYear,'€/cert.',importPrice(),t('Threshold mass','Общо за прага'),result.mass],
        [t('Sector','Сектор'),t('CN / origin','КН / произход'),t('Quantity','Количество'),t('Unit','Единица'),'t CO₂e/unit','FAA (cert.)',t('Credit (cert.)','Приспадане (бр.)'),t('Certificates','Сертификати'),'€']);
      state.imports.forEach((line,i) => data.push([sectors()[line.sector],line.name,line.quantity,line.sector === 'electricity' ? 'MWh' : 't',
        line.intensity,line.adjustment,line.credit,result.rows[i].certificates,result.rows[i].cost]));
      data.push([t('Total CBAM','Общо CBAM'),'','','','','','',result.certificates,result.cost]);
    }
    const cell = item => {
      if (typeof item === 'number') return item.toLocaleString(t('en-GB','bg-BG'), {useGrouping:false,maximumFractionDigits:6});
      const text = String(item ?? '').replace(/^\s*[=+\-@]/, match => "'" + match);
      return '"' + text.replaceAll('"','""') + '"';
    };
    const csv = data.map(row => row.map(cell).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff',csv], {type:'text/csv;charset=utf-8'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = `EU-ETS-CBAM-${selected}-2027-${state.horizon}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function render(companies, auctionPrices, scenarioYears, scenarioPrices) {
    const node = document.getElementById('carbonCalculator');
    if (!node) return;
    if (panel !== node) {
      panel = node;
      panel.addEventListener('input', handleField);
      panel.addEventListener('click', handleButton);
    }
    roster = companies;
    market = auctionPrices;
    prices = Object.fromEntries(Object.entries(scenarioPrices).map(([name, series]) =>
      [name, years.map(year => series[scenarioYears.indexOf(year)])]));
    choose(selected);
  }
  root.CarbonCalculator = { render, showImports };
})(window, window.CarbonModel);
