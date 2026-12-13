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
  const find = (outlet, name) => (Store.d.staff || []).find(s => s.outlet === outlet && !isRule(s) && same(s.name, name || ''));
  /* Commission per kind of item, for everyone (the owner sets the item name and the rupees; the first version had Rs 4 for three kinds).
     Kept as hidden rows named "@<item name>", one set per place, so every phone can work out the commission when a sale is saved.
     An item matches a rule when every word of the rule is found in the item's name or its group name (Pulav = Pulao). */
  /* The owner's list (her message): every Pav Bhaji, these six grilled sandwiches only, the three Tawa Pulao, and Extra Butter Pav (a small rate, not the full Rs 4: it is the loophole she warned about).
     The last entry is the exact list of names for a rule; the owner can change any of it in the Commission tab. */
  const GRILLED_ONLY = ['Paneer Tikka Grilled', 'Paneer Cheese Chilli Grilled', 'Cheese Chilli Grilled', 'Mix Veg Grilled', 'Masala Grilled', 'Classic Cheese Grilled'];
  const DEFAULT_RULES = [['Pav Bhaji', 4, 'g_pavbhaji'], ['Grilled Sandwich', 4, 'g_grilled', GRILLED_ONLY], ['Tawa Pulao', 4, 'g_pulao'], ['Extra Butter Pav', 1, 'g_butterpav']];
  const isRule = s => typeof s.name === 'string' && (s.name === 'All staff' || s.name.charAt(0) === '@' || s.name.charAt(0) === '#');   // '#' = the person in charge of an outlet (js/app.js)
  const norm = t => String(t || '').toLowerCase().replace(/pulav/g, 'pulao').replace(/tava/g, 'tawa').replace(/[^a-z0-9\u0900-\u097f ]+/g, ' ').replace(/\s+/g, ' ').trim();
  /* For a rule that covers an exact list of names: tick those items in, and every other item the words would catch out. */
  const onlyOv = (text, names) => {
    const set = new Set(names.map(norm)), ov = {};
    (Store.d.menu || []).forEach(m => { const want = set.has(norm(m.name)); if (want) ov[m.id] = 1; else if (matches({ text }, m.name, m.cat)) ov[m.id] = 0; });
    return ov;
  };
  const rulesFor = outlet => {
    const rows = (Store.d.staff || []).filter(x => x.outlet === outlet && x.name.charAt(0) === '@');
    if (rows.length) return rows.filter(x => x.name.length > 1).map(x => ({ text: x.name.slice(1), rate: x.rate, ov: Object.assign({}, x.rates || {}) })).sort((p, q) => p.text.localeCompare(q.text));
    const old = (Store.d.staff || []).find(x => x.outlet === outlet && x.name === 'All staff'), lg = (old && old.rates) || {};
    return DEFAULT_RULES.map(([t, d, k, only]) => ({ text: t, rate: typeof lg[k] === 'number' ? lg[k] : d, ov: only ? onlyOv(t, only) : {} })).sort((p, q) => p.text.localeCompare(q.text));
  };
  /* A rule covers an item when every word of the rule is found at the start of a word in the item's name ("sandwich" is ignored: Veg Grilled is a grilled sandwich). */
  const words = t => norm(t).split(' ').filter(w => w && !/^sandw/.test(w));
  const catLabelOf = id => { const c = (typeof REAL_MENU !== 'undefined' ? REAL_MENU.cats : []).find(k => k.id === id); return c ? c.label : ''; };
  const matches = (rule, name, cat) => {
    const w = words(rule.text); if (!w.length) return false;
    if (/sandw/.test(norm(rule.text)) && !/sandw/.test(norm(name + ' ' + catLabelOf(cat)))) return false;   // "Grilled Sandwich": the item must be a sandwich (by its name or its group)
    const hay = norm(name).split(' ');
    return w.every(x => hay.some(h => h.startsWith(x)));
  };
  /* Is this item on the rule's list? The owner can tick items in (ov = 1) or out (ov = 0) by hand; otherwise the words decide. */
  const isIn = (rule, id, name, cat) => { const o = rule.ov && rule.ov[id]; return o === 1 || (o !== 0 && matches(rule, name, cat)); };
  const ruleRate = (outlet, itemId, itemName) => {
    const m = Store.menuItem ? Store.menuItem(itemId) : null, n = itemName || (m && m.name) || '';
    const r = rulesFor(outlet).filter(x => isIn(x, itemId, n, m && m.cat)).sort((p, q) => words(q.text).length - words(p.text).length)[0];   // the most exact rule wins
    return r ? r.rate : null;
  };
  /* The menu items a rule covers (for the owner to check). */
  const coverItems = rule => (Store.d.menu || []).filter(m => m.active && isIn(rule, m.id, m.name, m.cat));
  const covers = (text, ov) => coverItems({ text, ov: ov || {} }).map(m => m.name);
  /* The rate for one person selling one product: their own rate for it, else the rate for that kind of item, else their "other items" rate. */
  const rateOf = (outlet, name, itemId, itemName) => {
    const p = find(outlet, name);
    const own = p && itemId && p.rates ? p.rates[itemId] : undefined;
    if (typeof own === 'number') return own;
    const g = ruleRate(outlet, itemId, itemName); if (g !== null) return g;
    return p ? (p.rate || 0) : 0;
  };
  const paid = r => r.qty * (r.comm > 0 ? r.comm : rateOf(r.outlet, r.by, r.itemId, r.itemName));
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
    const staff = (Store.d.staff || []).filter(x => !isRule(x));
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
    const clash = (outlet, name, skipId) => name.charAt(0) === '@' || name.charAt(0) === '#' || name === 'All staff' || (Store.d.staff || []).some(s => s.id !== skipId && s.outlet === outlet && same(s.name, name));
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

  /* "Commission per item": a line per kind of item with a pencil to change its name and rate, + Add item, and Remove. Owner dashboard only. */
  function products(el, onChange) {
    let editing = null;                       // index of the line being changed, or -1 for a new one
    let openKey = null, itemQ = '';           // which line shows its item list, and the search text inside it
    const save = list => {
      Store.OUTLETS.forEach(o => {
        (Store.d.staff || []).filter(x => x.outlet === o.id && isRule(x) && x.name.charAt(0) !== '#').forEach(x => Store.remove('staff', x.id, 'admin'));
        (list.length ? list : [{ text: '', rate: 0 }]).forEach(r => Store.add('staff', { outlet: o.id, name: '@' + r.text, rate: r.rate, rates: r.ov || {} }, 'admin'));
      });
      editing = null; draw(); if (onChange) onChange();
    };
    /* The items under one category: tick or untick each one; search the whole menu to put another item on this list. */
    const itemPanel = r => {
      const have = coverItems(r), set = new Set(have.map(m => m.id)), q = itemQ.toLowerCase();
      const found = q ? (Store.d.menu || []).filter(m => m.active && !set.has(m.id) && (m.name.toLowerCase().includes(q) || txn(m.name).toLowerCase().includes(q))).slice(0, 30) : [];
      const row = (m, on) => `<label class="cp-it"><input type="checkbox" data-it="${m.id}" ${on ? 'checked' : ''}><span>${esc(txn(m.name))}${m.own ? ` <small>${esc(tx(Store.outlet(m.own).short))}</small>` : ''}</span></label>`;
      return `<div class="cp-items"><p class="muted small">${tx('Tick = this item gets the rate above. Untick to take it off the list.')}</p>
        <div class="cp-itl">${have.map(m => row(m, true)).join('') || `<p class="muted small">${tx('No menu item is on this list yet.')}</p>`}</div>
        <div class="mm-search"><input type="search" class="cp-iq" placeholder="${tx('Search the menu to add an item here')}" value="${esc(itemQ)}" autocomplete="off"></div>
        ${q ? `<div class="cp-itl">${found.map(m => row(m, false)).join('') || `<p class="muted small">${tx('Nothing found')}</p>`}</div>` : ''}</div>`;
    };
    const draw = () => {
      const list = rulesFor('kitchen');
      const line = (r, i) => editing === i
        ? `<div class="cp on" data-i="${i}"><label class="cp-in"><span>${tx('Item name')}</span><input type="text" class="cp-name" maxlength="28" value="${esc(r.text)}" placeholder="${tx('e.g. Pav Bhaji')}" list="cp-dl" autocomplete="off"><input type="text" hidden><small class="muted">${tx('Type words from the menu name. Every word must be in the item name.')}</small><small class="cp-live" data-live></small></label><label class="rate"><span>₹</span><input type="number" class="cp-rate" inputmode="decimal" min="0" max="${Safe.LIM.rate}" step="any" value="${r.rate}" aria-label="${tx('Rate')}"></label><div class="cp-act"><button class="btn btn-small btn-green" data-cp="save">${tx('Save')}</button><button class="btn btn-small btn-ghost" data-cp="cancel">${tx('Cancel')}</button>${i >= 0 ? `<button class="linklike danger" data-cp="del">${tx('Remove')}</button>` : ''}</div></div>`
        : `<div class="cp" data-i="${i}"><span class="cp-n">${esc(r.text)}<button class="cp-cv cp-toggle" data-cp="items" aria-expanded="${openKey === norm(r.text)}">${txp(coverItems(r).length, 'Covers {n} item on the menu', 'Covers {n} items on the menu')} · ${tx(openKey === norm(r.text) ? 'Hide the items' : 'Change the items')}</button></span><b class="cp-r">${rt(r.rate)}<small>${tx('per item')}</small></b><button class="cp-edit" data-cp="edit" aria-label="${tx('Change the item name or rate')}" title="${tx('Change the item name or rate')}">${ICON.edit}</button>${openKey === norm(r.text) ? itemPanel(r) : ''}</div>`;
      const addBtn = `<button class="btn btn-ghost btn-wide cp-add" data-cp="add">+ ${tx('Add item')}</button>`;
      el.innerHTML = `${editing === null ? addBtn : ''}<div class="cp-list">${editing === -1 ? line({ text: '', rate: DEFAULT_RULES[0][1] }, -1) : ''}${list.map(line).join('')}</div>
        ${editing === null && list.length > 4 ? addBtn : ''}<datalist id="cp-dl">${[...new Set((Store.d.menu || []).filter(m => m.active).map(m => m.name))].map(n => `<option value="${esc(n)}">`).join('')}</datalist>`;
      liveHint();
      const inp = $('.cp.on .cp-name', el); if (inp) { inp.focus(); inp.select(); }
    };
    const liveHint = () => {
      const inp = $('.cp.on .cp-name', el), out = $('.cp.on [data-live]', el); if (!inp || !out) return;
      const c = covers(inp.value), show = c.slice(0, 4).map(n => esc(txn(n))).join(', ');
      out.className = 'cp-live ' + (c.length ? 'ok' : 'none');
      out.innerHTML = c.length ? `${txp(c.length, 'Covers {n} item', 'Covers {n} items')}: ${show}${c.length > 4 ? ', …' : ''}` : (inp.value.trim() ? tx('No menu item has these words yet') : '');
    };
    let qt2 = 0;
    el.oninput = e => {
      if (e.target.classList.contains('cp-name')) liveHint();
      else if (e.target.classList.contains('cp-iq')) { const v = e.target.value; clearTimeout(qt2); qt2 = setTimeout(() => { itemQ = v.trim(); draw(); const n = $('.cp-iq', el); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 200); }
    };
    el.onchange = e => {
      const c = e.target; if (!c.dataset || !c.dataset.it) return;
      const row = c.closest('.cp'), i = +row.dataset.i, list = rulesFor('kitchen'), r = list[i], m = (Store.d.menu || []).find(x => x.id === c.dataset.it);
      if (!r || !m) return;
      const ov = Object.assign({}, r.ov), natural = matches(r, m.name, m.cat);
      if (c.checked === natural) delete ov[m.id]; else ov[m.id] = c.checked ? 1 : 0;
      if (Object.keys(ov).length > 190) { toast(tx('Too many hand-picked items for one list. Change the item name instead.'), 'err'); c.checked = !c.checked; return; }
      list[i] = { ...r, ov }; save(list); toast(tx('Saved'));
    };
    el.onclick = e => {
      const b = e.target.closest('[data-cp]'); if (!b) return;
      const a = b.dataset.cp, row = b.closest('.cp'), i = row ? +row.dataset.i : null, list = rulesFor('kitchen');
      if (a === 'edit') { editing = i; draw(); }
      else if (a === 'add') { editing = -1; draw(); }
      else if (a === 'items') { const k = norm(list[i].text); openKey = openKey === k ? null : k; itemQ = ''; draw(); }
      else if (a === 'cancel') { editing = null; draw(); }
      else if (a === 'del') { if (confirm(tx('Remove {n} from the commission list?', { n: list[i].text }))) save(list.filter((_, k) => k !== i)); }
      else if (a === 'save') {
        const text = Safe.text($('.cp-name', row).value, 28), v = Safe.amount($('.cp-rate', row).value, Safe.LIM.rate);
        if (!text) { toast(tx('Please type the item name'), 'err'); $('.cp-name', row).focus(); return; }
        if (v === null || v === 'big') { toast(tx('Rate must be a number from 0 to {n}', { n: Safe.LIM.rate }), 'err'); return; }
        if (list.some((r, k) => k !== i && norm(r.text) === norm(text))) { toast(tx('That item is already on the list'), 'err'); return; }
        const next = list.slice(); if (i === -1) next.push({ text, rate: v, ov: {} }); else next[i] = { text, rate: v, ov: list[i].ov || {} };
        openKey = null; save(next); toast(tx('Saved'));
      }
    };
    draw();
  }

  return { rateOf, calc, total, table, editor, rt, products };
})();
