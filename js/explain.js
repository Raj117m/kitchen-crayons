/*
 * Explain mode, for showing the system to someone who has never seen it.
 * Tap "Explain" (top right): numbered yellow pins appear on the key parts of the screen, and a
 * plain-English note opens for each: what it is, why it is there, and what the owner gets from it.
 * Next / Back walks through the whole screen in order. On a phone the note is a sheet that slides
 * up; on a laptop it is a drawer that slides in from the right.
 * The notes live in this file (not in the screens), so the screens stay simple.
 * I(selector, title, what it is, why it is there, what the owner sees)
 */
const Explain = (() => {
  const I = (sel, t, what, why, see) => ({ sel, t, what, why, see });

  const WORKER = [
    I('#c-sales', 'Step 1: What was sold', 'Type your name, search an item or open a group, then tap + for each item sold. Pick the day and the part of the day.', 'Revenue, best sellers, busy hours and each person\'s commission all come from here. Forgot a day? Pick that earlier day; the owner sees it marked as late.', 'Dashboard: Revenue, Best sellers, When things sell.'),
    I('#c-buy', 'Step 2: Raw materials bought', 'Take a photo of the bill. The phone reads it and fills the lines. Check them, fix anything wrong, then save.', 'Raw materials are the main cost. A bill photo is proof of what was paid.', 'Dashboard: Spent and Profit. Days with spending but no bill get flagged.'),
    I('.bill-box', 'Reading a bill photo', 'The phone reads the bill by itself. The photo is not sent to any AI service.', 'It saves typing and keeps your numbers private. Staff still check the lines it filled in.', 'The bill shows next to the entry in Records.'),
    I('#c-menu', 'Menu', 'One list of dishes with name, price and picture, in groups.', 'Change a price once and it changes everywhere. Past sales keep the price they were sold at.', 'The owner can edit the same list in the Menu tab.'),
    I('#c-inv', 'Invoice', 'Pick items, type the customer name and tap Create. A PDF invoice with a Scan to pay code is made on the phone.', 'A neat invoice to send on WhatsApp in seconds, with the payment code on it. The customer name and number are not saved.', 'The owner sets the business name and details in the Invoice tab.'),
  ];

  const PAGES = {
    home: [
      I('.h-card[href="#/outlet"]', 'Swamy outlet screen', 'The cart staff\'s phone screen, locked with the outlet PIN. Two big steps: enter sales, enter what was bought.', 'Staff finish in a minute at the cart. No notebooks and no phone calls to the owner.', 'Everything entered shows on the owner app.'),
      I('.h-card[href="#/kitchen"]', 'Cloud kitchen screen', 'The same steps as the cart, plus the menu list and invoices for customers.', 'Both places are entered the same way, so the owner can compare them fairly.', 'The owner app shows each place and both together.'),
      I('#how', 'The whole system in 3 steps', 'Staff enter, it lands in one shared list, the owner sees the result.', 'Because everything goes into one list, the numbers never disagree.', 'Tap Explain on any screen for the details of that screen.'),
    ],
    outlet: WORKER,
    kitchen: WORKER,
    dashboard: [
      I('.quick', 'The quick view', 'Revenue is what was sold. Spent is raw materials bought. Profit is revenue minus spent. Below them, each place and a count of things to check.', 'The owner\'s view on the go: the important numbers, big, with no scrolling.', 'Use the buttons above to change the days or the place. Turn on Detailed view for charts and reports.'),
      I('#p-reports', 'PDF reports', 'One tap makes a weekly or monthly report as a PDF on this device.', 'Share it or keep it for records, with no spreadsheet work.', 'Totals, each place, best sellers, commission and the checks.'),
      I('#p-outlets', 'Outlet vs cloud kitchen', 'Both places side by side.', 'Shows which place earns more, and which one spends more of every rupee it sells.', 'Cost % of sales is raw materials divided by revenue.'),
      I('#p-leaks', 'Where money may be leaking', 'Automatic checks: spending with no sales, no bill photo, unusually high spend, days at a loss and late entries.', 'It points the owner to the days worth asking about, without reading every row.', 'These are checks, not proof.'),
      I('#p-trend', 'Day by day', 'Green is sales, orange is raw materials spent.', 'Slow days and sudden spending jumps stand out.', 'Hover or tap a bar for the numbers.'),
      I('#p-sellers', 'Best sellers', 'Items ranked by how many were sold.', 'Decide what to cook more of, push harder or drop.', 'Picture, count and rupees for each item.'),
      I('#p-when', 'When things sell', 'Sales split by part of the day.', 'Staff the busy hours and find the quiet ones.', 'It uses the part of the day chosen when sales were saved.'),
    ],
    commission: [
      I('#p-comm', 'Commission to pay', 'Items sold times that person\'s rate for each product.', 'Pay is worked out from the sales each person entered, so there is nothing to argue about.', 'Example: 120 Pav Bhaji at ₹6 each is ₹720.'),
      I('#p-rates', 'Commission rates', 'The owner adds, changes or removes people, and sets a rate for each product they sell.', 'Rates differ by person and by product, such as ₹6 for Pav Bhaji and ₹2 for Vada Pav. A product left empty uses the other-items rate.','A new rate counts from the next sale. Old sales keep their rate.'),
    ],
    menu: [
      I('#p-menu', 'Menu', 'The one list of dishes, in groups, with name, price and picture. A search box finds any item.', 'It is the single source of truth: change it here and the staff screens update at once.', 'Edit menu opens everything for changes; Done saves it. + Separate menu gives one place its own list. Export PDF makes "Menu by Kitchen Crayons", ready to send, always from the latest saved menu.'),
    ],
    invoice: [
      I('#p-inv', 'Invoice', 'Pick items, add a delivery charge or discount, type the customer name and tap Create.', 'A PDF invoice with the business name, ready to send on WhatsApp.', 'Business name and details are set in the box at the bottom.'),
    ],
    records: [
      I('#p-rec', 'Records', 'Every sale and raw material purchase: day, item, quantity and total. Type an item in the search box to see just that item.', 'The owner can remove a wrong entry. Staff can only add.', 'Late entries are tagged.'),
    ],
    lock: [
      I('.lock-card', 'PIN', 'Each place and the owner dashboard ask for their own PIN before opening.', 'Staff of one place only see their place. Only the owner sees everything.', 'The demo PIN is 1234. The owner changes PINs at the bottom of the dashboard.'),
    ],
  };

  let on = false, items = [], idx = 0, obs = null, timer = 0;
  const $card = () => document.getElementById('why-card');

  function pageKey() {
    if (document.querySelector('.lock-card')) return 'lock';
    const p = location.hash.replace(/^#\/?/, '').split('/');
    if (!p[0]) return 'home';
    if (p[0] === 'admin') { const t = p[1] || 'dashboard'; return PAGES[t] ? t : 'dashboard'; }
    return PAGES[p[0]] ? p[0] : 'home';
  }

  /* put a numbered pin on every note whose element is on screen right now */
  function pins() {
    const app = document.getElementById('app'); if (!app) return;
    const list = (PAGES[pageKey()] || []).map(n => ({ n, el: app.querySelector(n.sel) })).filter(x => x.el);
    items = list;
    list.forEach((x, i) => {
      x.el.classList.add('has-why');
      let pin = x.el.querySelector(':scope > .why-pin');
      if (!pin) { pin = document.createElement('button'); pin.type = 'button'; pin.className = 'why-pin'; x.el.appendChild(pin); }
      if (pin.dataset.i !== String(i)) { pin.dataset.i = i; pin.textContent = i + 1; pin.setAttribute('aria-label', tx('Explain this: {t}', { t: tx(x.n.t) })); }
    });
  }

  function render() {
    const c = $card(); if (!c) return;
    const x = items[idx]; if (!x) { close(); return; }
    const last = idx === items.length - 1;
    c.innerHTML = `<div class="wc-top"><span class="wc-n">${idx + 1} / ${items.length}</span><button class="x wc-x" data-a="close">${tx('Close')}</button></div>
      <h3>${esc(tx(x.n.t))}</h3>
      <div class="wc-row what"><b>${tx('What it is')}</b><span>${esc(tx(x.n.what))}</span></div>
      <div class="wc-row why"><b>${tx('Why')}</b><span>${esc(tx(x.n.why))}</span></div>
      <div class="wc-row see"><b>${tx('Owner gets')}</b><span>${esc(tx(x.n.see))}</span></div>
      <div class="wc-nav"><button class="btn btn-ghost" data-a="prev"${idx === 0 ? ' disabled style="opacity:.4"' : ''}>${tx('‹ Back')}</button><button class="btn" data-a="next">${last ? tx('Done') : tx('Next ›')}</button></div>`;
  }

  function show(i) {
    if (!on || !items.length) return;
    idx = Math.max(0, Math.min(items.length - 1, i));
    document.querySelectorAll('.why-on').forEach(e => e.classList.remove('why-on'));
    const el = items[idx].el; el.classList.add('why-on');
    render();
    const c = $card(); c.classList.add('open'); document.documentElement.classList.add('card-open');
    const wide = matchMedia('(min-width:900px)').matches;
    setTimeout(() => el.scrollIntoView({ block: wide ? 'center' : 'start', behavior: 'smooth' }), 60);
  }
  function close() {
    document.querySelectorAll('.why-on').forEach(e => e.classList.remove('why-on'));
    const c = $card(); if (c) c.classList.remove('open');
    document.documentElement.classList.remove('card-open');
  }

  function setOn(v) {
    on = v; document.documentElement.classList.toggle('explain', on);
    const b = document.getElementById('why-btn'); if (b) b.setAttribute('aria-pressed', on);
    if (on) { pins(); show(0); } else close();
  }

  /* called after every screen is drawn */
  function refresh() {
    const b = document.getElementById('why-btn'); if (b) b.querySelector('b').textContent = tx('Explain');
    close(); pins();
    if (on) setTimeout(() => show(0), 700);   // after the entrance animation settles
  }

  function init() {
    const card = document.createElement('aside'); card.id = 'why-card'; card.className = 'why-card'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-live', 'polite');
    document.body.appendChild(card);
    card.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; if (a === 'close') close(); else if (a === 'prev') show(idx - 1); else if (a === 'next') { if (idx >= items.length - 1) close(); else show(idx + 1); } };
    document.getElementById('app').addEventListener('click', e => { const p = e.target.closest('.why-pin'); if (p) { e.preventDefault(); e.stopPropagation(); show(+p.dataset.i); } }, true);
    const btn = document.getElementById('why-btn'); if (btn) btn.onclick = () => setOn(!on);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    /* screens redraw themselves (filters, saves): keep the pins on the new elements */
    obs = new MutationObserver(() => { if (timer) return; timer = setTimeout(() => { timer = 0; pins(); }, 120); });
    obs.observe(document.getElementById('app'), { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  return { refresh };
})();
