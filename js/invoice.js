/*
 * Invoice maker. Pick the items, type the customer's name, tap Create: a PDF invoice is made
 * on this device, ready to send to the customer on WhatsApp.
 *  - Items and prices come from the one menu (so a menu change shows here at once).
 *  - Business name and details are set by the owner (kept in this browser only).
 *  - The customer's name and phone are NOT saved. The phone is only used to open the WhatsApp chat.
 *  - Only the invoice counter is kept, so numbers go up one by one.
 */
const InvoiceUI = (() => {
  const K_BIZ = 'kod.biz', K_NO = 'kod.inv';
  const DEFAULT_BIZ = { name: 'Kitchen Crayons', by: 'Roshni Dani', phone: '', address: '', upi: '', note: 'Thank you for ordering!' };
  const biz = () => {
    let o = {}; try { o = JSON.parse(localStorage.getItem(K_BIZ)) || {}; } catch (e) { o = {}; }
    const out = {}; Object.keys(DEFAULT_BIZ).forEach(k => { out[k] = typeof o[k] === 'string' ? Safe.text(o[k], 80) : DEFAULT_BIZ[k]; });
    if (!out.name) out.name = DEFAULT_BIZ.name; return out;
  };
  const nextNo = () => (parseInt(localStorage.getItem(K_NO), 10) || 0) + 1;
  const prefix = b => (b.name.match(/\b\w/g) || ['I']).join('').toUpperCase().slice(0, 4);
  const noText = (b, n) => `${prefix(b)}-${String(n).padStart(4, '0')}`;
  const waNumber = p => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 10) d = '91' + d; return d.length >= 11 && d.length <= 15 ? d : ''; };

  function draw(inv, b) {
    const C = Pdf.C, doc = new Pdf.Doc(), M = doc.M, IN = doc.inner;
    doc.footer = `${b.name}${b.by ? ' ' + tx('by') + ' ' + b.by : ''}`;
    doc.rect(0, 0, doc.W, 10, C.saffron);
    doc.text(b.name, M, doc.y + 32, { size: 30, weight: 800, max: IN - 190 });
    if (b.by) doc.text(`${tx('by')} ${b.by}`, M, doc.y + 54, { size: 14, color: C.muted });
    doc.text(tx('INVOICE'), M + IN, doc.y + 30, { size: 22, weight: 800, color: C.saffron, align: 'right' });
    doc.text(inv.no, M + IN, doc.y + 52, { size: 13, weight: 700, align: 'right' });
    doc.text(fmtDay(inv.date) + ' ' + inv.date.slice(0, 4), M + IN, doc.y + 70, { size: 12, color: C.muted, align: 'right' });
    let ly = doc.y + 74;
    [b.address, b.phone].filter(Boolean).forEach(l => { doc.text(l, M, ly, { size: 11.5, color: C.muted, max: IN - 190 }); ly += 16; });
    doc.y = Math.max(doc.y + 84, ly + 8); doc.hr(); doc.y += 20;

    doc.text(tx('Bill to'), M, doc.y + 10, { size: 10.5, weight: 700, color: C.muted });
    doc.text(inv.customer, M, doc.y + 32, { size: 17, weight: 700, max: IN });
    doc.y += 52;
    if (inv.phone) { doc.text(inv.phone, M, doc.y - 2, { size: 12, color: C.muted }); doc.y += 12; }
    doc.y += 12;

    doc.table([{ h: tx('Item'), w: 4 }, { h: tx('Qty'), w: 1, a: 'r' }, { h: tx('Rate'), w: 1.5, a: 'r' }, { h: tx('Amount'), w: 1.7, a: 'r' }],
      inv.lines.map(l => [l.name, String(l.qty), inr(l.price), inr(l.qty * l.price)]), { rh: 32, size: 13.5 });

    const pair = (l, v, o = {}) => { doc.ensure(30); doc.text(l, M + IN - 150, doc.y + 18, { size: o.size || 13, weight: o.weight, color: o.color || C.ink, align: 'right' }); doc.text(v, M + IN, doc.y + 18, { size: o.size || 13, weight: o.weight || 400, color: o.color || C.ink, align: 'right' }); doc.y += o.h || 26; };
    doc.y += 6;
    pair(tx('Subtotal'), inr(inv.sub));
    if (inv.extra.amount) pair(inv.extra.label || tx('Extra charge'), inr(inv.extra.amount));
    if (inv.discount) pair(tx('Discount'), '-' + inr(inv.discount), { color: C.green });
    doc.hr(doc.y + 2); doc.y += 8;
    doc.rect(M + IN - 260, doc.y, 260, 44, C.tint, 10);
    doc.text(tx('Total'), M + IN - 246, doc.y + 29, { size: 15, weight: 700 });
    doc.text(inr(inv.total), M + IN - 14, doc.y + 31, { size: 22, weight: 800, align: 'right' });
    doc.y += 70;

    if (b.upi) { doc.para(`${tx('Pay by UPI')}: ${b.upi}`, { size: 13, weight: 600 }); doc.y += 6; }
    if (b.note) doc.para(b.note, { size: 13, color: C.muted });
    return doc;
  }

  function render(root, opt = {}) {
    const st = { qty: {}, result: null };
    root.innerHTML = `
      <div class="inv">
        <div class="lbl">${tx('Customer name')}</div>
        <input id="iv-name" type="text" maxlength="40" autocomplete="off" placeholder="${tx('Who is this invoice for?')}">
        <div class="lbl">${tx('Customer WhatsApp number (optional)')}</div>
        <input id="iv-phone" type="text" inputmode="tel" maxlength="16" autocomplete="off" placeholder="${tx('Only used to open the chat. Not saved.')}">
        <div class="lbl">${tx('What did they order?')}</div>
        <div id="iv-items"></div>
        <div class="two-in"><div><div class="lbl">${tx('Extra charge (e.g. delivery)')}</div>
          <input id="iv-xl" type="text" maxlength="30" placeholder="${tx('Delivery')}"><input id="iv-xa" type="number" inputmode="decimal" min="0" max="${Safe.LIM.amount}" step="any" placeholder="₹" style="margin-top:8px"></div>
          <div><div class="lbl">${tx('Discount')}</div><input id="iv-disc" type="number" inputmode="decimal" min="0" max="${Safe.LIM.amount}" step="any" placeholder="₹"></div></div>
        <div class="total-row" id="iv-total"></div>
        <button class="btn btn-big" id="iv-make">${tx('Create invoice PDF')}</button>
        <div id="iv-result"></div>
        ${opt.bizEdit ? `<details class="more"><summary>${tx('Business details on the invoice')}</summary><div id="iv-biz"></div></details>` : ''}
      </div>`;

    const menu = () => Store.d.menu.filter(m => m.active);
    function items() {
      $('#iv-items', root).innerHTML = menu().map(m => `<div class="item-row" data-id="${m.id}"><img src="${MenuArt.src(m)}" alt="">
        <div class="ir-name">${esc(txn(m.name))}<small>${tx('{p} each', { p: inr(m.price) })}</small></div>
        <div class="stepper"><button data-d="-1" aria-label="${tx('One less {name}', { name: esc(txn(m.name)) })}">−</button>
        <input type="number" inputmode="numeric" min="0" max="${Safe.LIM.qty}" value="${st.qty[m.id] || 0}" aria-label="${tx('{name} sold', { name: esc(txn(m.name)) })}"><button data-d="1" aria-label="${tx('One more {name}', { name: esc(txn(m.name)) })}">+</button></div></div>`).join('')
        || `<p class="muted">${tx('No items on the menu yet.')}</p>`;
      sums();
    }
    function figures() {
      const lines = menu().filter(m => (st.qty[m.id] || 0) > 0).map(m => ({ name: txn(m.name), qty: st.qty[m.id], price: m.price }));
      const sub = lines.reduce((a, l) => a + l.qty * l.price, 0);
      const xa = Safe.amount($('#iv-xa', root).value || 0, Safe.LIM.amount), da = Safe.amount($('#iv-disc', root).value || 0, Safe.LIM.amount);
      const extra = typeof xa === 'number' ? xa : 0, discount = Math.min(typeof da === 'number' ? da : 0, sub + extra);
      return { lines, sub, extra: { label: Safe.text($('#iv-xl', root).value, 30), amount: extra }, discount, total: sub + extra - discount };
    }
    function sums() { const f = figures(); $('#iv-total', root).innerHTML = f.lines.length ? `<span>${txp(f.lines.reduce((a, l) => a + l.qty, 0), '{n} item', '{n} items')}</span><b>${inr(f.total)}</b>` : `<span class="muted">${tx('Nothing entered yet')}</span>`; }
    $('#iv-items', root).onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; const row = b.closest('.item-row'), id = row.dataset.id; st.qty[id] = Math.min(Safe.LIM.qty, Math.max(0, (st.qty[id] || 0) + Number(b.dataset.d))); $('input', row).value = st.qty[id]; sums(); };
    $('#iv-items', root).oninput = e => { if (e.target.tagName !== 'INPUT') return; st.qty[e.target.closest('.item-row').dataset.id] = Math.min(Safe.LIM.qty, Math.max(0, Math.floor(num(e.target.value)))); sums(); };
    ['#iv-xa', '#iv-xl', '#iv-disc'].forEach(s => $(s, root).addEventListener('input', sums));

    $('#iv-make', root).onclick = () => {
      const customer = Safe.text($('#iv-name', root).value, 40);
      if (!customer) { toast(tx('Please type the customer name'), 'err'); $('#iv-name', root).focus(); return; }
      const f = figures();
      if (!f.lines.length) { toast(tx('Pick at least one item'), 'err'); return; }
      const b = biz(), n = nextNo(), phone = Safe.text($('#iv-phone', root).value, 16).replace(/[^\d+ \-]/g, '');
      const inv = { no: noText(b, n), date: today(), customer, phone, ...f };
      try {
        const doc = draw(inv, b), blob = doc.blob();
        localStorage.setItem(K_NO, String(n));
        st.result = { blob, name: `invoice-${inv.no}.pdf`, preview: doc.preview(), inv, b, wa: waNumber(phone) };
        showResult();
      } catch (e) { console.error(e); toast(tx('Could not make the invoice'), 'err'); }
    };

    function showResult() {
      const r = st.result, text = tx('Invoice {no} from {name}: total {t}. Thank you!', { no: r.inv.no, name: r.b.name, t: inr(r.inv.total) });
      $('#iv-result', root).innerHTML = `<div class="msg good"><span class="tick"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><div><b>${tx('Invoice {no} is ready.', { no: esc(r.inv.no) })}</b> ${tx('Total {t}.', { t: inr(r.inv.total) })}</div></div>
        <img class="inv-prev" src="${r.preview}" alt="${tx('Invoice preview')}">
        ${Pdf.canShareFiles() ? `<button class="btn btn-big btn-green" id="iv-share">${tx('Send on WhatsApp')}</button>` : ''}
        <button class="btn btn-ghost btn-wide" id="iv-dl">${tx('Download PDF')}</button>
        ${r.wa ? `<a class="btn btn-ghost btn-wide" id="iv-chat" target="_blank" rel="noopener noreferrer" href="https://wa.me/${r.wa}?text=${encodeURIComponent(text)}">${tx('Open WhatsApp chat with the customer')}</a>` : ''}
        <p class="muted small">${tx(Pdf.canShareFiles() ? 'Tap Send on WhatsApp and choose the customer. The PDF goes along with it.' : 'On a computer: download the PDF, open the chat, then attach the PDF.')}</p>
        <button class="linklike" id="iv-new">${tx('Make another invoice')}</button>`;
      const sh = $('#iv-share', root); if (sh) sh.onclick = () => Pdf.share(r.blob, r.name, text);
      $('#iv-dl', root).onclick = () => { Pdf.save(r.blob, r.name); toast(tx('Invoice saved as PDF')); };
      $('#iv-new', root).onclick = () => { st.qty = {}; st.result = null; ['#iv-name', '#iv-phone', '#iv-xl', '#iv-xa', '#iv-disc'].forEach(s => { $(s, root).value = ''; }); $('#iv-result', root).innerHTML = ''; items(); };
      $('#iv-result', root).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    /* business details */
    function bizForm() {
      if (!opt.bizEdit) return;
      const b = biz(), F = [['name', 'Business name', 40], ['by', 'By (owner name)', 40], ['phone', 'Phone on the invoice', 20], ['address', 'Address line', 70], ['upi', 'UPI ID (optional)', 40], ['note', 'Note at the bottom', 80]];
      $('#iv-biz', root).innerHTML = F.map(([k, l, m]) => `<label class="lbl">${tx(l)}<input type="text" data-b="${k}" maxlength="${m}" value="${esc(b[k])}"></label>`).join('') + `<button class="btn btn-small" id="iv-bsave" style="margin-top:12px">${tx('Save details')}</button>`;
      $('#iv-bsave', root).onclick = () => {
        const o = {}; F.forEach(([k, , m]) => { o[k] = Safe.text($(`[data-b=${k}]`, root).value, m); });
        if (!o.name) { toast(tx('The business name cannot be empty'), 'err'); return; }
        localStorage.setItem(K_BIZ, JSON.stringify(o)); toast(tx('Saved'));
      };
    }
    items(); bizForm();
    const off = Store.on(() => { items(); });   // menu edited elsewhere: refresh items and prices
    return off;
  }

  return { render };
})();
