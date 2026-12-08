/*
 * Weekly and monthly report as a PDF, made on this device with one tap.
 * It covers both places together (and each one), using the same numbers as the dashboard:
 *   Revenue = qty x price, Expenses = raw materials bought, Profit = Revenue - Expenses,
 *   Commission = items sold x each person's rate (js/commission.js).
 * Week = the last 7 days, month = the last 30 days, both ending today.
 */
const Report = (() => {
  const C = Pdf.C;

  function make(days, findLeaks) {
    const t = today(), from = addDays(t, -(days - 1)), d = Store.d;
    const inR = r => r.date >= from && r.date <= t;
    const S = { from, to: t, sales: d.sales.filter(inR), buys: d.purchases.filter(inR), att: d.attendance.filter(inR) };
    const rev = rows => rows.reduce((a, r) => a + r.qty * r.price, 0), exp = rows => rows.reduce((a, r) => a + r.amount, 0);
    const R = rev(S.sales), E = exp(S.buys), P = R - E, comm = Commission.total(S.sales);
    const units = S.sales.reduce((a, r) => a + r.qty, 0);

    const doc = new Pdf.Doc(), M = doc.M, IN = doc.inner;
    doc.footer = tx('Kitchen Crayons (demo)');

    /* ----- header ----- */
    doc.rect(0, 0, doc.W, 10, C.saffron);
    doc.text(days === 7 ? tx('Weekly report') : tx('Monthly report'), M, doc.y + 30, { size: 28, weight: 800 });
    doc.text(`${fmtDay(from)}  –  ${fmtDay(t)}  ·  ${days === 7 ? tx('Last 7 days') : tx('Last 30 days')}`, M, doc.y + 54, { size: 13, color: C.muted });
    doc.text(`${tx('Swami outlet')} + ${tx('Cloud kitchen')}`, M + IN, doc.y + 54, { size: 13, color: C.muted, align: 'right' });
    doc.y += 74;

    /* ----- four numbers ----- */
    const kp = [
      [tx('Revenue'), inr(R), tx('{n} items sold', { n: units }), C.ink],
      [tx('Expenses (raw materials)'), inr(E), R ? tx('{p}% of revenue', { p: (E / R * 100).toFixed(0) }) : '–', C.ink],
      [tx(P >= 0 ? 'Profit' : 'Loss'), inr(P), R ? tx('{p}% margin', { p: (P / R * 100).toFixed(1) }) : '–', P >= 0 ? C.green : C.red],
      [tx('Commission to pay'), inr(comm), tx('Profit after commission: {a}', { a: inr(P - comm) }), C.ink],
    ];
    const gap = 10, bw = (IN - gap * 3) / 4;
    kp.forEach(([l, v, s, col], i) => {
      const x = M + i * (bw + gap);
      doc.rect(x, doc.y, bw, 84, C.tint, 12);
      doc.text(l, x + 12, doc.y + 22, { size: 10.5, weight: 700, color: C.muted, max: bw - 20 });
      doc.text(v, x + 12, doc.y + 52, { size: 22, weight: 800, color: col, max: bw - 20 });
      doc.text(s, x + 12, doc.y + 71, { size: 10, color: C.muted, max: bw - 20 });
    });
    doc.y += 94;

    /* ----- each place ----- */
    doc.heading(tx('Outlet vs cloud kitchen'));
    const per = Store.OUTLETS.map(o => {
      const sa = S.sales.filter(r => r.outlet === o.id), bu = S.buys.filter(r => r.outlet === o.id), r = rev(sa), e = exp(bu);
      return [tx(o.short), inr(r), inr(e), inr(r - e), inr(Commission.total(sa))];
    });
    doc.table([{ h: tx('Where'), w: 2.2 }, { h: tx('Revenue'), w: 1.6, a: 'r' }, { h: tx('Expenses'), w: 1.6, a: 'r' }, { h: tx('Profit / loss'), w: 1.6, a: 'r' }, { h: tx('Commission'), w: 1.6, a: 'r' }],
      [...per, [tx('Combined'), inr(R), inr(E), inr(P), inr(comm)]], { sum: true });

    /* ----- day by day ----- */
    const dayList = []; for (let x = from; x <= t; x = addDays(x, 1)) dayList.push(x);
    const by = {}; dayList.forEach(x => by[x] = { rev: 0, exp: 0 });
    S.sales.forEach(r => by[r.date].rev += r.qty * r.price); S.buys.forEach(r => by[r.date].exp += r.amount);
    doc.heading(tx('Sales vs spend, day by day'));
    doc.ensure(190);
    const cx = M + 40, cw = IN - 40, ch = 130, top = doc.y + 6, max = Math.max(1, ...dayList.map(x => Math.max(by[x].rev, by[x].exp)));
    for (let i = 0; i <= 4; i++) {
      const y = top + ch - ch * i / 4; doc.rect(cx, y, cw, 1, '#F1E8DC');
      const v = max * i / 4; doc.text(v >= 1000 ? Math.round(v / 1000) + 'k' : Math.round(v), cx - 6, y + 4, { size: 9.5, color: C.muted, align: 'right' });
    }
    const gw = cw / dayList.length, bwid = Math.max(2, Math.min(14, gw * 0.36));
    dayList.forEach((x, i) => {
      const mid = cx + gw * i + gw / 2, r = by[x], hr = r.rev / max * ch, he = r.exp / max * ch;
      doc.rect(mid - bwid - 1, top + ch - hr, bwid, hr, C.green, 2); doc.rect(mid + 1, top + ch - he, bwid, he, C.saffron, 2);
      if (dayList.length <= 10 || i % Math.ceil(dayList.length / 8) === 0) doc.text(shortDay(x), mid, top + ch + 16, { size: 9.5, color: C.muted, align: 'center' });
    });
    doc.y = top + ch + 30;
    doc.rect(M, doc.y + 2, 10, 10, C.green, 2); doc.text(tx('Sales'), M + 16, doc.y + 11, { size: 11, color: C.muted });
    doc.rect(M + 80, doc.y + 2, 10, 10, C.saffron, 2); doc.text(tx('Raw materials spent'), M + 96, doc.y + 11, { size: 11, color: C.muted });
    doc.y += 24;

    /* ----- best sellers + time of day ----- */
    const items = {}; S.sales.forEach(r => { const i = items[r.itemName] = items[r.itemName] || { q: 0, a: 0 }; i.q += r.qty; i.a += r.qty * r.price; });
    const top6 = Object.entries(items).sort((a, b) => b[1].q - a[1].q).slice(0, 6);
    doc.heading(tx('Best sellers'));
    if (top6.length) doc.bars(top6.map(([n, i]) => ({ l: txn(n), v: i.q, t: `${tx('{n} sold', { n: i.q })} · ${inr(i.a)}` })), { vw: 150 });
    else doc.para(tx('No sales in this period.'), { size: 13, color: C.muted });

    const slotQ = {}; SLOTS.forEach(s => slotQ[s.id] = 0); S.sales.forEach(r => slotQ[r.slot] += r.qty);
    doc.heading(tx('When things sell'));
    if (units) doc.bars(SLOTS.map(s => ({ l: `${s.label} (${s.hint})`, v: slotQ[s.id], t: tx('{n} sold', { n: slotQ[s.id] }) })), { lw: 190, color: '#3D8FD6' });
    else doc.para(tx('No sales in this period.'), { size: 13, color: C.muted });

    /* ----- commission ----- */
    doc.ensure(170); doc.heading(tx('Commission to pay'));
    doc.para(tx('Items sold × rate for that item, for each person.'), { size: 11.5, color: C.muted });
    const cr = Commission.calc(S.sales);
    const crRows = [];
    cr.forEach(x => x.lines.forEach((l, i) => crRows.push([i ? '' : x.name, i ? '' : tx(Store.outlet(x.outlet).short), txn(l.itemName), String(l.qty), Commission.rt(l.rate), inr(l.pay)])));
    doc.table([{ h: tx('Name'), w: 1.6 }, { h: tx('Where'), w: 1.5 }, { h: tx('Item'), w: 1.9 }, { h: tx('Items sold'), w: 1.1, a: 'r' }, { h: tx('Rate'), w: 1.1, a: 'r' }, { h: tx('To pay'), w: 1.4, a: 'r' }],
      cr.length ? [...crRows, [tx('Total'), '', '', String(cr.reduce((a, x) => a + x.items, 0)), '', inr(comm)]] : [[tx('No sales in this period.'), '', '', '', '', '']], { sum: cr.length > 0 });

    /* ----- worth a second look ----- */
    const leaks = findLeaks(S);
    doc.ensure(150); doc.heading(tx('Where money may be leaking'));
    if (leaks.length) {
      leaks.slice(0, 7).forEach(l => {
        doc.ensure(28);
        const col = l.sev === 'high' ? C.red : l.sev === 'med' ? '#B8741A' : C.muted;
        doc.rect(M, doc.y + 4, 46, 18, col, 9);
        doc.text(tx({ high: 'Check', med: 'Ask', low: 'Note' }[l.sev]), M + 23, doc.y + 17, { size: 10, weight: 700, color: '#fff', align: 'center' });
        doc.text(l.title, M + 56, doc.y + 17, { size: 12.5, max: IN - 56 - (l.amount ? 90 : 0) });
        if (l.amount) doc.text(inr(l.amount), M + IN, doc.y + 17, { size: 12.5, weight: 700, align: 'right' });
        doc.y += 28;
      });
      doc.para(tx('These are checks, not proof. They point to days worth asking about.'), { size: 11, color: C.muted });
    } else doc.para(tx('Nothing unusual in this period.'), { size: 13, color: C.muted });

    doc.y += 8;
    doc.para(`${tx('Made on')} ${fmtDay(t)} · ${tx('Demo data')}`, { size: 10.5, color: C.muted });
    return { blob: doc.blob(), name: `${days === 7 ? 'weekly' : 'monthly'}-report-${t}.pdf` };
  }

  /* Make the PDF and hand it over: it downloads straight away. */
  function download(days, findLeaks) {
    try {
      const r = make(days, findLeaks);
      Pdf.save(r.blob, r.name); toast(tx('Report saved as PDF'));
    } catch (e) { console.error(e); toast(tx('Could not make the report'), 'err'); }
  }

  return { make, download };
})();
