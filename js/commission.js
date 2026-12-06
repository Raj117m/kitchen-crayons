/*
 * Commission: a fixed rupee amount per item sold, different for each person.
 *   to pay = items sold by that person x their rate per item   (e.g. 120 items x Rs 4 = Rs 480)
 * The rate is saved on every sale at the moment the sale is saved, so changing a person's rate
 * later only affects new sales, and nothing already paid out gets rewritten.
 * The owner adds, changes and removes people in the dashboard (Commission tab).
 */
const Commission = (() => {
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const find = (outlet, name) => (Store.d.staff || []).find(s => s.outlet === outlet && same(s.name, name || ''));
  const rateOf = (outlet, name) => (find(outlet, name) || {}).rate || 0;

  /* One row per person per outlet: items sold, and what is owed for them. */
  function calc(sales) {
    const by = {};
    sales.forEach(r => {
      const k = r.outlet + '|' + r.by.trim().toLowerCase();
      const x = by[k] = by[k] || { outlet: r.outlet, name: r.by, items: 0, pay: 0 };
      x.items += r.qty; x.pay += r.qty * (r.comm != null ? r.comm : rateOf(r.outlet, r.by));
    });
    return Object.values(by).map(x => ({ ...x, rate: (find(x.outlet, x.name) || {}).rate })).sort((a, b) => b.pay - a.pay);
  }
  const total = sales => sales.reduce((a, r) => a + r.qty * (r.comm != null ? r.comm : rateOf(r.outlet, r.by)), 0);

  const O = id => esc(tx(Store.outlet(id).short));
  function table(sales) {
    const rows = calc(sales), items = rows.reduce((a, x) => a + x.items, 0), pay = rows.reduce((a, x) => a + x.pay, 0);
    return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>${tx('Name')}</th><th>${tx('Where')}</th><th class="r">${tx('Items sold')}</th><th class="r">${tx('Rate')}</th><th class="r">${tx('To pay')}</th></tr></thead><tbody>
      ${rows.map(x => `<tr><td>${esc(x.name)}</td><td>${O(x.outlet)}</td><td class="r">${x.items}</td><td class="r">${x.rate == null ? '–' : inr(x.rate)}</td><td class="r"><b>${inr(x.pay)}</b></td></tr>`).join('') || `<tr><td colspan="5" class="muted">${tx('No sales in this period.')}</td></tr>`}
      ${rows.length ? `<tr class="sum"><td>${tx('Total')}</td><td></td><td class="r">${items}</td><td></td><td class="r">${inr(pay)}</td></tr>` : ''}</tbody></table></div>`;
  }

  /* The owner's controls: change a rate, remove a person, add a person. */
  function editor(el, sales, onChange) {
    const staff = Store.d.staff || [];
    const listed = new Set(staff.map(s => s.outlet + '|' + s.name.trim().toLowerCase()));
    const unlisted = calc(sales).filter(x => !listed.has(x.outlet + '|' + x.name.trim().toLowerCase()));
    const outletOpts = sel => Store.OUTLETS.map(o => `<option value="${o.id}"${o.id === sel ? ' selected' : ''}>${esc(tx(o.short))}</option>`).join('');
    el.innerHTML = `
      <p class="muted small">${tx('A new rate counts from the next sale that is saved. Sales already saved keep the rate they had.')}</p>
      <div class="staff">${staff.map(s => `<div class="staff-row" data-id="${s.id}">
        <input type="text" data-k="name" value="${esc(s.name)}" maxlength="30" aria-label="${tx('Name')}">
        <select data-k="outlet" aria-label="${tx('Where')}">${outletOpts(s.outlet)}</select>
        <label class="rate"><span>₹</span><input type="number" inputmode="decimal" data-k="rate" min="0" max="${Safe.LIM.rate}" step="any" value="${s.rate}" aria-label="${tx('Rate per item')}"></label>
        <button class="btn btn-small" data-save="${s.id}">${tx('Save')}</button>
        <button class="x" data-del="${s.id}">${tx('Remove')}</button></div>`).join('') || `<p class="muted">${tx('No one added yet.')}</p>`}</div>
      ${unlisted.length ? `<div class="lbl">${tx('Sold items but no rate yet')}</div><div class="staff">${unlisted.map((x, i) => `<div class="staff-row" data-new="${i}">
        <div class="sname">${esc(x.name)} <small>${O(x.outlet)}</small></div>
        <label class="rate"><span>₹</span><input type="number" inputmode="decimal" min="0" max="${Safe.LIM.rate}" step="any" value="0" aria-label="${tx('Rate per item')}"></label>
        <button class="btn btn-small" data-addu="${i}">${tx('Add')}</button></div>`).join('')}</div>` : ''}
      <div class="lbl">${tx('Add a person')}</div>
      <div class="staff-row" id="st-new">
        <input type="text" id="st-name" maxlength="30" placeholder="${tx('Name')}" aria-label="${tx('Name')}">
        <select id="st-outlet" aria-label="${tx('Where')}">${outletOpts('swami')}</select>
        <label class="rate"><span>₹</span><input type="number" inputmode="decimal" id="st-rate" min="0" max="${Safe.LIM.rate}" step="any" placeholder="${tx('Rate per item')}" aria-label="${tx('Rate per item')}"></label>
        <button class="btn btn-small" id="st-add">${tx('Add person')}</button></div>`;

    const rate = v => { const r = Safe.amount(v, Safe.LIM.rate); if (r === null || r === 'big') { toast(tx('Rate must be a number from 0 to {n}', { n: Safe.LIM.rate }), 'err'); return null; } return r; };
    const clash = (outlet, name, skipId) => (Store.d.staff || []).some(s => s.id !== skipId && s.outlet === outlet && same(s.name, name));
    el.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.save) {
        const row = b.closest('.staff-row'), r = rate($('[data-k=rate]', row).value);
        const n = Safe.text($('[data-k=name]', row).value, Safe.LIM.person), outlet = $('[data-k=outlet]', row).value;
        if (!n) { toast(tx('Please type a name'), 'err'); return; }
        if (r === null || !Store.outlet(outlet)) return;
        if (clash(outlet, n, b.dataset.save)) { toast(tx('That person is already on the list'), 'err'); return; }
        Store.update('staff', b.dataset.save, { name: n, outlet, rate: r }, 'admin'); toast(tx('Saved')); onChange();
      } else if (b.dataset.del) {
        const s = Store.d.staff.find(x => x.id === b.dataset.del);
        if (s && confirm(tx('Remove {n} from the commission list? Sales already saved keep their commission.', { n: s.name }))) { Store.remove('staff', s.id, 'admin'); toast(tx('Removed')); onChange(); }
      } else if (b.dataset.addu !== undefined) {
        const x = unlisted[+b.dataset.addu], r = rate($('input', b.closest('.staff-row')).value); if (r === null) return;
        Store.add('staff', { outlet: x.outlet, name: Safe.text(x.name, Safe.LIM.person), rate: r }, 'admin'); toast(tx('Added')); onChange();
      } else if (b.id === 'st-add') {
        const n = Safe.text($('#st-name', el).value, Safe.LIM.person), outlet = $('#st-outlet', el).value, r = rate($('#st-rate', el).value);
        if (!n) { toast(tx('Please type a name'), 'err'); return; }
        if (r === null) return;
        if (clash(outlet, n)) { toast(tx('That person is already on the list'), 'err'); return; }
        Store.add('staff', { outlet, name: n, rate: r }, 'admin'); toast(tx('Added')); onChange();
      }
    };
  }

  return { rateOf, calc, total, table, editor };
})();
