/*
 * Commission: a fixed rupee amount per item sold, set by the owner for each person AND each product.
 *   to pay = items sold x that person's rate for that product   (e.g. 120 Pav Bhaji x Rs 6 = Rs 720)
 * Every person has an "other items" rate, and the owner can set a different rate for any product.
 * A product with no rate of its own uses the person's "other items" rate.
 * The rate is saved on every sale at the moment the sale is saved, so changing a rate later only
 * affects new sales, and nothing already paid out gets rewritten.
 * The owner adds, changes and removes people and rates in the dashboard (Commission tab).
 */
const Commission = (() => {
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const find = (outlet, name) => (Store.d.staff || []).find(s => s.outlet === outlet && s.name !== 'All staff' && same(s.name, name || ''));
  /* Commission per item for everyone (set by the owner, default Rs 4): Pav Bhaji, Tawa Pulao and the big grilled sandwiches.
     Kept as one hidden "All staff" row per place, so every phone can work out the commission when a sale is saved. */
  const ALL = 'All staff', DEFAULT = 4;
  const GROUPS = [
    { k: 'g_pavbhaji', label: 'Pav Bhaji', hint: 'Every Pav Bhaji on the menu', test: (n) => /pav bhaji/i.test(n) },
    { k: 'g_pulao', label: 'Tawa Pulao (Pulav)', hint: 'Every Tawa Pulao on the menu', test: (n) => /pula[ov]/i.test(n) },
    { k: 'g_grilled', label: 'Grilled sandwiches (big size)', hint: 'The big grilled sandwiches, not the mini grills', test: (n, cat) => (cat === 'bread' || cat === 'swg') && /grilled/i.test(n) && !/mini/i.test(n) },
  ];
  const allRow = outlet => (Store.d.staff || []).find(s => s.outlet === outlet && s.name === ALL);
  const groupRate = (outlet, k) => { const r = allRow(outlet); return r && r.rates && typeof r.rates[k] === 'number' ? r.rates[k] : (r ? 0 : DEFAULT); };
  const groupOf = (itemId, itemName) => {
    const m = Store.menuItem ? Store.menuItem(itemId) : null; const n = itemName || (m && m.name) || '', cat = m && m.cat;
    return GROUPS.find(g => g.test(n, cat));
  };
  /* The rate for one person selling one product: their own rate for it, else the all-staff rate for that kind of item, else their "other items" rate. */
  const rateOf = (outlet, name, itemId, itemName) => {
    const p = find(outlet, name);
    const own = p && itemId && p.rates ? p.rates[itemId] : undefined;
    if (typeof own === 'number') return own;
    const g = groupOf(itemId, itemName); if (g) return groupRate(outlet, g.k);
    return p ? (p.rate || 0) : 0;
  };
  const paid = r => r.qty * (r.comm != null ? r.comm : rateOf(r.outlet, r.by, r.itemId, r.itemName));
  const rt = n => '₹' + (Math.round(n * 100) / 100).toLocaleString('en-IN');

  /* One row per person per outlet (items sold, what is owed), each with one line per product. */
  function calc(sales) {
    const by = {};
    sales.forEach(r => {
      const k = r.outlet + '|' + r.by.trim().toLowerCase();
      const x = by[k] = by[k] || { outlet: r.outlet, name: r.by, items: 0, pay: 0, lines: {} };
      const p = paid(r);
      x.items += r.qty; x.pay += p;
      const l = x.lines[r.itemId] = x.lines[r.itemId] || { itemId: r.itemId, itemName: r.itemName, qty: 0, pay: 0 };
      l.qty += r.qty; l.pay += p;
    });
    return Object.values(by).map(x => ({ ...x, lines: Object.values(x.lines).sort((a, b) => b.pay - a.pay).map(l => ({ ...l, rate: l.qty ? l.pay / l.qty : 0 })) }))
      .sort((a, b) => b.pay - a.pay);
  }
  const total = sales => sales.reduce((a, r) => a + paid(r), 0);

  const O = id => esc(tx(Store.outlet(id).short));
  function table(sales) {
    const rows = calc(sales), items = rows.reduce((a, x) => a + x.items, 0), pay = rows.reduce((a, x) => a + x.pay, 0);
    if (!rows.length) return `<p class="muted">${tx('No sales in this period.')}</p>`;
    return `<div class="cm-sum"><div><small>${tx('Items sold')}</small><b>${items}</b></div><div class="cm-sum-pay"><small>${tx('To pay')}</small><b>${inr(pay)}</b></div></div>
      <div class="cm-cards">${rows.map(x => `<details class="cm-card"><summary><span class="cm-nm"><b>${esc(x.name)}</b><small>${O(x.outlet)} · ${tx('{n} sold', { n: x.items })}</small></span><span class="cm-pay">${inr(x.pay)}</span></summary>
        <div class="cm-lines">${x.lines.map(l => `<div class="cm-ln"><span class="cm-in">${esc(txn(l.itemName))}</span><span class="cm-q2">${l.qty} × ${rt(l.rate)}</span><b>${inr(l.pay)}</b></div>`).join('')}</div></details>`).join('')}</div>`;
  }

  /* The owner's controls: set rates per person and per product, remove a person, add a person. */
  function editor(el, sales, onChange) {
    const staff = (Store.d.staff || []).filter(x => x.name !== ALL);
    const listed = new Set(staff.map(s => s.outlet + '|' + s.name.trim().toLowerCase()));
    const unlisted = calc(sales).filter(x => !listed.has(x.outlet + '|' + x.name.trim().toLowerCase()));
    const outletOpts = sel => Store.OUTLETS.map(o => `<option value="${o.id}"${o.id === sel ? ' selected' : ''}>${esc(tx(o.short))}</option>`).join('');
    const rateBox = (attrs, val, ph) => `<label class="rate"><span>₹</span><input type="number" inputmode="decimal" min="0" max="${Safe.LIM.rate}" step="any" ${attrs}${val != null ? ` value="${val}"` : ''}${ph != null ? ` placeholder="${ph}"` : ''}></label>`;
    const person = s => `<div class="cm-person" data-id="${s.id}">
        <div class="staff-row">
          <input type="text" data-k="name" value="${esc(s.name)}" maxlength="30" aria-label="${tx('Name')}">
          <select data-k="outlet" aria-label="${tx('Where')}">${outletOpts(s.outlet)}</select>
          <div class="def"><small>${tx('Other items')}</small>${rateBox(`data-k="rate" aria-label="${tx('Rate for other items')}"`, s.rate)}</div>
          <button class="btn btn-small" data-save="${s.id}">${tx('Save')}</button>
          <button class="x" data-del="${s.id}">${tx('Remove')}</button></div>
        <details class="cm-items"><summary>${tx('Rate for each product')}<small>${txp(Object.keys(s.rates || {}).length, '{n} set', '{n} set')}</small></summary>
          <p class="muted small">${tx('Empty = the other-items rate')}</p>
          <div class="mm-search"><input type="search" class="cm-q" placeholder="${tx('Search an item (e.g. paneer)')}" autocomplete="off"></div>
          <div class="cm-cats"></div></details>
      </div>`;
    const prodState = {};                                  // per person: which groups are open and the search text
    const prodGrid = (s, g) => `<div class="cm-grid">${g.items.map(m => `<label class="cm-item"><span>${esc(txn(m.name))}</span>${rateBox(`data-item="${m.id}" aria-label="${esc(txn(m.name))}"`, s.rates && typeof s.rates[m.id] === 'number' ? s.rates[m.id] : null, s.rate)}</label>`).join('')}</div>`;
    const fillProds = card => {
      const s = staff.find(x => x.id === card.dataset.id); if (!s) return;
      const st = prodState[s.id] = prodState[s.id] || { set: new Set(), q: '' };
      MenuUI.cats($('.cm-cats', card), MenuUI.groupItems(Store.itemsFor(s.outlet), st.q), g => prodGrid(s, g), st);
    };
    el.innerHTML = `
      <p class="muted small">${tx('A new rate counts from the next sale that is saved. Sales already saved keep the rate they had.')}</p>
      <div class="staff">${staff.map(person).join('') || `<p class="muted">${tx('No one added yet.')}</p>`}</div>
      ${unlisted.length ? `<div class="lbl">${tx('Sold items but no rate yet')}</div><div class="staff">${unlisted.map((x, i) => `<div class="staff-row" data-new="${i}">
        <div class="sname">${esc(x.name)} <small>${O(x.outlet)}</small></div>
        ${rateBox(`aria-label="${tx('Rate for other items')}"`, 0)}
        <button class="btn btn-small" data-addu="${i}">${tx('Add')}</button></div>`).join('')}</div>` : ''}
      <div class="lbl">${tx('Add a person')}</div>
      <div class="staff-row" id="st-new">
        <input type="text" id="st-name" maxlength="30" placeholder="${tx('Name')}" aria-label="${tx('Name')}">
        <select id="st-outlet" aria-label="${tx('Where')}">${outletOpts('swami')}</select>
        ${rateBox(`id="st-rate" aria-label="${tx('Rate for other items')}"`, null, tx('Rate for other items'))}
        <button class="btn btn-small" id="st-add">${tx('Add person')}</button></div>`;

    el.addEventListener('toggle', e => { const d = e.target; if (d.classList && d.classList.contains('cm-items') && d.open && !$('.cm-cats', d).children.length) fillProds(d.closest('.cm-person')); }, true);
    let qt = 0;
    el.addEventListener('input', e => {
      if (!e.target.classList.contains('cm-q')) return;
      const card = e.target.closest('.cm-person'); clearTimeout(qt);
      qt = setTimeout(() => { const st = prodState[card.dataset.id] = prodState[card.dataset.id] || { set: new Set(), q: '' }; st.q = e.target.value.trim(); fillProds(card); }, 200);
    });
    const rate = v => { const r = Safe.amount(v, Safe.LIM.rate); if (r === null || r === 'big') { toast(tx('Rate must be a number from 0 to {n}', { n: Safe.LIM.rate }), 'err'); return null; } return r; };
    const clash = (outlet, name, skipId) => name === ALL || (Store.d.staff || []).some(s => s.id !== skipId && s.outlet === outlet && same(s.name, name));
    el.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.save) {
        const card = b.closest('.cm-person'), row = $('.staff-row', card), r = rate($('[data-k=rate]', row).value);
        const n = Safe.text($('[data-k=name]', row).value, Safe.LIM.person), outlet = $('[data-k=outlet]', row).value;
        if (!n) { toast(tx('Please type a name'), 'err'); return; }
        if (r === null || !Store.outlet(outlet)) return;
        if (clash(outlet, n, b.dataset.save)) { toast(tx('That person is already on the list'), 'err'); return; }
        const cur = Store.d.staff.find(x => x.id === b.dataset.save), rates = { ...((cur && cur.rates) || {}) };
        let bad = false;
        $$('[data-item]', card).forEach(i => {
          const id = i.dataset.item;
          if (i.value.trim() === '') { delete rates[id]; return; }
          const v = rate(i.value); if (v === null) bad = true; else rates[id] = v;
        });
        if (bad) return;
        Store.update('staff', b.dataset.save, { name: n, outlet, rate: r, rates }, 'admin'); toast(tx('Saved')); onChange();
      } else if (b.dataset.del) {
        const s = Store.d.staff.find(x => x.id === b.dataset.del);
        if (s && confirm(tx('Remove {n} from the commission list? Sales already saved keep their commission.', { n: s.name }))) { Store.remove('staff', s.id, 'admin'); toast(tx('Removed')); onChange(); }
      } else if (b.dataset.addu !== undefined) {
        const x = unlisted[+b.dataset.addu], r = rate($('input', b.closest('.staff-row')).value); if (r === null) return;
        Store.add('staff', { outlet: x.outlet, name: Safe.text(x.name, Safe.LIM.person), rate: r, rates: {} }, 'admin'); toast(tx('Added')); onChange();
      } else if (b.id === 'st-add') {
        const n = Safe.text($('#st-name', el).value, Safe.LIM.person), outlet = $('#st-outlet', el).value, r = rate($('#st-rate', el).value);
        if (!n) { toast(tx('Please type a name'), 'err'); return; }
        if (r === null) return;
        if (clash(outlet, n)) { toast(tx('That person is already on the list'), 'err'); return; }
        Store.add('staff', { outlet, name: n, rate: r, rates: {} }, 'admin'); toast(tx('Added')); onChange();
      }
    };
  }

  /* "Commission per item": one line per kind of item with a pencil to change the rate. Owner dashboard only. */
  function products(el, onChange) {
    let editing = null;
    const draw = () => {
      el.innerHTML = `<div class="cp-list">${GROUPS.map(g => {
        const r = groupRate('kitchen', g.k);
        return editing === g.k
          ? `<div class="cp on" data-k="${g.k}"><span class="cp-n">${tx(g.label)}</span><label class="rate"><span>₹</span><input type="number" inputmode="decimal" min="0" max="${Safe.LIM.rate}" step="any" value="${r}" aria-label="${tx(g.label)}"></label><button class="btn btn-small btn-green" data-cp="save">${tx('Save')}</button><button class="btn btn-small btn-ghost" data-cp="cancel">${tx('Cancel')}</button></div>`
          : `<div class="cp" data-k="${g.k}"><span class="cp-n">${tx(g.label)}<small>${tx(g.hint)}</small></span><b class="cp-r">${rt(r)}<small>${tx('per item')}</small></b><button class="cp-edit" data-cp="edit" aria-label="${tx('Change the rate')}" title="${tx('Change the rate')}">${ICON.edit}</button></div>`;
      }).join('')}</div>`;
      const inp = $('.cp.on input', el); if (inp) { inp.focus(); inp.select(); }
    };
    el.onclick = e => {
      const b = e.target.closest('[data-cp]'); if (!b) return;
      const k = b.closest('.cp').dataset.k;
      if (b.dataset.cp === 'edit') { editing = k; draw(); }
      else if (b.dataset.cp === 'cancel') { editing = null; draw(); }
      else if (b.dataset.cp === 'save') {
        const v = Safe.amount($('input', b.closest('.cp')).value, Safe.LIM.rate);
        if (v === null || v === 'big') { toast(tx('Rate must be a number from 0 to {n}', { n: Safe.LIM.rate }), 'err'); return; }
        Store.OUTLETS.forEach(o => {
          const row = allRow(o.id), cur = {};
          GROUPS.forEach(g => { cur[g.k] = groupRate(o.id, g.k); }); cur[k] = v;
          if (row) Store.update('staff', row.id, { rates: cur }, 'admin'); else Store.add('staff', { outlet: o.id, name: ALL, rate: 0, rates: cur }, 'admin');
        });
        editing = null; toast(tx('Saved')); draw(); if (onChange) onChange();
      }
    };
    draw();
  }

  return { rateOf, calc, total, table, editor, rt, products };
})();
