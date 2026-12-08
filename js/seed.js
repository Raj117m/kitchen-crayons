/*
 * Sample data for the demo. All names, items and numbers are invented.
 * Generated fresh (relative to today) the first time the app opens in a browser,
 * and again if you press "Reset demo data" in Admin. Nothing here is a real client record.
 *
 * Built-in stories the dashboard should catch:
 *  - Swami: 3 days with very high raw-material spend and no bill photo
 *  - Swami: one day with punch-in + purchases but no sales entered
 *  - Cloud kitchen: one day with sales but nobody punched in
 *  - A few entries saved 1-2 days late
 */
const Seed = {
  /* Commission per item sold, in rupees. The owner can change these in the dashboard (Commission tab). */
  staff() {
    /* [outlet, name, rate for other items, {product id: rate for that product}] */
    return [['swami', 'Ravi', 4, { m1: 6, m3: 2 }], ['swami', 'Sunita', 2, {}], ['kitchen', 'Imran', 4, { m5: 6 }], ['kitchen', 'Pooja', 2, { m4: 5 }]]
      .map(([outlet, name, rate, rates]) => ({ id: uid(), outlet, name, rate, rates }));
  },
  menu() {
    return [
      { id: 'm1', name: 'Pav Bhaji', price: 120, img: null, active: true, demo: true, outlet: true },
      { id: 'm2', name: 'Sandwich', price: 80, img: null, active: true, demo: true, outlet: true },
      { id: 'm3', name: 'Vada Pav', price: 30, img: null, active: true, demo: true, outlet: true },
      { id: 'm4', name: 'Masala Dosa', price: 90, img: null, active: true, demo: true, outlet: false },
      { id: 'm5', name: 'Paneer Roll', price: 110, img: null, active: true, demo: true, outlet: false },
      { id: 'm6', name: 'Cold Coffee', price: 70, img: null, active: true, demo: true, outlet: false },
      { id: 'm7', name: 'Masala Chai', price: 20, img: null, active: true, demo: true, outlet: false },
    ];
  },
  make() {
    let s = 20261204;
    const rnd = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const R = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const T = today();
    const at = (date, h, m) => { const [y, mo, d] = date.split('-').map(Number); return new Date(y, mo - 1, d, h, m).getTime(); };

    const menu = Seed.menu();

    const sales = [], purchases = [], attendance = [], bills = [];
    const staff = Seed.staff();
    const rateOf = (o, n, i) => { const p = staff.find(x => x.outlet === o && x.name === n); return !p ? 0 : (p.rates && typeof p.rates[i] === 'number' ? p.rates[i] : p.rate); };

    const cfg = {
      swami: {
        workers: ['Ravi', 'Sunita'],
        base: { m1: 40, m2: 22, m3: 30 },
        slots: { morning: .10, afternoon: .22, evening: .45, night: .23 },
        buys: [
          { n: 'Pav (packets)', u: 'pkt', q: [8, 10], p: 52, pr: 1 },
          { n: 'Vegetables', u: 'kg', q: [16, 20], p: 55, pr: 1 },
          { n: 'Butter', u: 'kg', q: [1, 2], p: 520, pr: .7 },
          { n: 'Cheese', u: 'kg', q: [1, 1], p: 480, pr: .6 },
          { n: 'Oil', u: 'L', q: [2, 3], p: 140, pr: .5 },
        ],
      },
      kitchen: {
        workers: ['Imran', 'Pooja'],
        base: { m1: 28, m2: 18, m3: 15, m4: 25, m5: 20, m6: 22, m7: 30 },
        slots: { morning: .08, afternoon: .40, evening: .22, night: .30 },
        buys: [
          { n: 'Vegetables', u: 'kg', q: [20, 28], p: 55, pr: 1 },
          { n: 'Paneer', u: 'kg', q: [3, 5], p: 360, pr: .9 },
          { n: 'Pav and bread', u: 'pkt', q: [8, 12], p: 50, pr: 1 },
          { n: 'Dosa batter', u: 'kg', q: [8, 10], p: 70, pr: .9 },
          { n: 'Milk and coffee', u: 'L', q: [10, 14], p: 62, pr: 1 },
          { n: 'Oil', u: 'L', q: [4, 5], p: 140, pr: .6 },
        ],
      },
    };

    const leakSpendDays = [-9, -6, -3];   // swami inflated spend, no bill
    const noSalesDay = { swami: -4 };      // purchases + punch, no sales
    const noPunchDay = { kitchen: -7 };    // sales, no punch-in
    const lateSales = { kitchen: { '-5': 2 } }; // day -5 sales saved 2 days later
    const latePurchases = { swami: { '-2': 1 } };

    for (let back = 14; back >= 1; back--) {
      const date = addDays(T, -back);
      const dow = new Date(date.split('-')[0], date.split('-')[1] - 1, date.split('-')[2]).getDay();
      const mult = (dow === 0 || dow === 6) ? 1.3 : 1;
      for (const oid of ['swami', 'kitchen']) {
        const c = cfg[oid];
        const key = String(-back);
        // attendance
        if (noPunchDay[oid] !== -back) {
          const w = c.workers[(dow === 0 || dow === 6) ? 1 : 0];
          const hh = oid === 'swami' ? R(9, 10) : R(7, 9);
          attendance.push({ id: uid(), outlet: oid, date, time: `${pad(hh)}:${pad(R(0, 59))}`, name: w, ts: at(date, hh, R(0, 59)) });
          if (oid === 'kitchen' || rnd() < .4) {
            const w2 = c.workers.find(x => x !== w);
            attendance.push({ id: uid(), outlet: oid, date, time: `${pad(hh)}:${pad(R(10, 59))}`, name: w2, ts: at(date, hh, 30) });
          }
        }
        const byName = c.workers[(dow === 0 || dow === 6) ? 1 : 0];
        // sales
        if (noSalesDay[oid] !== -back) {
          const lateBy = (lateSales[oid] || {})[key] || 0;
          const tsS = at(addDays(date, lateBy), 22, 30);
          for (const slot of Object.keys(c.slots)) {
            for (const itemId of Object.keys(c.base)) {
              let q = Math.round(c.base[itemId] * c.slots[slot] * mult * (0.75 + rnd() * 0.5));
              if (q <= 0) continue;
              const it = menu.find(m => m.id === itemId);
              sales.push({ id: uid(), outlet: oid, date, slot, itemId, itemName: it.name, qty: q, price: it.price, by: byName, comm: rateOf(oid, byName, itemId), ts: tsS });
            }
          }
        }
        // purchases
        const lateP = (latePurchases[oid] || {})[key] || 0;
        const tsP = at(addDays(date, lateP), 10, 20);
        const leaky = oid === 'swami' && leakSpendDays.includes(-back);
        let billId = null;
        if (!leaky && rnd() < .8) { billId = uid(); bills.push({ id: billId, thumb: 'sample' }); }
        for (const b of c.buys) {
          const forced = leaky && (b.n === 'Butter' || b.n === 'Cheese');
          if (!forced && rnd() > b.pr) continue;
          let qty = R(b.q[0], b.q[1]);
          if (forced) qty *= 4;
          const amount = Math.round(qty * b.p * (0.94 + rnd() * 0.12));
          purchases.push({ id: uid(), outlet: oid, date, name: b.n, qty, unit: b.u, amount, by: byName, ts: tsP, billId });
        }
      }
    }
    return { v: 1, menu, sales, purchases, attendance, bills, staff, seededOn: T };
  },
};
