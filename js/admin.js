/*
 * Owner admin. Tabs: Dashboard, Commission, Menu, Invoice, Records.
 * Dashboard numbers are computed straight from the Store (sales and purchases from BOTH places),
 * filtered by date range and outlet. The Dashboard opens as a quick view (big numbers only);
 * a "Detailed view" switch opens the charts and checks.
 *   Revenue  = sum of (qty x price at the time of sale)
 *   Expenses = sum of raw-material purchases (the only cost the workers enter)
 *   Profit   = Revenue - Expenses
 */
function renderAdmin(root, tab) {
  if (!Lock.isOpen()) return Lock.render(root, () => route());   // owner PIN first (js/lock.js)
  const cleanups = [];
  const f = { range: (v => ['1','y','3','5','7','14','all'].includes(v) ? v : '7')(localStorage.getItem('kod.range')), outlet: localStorage.getItem('kod.outlet') || 'all' };
  tab = ['dashboard', 'menu', 'records', 'commission', 'invoice'].includes(tab) ? tab : 'dashboard';

  const navTab = tab;
  const TITLES = { dashboard: 'Owner dashboard', commission: 'Commission', menu: 'Menu', invoice: 'Invoice', records: 'Records' };
  const TABS = [['dashboard', 'Dashboard', 'grid'], ['commission', 'Commission', 'pay'], ['menu', 'Menu', 'menu'], ['invoice', 'Invoice', 'doc'], ['records', 'Records', 'list']];
  const link = ([id, l, ic]) => `<a href="#/admin/${id}" class="${id === navTab ? 'on' : ''}" ${id === navTab ? 'aria-current="page"' : ''}>${ICON[ic]}<span>${tx(l)}</span></a>`;
  root.innerHTML = `
  <div class="a-shell">
   <aside class="a-side">
    <div class="a-brand"><i>KC</i><span>${tx('Kitchen Crayons')}</span></div>
    <nav class="a-nav" aria-label="${tx('Owner sections')}">${TABS.map(link).join('')}</nav>
    <div class="grow"></div>
    <button class="lock-btn" data-lock title="${tx('Lock the dashboard now')}">${tx('Lock')}</button>
   </aside>
   <div class="a-wrap">
    <header class="a-top"><div class="a-top-in">
     <div class="a-row"><h1>${tx(TITLES[tab])}</h1>${SYNC_ON ? '' : `<span class="demo-tag">${tx('Demo data')}</span>`}<button class="lock-btn" data-lock title="${tx('Lock the dashboard now')}">${tx('Lock')}</button></div>
     <nav class="a-places" aria-label="${tx('Places')}"><a class="pl on" href="#/admin" aria-current="page">${tx('Owner dashboard')}</a><a class="pl" href="#/kitchen">${tx('Cloud kitchen')}</a><a class="pl" href="#/outlet">${tx('Swamy outlet')}</a></nav>
    </div></header>
    <div class="a-main" id="a-body"></div>
    <div class="a-main" id="a-pin" hidden></div>
    <div class="a-main" id="a-sheet" hidden></div>
    <footer class="a-foot">${SYNC_ON ? '' : `<button class="linklike" id="a-reset">${tx('Reset demo data')}</button>`}<button class="linklike" id="a-pinbtn">${tx('Change PINs')}</button>${SYNC_ON ? `<button class="linklike" id="a-sheetbtn">${tx('Google Sheet')}</button>` : ''}
     <span>${tx(SYNC_ON ? 'Saved online: the owner app and both outlets see the same data.' : 'Data lives only in this browser. Nothing is uploaded.')}</span>${creditsLine()}</footer>
   </div>
   <nav class="a-bar" aria-label="${tx('Owner sections')}">${TABS.map(link).join('')}</nav>
  </div>`;
  const body = $('#a-body', root);
  $$('[data-lock]', root).forEach(b => { b.onclick = () => Lock.lock(); });
  $('#a-pinbtn', root).onclick = () => { const el = $('#a-pin', root); if (el.hidden) { Lock.changeForm(el); $('#pin-new', el).focus(); } else { el.hidden = true; el.innerHTML = ''; } };
  if ($('#a-sheetbtn', root)) $('#a-sheetbtn', root).onclick = () => { const el = $('#a-sheet', root); if (el.hidden) sheetForm(el); else { el.hidden = true; el.innerHTML = ''; } };
  if ($('#a-reset', root)) $('#a-reset', root).onclick = () => { if (confirm(tx('Replace everything with fresh sample data? Your entries will be lost.'))) { Store.reset('admin'); toast(tx('Demo data reset')); route(); } };

  /* ---------- Google Sheet copy: a separate Sheet for the owner that gets every sale, raw material, invoice, commission item and menu change ---------- */
  function sheetForm(el) {
    el.hidden = false;
    const when = t => { const d = new Date(t); return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
    const draw = async () => {
      el.innerHTML = `<div class="panel" style="max-width:560px"><h2>${tx('Google Sheet copy')}</h2><p class="muted small">${tx('Checking…')}</p></div>`;
      const s = await Sync.sheetStatus(), st = s && s.status;
      el.innerHTML = `<div class="panel" style="max-width:560px">
        <h2>${tx('Google Sheet copy')}</h2>
        <p class="muted small">${tx('Every sale, raw material, invoice, commission item and menu change is also saved in your own Google Sheet.')}</p>
        <p class="sheet-st ${s && s.set ? (st && st.ok === false ? 'bad' : 'ok') : ''}">${!s || !s.ok ? tx('Could not check. Check the internet.') : s.set ? (st ? (st.ok ? tx('Connected. Last copy sent {t}', { t: when(st.t) }) : tx('Connected, but the last copy failed ({t}): {w}', { t: when(st.t), w: esc(tx(st.why || 'Could not reach the Sheet')) })) : tx('Connected')) : tx('Not connected yet')}</p>
        <label class="lbl" for="sh-url">${tx('Web app address of the Sheet script')}</label>
        <input id="sh-url" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://script.google.com/macros/s/…/exec">
        <div class="sheet-act"><button class="btn btn-small" id="sh-save">${tx('Connect')}</button>${s && s.set ? `<button class="btn btn-small btn-green" id="sh-all">${tx('Send everything now')}</button><button class="linklike danger" id="sh-off">${tx('Disconnect')}</button>` : ''}</div>
        <p class="muted small" id="sh-msg" role="status"></p></div>`;
      const msg = t => { $('#sh-msg', el).textContent = t; };
      $('#sh-save', el).onclick = async () => {
        const u = $('#sh-url', el).value.trim();
        if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,200}\/exec$/.test(u)) { toast(tx('That is not a Google Apps Script address ending in /exec'), 'err'); return; }
        msg(tx('Checking…')); const r = await Sync.sheetSet(u);
        if (!r.ok) { msg(tx('Could not save. Check the internet.')); return; }
        toast(r.reached ? tx('Connected to the Sheet') : tx('Saved, but the Sheet did not answer'), r.reached ? undefined : 'err'); draw();
      };
      if ($('#sh-off', el)) $('#sh-off', el).onclick = async () => { if (!confirm(tx('Stop copying to the Google Sheet? What is already in the Sheet stays.'))) return; await Sync.sheetSet(''); draw(); };
      if ($('#sh-all', el)) $('#sh-all', el).onclick = async () => {
        const b = $('#sh-all', el); b.disabled = true;
        for (const c of ['sales', 'purchases', 'invoices', 'staff', 'menu']) {
          let from = 0;
          while (from >= 0) {
            msg(tx('Sending {n}…', { n: tx({ sales: 'Sales', purchases: 'Raw materials', invoices: 'Invoices', staff: 'Commission', menu: 'Menu' }[c]) })); const r = await Sync.sheetSync(c, from);
            if (!r.ok) { msg(tx('Stopped: {w}', { w: tx(r.why || 'Could not reach the Sheet') })); b.disabled = false; return; }
            from = r.next;
          }
        }
        msg(tx('Everything was sent to the Sheet.')); b.disabled = false; toast(tx('Sent to the Sheet'));
      };
    };
    draw();
  }

  /* ---------- shared filter + queries ---------- */
  const range = () => {
    const t = today();
    if (f.range === 'y') { const y = addDays(t, -1); return { from: y, to: y }; }
    if (f.range === 'all') {   // everything ever saved, from the first entry to today
      const d = Store.d, first = [...d.sales, ...d.purchases].reduce((m, r) => (r.date < m ? r.date : m), t);
      return { from: first, to: t };
    }
    return { from: addDays(t, -(+f.range - 1)), to: t };
  };
  function slice() {
    const { from, to } = range(), d = Store.d;
    const ok = r => r.date >= from && r.date <= to && (f.outlet === 'all' || r.outlet === f.outlet);
    return { from, to, sales: d.sales.filter(ok), buys: d.purchases.filter(ok) };
  }
  const rev = rows => rows.reduce((a, r) => a + r.qty * r.price, 0);
  const exp = rows => rows.reduce((a, r) => a + r.amount, 0);
  const RANGES = [['1', 'Today'], ['y', 'Yesterday'], ['3', '3 days'], ['5', '5 days'], ['7', '7 days'], ['14', '14 days'], ['all', 'All']];
  function filterBar(withOutlet = true) {
    return `<div class="filters">
      <div class="seg seg-rng" data-g="range" role="group" aria-label="${tx('Period')}">${RANGES.map(([v, l]) => `<button class="${f.range === v ? 'on' : ''}" data-v="${v}">${tx(l)}</button>`).join('')}</div>
      ${withOutlet ? `<div class="seg seg-out" data-g="outlet" role="group" aria-label="${tx('Place')}"><button class="${f.outlet === 'all' ? 'on' : ''}" data-v="all">${tx('Combined')}</button>${Store.OUTLETS.map(o => `<button class="${f.outlet === o.id ? 'on' : ''}" data-v="${o.id}">${esc(tx(o.short))}</button>`).join('')}</div>` : ''}
    </div>`;
  }
  function wireFilters(redraw) {
    $$('.filters .seg', body).forEach(g => g.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      f[g.dataset.g] = b.dataset.v; localStorage.setItem('kod.' + g.dataset.g, b.dataset.v); Motion.swap(body, redraw);
    });
  }

  /* ---------- tiny chart helpers ---------- */
  const barList = (rows, fmt, color = 'var(--ink)') => {
    const max = Math.max(1, ...rows.map(r => r.v));
    return `<div class="bars">${rows.map(r => `<div class="bar-row"><span class="bl">${esc(r.l)}</span><span class="bt"><i style="width:${(r.v / max * 100).toFixed(1)}%;background:${color}"></i></span><span class="bv">${fmt(r.v)}</span></div>`).join('')}</div>`;
  };
  function sellers(rows) {
    const max = Math.max(1, ...rows.map(([, i]) => i.q));
    const pic = n => { const m = Store.d.menu.find(x => x.name === n); return MenuArt.src(m || { name: n }); };
    return `<div class="sellers">${rows.map(([n, i]) => `<div class="seller"><img src="${pic(n)}" alt=""><div><div class="sn">${esc(txn(n))}<span>${inr(i.a)}</span></div><span class="bt"><i style="width:${(i.q / max * 100).toFixed(1)}%;background:#E0782B"></i></span></div><span class="bv">${tx('{n} sold', { n: i.q })}</span></div>`).join('')}</div>`;
  }
  function trendChart(days, byDate) {
    if (!days.length) return '';
    const W = 720, H = 230, L = 46, B = 34, T = 14, R = 8, iw = W - L - R, ih = H - B - T;
    const max = Math.max(1, ...days.map(d => Math.max(byDate[d].rev, byDate[d].exp)));
    const nice = (() => { const raw = max / 5, p = Math.pow(10, Math.floor(Math.log10(raw))); const step = [1, 2, 2.5, 5, 10].map(m => m * p).find(s => s >= raw); return step * 5; })();
    const gw = iw / days.length, bw = Math.min(18, gw * .36);
    const y = v => T + ih - v / nice * ih;
    let s = `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${tx('Revenue and expenses per day')}">`;
    for (let i = 0; i <= 5; i++) { const v = nice / 5 * i; s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(29,27,38,.1)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" class="ax">${v >= 1000 ? Math.round(v / 1000) + 'k' : Math.round(v)}</text>`; }
    days.forEach((d, i) => {
      const cx = L + gw * i + gw / 2, r = byDate[d];
      s += `<g><title>${tx(r.rev - r.exp >= 0 ? '{d}: sales {a}, spent {b}, profit {c}' : '{d}: sales {a}, spent {b}, loss {c}', { d: fmtDay(d), a: inr(r.rev), b: inr(r.exp), c: inr(Math.abs(r.rev - r.exp)) })}</title>
        <rect x="${cx - bw - 1}" y="${y(r.rev)}" width="${bw}" height="${T + ih - y(r.rev)}" rx="3" fill="#1B8A5A" class="b" style="--i:${i}"/>
        <rect x="${cx + 1}" y="${y(r.exp)}" width="${bw}" height="${T + ih - y(r.exp)}" rx="3" fill="#E0782B" class="b" style="--i:${i}"/></g>`;
      if (days.length <= 16 || i % Math.ceil(days.length / 14) === 0) s += `<text x="${cx}" y="${H - 12}" text-anchor="middle" class="ax">${shortDay(d)}</text>`;
    });
    return s + `</svg><div class="legend"><span><i style="background:#1B8A5A"></i>${tx('Sales')}</span><span><i style="background:#E0782B"></i>${tx('Raw materials spent')}</span></div>`;
  }

  /* ---------- DASHBOARD ---------- */
  function drawDashboard() {
    const S = slice(), d = Store.d;
    const R = rev(S.sales), E = exp(S.buys), P = R - E, margin = R ? P / R * 100 : 0;
    const units = S.sales.reduce((a, r) => a + r.qty, 0), C = Commission.total(S.sales);

    // per-day
    const days = []; for (let x = S.from; x <= S.to; x = addDays(x, 1)) days.push(x);
    const chartDays = days.slice(-31);
    const byDate = {}; days.forEach(x => byDate[x] = { rev: 0, exp: 0 });
    S.sales.forEach(r => byDate[r.date].rev += r.qty * r.price);
    S.buys.forEach(r => byDate[r.date].exp += r.amount);

    // items
    const items = {}; S.sales.forEach(r => { const i = items[r.itemName] = items[r.itemName] || { q: 0, a: 0, slots: {} }; i.q += r.qty; i.a += r.qty * r.price; });
    const itemRows = Object.entries(items).sort((a, b) => b[1].q - a[1].q);

    // per outlet
    const perOutlet = Store.OUTLETS.map(o => {
      const sa = d.sales.filter(r => r.outlet === o.id && r.date >= S.from && r.date <= S.to);
      const bu = d.purchases.filter(r => r.outlet === o.id && r.date >= S.from && r.date <= S.to);
      const r = rev(sa), e = exp(bu);
      return { o, r, e, p: r - e, cost: r ? e / r * 100 : 0, late: [...sa, ...bu].filter(isLate).length };
    });

    const leaks = findLeaks(S);

    const detail = localStorage.getItem('kod.detail') === '1';
    const byOut = perOutlet.map(x => `<div class="q-out"><span>${esc(tx(x.o.short))}</span><b>${inr(x.r)}</b><small>${tx('Profit')} <i class="${x.p >= 0 ? 'pos' : 'neg'}">${inr(x.p)}</i></small></div>`).join('');
    const top = itemRows[0];
    body.innerHTML = filterBar() + `
    <section class="quick">
      <div class="q-main"><div class="q-l">${tx('Revenue')}</div><div class="q-v" data-count="${R}" data-fmt="inr">${inr(R)}</div><div class="q-s">${tx('{n} items sold', { n: units })}${top ? ' · ' + tx('Top: {n}', { n: esc(txn(top[0])) }) : ''}</div></div>
      <div class="q-row">
        <div class="q-card ${P >= 0 ? 'profit' : 'loss'}"><div class="q-l">${tx(P >= 0 ? 'Profit' : 'Loss')}</div><div class="q-v2" data-count="${P}" data-fmt="inr">${inr(P)}</div><div class="q-s">${R ? tx('{p}% margin', { p: margin.toFixed(1) }) : '–'}</div></div>
        <div class="q-card"><div class="q-l">${tx('Spent on raw materials')}</div><div class="q-v2" data-count="${E}" data-fmt="inr">${inr(E)}</div><div class="q-s">${R ? tx('{p}% of revenue', { p: (E / R * 100).toFixed(0) }) : '–'}</div></div>
      </div>
      ${f.outlet === 'all' ? `<div class="q-outs">${byOut}</div>` : ''}
      <button class="q-check ${leaks.length ? 'warn' : 'ok'}" data-q="detail">${leaks.length ? txp(leaks.length, '{n} thing to check', '{n} things to check') : tx('Nothing unusual')}<span aria-hidden="true">›</span></button>
      <label class="switch q-sw"><input type="checkbox" data-q="toggle" ${detail ? 'checked' : ''}><span class="sw" aria-hidden="true"></span><span class="swt"><b>${tx('Detailed view')}</b><small>${tx('Charts, best sellers, reports and checks')}</small></span></label>
    </section>
    ${detail ? `<section class="kpis"><div class="kpi"><div class="kl">${tx('Commission to pay')}</div><div class="kv" data-count="${C}" data-fmt="inr">${inr(C)}</div><div class="ks">${tx('Profit after commission: {a}', { a: inr(P - C) })}</div></div></section>` : ''}
    ${detail ? `
    <div class="dgrid">
    <section class="panel wide" id="p-reports"><h2>${tx('Reports')} <span class="muted">${tx('PDF, made on this device')}</span></h2>
      <div class="btn-row"><button class="btn" id="rp-w">${tx('Weekly report (PDF)')}</button><button class="btn btn-ghost" id="rp-m">${tx('Monthly report (PDF)')}</button></div>
      <p class="muted small">${tx('Weekly = the last 7 days. Monthly = the last 30 days. Both places together, with each one shown, plus best sellers, busy times, commission and the checks below.')}</p></section>

    ${f.outlet === 'all' ? `<section class="panel wide" id="p-outlets"><h2>${tx('Outlet vs cloud kitchen')}</h2><div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>${tx('Where')}</th><th class="r">${tx('Revenue')}</th><th class="r">${tx('Expenses')}</th><th class="r">${tx('Profit / loss')}</th><th class="r">${tx('Cost % of sales')}</th><th class="r">${tx('Late entries')}</th></tr></thead>
      <tbody>${perOutlet.map(x => `<tr><td>${esc(tx(x.o.short))}</td><td class="r">${inr(x.r)}</td><td class="r">${inr(x.e)}</td><td class="r ${x.p >= 0 ? 'pos' : 'neg'}">${inr(x.p)}</td><td class="r">${x.r ? x.cost.toFixed(0) + '%' : '–'}</td><td class="r">${x.late}</td></tr>`).join('')}
      <tr class="sum"><td>${tx('Combined')}</td><td class="r">${inr(R)}</td><td class="r">${inr(E)}</td><td class="r ${P >= 0 ? 'pos' : 'neg'}">${inr(P)}</td><td class="r">${R ? (E / R * 100).toFixed(0) + '%' : '–'}</td><td class="r">${perOutlet.reduce((a, x) => a + x.late, 0)}</td></tr></tbody></table></div></section>` : ''}

    <section class="panel" id="p-leaks"><h2>${tx('Where money may be leaking')} ${leaks.length ? `<span class="badge">${leaks.length}</span>` : ''}</h2>
      ${leaks.length ? '<div class="leaks">' + leaks.map(l => `<details class="leak ${l.sev}"><summary><span class="sev">${tx({ high: 'Check', med: 'Ask', low: 'Note' }[l.sev])}</span><span class="lt">${l.title}</span><span class="la">${l.amount ? inr(l.amount) : ''}</span></summary><div class="ld">${l.detail}</div></details>`).join('') + '</div>' : `<p class="muted">${tx('Nothing unusual in this period.')}</p>`}
      <p class="muted small">${tx('These are checks, not proof. They point to days worth asking about.')}</p></section>

    <section class="panel" id="p-trend"><h2>${tx('Sales vs spend, day by day')}</h2>${R || E ? trendChart(chartDays, byDate) : `<p class="muted">${tx('No entries in this period.')}</p>`}</section>

    <section class="panel" id="p-sellers"><h2>${tx('Best sellers')}</h2>
        ${itemRows.length ? `<p class="callout">${tx('<b>{n}</b> sells the most: {q} sold, {a}.', { n: esc(txn(itemRows[0][0])), q: itemRows[0][1].q, a: inr(itemRows[0][1].a) })}</p>` + sellers(itemRows) : `<p class="muted">${tx('No sales in this period.')}</p>`}
      </section>
    </div>` : ''}`;
    wireFilters(drawDashboard); Motion.countUp(body);
    body.onchange = e => { if (e.target.dataset && e.target.dataset.q === 'toggle') { localStorage.setItem('kod.detail', e.target.checked ? '1' : '0'); Motion.swap(body, drawDashboard); } };
    /* "N things to check": turn on the detailed view if needed, then jump to the list of checks and open the first one */
    const toChecks = () => { const p = $('#p-leaks', body); if (!p) return; p.scrollIntoView({ block: 'start' }); const d = p.querySelector('details'); if (d) d.open = true; };
    body.onclick = e => { const b = e.target.closest('[data-q=detail]'); if (!b) return; if (detail) { toChecks(); return; } localStorage.setItem('kod.detail', '1'); Motion.swap(body, drawDashboard); setTimeout(toChecks, 450); };
    if ($('#rp-w', body)) { $('#rp-w', body).onclick = () => Report.download(7, findLeaks); $('#rp-m', body).onclick = () => Report.download(30, findLeaks); }
  }

  /* Checks for places money can go missing. Each returns something worth asking a person about. */
  function findLeaks(S) {
    const out = [], t = today();
    const key = (o, d) => o + '|' + d;
    const m = {};
    const slot = (o, d) => m[key(o, d)] = m[key(o, d)] || { o, d, rev: 0, exp: 0, sales: 0, buys: 0 };
    S.sales.forEach(r => { const s = slot(r.outlet, r.date); s.rev += r.qty * r.price; s.sales++; });
    S.buys.forEach(r => { const s = slot(r.outlet, r.date); s.exp += r.amount; s.buys++; });
    const all = Object.values(m).sort((a, b) => a.d.localeCompare(b.d));
    const O = id => esc(tx(Store.outlet(id).short));
    const list = (arr, fn) => '<ul>' + arr.map(x => `<li>${fn(x)}</li>`).join('') + '</ul>';

    const noSales = all.filter(x => x.buys && !x.sales && x.d < t);
    if (noSales.length) out.push({ sev: 'high', title: txp(noSales.length, '{n} day with money spent but no sales entered', '{n} days with money spent but no sales entered'), amount: exp2(noSales), detail: list(noSales, x => tx('{o}, {d}: spent {a}, no sales recorded', { o: O(x.o), d: fmtDay(x.d), a: inr(x.exp) })) });

    const noBillRows = S.buys.filter(r => !r.billId && r.date < t);
    const noBillByDay = {}; noBillRows.forEach(r => { const k = key(r.outlet, r.date); (noBillByDay[k] = noBillByDay[k] || { o: r.outlet, d: r.date, a: 0 }).a += r.amount; });
    const nb = Object.values(noBillByDay).sort((a, b) => b.a - a.a);
    const nbTotal = nb.reduce((a, x) => a + x.a, 0);
    if (nb.length) out.push({ sev: 'med', title: txp(nb.length, 'Money spent with no bill photo on {n} day', 'Money spent with no bill photo on {n} days'), amount: nbTotal, detail: list(nb.slice(0, 8), x => `${O(x.o)}, ${fmtDay(x.d)}: ${inr(x.a)}`) + (nb.length > 8 ? `<p class="muted small">${tx('…and {n} more', { n: nb.length - 8 })}</p>` : '') });

    // spend spikes: cost more than 1.5x the outlet's own typical daily spend
    const spikes = [];
    for (const o of Store.OUTLETS) {
      const mine = all.filter(x => x.o === o.id && x.exp > 0); if (mine.length < 4) continue;
      const sorted = mine.map(x => x.exp).sort((a, b) => a - b), med = sorted[Math.floor(sorted.length / 2)];
      mine.filter(x => x.exp > med * 1.5).forEach(x => spikes.push({ ...x, med }));
    }
    if (spikes.length) out.push({ sev: 'high', title: txp(spikes.length, '{n} day with unusually high spend', '{n} days with unusually high spend'), amount: spikes.reduce((a, x) => a + (x.exp - x.med), 0), detail: list(spikes, x => tx('{o}, {d}: spent {a} (usual about {b})', { o: O(x.o), d: fmtDay(x.d), a: inr(x.exp), b: inr(x.med) })) + `<p class="muted small">${tx('Amount shown is the extra over the usual day.')}</p>` });

    const loss = all.filter(x => x.sales && x.exp > x.rev && x.d < t);
    if (loss.length) out.push({ sev: 'high', title: txp(loss.length, '{n} day that ran at a loss', '{n} days that ran at a loss'), amount: loss.reduce((a, x) => a + (x.exp - x.rev), 0), detail: list(loss, x => tx('{o}, {d}: sales {a}, spent {b}', { o: O(x.o), d: fmtDay(x.d), a: inr(x.rev), b: inr(x.exp) })) });

    const late = [...S.sales, ...S.buys].filter(isLate);
    if (late.length) {
      const g = {}; late.forEach(r => { const k = key(r.outlet, r.date); (g[k] = g[k] || { o: r.outlet, d: r.date, n: 0, by: dayDiff(r.date, tsToDate(r.ts)) }).n++; });
      const gl = Object.values(g).sort((a, b) => b.d.localeCompare(a.d));
      out.push({ sev: 'low', title: txp(gl.length, '{n} day filled in late ({m} entries)', '{n} days filled in late ({m} entries)', { m: late.length }), amount: 0, detail: list(gl, x => txp(x.by, '{o}, {d}: saved {n} day later', '{o}, {d}: saved {n} days later', { o: O(x.o), d: fmtDay(x.d) })) });
    }
    const order = { high: 0, med: 1, low: 2 }; return out.sort((a, b) => order[a.sev] - order[b.sev]);
  }
  const exp2 = arr => arr.reduce((a, x) => a + x.exp, 0);

  /* ---------- MENU ---------- */
  function drawMenu() {
    body.innerHTML = `<section class="panel" id="p-menu"><h2>${tx('Menu')}</h2>
      <p class="muted small">${tx('To add a dish: tap + Add item, type the name and price, tap Save. To change one: tap it, change it, tap Save. It shows on the phones within a few seconds.')}</p>
      <div id="menu-ed"></div></section>`;
    cleanups.push(MenuUI.manager($('#menu-ed', body)));
  }

  /* ---------- RECORDS (the owner can remove wrong entries; search an item to see just that item) ---------- */
  let recKind = 'sales', recLimit = 40, recQ = '';
  const kindBar = () => `<div class="seg" id="rec-kind">${[['sales', 'Sales'], ['buys', 'Raw materials']].map(([k, l]) => `<button data-k="${k}" class="${recKind === k ? 'on' : ''}">${tx(l)}</button>`).join('')}</div>`;
  function drawRecords() {
    const S = slice(), needle = recQ.toLowerCase();
    const all = (recKind === 'sales' ? S.sales : S.buys).slice().sort((a, b) => b.date.localeCompare(a.date) || b.ts - a.ts);
    const nm = r => recKind === 'sales' ? r.itemName : r.name;
    const rows = needle ? all.filter(r => nm(r).toLowerCase().includes(needle) || txn(nm(r)).toLowerCase().includes(needle)) : all;
    const shown = rows.slice(0, recLimit);
    const money = r => recKind === 'sales' ? r.qty * r.price : r.amount;
    const qtyOf = r => recKind === 'sales' ? String(r.qty) : `${r.qty} ${txu(r.unit)}`;
    const sumQ = rows.reduce((a, r) => a + r.qty, 0), sumM = rows.reduce((a, r) => a + money(r), 0);
    body.innerHTML = filterBar() + `<section class="panel" id="p-rec">${kindBar()}
      <div class="mm-search"><input type="search" id="rec-q" placeholder="${tx('Search an item (e.g. paneer tikka)')}" value="${esc(recQ)}" autocomplete="off"></div>
      ${needle ? `<div class="rec-sum"><b>${rows.length ? esc(recQ) : tx('Nothing found')}</b><span>${rows.length ? (recKind === 'sales' ? tx('{n} sold', { n: sumQ }) + ' · ' : '') + inr(sumM) : ''}</span></div>` : ''}
      <div class="rec-list rec-cols${recKind === 'buys' ? ' rec-buys' : ''}">
      ${shown.length ? `<div class="rec rec-head" aria-hidden="true"><span>${tx('Day')}</span><span>${tx('Item')}</span><span class="r"><span class="qf">${tx('Quantity')}</span><span class="qs">${tx('Qty')}</span></span><span class="r">${tx('Total amount')}</span><span></span></div>` : ''}
      ${shown.map(r => `<div class="rec"><div class="rec-day">${fmtDay(r.date)}${isLate(r) ? ` <span class="pill warn">${tx('late')}</span>` : ''}</div><div class="rec-main"><b>${esc(txn(nm(r)))}</b>${recKind === 'sales' && f.outlet === 'all' ? `<small>${esc(tx(Store.outlet(r.outlet).short))}</small>` : ''}</div><div class="rec-qty">${qtyOf(r)}</div><div class="rec-amt">${inr(money(r))}</div><button class="x" data-del="${r.id}" aria-label="${tx('Remove entry')}">${tx('Remove')}</button></div>`).join('') || `<p class="muted rec-none">${tx('Nothing here for this period.')}</p>`}
      </div>
      ${rows.length > shown.length ? `<button class="btn btn-ghost btn-wide" id="rec-more">${tx('Show more ({n} left)', { n: rows.length - shown.length })}</button>` : ''}</section>`;
    wireFilters(drawRecords);
    $('#rec-kind', body).onclick = e => { const b = e.target.closest('button'); if (b) { recKind = b.dataset.k; recLimit = 40; drawRecords(); } };
    const q = $('#rec-q', body); let qt = 0;
    q.oninput = () => { clearTimeout(qt); qt = setTimeout(() => { recQ = q.value.trim(); recLimit = 40; const at = q.selectionStart; drawRecords(); const n = $('#rec-q', body); n.focus(); n.setSelectionRange(at, at); }, 220); };
    const more = $('#rec-more', body); if (more) more.onclick = () => { recLimit += 80; drawRecords(); };
    body.onclick = e => { const b = e.target.closest('[data-del]'); if (!b) return; if (confirm(tx('Remove this entry? This cannot be undone.'))) { Store.remove(recKind === 'sales' ? 'sales' : 'purchases', b.dataset.del, 'admin'); drawRecords(); } };
  }

  /* ---------- COMMISSION ---------- */
  function drawCommission() {
    const S = slice();
    body.innerHTML = filterBar() + `
      <section class="panel" id="p-prod"><h2>${tx('Commission per item')} <span class="muted">${tx('same for everyone')}</span></h2><div id="cm-prod"></div>
        <p class="muted small">${tx('Only you can see this. Items not listed here use each person’s own rate below.')}</p></section>
      <section class="panel" id="p-comm"><h2>${tx('Commission to pay')}</h2>
        <p class="muted">${tx('Items sold × rate for that item, for each person. Example: 120 Pav Bhaji × ₹6 = ₹720.')}</p>
        ${Commission.table(S.sales)}</section>
      <section class="panel" id="p-rates"><h2>${tx('Commission rates')} <span class="muted">${tx('set a rate for each person and each product')}</span></h2><div id="cm-ed"></div></section>`;
    wireFilters(drawCommission);
    Commission.products($('#cm-prod', body), null);
    Commission.editor($('#cm-ed', body), S.sales, drawCommission);
  }

  /* ---------- INVOICE ---------- */
  function drawInvoice() {
    body.innerHTML = `<section class="panel" id="p-inv"><h2>${tx('Invoice')} <span class="muted">${tx('PDF for the customer, to send on WhatsApp')}</span></h2><div id="inv-root"></div></section>`;
    cleanups.push(InvoiceUI.render($('#inv-root', body), { bizEdit: true }));
  }

  const drawers = { commission: drawCommission, invoice: drawInvoice, dashboard: drawDashboard, menu: drawMenu, records: drawRecords };
  function start() {
    const t = tab; drawers[t]();
    // Keep numbers fresh if another tab/screen changes data (menu editor manages itself).
    if (t !== 'menu' && t !== 'invoice') cleanups.push(Store.on(src => { if (src === 'admin') return; if (src === 'sync' && !Store.changed.has('sales') && !Store.changed.has('purchases') && !Store.changed.has('staff')) return; if (document.activeElement && document.activeElement.tagName === 'INPUT') return; drawers[t](); }));
  }
  start();
  /* Moving to another tab: the header and the bottom bar stay put, only the body slides (no rebuild, no jump). */
  root._admSwitch = (t, dir) => {
    if (!drawers[t]) return false;
    if (t === tab) return true;
    tab = t;
    cleanups.splice(0).forEach(c => c && c());
    $$('.a-nav a, .a-bar a', root).forEach(a => { const on = a.getAttribute('href') === '#/admin/' + t; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('.a-row h1', root).textContent = tx(TITLES[t]);
    const pin = $('#a-pin', root); pin.hidden = true; pin.innerHTML = ''; const shp = $('#a-sheet', root); if (shp) { shp.hidden = true; shp.innerHTML = ''; }
    body.onclick = body.onchange = body.oninput = null; body.innerHTML = '';
    window.scrollTo(0, 0);
    start();
    Motion.slide(body, dir); Motion.countUp(body); Explain.refresh();
    return true;
  };
  return () => { root._admSwitch = null; cleanups.splice(0).forEach(c => c && c()); };
}
