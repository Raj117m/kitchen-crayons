/*
 * Invoice maker. Pick the items, type the customer's name, tap Create: a PDF invoice is made
 * on this device, ready to send to the customer on WhatsApp.
 *  - Items and prices come from the one menu (so a menu change shows here at once).
 *  - Business name and details are set by the owner (kept in this browser only).
 *  - Every invoice made is also saved (customer, items, amounts) in the shared data and listed under "Saved invoices", so the owner can open, download or re-send it.
 *  - Invoice numbers go up one by one across all phones (the next number is taken from the saved invoices).
 */
const InvoiceUI = (() => {
  const K_BIZ = 'kod.biz', K_NO = 'kod.inv';
  const DEFAULT_BIZ = { name: 'Kitchen Crayons', by: 'Roshni Dani', phone: '+91 98334 40769', address: 'Rustomjee Urbania, Thane (W)', upi: 'swapnilhuf123@fbl', payee: 'Roshni Dani', note: 'Thank you for ordering!' };
  const biz = () => {
    let o = {}; try { o = JSON.parse(localStorage.getItem(K_BIZ)) || {}; } catch (e) { o = {}; }
    const out = {}; Object.keys(DEFAULT_BIZ).forEach(k => { out[k] = typeof o[k] === 'string' ? Safe.text(o[k], 80) : DEFAULT_BIZ[k]; });
    if (!out.name) out.name = DEFAULT_BIZ.name;
    if (!out.upi) out.upi = DEFAULT_BIZ.upi;                 // the payment QR is always on the invoice
    if (!out.payee) out.payee = DEFAULT_BIZ.payee;
    return out;
  };
  const nextNo = () => Math.max(parseInt(localStorage.getItem(K_NO), 10) || 0, ...(Store.d.invoices || []).map(r => parseInt(String(r.no).split('-').pop(), 10) || 0)) + 1;
  const prefix = b => (b.name.match(/\b\w/g) || ['I']).join('').toUpperCase().slice(0, 4);
  const noText = (b, n) => `${prefix(b)}-${String(n).padStart(4, '0')}`;
  const waNumber = p => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 10) d = '91' + d; return d.length >= 11 && d.length <= 15 ? d : ''; };

  /* The payment link every UPI app understands. The amount is filled in, so the customer only confirms. */
  const upiLink = (b, inv) => `upi://pay?pa=${encodeURIComponent(b.upi)}&pn=${encodeURIComponent(b.payee || b.by || b.name)}&am=${Number(inv.total).toFixed(2)}&cu=INR&tn=${encodeURIComponent('Invoice ' + inv.no)}`;
  /* The standard message that opens in WhatsApp with the invoice. */
  const message = (b, inv) => tx('Thank you for choosing {name}! Here is your bill of {t} (invoice {no}); you can pay by scanning the QR code on the attached invoice with any UPI app.', { name: b.name, no: inv.no, t: inr(inv.total) });
  /* The WhatsApp button always opens with the message already typed: the customer's chat when the number is good, else WhatsApp's own contact picker. */
  const waLink = (b, inv) => `https://wa.me/${waNumber(inv.phone)}?text=${encodeURIComponent(message(b, inv))}`;

  /* A decorated "Scan to pay" card: tinted panel, blue header band, the QR on white with corner marks, the UPI ID under it. */
  function payCard(doc, b, inv, x, y, w) {
    const C = Pdf.C, c = doc.x, qr = qrcode(0, 'M'); qr.addData(upiLink(b, inv)); qr.make();
    const n = qr.getModuleCount(), box = w - 56, cell = box / n, h = 66 + box + 76;
    doc.rect(x, y, w, h, '#F4F7FC', 18, '#C9D5EA');
    c.save(); c.beginPath(); c.moveTo(x + 18, y); c.arcTo(x + w, y, x + w, y + 60, 18); c.lineTo(x + w, y + 54); c.lineTo(x, y + 54); c.arcTo(x, y, x + w, y, 18); c.closePath(); c.fillStyle = C.saffron; c.fill(); c.restore();
    doc.text(tx('Scan to pay'), x + w / 2, y + 26, { size: 18, weight: 800, color: '#fff', align: 'center' });
    doc.text(tx('Any UPI app: GPay, PhonePe, Paytm, BHIM'), x + w / 2, y + 44, { size: 10.5, color: '#DCE6FA', align: 'center', max: w - 20 });
    const qx = x + 28, qy = y + 72;
    doc.rect(qx - 12, qy - 12, box + 24, box + 24, '#fff', 12, '#D9E0EC');
    c.fillStyle = C.ink;
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) c.fillRect(qx + k * cell, qy + r * cell, Math.ceil(cell) , Math.ceil(cell));
    c.strokeStyle = C.saffron; c.lineWidth = 3; c.lineCap = 'round';
    [[qx - 12, qy - 12, 1, 1], [qx + box + 12, qy - 12, -1, 1], [qx - 12, qy + box + 12, 1, -1], [qx + box + 12, qy + box + 12, -1, -1]].forEach(([cx, cy, dx, dy]) => { c.beginPath(); c.moveTo(cx + dx * 22, cy); c.lineTo(cx, cy); c.lineTo(cx, cy + dy * 22); c.stroke(); });
    const ty = qy + box + 34;
    doc.text(inr(inv.total), x + w / 2, ty, { size: 17, weight: 800, align: 'center' });
    doc.text(b.upi, x + w / 2, ty + 20, { size: 11.5, color: C.muted, align: 'center', max: w - 16 });
    doc.text(b.payee || b.by || b.name, x + w / 2, ty + 36, { size: 11.5, weight: 700, align: 'center', max: w - 16 });
    return h;
  }

  /* Item pictures for the invoice: loaded first so the PDF can be drawn in one go. A picture that fails to load is simply left out. */
  const pics = lines => Promise.all(lines.map(l => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = l.src; }))).then(a => lines.map((l, i) => ({ ...l, im: a[i] })));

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
      inv.lines.map(l => [l.name, String(l.qty), inr(l.price), inr(l.qty * l.price)]), { rh: 46, size: 13.5, imgs: inv.lines.map(l => l.im) });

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

    {
      const w = 230; doc.ensure(w + 160);
      const h = payCard(doc, b, inv, M + IN - w, doc.y, w);
      const y0 = doc.y; doc.text(tx('Pay by UPI'), M, y0 + 22, { size: 14, weight: 700 });
      doc.text(tx('Open any UPI app, scan the code and confirm the amount.'), M, y0 + 44, { size: 12, color: C.muted, max: IN - w - 30 });
      if (b.note) doc.text(b.note, M, y0 + 78, { size: 13, color: C.muted, max: IN - w - 30 });
      doc.y = y0 + h + 10;
    }
    return doc;
  }

  function render(root, opt = {}) {
    const st = { qty: {}, result: null };
    root.innerHTML = `
      <div class="inv">
        <div class="seg inv-tabs" role="group" aria-label="${tx('Invoices')}"><button class="on" data-ivt="new">${tx('New invoice')}</button><button data-ivt="saved">${tx('Saved invoices')} <span id="iv-cnt"></span></button></div>
        <div id="iv-pane-new">
        <div class="lbl">${tx('Customer name')}</div>
        <input id="iv-name" type="text" maxlength="40" autocomplete="off" placeholder="${tx('Who is this invoice for?')}">
        <div class="lbl">${tx('Customer WhatsApp number (optional)')}</div>
        <input id="iv-phone" type="text" inputmode="tel" maxlength="16" autocomplete="off" placeholder="${tx('Used to open the WhatsApp chat')}">
        <div class="lbl">${tx('What did they order?')}</div>
        <div class="mm-search"><input type="search" id="iv-q" placeholder="${tx('Search an item (e.g. paneer)')}" autocomplete="off"></div>
        <div id="iv-sel"></div>
        <div id="iv-items" class="pick-scroll"></div>
        <details class="more inv-extra"><summary>${tx('Extra charge or discount (optional)')}</summary>
        <div class="two-in"><div><div class="lbl">${tx('Extra charge (e.g. delivery)')}</div>
          <input id="iv-xl" type="text" maxlength="30" placeholder="${tx('Delivery')}"><input id="iv-xa" type="number" inputmode="decimal" min="0" max="${Safe.LIM.amount}" step="any" placeholder="₹" style="margin-top:8px"></div>
          <div><div class="lbl">${tx('Discount')}</div><input id="iv-disc" type="number" inputmode="decimal" min="0" max="${Safe.LIM.amount}" step="any" placeholder="₹"></div></div>
        </details>
        <div class="total-row" id="iv-total"></div>
        <button class="btn btn-big" id="iv-make">${tx('Create invoice PDF')}</button>
        <div id="iv-result"></div>
        ${opt.bizEdit ? `<details class="more"><summary>${tx('Business details on the invoice')}</summary><div id="iv-biz"></div></details>` : ''}
        </div>
        <div id="iv-pane-saved" hidden></div>
      </div>`;

    const open = { set: new Set(), q: '' };
    const menu = () => Store.d.menu.filter(m => m.active);
    const row = m => `<div class="item-row" data-id="${m.id}"><img src="${MenuArt.src(m)}" alt="" loading="lazy" decoding="async">
        <div class="ir-name">${esc(txn(m.name))}<small>${tx('{p} each', { p: inr(m.price) })}</small></div>
        <div class="stepper"><button data-d="-1" aria-label="${tx('One less {name}', { name: esc(txn(m.name)) })}">−</button>
        <input type="number" inputmode="numeric" min="0" max="${Safe.LIM.qty}" value="${st.qty[m.id] || 0}" aria-label="${tx('{name} sold', { name: esc(txn(m.name)) })}"><button data-d="1" aria-label="${tx('One more {name}', { name: esc(txn(m.name)) })}">+</button></div></div>`;
    function items() {
      const all = Store.itemsFor('kitchen');
      if (!all.length) $('#iv-items', root).innerHTML = `<p class="muted">${tx('No items on the menu yet.')}</p>`;
      else MenuUI.cats($('#iv-items', root), MenuUI.groupItems(all, open.q), g => g.items.map(row).join(''), open);
      sums();
    }
    let qt = 0;
    $('#iv-q', root).oninput = e => { clearTimeout(qt); qt = setTimeout(() => { open.q = e.target.value.trim(); items(); }, 160); };
    $('#iv-sel', root).onclick = e => { const b = e.target.closest('[data-un]'); if (!b) return; delete st.qty[b.dataset.un]; const inp = $(`.item-row[data-id="${b.dataset.un}"] input`, root); if (inp) inp.value = 0; sums(); };
    function figures() {
      const lines = menu().filter(m => (st.qty[m.id] || 0) > 0).map(m => ({ name: txn(m.name), qty: st.qty[m.id], price: m.price, src: MenuArt.src(m) }));
      const sub = lines.reduce((a, l) => a + l.qty * l.price, 0);
      const xa = Safe.amount($('#iv-xa', root).value || 0, Safe.LIM.amount), da = Safe.amount($('#iv-disc', root).value || 0, Safe.LIM.amount);
      const extra = typeof xa === 'number' ? xa : 0, discount = Math.min(typeof da === 'number' ? da : 0, sub + extra);
      return { lines, sub, extra: { label: Safe.text($('#iv-xl', root).value, 30), amount: extra }, discount, total: sub + extra - discount };
    }
    function sums() { const f = figures();
      $('#iv-sel', root).innerHTML = f.lines.length ? `<div class="sel-box"><b>${tx('Added')}</b>${menu().filter(m => (st.qty[m.id] || 0) > 0).map(m => `<button class="chip on" data-un="${m.id}" aria-label="${tx('Remove {name}', { name: esc(txn(m.name)) })}">${esc(txn(m.name))} ×${st.qty[m.id]} ✕</button>`).join('')}</div>` : '';
      $('#iv-total', root).innerHTML = f.lines.length ? `<span>${txp(f.lines.reduce((a, l) => a + l.qty, 0), '{n} item', '{n} items')}</span><b>${inr(f.total)}</b>` : `<span class="muted">${tx('Nothing entered yet')}</span>`; }
    $('#iv-items', root).onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; const row = b.closest('.item-row'), id = row.dataset.id; st.qty[id] = Math.min(Safe.LIM.qty, Math.max(0, (st.qty[id] || 0) + Number(b.dataset.d))); $('input', row).value = st.qty[id]; sums(); };
    $('#iv-items', root).oninput = e => { if (e.target.tagName !== 'INPUT') return; st.qty[e.target.closest('.item-row').dataset.id] = Math.min(Safe.LIM.qty, Math.max(0, Math.floor(num(e.target.value)))); sums(); };
    ['#iv-xa', '#iv-xl', '#iv-disc'].forEach(s => $(s, root).addEventListener('input', sums));

    $('#iv-make', root).onclick = async () => {
      const customer = Safe.text($('#iv-name', root).value, 40);
      if (!customer) { toast(tx('Please type the customer name'), 'err'); $('#iv-name', root).focus(); return; }
      const f = figures();
      if (!f.lines.length) { toast(tx('Pick at least one item'), 'err'); return; }
      const b = biz(), n = nextNo(), phone = Safe.text($('#iv-phone', root).value, 16).replace(/[^\d+ \-]/g, '');
      const inv = { no: noText(b, n), date: today(), customer, phone, ...f, lines: await pics(f.lines) };
      try {
        const doc = draw(inv, b), blob = doc.blob();
        localStorage.setItem(K_NO, String(n));
        Store.add('invoices', { outlet: 'kitchen', no: inv.no, date: inv.date, customer, phone, sub: f.sub, extra: f.extra, discount: f.discount, total: f.total, lines: f.lines.map(l => ({ name: l.name, qty: l.qty, price: l.price })), ts: Date.now(), by: '' }, 'invoice');
        st.result = { blob, name: `invoice-${inv.no}.pdf`, preview: doc.preview(), inv, b, wa: waNumber(phone) };
        showResult();
      } catch (e) { console.error(e); toast(tx('Could not make the invoice'), 'err'); }
    };

    function showResult() {
      const r = st.result, text = message(r.b, r.inv);
      $('#iv-result', root).innerHTML = `<div class="msg good"><span class="tick"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><div><b>${tx('Invoice {no} is ready.', { no: esc(r.inv.no) })}</b> ${tx('Total {t}.', { t: inr(r.inv.total) })}</div></div>
        <img class="inv-prev" src="${r.preview}" alt="${tx('Invoice preview')}">
        ${Pdf.canShareFiles() ? `<button class="btn btn-big btn-green" id="iv-share">${tx('Send on WhatsApp')}</button>` : ''}
        <button class="btn btn-ghost btn-wide" id="iv-dl">${tx('Download PDF')}</button>
        <a class="btn ${Pdf.canShareFiles() ? 'btn-ghost btn-wide' : 'btn-big btn-green'}" id="iv-chat" target="_blank" rel="noopener noreferrer" href="${waLink(r.b, r.inv)}">${tx(r.wa ? 'Open WhatsApp chat with the customer' : 'Open WhatsApp with the message ready')}</a>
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
      const b = biz(), F = [['name', 'Business name', 40], ['by', 'By (owner name)', 40], ['phone', 'Phone on the invoice', 20], ['address', 'Address line', 70], ['upi', 'UPI ID for the payment code', 40], ['payee', 'Name shown on the payment code', 40], ['note', 'Note at the bottom', 80]];
      $('#iv-biz', root).innerHTML = F.map(([k, l, m]) => `<label class="lbl">${tx(l)}<input type="text" data-b="${k}" maxlength="${m}" value="${esc(b[k])}"></label>`).join('') + `<button class="btn btn-small" id="iv-bsave" style="margin-top:12px">${tx('Save details')}</button>`;
      $('#iv-bsave', root).onclick = () => {
        const o = {}; F.forEach(([k, , m]) => { o[k] = Safe.text($(`[data-b=${k}]`, root).value, m); });
        if (!o.name) { toast(tx('The business name cannot be empty'), 'err'); return; }
        localStorage.setItem(K_BIZ, JSON.stringify(o)); toast(tx('Saved'));
      };
    }
    /* ---- saved invoices: every invoice made is kept; open one to see it, get the PDF again or send it ---- */
    const sv = { q: '', limit: 20, open: null };
    const paneNew = $('#iv-pane-new', root), paneSaved = $('#iv-pane-saved', root);
    const saved = () => (Store.d.invoices || []).slice().sort((a, b) => (b.ts || 0) - (a.ts || 0) || String(b.no).localeCompare(String(a.no)));
    const pdfOf = r => draw({ ...r, lines: r.lines.map(l => ({ ...l, im: null })) }, biz());
    function drawSaved() {
      const all = saved(), q = sv.q.toLowerCase(), list = q ? all.filter(r => (r.customer + ' ' + r.no).toLowerCase().includes(q)) : all;
      $('#iv-cnt', root).textContent = all.length ? '(' + all.length + ')' : '';
      if (paneSaved.hidden) return;
      const sum = list.reduce((a, r) => a + r.total, 0), shown = list.slice(0, sv.limit);
      paneSaved.innerHTML = all.length ? `<div class="sv-sum"><div><small>${tx('Invoices')}</small><b>${list.length}</b></div><div><small>${tx('Total billed')}</small><b>${inr(sum)}</b></div></div>
        <div class="mm-search"><input type="search" id="sv-q" placeholder="${tx('Search by customer or number')}" value="${esc(sv.q)}" autocomplete="off"></div>
        <div class="sv-list">${shown.map(r => `<details class="sv" data-id="${r.id}"${sv.open === r.id ? ' open' : ''}><summary><span class="sv-no">${esc(r.no)}</span><span class="sv-who"><b>${esc(r.customer)}</b><small>${fmtDay(r.date)}${r.phone ? ' · ' + esc(r.phone) : ''}</small></span><b class="sv-t">${inr(r.total)}</b></summary>
          <div class="sv-body">${r.lines.map(l => `<div class="sv-ln"><span>${esc(l.name)}</span><span>${l.qty} × ${inr(l.price)}</span><b>${inr(l.qty * l.price)}</b></div>`).join('')}
            ${r.extra && r.extra.amount ? `<div class="sv-ln"><span>${esc(r.extra.label || tx('Extra charge'))}</span><span></span><b>${inr(r.extra.amount)}</b></div>` : ''}
            ${r.discount ? `<div class="sv-ln"><span>${tx('Discount')}</span><span></span><b>-${inr(r.discount)}</b></div>` : ''}
            <div class="sv-ln sv-tot"><span>${tx('Total')}</span><span></span><b>${inr(r.total)}</b></div>
            <div class="sv-act"><button class="btn btn-small" data-sv="pdf">${tx('Download PDF')}</button>${Pdf.canShareFiles() ? `<button class="btn btn-small btn-green" data-sv="share">${tx('Send on WhatsApp')}</button>` : ''}<a class="btn btn-small btn-ghost" target="_blank" rel="noopener noreferrer" href="${waLink(biz(), r)}">${tx('WhatsApp chat')}</a>${APP_MODE === 'owner' ? `<button class="linklike danger" data-sv="del">${tx('Remove')}</button>` : ''}</div></div></details>`).join('')}</div>
        ${list.length > sv.limit ? `<button class="btn btn-ghost btn-wide" data-sv="more">${tx('Show more ({n} left)', { n: list.length - sv.limit })}</button>` : ''}`
        : `<p class="muted">${tx('No invoices yet. Each invoice you make is saved here.')}</p>`;
      const qi = $('#sv-q', paneSaved);
      if (qi) qi.oninput = () => { sv.q = qi.value.trim(); sv.limit = 20; const pos = qi.selectionStart; drawSaved(); const n = $('#sv-q', paneSaved); n.focus(); n.setSelectionRange(pos, pos); };
    }
    paneSaved.onclick = e => {
      const b = e.target.closest('[data-sv]'); if (!b) return;
      const a = b.dataset.sv, host = b.closest('.sv'), id = host && host.dataset.id, r = id && saved().find(x => x.id === id);
      if (a === 'more') { sv.limit += 40; drawSaved(); return; }
      if (!r) return;
      sv.open = id;
      const nm = `invoice-${r.no}.pdf`;
      try {
        if (a === 'pdf') Pdf.save(pdfOf(r).blob(), nm);
        else if (a === 'share') Pdf.share(pdfOf(r).blob(), nm, message(biz(), r));
        else if (a === 'del' && confirm(tx('Remove this invoice from the list? This cannot be undone.'))) { Store.remove('invoices', id, 'admin'); sv.open = null; drawSaved(); }
      } catch (err) { console.error(err); toast(tx('Could not make the invoice'), 'err'); }
    };
    $('.inv-tabs', root).onclick = e => {
      const b = e.target.closest('[data-ivt]'); if (!b) return;
      $$('.inv-tabs button', root).forEach(x => x.classList.toggle('on', x === b));
      const sav = b.dataset.ivt === 'saved'; paneNew.hidden = sav; paneSaved.hidden = !sav; drawSaved();
    };
    items(); bizForm(); drawSaved();
    const off = Store.on(src => { if (src !== 'invoice' || !paneNew.hidden) items(); drawSaved(); });   // menu edited elsewhere: refresh items and prices; a new invoice: refresh the saved list
    return off;
  }

  return { render };
})();
