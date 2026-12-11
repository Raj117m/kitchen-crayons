/*
 * The ONE worker screen. Same code for the Swamy outlet and the Cloud Kitchen.
 * Two big steps: 1 What was sold (tap or search the menu), 2 Raw materials bought (photograph the bill).
 * (Cloud kitchen also gets the menu and the invoice.)
 * Any day up to 30 days back can be filled in; late entries are flagged for the owner.
 */
function renderWorker(root, outletId) {
  const O = Store.outlet(outletId), isKitchen = outletId === 'kitchen';
  const lastName = () => localStorage.getItem('kod.name') || '';
  const st = {
    saleDate: today(), qty: {},
    buyDate: today(), rows: [], bill: null,
  };
  const units = ['kg', 'g', 'L', 'pkt', 'pcs', 'dozen'];
  const open = { set: new Set(), q: '' };

  const heroImg = isKitchen ? ['hero-kitchen', tx('Pav bhaji cooking on a big flat griddle')] : ['hero-outlet', tx('Pav bhaji served on a paper plate at a street cart')];
  const steps = [['c-sales', 'Sales', 'cart'], ['c-buy', 'Raw materials', 'bag']].concat(isKitchen ? [['c-menu', 'Menu', 'menu'], ['c-inv', 'Invoice', 'doc']] : []);
  const H = (n, t, extra = '') => `<div class="sec-h">${n ? `<span class="n">${n}</span>` : ''}<h2>${tx(t)}</h2>${extra}</div>`;
  root.innerHTML = `
  <header class="w-hero"><img src="assets/photos/${heroImg[0]}.webp" alt="${heroImg[1]}" data-parallax="0.3">
    ${APP_MODE === 'owner' ? `<a class="back" href="#/admin">${tx('‹ Dashboard')}</a>` : `<a class="back" href="#/">${tx('‹ Home')}</a>`}
    <div class="w-title"><div class="label">${tx(isKitchen ? 'Kitchen staff' : 'Cart staff')}</div><h1 data-split>${esc(tx(O.name))}</h1><div class="sub" id="w-today"></div></div></header>

  <div class="w-grid">
  <section class="sec" id="c-sales">
    ${H(1, 'What was sold')}
    ${isKitchen ? '' : '<div id="w-lead"></div>'}
    <label class="lbl">${tx('Your name')}
      <input id="w-name" type="text" autocomplete="off" placeholder="${tx('Type your name')}" maxlength="30" value="${esc(lastName())}">
    </label>
    <p class="hint">${tx('Forgot to enter sales on an earlier day? Pick that day below, then enter what was sold.')}</p>
    <div class="lbl">${tx('Which day?')}</div><div class="chips" id="s-dates"></div>
    <div id="s-flag"></div>
    <div class="mm-search"><input type="search" id="s-q" placeholder="${tx('Search an item (e.g. paneer)')}" autocomplete="off"></div>
    <div id="s-sel"></div>
    <div id="s-items" class="pick-scroll"></div>
    <div class="total-row" id="s-total"></div>
    <button class="btn btn-big" id="b-sales">${tx('Save sales')}</button>
    <div id="s-saved"></div>
  </section>

  <section class="sec" id="c-buy">
    ${H(2, 'Raw materials bought')}
    <div class="lbl">${tx('Which day?')}</div><div class="chips" id="b-dates"></div>
    <div id="b-flag"></div>
    <div class="bill-box">
      <div class="bill-btns">
        <label class="btn btn-big">${ICON.cart}${tx('Take a bill photo')}<input type="file" accept="image/*" capture="environment" hidden class="b-photo"></label>
        <label class="btn btn-big btn-ghost">${ICON.doc}${tx('From gallery')}<input type="file" accept="image/*" hidden class="b-photo"></label>
      </div>
      <button type="button" class="btn btn-ghost btn-wide" id="b-add">+ ${tx('Add an item by hand')}</button>
      <div class="muted small">${tx('The photo is read on this phone. It is not sent to any AI service.')}</div>
      <div id="b-status" class="msg" hidden></div>
    </div>
    <div id="b-rows"></div>
    <div class="total-row" id="b-total"></div>
    <button class="btn btn-big" id="b-save" hidden>${tx('Save raw materials')}</button>
  </section>

  ${isKitchen ? `<section class="sec" id="c-menu">
    ${H(3, 'Menu')}
    <div id="m-view"></div>
  </section>` : ''}

  ${isKitchen ? `<section class="sec" id="c-inv">
    ${H(4, 'Invoice')}
    <p class="hint">${tx('Make a PDF invoice for a customer and send it on WhatsApp.')}</p>
    <div id="inv-root"></div>
  </section>` : ''}
  </div>
  <nav class="w-bar" aria-label="${tx('Steps')}">${steps.map(([id, l, ic]) => `<button type="button" data-go="${id}">${ICON[ic]}<span>${tx(l)}</span></button>`).join('')}</nav>
  <footer class="foot">${creditsLine()}</footer>`;

  const cleanups = [];

  /* phone: the bottom bar switches between steps, one step on screen at a time, sliding sideways (a laptop shows all steps side by side) */
  const bar = $('.w-bar', root), phone = matchMedia('(max-width:899px)'), grid = $('.w-grid', root);
  let curStep = steps[0][0];
  const showStep = (id, dir) => {
    const t = $('#' + id, root); if (!t) return;
    const prev = curStep; curStep = id;
    $$('.w-grid > .sec', root).forEach(x => x.classList.toggle('on', x.id === id));
    $$('button', bar).forEach(b => b.classList.toggle('on', b.dataset.go === id));
    if (!phone.matches) { t.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (prev !== id) { window.scrollTo(0, 0); Motion.slide(t, dir || (steps.findIndex(x => x[0] === id) > steps.findIndex(x => x[0] === prev) ? 1 : -1)); }
  };
  root._wStep = d => { const i = steps.findIndex(x => x[0] === curStep) + d; if (steps[i]) showStep(steps[i][0], d); };
  bar.onclick = e => { const b = e.target.closest('[data-go]'); if (b) showStep(b.dataset.go); };
  showStep(curStep);
  cleanups.push(() => { root._wStep = null; });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting && !phone.matches) $$('button', bar).forEach(b => b.classList.toggle('on', b.dataset.go === en.target.id)); }), { rootMargin: '-30% 0px -60% 0px' });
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
  const lateFlag = date => date < today() ? `<div class="flag">${txp(dayDiff(date, today()), 'Saving for <b>{d}</b> ({n} day back). The owner will see this as a late entry.', 'Saving for <b>{d}</b> ({n} days back). The owner will see this as a late entry.', { d: fmtDay(date) })}</div>` : '';

  /* ---------- header + name ---------- */
  $('#w-today', root).textContent = tx('Today is {d}', { d: fmtDay(today()) });
  /* The person who handles this outlet (Pooja at Swamy). Shown to staff; the owner or the outlet can change it. Kept as a hidden row named "#<name>". */
  const LEAD = 'lead_' + outletId, leadRow = () => (Store.d.staff || []).find(x => x.id === LEAD);
  const leadName = () => { const r = leadRow(); return r ? r.name.slice(1) : (outletId === 'swami' ? 'Pooja' : ''); };
  const leadEl = $('#w-lead', root);
  function drawLead(editing) {
    if (!leadEl) return;
    leadEl.innerHTML = editing
      ? `<div class="lead-card on"><label class="cp-in"><span>${tx('Handled by')}</span><input type="text" id="lead-in" maxlength="28" value="${esc(leadName())}" placeholder="${tx('Name of the person in charge')}"></label><div class="cp-act"><button class="btn btn-small btn-green" data-ld="save">${tx('Save')}</button><button class="btn btn-small btn-ghost" data-ld="cancel">${tx('Cancel')}</button></div></div>`
      : `<div class="lead-card"><span class="lead-i" aria-hidden="true">${ICON.person || ''}</span><span class="lead-t"><small>${tx('Handled by')}</small><b>${leadName() ? esc(leadName()) : tx('Add the name')}</b></span><button class="cp-edit" data-ld="edit" aria-label="${tx('Change the name')}" title="${tx('Change the name')}">${ICON.edit}</button></div>`;
    if (editing) { const i = $('#lead-in', leadEl); i.focus(); i.select(); }
  }
  if (leadEl) leadEl.onclick = e => {
    const b = e.target.closest('[data-ld]'); if (!b) return;
    if (b.dataset.ld === 'edit') drawLead(true);
    else if (b.dataset.ld === 'cancel') drawLead(false);
    else {
      const n = Safe.text($('#lead-in', leadEl).value, 28);
      if (!n) { toast(tx('Please type the name'), 'err'); return; }
      if (leadRow()) Store.remove('staff', LEAD, 'worker');
      Store.add('staff', { id: LEAD, outlet: outletId, name: '#' + n, rate: 0, rates: {} }, 'worker');
      if (!localStorage.getItem('kod.name')) nameEl.value = n;
      drawLead(false); toast(tx('Saved'));
    }
  };
  const nameEl = $('#w-name', root);
  if (leadEl) { drawLead(false); if (!nameEl.value) nameEl.value = leadName(); }
  const needName = () => {
    const n = Safe.text(nameEl.value, Safe.LIM.person);
    if (!n) { toast(tx('Please type your name first'), 'err'); nameEl.focus(); return null; }
    localStorage.setItem('kod.name', n); return n;
  };

  /* ---------- 1. sales: search, then tap a group, then tap + ---------- */
  const itemsEl = $('#s-items', root), selEl = $('#s-sel', root);
  const showPrice = APP_MODE === 'owner';   // prices are for the owner; staff only see the name and type the number sold

  const row = m => `
      <div class="item-row" data-id="${m.id}">
        <img src="${MenuArt.src(m)}" alt="" loading="lazy" decoding="async">
        <div class="ir-name">${esc(txn(m.name))}${showPrice ? `<small>${tx('{p} each', { p: inr(m.price) })}</small>` : ''}</div>
        <div class="stepper qty-only"><input type="number" inputmode="numeric" min="0" max="10000" placeholder="0" value="${st.qty[m.id] || ''}" aria-label="${tx('{name} sold', { name: esc(txn(m.name)) })}"></div>
      </div>`;
  function drawSaleRows() {
    const items = Store.itemsFor(outletId);
    if (!items.length) { itemsEl.innerHTML = `<p class="muted">${tx('No items to sell yet. Ask the owner to add items to the menu.')}</p>`; updSaleTotal(); return; }
    MenuUI.cats(itemsEl, MenuUI.groupItems(items, open.q), g => g.items.map(row).join(''), open);
    updSaleTotal();
  }
  function drawSel() {
    const items = Store.itemsFor(outletId).filter(m => (st.qty[m.id] || 0) > 0);
    selEl.innerHTML = items.length ? `<div class="sel-box"><b>${tx('Added')}</b>${items.map(m => `<button class="chip on" data-un="${m.id}" aria-label="${tx('Remove {name}', { name: esc(txn(m.name)) })}">${esc(txn(m.name))} ×${st.qty[m.id]} ✕</button>`).join('')}</div>` : '';
  }
  function updSaleTotal() {
    const items = Store.itemsFor(outletId);
    let units = 0, amt = 0;
    items.forEach(m => { const q = st.qty[m.id] || 0; units += q; amt += q * m.price; });
    $('#s-total', root).innerHTML = units ? `<span>${txp(units, '{n} item', '{n} items')}</span>${showPrice ? `<b>${inr(amt)}</b>` : ''}` : `<span class="muted">${tx('Nothing entered yet')}</span>`;
    drawSel();
  }
  let qt = 0;
  $('#s-q', root).oninput = e => { clearTimeout(qt); qt = setTimeout(() => { open.q = e.target.value.trim(); drawSaleRows(); }, 160); };
  selEl.onclick = e => { const b = e.target.closest('[data-un]'); if (!b) return; delete st.qty[b.dataset.un]; const inp = $(`.item-row[data-id="${b.dataset.un}"] input`, itemsEl); if (inp) inp.value = ''; updSaleTotal(); };
  itemsEl.oninput = e => {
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
    el.innerHTML = `<div class="saved"><b>${tx('Already saved for {d}:', { d: fmtDay(st.saleDate) })}</b> ${Object.entries(by).map(([n, v]) => `${esc(txn(n))} ×${v.q}`).join(', ')} ${showPrice ? `<b>= ${inr(tot)}</b>` : ''}</div>`;
  }
  dateChips($('#s-dates', root), () => st.saleDate, v => { st.saleDate = v; }, () => { $('#s-flag', root).innerHTML = lateFlag(st.saleDate); drawSaleSaved(); });
  $('#b-sales', root).onclick = () => {
    const name = needName(); if (!name) return;
    const items = Store.itemsFor(outletId).filter(m => (st.qty[m.id] || 0) > 0);
    if (!items.length) { toast(tx('Enter at least one item sold'), 'err'); return; }
    const ts = Date.now();   // each sale keeps the rate it was made at, so a later rate change never rewrites old pay
    Store.addMany('sales', items.map(m => ({ outlet: outletId, date: st.saleDate, slot: currentSlot(), itemId: m.id, itemName: m.name, qty: st.qty[m.id], price: m.price, by: name, comm: Commission.rateOf(outletId, name, m.id), ts })), 'worker');
    st.qty = {}; drawSaleRows(); drawSaleSaved();
    toast(tx('Sales saved for {d}', { d: fmtDay(st.saleDate) }));
  };

  /* ---------- 2. raw materials: photograph the bill, check the lines, save ---------- */
  function drawBuyRows() {
    $('#b-rows', root).innerHTML = st.rows.map((r, i) => `
      <div class="buy-row" data-i="${i}">
        <input type="text" data-k="name" value="${esc(r.name)}" maxlength="40" aria-label="${tx('Item')}">
        <div class="br2">
          <input type="number" inputmode="decimal" min="0" max="10000" step="any" data-k="qty" value="${esc(r.qty)}" aria-label="${tx('How much')}">
          <select data-k="unit" aria-label="${tx('Unit')}">${units.map(u => `<option value="${u}"${u === r.unit ? ' selected' : ''}>${txu(u)}</option>`).join('')}</select>
          <input type="number" inputmode="decimal" min="0" max="1000000" step="any" data-k="amount" value="${esc(r.amount)}" aria-label="${tx('₹ paid')}">
          <button class="x" data-del="${i}" aria-label="${tx('Remove this line')}">${tx('Remove')}</button>
        </div>
      </div>`).join('');
    $('#b-save', root).hidden = !st.rows.length;
    updBuyTotal();
  }
  function updBuyTotal() {
    const t = st.rows.reduce((a, r) => a + num(r.amount), 0);
    $('#b-total', root).innerHTML = st.rows.length ? `<span>${tx('Total paid')}</span><b>${inr(t)}</b>` : '';
  }
  const rowsEl = $('#b-rows', root);
  rowsEl.oninput = rowsEl.onchange = e => { const k = e.target.dataset.k; if (!k) return; st.rows[e.target.closest('.buy-row').dataset.i][k] = e.target.value; updBuyTotal(); };
  rowsEl.onclick = e => { const b = e.target.closest('[data-del]'); if (b) { st.rows.splice(+b.dataset.del, 1); drawBuyRows(); } };
  const redrawBuyDates = dateChips($('#b-dates', root), () => st.buyDate, v => { st.buyDate = v; }, () => { $('#b-flag', root).innerHTML = lateFlag(st.buyDate); });

  function applyBill(res) {
    const p = res.parsed; st.bill = { thumb: res.thumb };
    const lines = p.lines.length ? p.lines.map(l => ({ name: l.name, qty: String(l.qty), unit: l.unit, amount: String(l.amount) }))
      : (p.total ? [{ name: tx('Bill total (check items)'), qty: '1', unit: 'pcs', amount: String(p.total) }] : []);
    st.rows = lines;
    if (p.date && p.date <= today() && p.date >= addDays(today(), -30)) { st.buyDate = p.date; redrawBuyDates(); $('#b-flag', root).innerHTML = lateFlag(st.buyDate); }
    drawBuyRows();
    const sum = lines.reduce((a, l) => a + num(l.amount), 0);
    const m = $('#b-status', root); m.hidden = false; m.className = 'msg ' + (lines.length ? 'good' : 'warn');
    m.innerHTML = lines.length
      ? txp(lines.length, 'Read {n} line from the bill. Please check each one and fix anything wrong.', 'Read {n} lines from the bill. Please check each one and fix anything wrong.') +
        (p.total && Math.round(p.total) !== Math.round(sum) ? `<br><b>${tx('Bill total says {a} but lines add up to {b}. Please check.', { a: inr(p.total), b: inr(sum) })}</b>` : '') +
        (res.thumb && res.thumb !== 'sample' ? `<br><img class="thumb" src="${esc(res.thumb)}" alt="${tx('Bill photo')}">` : '')
      : tx('Could not find any items on that photo. Try again in good light, with the bill flat and the writing filling the picture.');
  }
  $('#b-add', root).onclick = () => { st.rows.push({ name: '', qty: '1', unit: 'kg', amount: '' }); drawBuyRows(); const n = $$('.buy-row [data-k=name]', root).pop(); if (n) n.focus(); };
  $$('.b-photo', root).forEach(inp => inp.onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    const m = $('#b-status', root); m.hidden = false; m.className = 'msg';
    const prob = Safe.photoProblem(f);
    if (prob) { m.className = 'msg warn'; m.textContent = prob; e.target.value = ''; return; }
    try { applyBill(await Bill.read(f, t => { m.textContent = t; })); }
    catch (err) {
      m.className = 'msg warn';
      m.textContent = tx(err.message === 'offline' ? 'Could not load the bill reader. Check the internet and try the photo again.' : 'Could not read that photo. Please try another one.');
    }
    e.target.value = '';
  });
  $('#b-save', root).onclick = () => {
    const name = needName(); if (!name) return;
    const L = Safe.LIM;
    const rows = st.rows.filter(r => Safe.text(r.name) || num(r.amount)).map(r => ({ name: Safe.text(r.name, L.name), qty: Safe.amount(r.qty || 0, L.qty), unit: units.includes(r.unit) ? r.unit : 'pcs', amount: Safe.amount(r.amount, L.amount) }));
    if (!rows.length) { toast(tx('Take a photo of the bill first'), 'err'); return; }
    if (rows.some(r => r.qty === 'big' || r.amount === 'big')) { toast(tx('A number is too big. Please check the lines.'), 'err'); return; }
    const bad = rows.find(r => !r.name || !r.amount || r.qty === null);
    if (bad) { toast(tx('Each line needs a name and the ₹ paid'), 'err'); return; }
    let billId = null;
    if (st.bill) { billId = uid(); Store.add('bills', { id: billId, thumb: st.bill.thumb, mock: false }, 'worker'); }
    const ts = Date.now();
    Store.addMany('purchases', rows.map(r => ({ outlet: outletId, date: st.buyDate, name: r.name, qty: r.qty, unit: r.unit, amount: r.amount, by: name, ts, billId })), 'worker');
    st.rows = []; st.bill = null; $('#b-status', root).hidden = true;
    drawBuyRows(); toast(tx('Raw materials saved for {d}', { d: fmtDay(st.buyDate) }));
  };

  /* ---------- 3. menu and 4. invoice (cloud kitchen only) ---------- */
  if (isKitchen) cleanups.push(MenuUI.manager($('#m-view', root), { scopes: false }));
  if (isKitchen) cleanups.push(InvoiceUI.render($('#inv-root', root)));

  /* ---------- first paint + live updates ---------- */
  drawSaleRows(); drawSaleSaved(); drawBuyRows();
  cleanups.push(Store.on(src => {
    // Menu or data changed somewhere else: refresh the bits that depend on it (qty already typed is kept in `st`).
    if (src === 'sync' && !Store.changed.has('menu') && !Store.changed.has('sales')) return;
    if (!itemsEl.contains(document.activeElement)) drawSaleRows();
    drawSaleSaved();
  }));
  return () => cleanups.forEach(f => f && f());
}
