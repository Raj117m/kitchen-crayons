/*
 * Founder admin. Tabs: Dashboard, Menu, Records, Attendance, Commission, Invoice.
 * Dashboard numbers are computed straight from the Store (sales, purchases, attendance
 * from BOTH modules), filtered by date range and outlet.
 *   Revenue  = sum of (qty x price at the time of sale)
 *   Expenses = sum of raw-material purchases (the only cost the workers enter)
 *   Profit   = Revenue - Expenses
 */
function renderAdmin(root, tab) {
  if (!Lock.isOpen()) return Lock.render(root, () => route());   // owner PIN first (js/lock.js)
  const cleanups = [];
  const f = { range: localStorage.getItem('kod.range') || '7', outlet: localStorage.getItem('kod.outlet') || 'all' };
  tab = ['dashboard', 'menu', 'records', 'attendance', 'commission', 'invoice'].includes(tab) ? tab : 'dashboard';

  const navTab = tab === 'attendance' ? 'records' : tab;   // attendance lives inside Records
  const TABS = [['dashboard', 'Dashboard', 'grid'], ['commission', 'Commission', 'pay'], ['menu', 'Menu', 'menu'], ['invoice', 'Invoice', 'doc'], ['records', 'Records', 'list']];
  const link = ([id, l, ic]) => `<a href="#/admin/${id}" class="${id === navTab ? 'on' : ''}" ${id === navTab ? 'aria-current="page"' : ''}>${ICON[ic]}<span>${tx(l)}</span></a>`;
  root.innerHTML = `
  <div class="a-shell">
   <aside class="a-side">
    <div class="a-brand"><i>KC</i><span>${tx('Kitchen Crayons')}</span></div>
    <nav class="a-nav" aria-label="${tx('Owner sections')}">${TABS.map(link).join('')}</nav>
    <div class="grow"></div>
    <a class="back" href="#/">${tx('‹ Home')}</a>
    <button class="lock-btn" data-lock title="${tx('Lock the dashboard now')}">${tx('Lock')}</button>
   </aside>
   <div class="a-wrap">
    <header class="a-top"><div class="a-top-in">
     <div class="a-row"><a class="back" href="#/">${tx('‹ Home')}</a><h1>${tx(({ dashboard: 'Owner dashboard', commission: 'Commission', menu: 'Menu', invoice: 'Invoice', records: 'Records', attendance: 'Records' })[tab])}</h1><span class="demo-tag">${tx('Demo data')}</span><button class="lock-btn" data-lock title="${tx('Lock the dashboard now')}">${tx('Lock')}</button></div>
    </div></header>
    <div class="a-main" id="a-body"></div>
    <div class="a-main" id="a-pin" hidden></div>
    <footer class="a-foot"><button class="linklike" id="a-reset">${tx('Reset demo data')}</button><button class="linklike" id="a-pinbtn">${tx('Change owner PIN')}</button>
     <span>${tx('Data lives only in this browser. Nothing is uploaded.')}</span>${creditsLine()}</footer>
   </div>
   <nav class="a-bar" aria-label="${tx('Owner sections')}">${TABS.map(link).join('')}</nav>
  </div>`;
  const body = $('#a-body', root);
  $$('[data-lock]', root).forEach(b => { b.onclick = () => Lock.lock(); });
  $('#a-pinbtn', root).onclick = () => { const el = $('#a-pin', root); if (el.hidden) { Lock.changeForm(el); $('#pin-new', el).focus(); } else { el.hidden = true; el.innerHTML = ''; } };
  $('#a-reset', root).onclick = () => { if (confirm(tx('Replace everything with fresh sample data? Your entries will be lost.'))) { Store.reset('admin'); toast(tx('Demo data reset')); route(); } };

  /* ---------- shared filter + queries ---------- */
  const range = () => {
    const t = today();
    if (f.range === 'all') { const all = [...Store.d.sales, ...Store.d.purchases, ...Store.d.attendance].map(r => r.date).sort(); return { from: all[0] || t, to: t }; }
    return { from: addDays(t, -(+f.range - 1)), to: t };
  };
  function slice() {
    const { from, to } = range(), d = Store.d;
    const ok = r => r.date >= from && r.date <= to && (f.outlet === 'all' || r.outlet === f.outlet);
    return { from, to, sales: d.sales.filter(ok), buys: d.purchases.filter(ok), att: d.attendance.filter(ok) };
  }
  const rev = rows => rows.reduce((a, r) => a + r.qty * r.price, 0);
  const exp = rows => rows.reduce((a, r) => a + r.amount, 0);
  function filterBar(withOutlet = true) {
    return `<div class="filters">
      <div class="seg" data-g="range">${[['1', 'Today'], ['7', '7 days'], ['14', '14 days'], ['all', 'All']].map(([v, l]) => `<button class="${f.range === v ? 'on' : ''}" data-v="${v}">${tx(l)}</button>`).join('')}</div>
      ${withOutlet ? `<div class="seg" data-g="outlet"><button class="${f.outlet === 'all' ? 'on' : ''}" data-v="all">${tx('Combined')}</button>${Store.OUTLETS.map(o => `<button class="${f.outlet === o.id ? 'on' : ''}" data-v="${o.id}">${esc(tx(o.short))}</button>`).join('')}</div>` : ''}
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

    // items + slots
    const items = {}; S.sales.forEach(r => { const i = items[r.itemName] = items[r.itemName] || { q: 0, a: 0, slots: {} }; i.q += r.qty; i.a += r.qty * r.price; i.slots[r.slot] = (i.slots[r.slot] || 0) + r.qty; });
    const itemRows = Object.entries(items).sort((a, b) => b[1].q - a[1].q);
    const slotUnits = {}, slotBest = {};
    SLOTS.forEach(s => { slotUnits[s.id] = 0; });
    itemRows.forEach(([n, i]) => SLOTS.forEach(s => { const q = i.slots[s.id] || 0; slotUnits[s.id] += q; if (q > (slotBest[s.id]?.q || 0)) slotBest[s.id] = { n, q }; }));
    const topSlot = SLOTS.slice().sort((a, b) => slotUnits[b.id] - slotUnits[a.id])[0];
    const heatMax = Math.max(1, ...itemRows.flatMap(([, i]) => SLOTS.map(s => i.slots[s.id] || 0)));

    // per outlet
    const perOutlet = Store.OUTLETS.map(o => {
      const sa = d.sales.filter(r => r.outlet === o.id && r.date >= S.from && r.date <= S.to);
      const bu = d.purchases.filter(r => r.outlet === o.id && r.date >= S.from && r.date <= S.to);
      const at = d.attendance.filter(r => r.outlet === o.id && r.date >= S.from && r.date <= S.to);
      const r = rev(sa), e = exp(bu);
      return { o, r, e, p: r - e, cost: r ? e / r * 100 : 0, late: [...sa, ...bu, ...at].filter(isLate).length, att: new Set(at.map(a => a.date)).size };
    });

    const leaks = findLeaks(S);

    body.innerHTML = filterBar() + `
    <section class="kpis">
      <div class="kpi"><div class="kl">${tx('Revenue')}</div><div class="kv" data-count="${R}" data-fmt="inr">${inr(R)}</div><div class="ks">${tx('{n} items sold', { n: units })}</div></div>
      <div class="kpi"><div class="kl">${tx('Expenses (raw materials)')}</div><div class="kv" data-count="${E}" data-fmt="inr">${inr(E)}</div><div class="ks">${R ? tx('{p}% of revenue', { p: (E / R * 100).toFixed(0) }) : '–'}</div></div>
      <div class="kpi ${P >= 0 ? 'profit' : 'loss'}"><div class="kl">${tx(P >= 0 ? 'Profit' : 'Loss')}</div><div class="kv" data-count="${P}" data-fmt="inr">${inr(P)}</div><div class="ks">${R ? tx('{p}% margin', { p: margin.toFixed(1) }) : '–'}</div></div>
      <div class="kpi"><div class="kl">${tx('Commission to pay')}</div><div class="kv" data-count="${C}" data-fmt="inr">${inr(C)}</div><div class="ks">${tx('Profit after commission: {a}', { a: inr(P - C) })}</div></div>
    </section>

    <section class="panel wide here-now"><h2>${tx('At work today')} <span class="muted">${tx('Punch-ins from both outlets, live')}</span></h2>
      <div class="here-grid">${Store.OUTLETS.map(o => {
        const now = d.attendance.filter(a => a.outlet === o.id && a.date === today()).sort((a, b) => a.time.localeCompare(b.time));
        return `<div class="here-box"><div class="here-h"><b>${esc(tx(o.short))}</b><span class="pill ${now.length ? 'good' : 'warn'}">${now.length ? tx('{n} punched in', { n: now.length }) : tx('Nobody yet')}</span></div>
          <div class="here-list">${now.map(a => `<span class="pill">${esc(a.name)} · ${esc(a.time)}</span>`).join(' ') || `<span class="muted">${tx('No one has punched in today yet.')}</span>`}</div></div>`;
      }).join('')}</div></section>

    <div class="dgrid">
    <section class="panel wide" id="p-reports"><h2>${tx('Reports')} <span class="muted">${tx('PDF, made on this device')}</span></h2>
      <div class="btn-row"><button class="btn" id="rp-w">${tx('Weekly report (PDF)')}</button><button class="btn btn-ghost" id="rp-m">${tx('Monthly report (PDF)')}</button></div>
      <p class="muted small">${tx('Weekly = the last 7 days. Monthly = the last 30 days. Both places together, with each one shown, plus best sellers, busy times, commission and the checks below.')}</p></section>

    ${f.outlet === 'all' ? `<section class="panel wide" id="p-outlets"><h2>${tx('Outlet vs cloud kitchen')}</h2><div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>${tx('Where')}</th><th class="r">${tx('Revenue')}</th><th class="r">${tx('Expenses')}</th><th class="r">${tx('Profit / loss')}</th><th class="r">${tx('Cost % of sales')}</th><th class="r">${tx('Days worked')}</th><th class="r">${tx('Late entries')}</th></tr></thead>
      <tbody>${perOutlet.map(x => `<tr><td>${esc(tx(x.o.short))}</td><td class="r">${inr(x.r)}</td><td class="r">${inr(x.e)}</td><td class="r ${x.p >= 0 ? 'pos' : 'neg'}">${inr(x.p)}</td><td class="r">${x.r ? x.cost.toFixed(0) + '%' : '–'}</td><td class="r">${x.att}</td><td class="r">${x.late}</td></tr>`).join('')}
      <tr class="sum"><td>${tx('Combined')}</td><td class="r">${inr(R)}</td><td class="r">${inr(E)}</td><td class="r ${P >= 0 ? 'pos' : 'neg'}">${inr(P)}</td><td class="r">${R ? (E / R * 100).toFixed(0) + '%' : '–'}</td><td class="r"></td><td class="r">${perOutlet.reduce((a, x) => a + x.late, 0)}</td></tr></tbody></table></div></section>` : ''}

    <section class="panel" id="p-leaks"><h2>${tx('Where money may be leaking')} ${leaks.length ? `<span class="badge">${leaks.length}</span>` : ''}</h2>
      ${leaks.length ? '<div class="leaks">' + leaks.map(l => `<details class="leak ${l.sev}"><summary><span class="sev">${tx({ high: 'Check', med: 'Ask', low: 'Note' }[l.sev])}</span><span class="lt">${l.title}</span><span class="la">${l.amount ? inr(l.amount) : ''}</span></summary><div class="ld">${l.detail}</div></details>`).join('') + '</div>' : `<p class="muted">${tx('Nothing unusual in this period.')}</p>`}
      <p class="muted small">${tx('These are checks, not proof. They point to days worth asking about.')}</p></section>

    <section class="panel" id="p-trend"><h2>${tx('Sales vs spend, day by day')}</h2>${R || E ? trendChart(chartDays, byDate) : `<p class="muted">${tx('No entries in this period.')}</p>`}</section>

    <section class="panel" id="p-sellers"><h2>${tx('Best sellers')}</h2>
        ${itemRows.length ? `<p class="callout">${tx('<b>{n}</b> sells the most: {q} sold, {a}.', { n: esc(txn(itemRows[0][0])), q: itemRows[0][1].q, a: inr(itemRows[0][1].a) })}</p>` + sellers(itemRows) : `<p class="muted">${tx('No sales in this period.')}</p>`}
      </section>
    <section class="panel" id="p-when"><h2>${tx('When things sell')}</h2>
        ${itemRows.length ? `<p class="callout">${tx('Busiest: <b>{s}</b> ({h}) with {n} items', { s: topSlot.label, h: topSlot.hint, n: slotUnits[topSlot.id] })}</p>` + barList(SLOTS.map(s => ({ l: s.label, v: slotUnits[s.id] })), v => tx('{n} sold', { n: v }), '#2858C3') : `<p class="muted">${tx('No sales in this period.')}</p>`}
        ${itemRows.length ? `<details class="more"><summary>${tx('Item by time of day')}</summary><div class="heat"><table class="tbl small-t"><thead><tr><th>${tx('Item')}</th>${SLOTS.map(s => `<th class="r">${s.label}</th>`).join('')}</tr></thead><tbody>${itemRows.map(([n, i]) => `<tr><td>${esc(txn(n))}</td>${SLOTS.map(s => { const q = i.slots[s.id] || 0; return `<td class="r hc" style="background:rgba(253,109,3,${(q / heatMax * .42).toFixed(2)})">${q}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="muted small">${tx('Time comes from the part of the day the worker picked when saving sales.')}</p></details>` : ''}
      </section>
    </div>`;
    wireFilters(drawDashboard); Motion.countUp(body);
    $('#rp-w', body).onclick = () => Report.download(7, findLeaks);
    $('#rp-m', body).onclick = () => Report.download(30, findLeaks);
  }

  /* Checks for places money can go missing. Each returns something worth asking a person about. */
  function findLeaks(S) {
    const out = [], t = today();
    const key = (o, d) => o + '|' + d;
    const m = {};
    const slot = (o, d) => m[key(o, d)] = m[key(o, d)] || { o, d, rev: 0, exp: 0, sales: 0, buys: 0, att: 0 };
    S.sales.forEach(r => { const s = slot(r.outlet, r.date); s.rev += r.qty * r.price; s.sales++; });
    S.buys.forEach(r => { const s = slot(r.outlet, r.date); s.exp += r.amount; s.buys++; });
    S.att.forEach(r => { slot(r.outlet, r.date).att++; });
    const all = Object.values(m).sort((a, b) => a.d.localeCompare(b.d));
    const O = id => esc(tx(Store.outlet(id).short));
    const list = (arr, fn) => '<ul>' + arr.map(x => `<li>${fn(x)}</li>`).join('') + '</ul>';

    const noSales = all.filter(x => x.buys && !x.sales && x.d < t);
    if (noSales.length) out.push({ sev: 'high', title: txp(noSales.length, '{n} day with money spent but no sales entered', '{n} days with money spent but no sales entered'), amount: exp2(noSales), detail: list(noSales, x => tx('{o}, {d}: spent {a}, no sales recorded', { o: O(x.o), d: fmtDay(x.d), a: inr(x.exp) })) });

    const noPunch = all.filter(x => x.sales && !x.att && x.d < t);
    if (noPunch.length) out.push({ sev: 'med', title: txp(noPunch.length, '{n} day with sales but nobody punched in', '{n} days with sales but nobody punched in'), amount: 0, detail: list(noPunch, x => tx('{o}, {d}: sales {a}, no punch-in', { o: O(x.o), d: fmtDay(x.d), a: inr(x.rev) })) });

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

    const late = [...S.sales, ...S.buys, ...S.att].filter(isLate);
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
    body.innerHTML = `<section class="panel" id="p-menu"><h2>${tx('Menu')} <span class="muted">${tx('one list for the kitchen and the outlet')}</span></h2>
      <p class="muted">${tx("Change a name, price or picture here and it shows on the cloud kitchen screen straight away. “Also sold at Swami outlet” puts the item on the outlet's sales list. Past sales keep the price they were sold at.")}</p>
      <p><a class="btn btn-ghost btn-small" href="#/kitchen" target="_blank" rel="noopener">${tx('Open the cloud kitchen screen')}</a></p>
      <div id="menu-ed"></div></section>`;
    cleanups.push(MenuUI.manager($('#menu-ed', body)));
  }

  /* ---------- RECORDS (admin can remove wrong entries) ---------- */
  let recKind = tab === 'attendance' ? 'att' : 'sales', recLimit = 40;
  const kindBar = () => `<div class="seg" id="rec-kind">${[['sales', 'Sales'], ['buys', 'Raw materials'], ['att', 'Attendance']].map(([k, l]) => `<button data-k="${k}" class="${recKind === k ? 'on' : ''}">${tx(l)}</button>`).join('')}</div>`;
  const wireKind = () => { $('#rec-kind', body).onclick = e => { const b = e.target.closest('button'); if (b) { recKind = b.dataset.k; recLimit = 40; drawRecords(); } }; };
  function drawRecords() {
    if (recKind === 'att') return drawAttendance();
    const S = slice();
    const rows = (recKind === 'sales' ? S.sales : S.buys).slice().sort((a, b) => b.date.localeCompare(a.date) || b.ts - a.ts);
    const shown = rows.slice(0, recLimit);
    body.innerHTML = filterBar() + `<section class="panel" id="p-rec">${kindBar()}
      <p class="muted small">${txp(rows.length, '{n} entry. Only the founder can remove an entry here; workers can only add.', '{n} entries. Only the founder can remove an entry here; workers can only add.')}</p>
      <div class="tbl-wrap"><table class="tbl"><thead>${recKind === 'sales'
        ? `<tr><th>${tx('Day')}</th><th>${tx('Where')}</th><th>${tx('Time')}</th><th>${tx('Item')}</th><th class="r">${tx('Qty')}</th><th class="r">${tx('Amount')}</th><th>${tx('By')}</th><th></th></tr>`
        : `<tr><th>${tx('Day')}</th><th>${tx('Where')}</th><th>${tx('Item')}</th><th class="r">${tx('Qty')}</th><th class="r">${tx('Paid')}</th><th>${tx('Bill')}</th><th>${tx('By')}</th><th></th></tr>`}</thead><tbody>
      ${shown.map(r => recKind === 'sales'
        ? `<tr><td>${fmtDay(r.date)}${isLate(r) ? ` <span class="pill warn">${tx('late')}</span>` : ''}</td><td>${esc(tx(Store.outlet(r.outlet).short))}</td><td>${slotLabel(r.slot)}</td><td>${esc(txn(r.itemName))}</td><td class="r">${r.qty}</td><td class="r">${inr(r.qty * r.price)}</td><td>${esc(r.by)}</td><td><button class="x" data-del="${r.id}" aria-label="${tx('Remove entry')}">${tx('Remove')}</button></td></tr>`
        : `<tr><td>${fmtDay(r.date)}${isLate(r) ? ` <span class="pill warn">${tx('late')}</span>` : ''}</td><td>${esc(tx(Store.outlet(r.outlet).short))}</td><td>${esc(txn(r.name))}</td><td class="r">${r.qty} ${esc(txu(r.unit))}</td><td class="r">${inr(r.amount)}</td><td>${billCell(r.billId)}</td><td>${esc(r.by)}</td><td><button class="x" data-del="${r.id}" aria-label="${tx('Remove entry')}">${tx('Remove')}</button></td></tr>`).join('') || `<tr><td colspan="8" class="muted">${tx('Nothing here for this period.')}</td></tr>`}
      </tbody></table></div>
      ${rows.length > shown.length ? `<button class="btn btn-ghost btn-wide" id="rec-more">${tx('Show more ({n} left)', { n: rows.length - shown.length })}</button>` : ''}</section>`;
    wireFilters(drawRecords);
    wireKind();
    const more = $('#rec-more', body); if (more) more.onclick = () => { recLimit += 80; drawRecords(); };
    body.onclick = e => { const b = e.target.closest('[data-del]'); if (!b) return; if (confirm(tx('Remove this entry? This cannot be undone.'))) { Store.remove(recKind === 'sales' ? 'sales' : 'purchases', b.dataset.del, 'admin'); drawRecords(); } };
  }
  function billCell(id) {
    if (!id) return `<span class="pill warn">${tx('no bill')}</span>`;
    const b = Store.d.bills.find(x => x.id === id);
    if (!b || b.thumb === 'sample') return `<span class="pill good">${tx(b && b.mock ? 'bill (mock)' : 'bill')}</span>`;
    return `<img class="thumb-s" src="${esc(b.thumb)}" alt="${tx('Bill photo')}">`;
  }

  /* ---------- ATTENDANCE ---------- */
  function drawAttendance() {
    const S = slice();
    const people = {}; S.att.forEach(a => { const k = a.outlet + '|' + a.name; (people[k] = people[k] || { o: a.outlet, n: a.name, days: new Set(), last: '' }); people[k].days.add(a.date); if (a.date + a.time > people[k].last) people[k].last = a.date + a.time; });
    const plist = Object.values(people).sort((a, b) => b.days.size - a.days.size);
    const log = S.att.slice().sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time)).slice(0, 80);
    body.innerHTML = filterBar() + `
      <section class="panel" id="p-rec">${kindBar()}</section>
      <section class="panel"><h2>${tx('Who worked how many days')}</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>${tx('Name')}</th><th>${tx('Where')}</th><th class="r">${tx('Days punched in')}</th><th>${tx('Last punch-in')}</th></tr></thead><tbody>
      ${plist.map(p => `<tr><td>${esc(p.n)}</td><td>${esc(tx(Store.outlet(p.o).short))}</td><td class="r">${p.days.size}</td><td>${fmtDay(p.last.slice(0, 10))} ${p.last.slice(10)}</td></tr>`).join('') || `<tr><td colspan="4" class="muted">${tx('No punch-ins in this period.')}</td></tr>`}</tbody></table></div></section>
      <section class="panel"><h2>${tx('Punch-in log')}</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>${tx('Day')}</th><th>${tx('Time')}</th><th>${tx('Name')}</th><th>${tx('Where')}</th><th></th></tr></thead><tbody>
      ${log.map(a => `<tr><td>${fmtDay(a.date)}</td><td>${esc(a.time)}</td><td>${esc(a.name)}</td><td>${esc(tx(Store.outlet(a.outlet).short))}</td><td>${isLate(a) ? `<span class="pill warn">${tx('added late')}</span>` : ''}</td></tr>`).join('') || `<tr><td colspan="5" class="muted">${tx('Nothing here.')}</td></tr>`}</tbody></table></div></section>`;
    wireFilters(drawAttendance); wireKind();
  }

  /* ---------- COMMISSION ---------- */
  function drawCommission() {
    const S = slice();
    body.innerHTML = filterBar() + `
      <section class="panel" id="p-comm"><h2>${tx('Commission to pay')}</h2>
        <p class="muted">${tx('Items sold × rate for that item, for each person. Example: 120 Pav Bhaji × ₹6 = ₹720.')}</p>
        ${Commission.table(S.sales)}</section>
      <section class="panel" id="p-rates"><h2>${tx('Commission rates')} <span class="muted">${tx('set a rate for each person and each product')}</span></h2><div id="cm-ed"></div></section>`;
    wireFilters(drawCommission);
    Commission.editor($('#cm-ed', body), S.sales, drawCommission);
  }

  /* ---------- INVOICE ---------- */
  function drawInvoice() {
    body.innerHTML = `<section class="panel" id="p-inv"><h2>${tx('Invoice')} <span class="muted">${tx('PDF for the customer, to send on WhatsApp')}</span></h2><div id="inv-root"></div></section>`;
    cleanups.push(InvoiceUI.render($('#inv-root', body), { bizEdit: true }));
  }

  const draw = { commission: drawCommission, invoice: drawInvoice, dashboard: drawDashboard, menu: drawMenu, records: drawRecords, attendance: drawRecords }[tab];
  draw();
  // Keep numbers fresh if another tab/screen changes data (menu editor manages itself).
  if (tab !== 'menu' && tab !== 'invoice') cleanups.push(Store.on(src => { if (src !== 'admin') draw(); }));
  return () => cleanups.forEach(c => c && c());
}
