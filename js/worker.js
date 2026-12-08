/*
 * The ONE worker screen. Same code for the Swami outlet and the Cloud Kitchen.
 * One page, three big steps: 1 Punch in, 2 What was sold, 3 Raw materials bought.
 * (Cloud kitchen also gets a 4th card: the menu.)
 * Any day up to 30 days back can be filled in; late entries are flagged for the founder.
 */
function renderWorker(root, outletId) {
  const O = Store.outlet(outletId), isKitchen = outletId === 'kitchen';
  const lastName = () => localStorage.getItem('kod.name') || '';
  const st = {
    saleDate: today(), saleSlot: currentSlot(), qty: {},
    buyDate: today(), rows: [blankRow()], bill: null, billText: '',
  };
  function blankRow() { return { name: '', qty: '', unit: 'kg', amount: '' }; }
  const units = ['kg', 'g', 'L', 'pkt', 'pcs', 'dozen'];

  const heroImg = isKitchen ? ['hero-kitchen', tx('Pav bhaji cooking on a big flat griddle')] : ['hero-outlet', tx('Pav bhaji served on a paper plate at a street cart')];
  const steps = [['c-punch', 'Punch in', 'clock'], ['c-sales', 'Sales', 'cart'], ['c-buy', 'Raw materials', 'bag']].concat(isKitchen ? [['c-menu', 'Menu', 'menu'], ['c-inv', 'Invoice', 'doc']] : []);
  const H = (n, t, extra = '') => `<div class="sec-h">${n ? `<span class="n">${n}</span>` : ''}<h2>${tx(t)}</h2>${extra}</div>`;
  root.innerHTML = `
  <header class="w-hero"><img src="assets/photos/${heroImg[0]}.webp" alt="${heroImg[1]}" data-parallax="0.3">
    <a class="back" href="#/">${tx('‹ Home')}</a>
    <div class="w-title"><div class="label">${tx(isKitchen ? 'Kitchen staff' : 'Cart staff')}</div><h1 data-split>${esc(tx(O.name))}</h1><div class="sub" id="w-today"></div></div></header>

  <div class="w-grid">
  <section class="sec" id="c-punch">
    ${H(1, 'Punch in')}
    <label class="lbl">${tx('Your name')}
      <input id="w-name" type="text" autocomplete="off" list="w-names" placeholder="${tx('Type your name')}" maxlength="30" value="${esc(lastName())}">
      <datalist id="w-names"></datalist>
    </label>
    <button class="btn btn-big btn-green" id="b-punch">${tx('Punch In')}</button>
    <div id="punch-msg" class="msg" hidden></div>
    <div id="punch-list" class="chips-out"></div>
  </section>

  <section class="sec" id="c-sales">
    ${H(2, 'What was sold')}
    <p class="hint">${tx('Forgot to enter sales on an earlier day? Pick that day below, then enter what was sold.')}</p>
    <div class="lbl">${tx('Which day?')}</div><div class="chips" id="s-dates"></div>
    <div class="lbl">${tx('Which part of the day?')}</div><div class="chips" id="s-slots"></div>
    <div id="s-flag"></div>
    <div id="s-items"></div>
    <div class="total-row" id="s-total"></div>
    <button class="btn btn-big" id="b-sales">${tx('Save sales')}</button>
    <div id="s-saved"></div>
  </section>

  <section class="sec" id="c-buy">
    ${H(3, 'Raw materials bought')}
    <div class="lbl">${tx('Which day?')}</div><div class="chips" id="b-dates"></div>
    <div id="b-flag"></div>
    <div class="bill-box">
      <label class="btn btn-ghost btn-wide" style="margin-top:0">${tx('Take or choose a bill photo')}<input type="file" accept="image/*" capture="environment" hidden id="b-photo"></label>
      <div class="muted small">${tx('The photo is read on this phone. It is not sent to any AI service.')}</div>
      <button class="linklike" id="b-mock">${tx('No bill handy? Use a sample bill (demo)')}</button>
      <div id="b-status" class="msg" hidden></div>
    </div>
    <div id="b-rows"></div>
    <button class="btn btn-ghost btn-wide" id="b-add">${tx('+ Add another item')}</button>
    <div class="total-row" id="b-total"></div>
    <button class="btn btn-big" id="b-save">${tx('Save raw materials')}</button>
  </section>

  ${isKitchen ? `<section class="sec" id="c-menu">
    ${H(4, 'Menu', `<button class="btn btn-small btn-ghost act" id="m-toggle">${tx('Edit menu')}</button>`)}
    <div id="m-view"></div><div id="m-edit" hidden></div>
  </section>` : ''}

  ${isKitchen ? `<section class="sec" id="c-inv">
    ${H(5, 'Invoice')}
    <p class="hint">${tx('Make a PDF invoice for a customer and send it on WhatsApp.')}</p>
    <div id="inv-root"></div>
  </section>` : ''}

  <section class="sec" id="c-recent">${H('', 'Last 7 days')}<div id="r-body"></div></section>
  </div>
  <nav class="w-bar" aria-label="${tx('Steps')}">${steps.map(([id, l, ic]) => `<button type="button" data-go="${id}">${ICON[ic]}<span>${tx(l)}</span></button>`).join('')}</nav>
  <footer class="foot">${creditsLine()}</footer>`;

  const cleanups = [];

  /* phone: the bottom bar jumps to a step and lights up the step on screen. (A laptop shows all steps side by side.) */
  const bar = $('.w-bar', root);
  bar.onclick = e => { const b = e.target.closest('[data-go]'); const t = b && $('#' + b.dataset.go, root); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) $$('button', bar).forEach(b => b.classList.toggle('on', b.dataset.go === en.target.id)); }), { rootMargin: '-30% 0px -60% 0px' });
    $$('.w-grid > .sec', root).forEach(x => io.observe(x));
    cleanups.push(() => io.disconnect());
  }

  /* ---------- date chips (today / yesterday / 2 days back / pick) ---------- */
  function dateChips(el, getter, setter, afterChange) {
    const draw = () => {
      const cur = getter(), t = today(), diff = dayDiff(cur, t);
      el.innerHTML = [[0, 'Today'], [1, 'Yesterday'], [2, '2 days back']].map(([n, l]) =>
        `<button class="chip${diff === n ? ' on' : ''}" data-n="${n}">${tx(l)}</button>`).join('') +
        `<label class="chip pick${diff > 2 ? ' on' : ''}">${diff > 2 ? fmtDay(cur) : tx('Other day')}<input type="date" min="${addDays(t, -30)}" max="${t}" value="${cur}"></label>`;
    };
    el.onclick = e => { const b = e.target.closest('[data-n]'); if (b) { setter(addDays(today(), -b.dataset.n)); draw(); afterChange(); } };
    el.onchange = e => {
      if (e.target.type !== 'date' || !/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) return;
      const t = today(), min = addDays(t, -30), v = e.target.value;
      setter(v > t ? t : v < min ? min : v); draw(); afterChange();
    };
    draw(); return draw;
  }
  const lateFlag = date => date < today() ? `<div class="flag">${txp(dayDiff(date, today()), 'Saving for <b>{d}</b> ({n} day back). The founder will see this as a late entry.', 'Saving for <b>{d}</b> ({n} days back). The founder will see this as a late entry.', { d: fmtDay(date) })}</div>` : '';

  /* ---------- header + names ---------- */
  $('#w-today', root).textContent = tx('Today is {d}', { d: fmtDay(today()) });
  function drawNames() {
    const names = [...new Set(Store.d.attendance.filter(a => a.outlet === outletId).map(a => a.name))].sort();
    $('#w-names', root).innerHTML = names.map(n => `<option value="${esc(n)}">`).join('');
  }
  const nameEl = $('#w-name', root);
  const needName = () => {
    const n = Safe.text(nameEl.value, Safe.LIM.person);
    if (!n) { toast(tx('Please type your name first'), 'err'); nameEl.focus(); return null; }
    localStorage.setItem('kod.name', n); return n;
  };

  /* ---------- 1. punch in ---------- */
  function drawPunchList() {
    const rows = Store.d.attendance.filter(a => a.outlet === outletId && a.date === today()).sort((a, b) => a.time.localeCompare(b.time));
    $('#punch-list', root).innerHTML = rows.length ? tx('Punched in today: ') + rows.map(r => `<span class="pill">${esc(r.name)} · ${esc(r.time)}</span>`).join(' ') : `<span class="muted">${tx('No one has punched in today yet.')}</span>`;
  }
  function showPunchMsg(html, kind) { const m = $('#punch-msg', root); m.hidden = false; m.className = 'msg ' + kind; m.innerHTML = (kind === 'good' ? '<span class="tick"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>' : '') + '<div>' + html + '</div>'; }
  function punch(date, time) {
    const name = needName(); if (!name) return;
    const dup = Store.d.attendance.find(a => a.outlet === outletId && a.date === date && a.name.toLowerCase() === name.toLowerCase());
    if (dup) { showPunchMsg(tx('{name} is already punched in for {d} at {time}.', { name: esc(dup.name), d: fmtDay(date), time: esc(dup.time) }), 'warn'); return; }
    Store.add('attendance', { outlet: outletId, date, time, name, ts: Date.now() }, 'worker');
    showPunchMsg(tx('<b>{name}</b> punched in at <b>{time}</b>.', { name: esc(name), time: esc(time) }), 'good');
    drawPunchList(); drawNames(); drawRecent();
    Motion.burst($('#b-punch', root));
  }
  $('#b-punch', root).onclick = () => punch(today(), nowHM());
  nameEl.addEventListener('keydown', e => { if (e.key === 'Enter') punch(today(), nowHM()); });

  /* ---------- 2. sales ---------- */
  const slotsEl = $('#s-slots', root);
  function drawSlots() {
    slotsEl.innerHTML = SLOTS.map(s => `<button class="chip${st.saleSlot === s.id ? ' on' : ''}" data-s="${s.id}">${s.label}<small>${s.hint}</small></button>`).join('');
  }
  slotsEl.onclick = e => { const b = e.target.closest('[data-s]'); if (b) { st.saleSlot = b.dataset.s; drawSlots(); } };

  function drawSaleRows() {
    const items = Store.itemsFor(outletId);
    $('#s-items', root).innerHTML = items.map(m => `
      <div class="item-row" data-id="${m.id}">
        <img src="${MenuArt.src(m)}" alt="">
        <div class="ir-name">${esc(txn(m.name))}<small>${tx('{p} each', { p: inr(m.price) })}</small></div>
        <div class="stepper"><button data-d="-1" aria-label="${tx('One less {name}', { name: esc(txn(m.name)) })}">−</button>
          <input type="number" inputmode="numeric" min="0" max="10000" value="${st.qty[m.id] || 0}" aria-label="${tx('{name} sold', { name: esc(txn(m.name)) })}"><button data-d="1" aria-label="${tx('One more {name}', { name: esc(txn(m.name)) })}">+</button></div>
      </div>`).join('') || `<p class="muted">${tx('No items to sell yet. Ask the founder to add items to the menu.')}</p>`;
    updSaleTotal();
  }
  function updSaleTotal() {
    const items = Store.itemsFor(outletId);
    let units = 0, amt = 0;
    items.forEach(m => { const q = st.qty[m.id] || 0; units += q; amt += q * m.price; });
    $('#s-total', root).innerHTML = units ? `<span>${txp(units, '{n} item', '{n} items')}</span><b>${inr(amt)}</b>` : `<span class="muted">${tx('Nothing entered yet')}</span>`;
  }
  $('#s-items', root).onclick = e => {
    const b = e.target.closest('[data-d]'); if (!b) return;
    const row = b.closest('.item-row'), id = row.dataset.id;
    st.qty[id] = Math.min(Safe.LIM.qty, Math.max(0, (st.qty[id] || 0) + Number(b.dataset.d)));
    $('input', row).value = st.qty[id]; updSaleTotal();
  };
  $('#s-items', root).oninput = e => {
    if (e.target.tagName !== 'INPUT') return;
    const q = Math.min(Safe.LIM.qty, Math.max(0, Math.floor(num(e.target.value))));
    if (num(e.target.value) > Safe.LIM.qty) { e.target.value = q; toast(tx('10,000 is the most for one item'), 'err'); }
    st.qty[e.target.closest('.item-row').dataset.id] = q; updSaleTotal();
  };
  function drawSaleSaved() {
    const rows = Store.d.sales.filter(s => s.outlet === outletId && s.date === st.saleDate);
    const el = $('#s-saved', root);
    if (!rows.length) { el.innerHTML = `<p class="muted small">${tx('Nothing saved yet for {d}.', { d: fmtDay(st.saleDate) })}</p>`; return; }
    const by = {}; rows.forEach(r => { (by[r.itemName] = by[r.itemName] || { q: 0, a: 0 }); by[r.itemName].q += r.qty; by[r.itemName].a += r.qty * r.price; });
    const tot = rows.reduce((a, r) => a + r.qty * r.price, 0);
    el.innerHTML = `<div class="saved"><b>${tx('Already saved for {d}:', { d: fmtDay(st.saleDate) })}</b> ${Object.entries(by).map(([n, v]) => `${esc(txn(n))} ×${v.q}`).join(', ')} <b>= ${inr(tot)}</b></div>`;
  }
  const redrawSaleDates = dateChips($('#s-dates', root), () => st.saleDate, v => { st.saleDate = v; }, () => { $('#s-flag', root).innerHTML = lateFlag(st.saleDate); drawSaleSaved(); });
  $('#b-sales', root).onclick = () => {
    const name = needName(); if (!name) return;
    const items = Store.itemsFor(outletId).filter(m => (st.qty[m.id] || 0) > 0);
    if (!items.length) { toast(tx('Enter at least one item sold'), 'err'); return; }
    const ts = Date.now(), comm = Commission.rateOf(outletId, name);   // rate is kept on each sale, so a later rate change never rewrites old pay
    Store.addMany('sales', items.map(m => ({ outlet: outletId, date: st.saleDate, slot: st.saleSlot, itemId: m.id, itemName: m.name, qty: st.qty[m.id], price: m.price, by: name, comm, ts })), 'worker');
    st.qty = {}; drawSaleRows(); drawSaleSaved(); drawRecent();
    toast(tx('Sales saved for {d}', { d: fmtDay(st.saleDate) }));
  };

  /* ---------- 3. raw materials ---------- */
  function drawBuyRows() {
    $('#b-rows', root).innerHTML = st.rows.map((r, i) => `
      <div class="buy-row" data-i="${i}">
        <input type="text" data-k="name" placeholder="${tx('What did you buy? (e.g. Onion)')}" value="${esc(r.name)}" maxlength="40">
        <div class="br2">
          <input type="number" inputmode="decimal" min="0" max="10000" step="any" data-k="qty" placeholder="${tx('How much')}" value="${esc(r.qty)}">
          <select data-k="unit">${units.map(u => `<option value="${u}"${u === r.unit ? ' selected' : ''}>${txu(u)}</option>`).join('')}</select>
          <input type="number" inputmode="decimal" min="0" max="1000000" step="any" data-k="amount" placeholder="${tx('₹ paid')}" value="${esc(r.amount)}">
          ${st.rows.length > 1 ? `<button class="x" data-del="${i}" aria-label="${tx('Remove this line')}">${tx('Remove')}</button>` : ''}
        </div>
      </div>`).join('');
    updBuyTotal();
  }
  function updBuyTotal() {
    const t = st.rows.reduce((a, r) => a + num(r.amount), 0);
    $('#b-total', root).innerHTML = t ? `<span>${tx('Total paid')}</span><b>${inr(t)}</b>` : `<span class="muted">${tx('Nothing entered yet')}</span>`;
  }
  const rowsEl = $('#b-rows', root);
  rowsEl.oninput = rowsEl.onchange = e => { const k = e.target.dataset.k; if (!k) return; st.rows[e.target.closest('.buy-row').dataset.i][k] = e.target.value; updBuyTotal(); };
  rowsEl.onclick = e => { const b = e.target.closest('[data-del]'); if (b) { st.rows.splice(+b.dataset.del, 1); drawBuyRows(); } };
  $('#b-add', root).onclick = () => { st.rows.push(blankRow()); drawBuyRows(); const l = $$('.buy-row input[data-k=name]', root).pop(); if (l) l.focus(); };
  const redrawBuyDates = dateChips($('#b-dates', root), () => st.buyDate, v => { st.buyDate = v; }, () => { $('#b-flag', root).innerHTML = lateFlag(st.buyDate); });

  function applyBill(res, mocked) {
    const p = res.parsed; st.bill = { thumb: res.thumb, mock: mocked };
    const lines = p.lines.length ? p.lines.map(l => ({ name: l.name, qty: String(l.qty), unit: l.unit, amount: String(l.amount) }))
      : (p.total ? [{ name: tx('Bill total (check items)'), qty: '1', unit: 'pcs', amount: String(p.total) }] : [blankRow()]);
    st.rows = lines;
    if (p.date && p.date <= today() && p.date >= addDays(today(), -30)) { st.buyDate = p.date; redrawBuyDates(); $('#b-flag', root).innerHTML = lateFlag(st.buyDate); }
    drawBuyRows();
    const sum = lines.reduce((a, l) => a + num(l.amount), 0);
    const m = $('#b-status', root); m.hidden = false; m.className = 'msg good';
    m.innerHTML = (mocked ? tx('<b>Sample bill (mock, not read from a photo).</b> ') : '') + txp(lines.length, 'Filled {n} line. Please check each box and correct anything wrong.', 'Filled {n} lines. Please check each box and correct anything wrong.') +
      (p.total && Math.round(p.total) !== Math.round(sum) ? `<br><b>${tx('Bill total says {a} but lines add up to {b}. Please check.', { a: inr(p.total), b: inr(sum) })}</b>` : '') +
      (res.thumb && res.thumb !== 'sample' ? `<br><img class="thumb" src="${esc(res.thumb)}" alt="${tx('Bill photo')}">` : '');
  }
  $('#b-photo', root).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    const m = $('#b-status', root); m.hidden = false; m.className = 'msg';
    const prob = Safe.photoProblem(f);
    if (prob) { m.className = 'msg warn'; m.textContent = prob; e.target.value = ''; return; }
    try { applyBill(await Bill.read(f, t => { m.textContent = t; }), false); }
    catch (err) {
      m.className = 'msg warn';
      m.textContent = tx(err.message === 'offline' ? 'Could not load the bill reader (no internet?). You can type the items below, or try the sample bill.' : 'Could not read that photo. Please type the items below.');
    }
    e.target.value = '';
  };
  $('#b-mock', root).onclick = () => applyBill(Bill.mock(), true);
  $('#b-save', root).onclick = () => {
    const name = needName(); if (!name) return;
    const L = Safe.LIM;
    const rows = st.rows.filter(r => Safe.text(r.name) || num(r.amount)).map(r => ({ name: Safe.text(r.name, L.name), qty: Safe.amount(r.qty || 0, L.qty), unit: units.includes(r.unit) ? r.unit : 'pcs', amount: Safe.amount(r.amount, L.amount) }));
    if (!rows.length) { toast(tx('Enter what you bought'), 'err'); return; }
    if (rows.some(r => r.qty === 'big' || r.amount === 'big')) { toast(tx('A number is too big. Please check the lines.'), 'err'); return; }
    const bad = rows.find(r => !r.name || !r.amount || r.qty === null);
    if (bad) { toast(tx('Each line needs a name and the ₹ paid'), 'err'); return; }
    let billId = null;
    if (st.bill) { billId = uid(); Store.d.bills.push({ id: billId, thumb: st.bill.thumb, mock: !!st.bill.mock }); }
    const ts = Date.now();
    Store.addMany('purchases', rows.map(r => ({ outlet: outletId, date: st.buyDate, name: r.name, qty: r.qty, unit: r.unit, amount: r.amount, by: name, ts, billId })), 'worker');
    st.rows = [blankRow()]; st.bill = null; $('#b-status', root).hidden = true;
    drawBuyRows(); drawRecent(); toast(tx('Raw materials saved for {d}', { d: fmtDay(st.buyDate) }));
  };

  /* ---------- 4. menu (cloud kitchen only) ---------- */
  if (isKitchen) {
    const view = $('#m-view', root), edit = $('#m-edit', root), tog = $('#m-toggle', root);
    MenuUI.grid(view);
    cleanups.push(MenuUI.editor(edit));
    tog.onclick = () => { const on = edit.hidden; edit.hidden = !on; view.hidden = on; tog.textContent = tx(on ? 'Done' : 'Edit menu'); if (!on) MenuUI.grid(view); };
  }

  /* ---------- 5. invoice (cloud kitchen only) ---------- */
  if (isKitchen) cleanups.push(InvoiceUI.render($('#inv-root', root)));

  /* ---------- recent days overview (shows gaps so they can be filled in) ---------- */
  function drawRecent() {
    const t = today(), d = Store.d;
    const rows = [];
    for (let i = 0; i < 7; i++) {
      const date = addDays(t, -i);
      const sa = d.sales.filter(s => s.outlet === outletId && s.date === date);
      const pu = d.purchases.filter(s => s.outlet === outletId && s.date === date);
      const at = d.attendance.filter(s => s.outlet === outletId && s.date === date);
      const rev = sa.reduce((a, r) => a + r.qty * r.price, 0), exp = pu.reduce((a, r) => a + r.amount, 0);
      rows.push(`<tr><td>${i === 0 ? tx('Today') : i === 1 ? tx('Yesterday') : fmtDay(date)}</td>
        <td>${at.length ? at.length : `<span class="miss">${tx('none')}</span>`}</td>
        <td>${sa.length ? inr(rev) : (i === 0 ? '<span class="muted">–</span>' : `<span class="miss">${tx('not entered')}</span>`)}</td>
        <td>${pu.length ? inr(exp) : '<span class="muted">–</span>'}</td></tr>`);
    }
    $('#r-body', root).innerHTML = `<table class="mini"><thead><tr><th>${tx('Day')}</th><th>${tx('Punch-in')}</th><th>${tx('Sales')}</th><th>${tx('Bought')}</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
  }

  /* ---------- first paint + live updates ---------- */
  drawNames(); drawPunchList(); drawSlots(); drawSaleRows(); drawSaleSaved(); drawBuyRows(); drawRecent();
  cleanups.push(Store.on(src => {
    // Menu or data changed somewhere else: refresh the bits that depend on it (qty already typed is kept in `st`).
    drawSaleRows(); drawSaleSaved(); drawPunchList(); drawRecent();
    if (isKitchen && $('#m-view', root) && !$('#m-view', root).hidden) MenuUI.grid($('#m-view', root));
  }));
  return () => cleanups.forEach(f => f && f());
}
