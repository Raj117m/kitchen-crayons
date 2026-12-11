/*
 * Security layers that run in the browser. Loaded first, in <head>.
 *
 *  1. Frame block: the app refuses to run inside another site's frame, so nobody can
 *     overlay it with fake buttons (click-jacking).
 *  2. Data check: everything read back from storage is checked field by field before any
 *     screen uses it. Bad or tampered rows are dropped, so a poisoned entry can never
 *     become HTML or script on the owner's screen.
 *  3. Input limits: names are trimmed and capped, numbers must be real and within sane
 *     limits, photos must be images under 10 MB.
 *
 * Honest limit: this is a static demo with no server. Real protection of business data
 * needs a server with proper sign-in (see SECURITY.md).
 */
const FRAMED = (() => {
  if (window.top === window.self) return false;
  document.documentElement.classList.add('framed');
  try { window.top.location.replace(window.self.location.href); } catch (e) { /* blocked by the other site: stay hidden */ }
  return true;
})();

const Safe = (() => {
  const LIM = { name: 60, person: 30, unit: 12, qty: 10000, price: 100000, amount: 1000000, rate: 1000, photoBytes: 10 * 1024 * 1024 };
  const DATE = /^\d{4}-\d{2}-\d{2}$/, TIME = /^\d{2}:\d{2}$/, ID = /^[A-Za-z0-9_-]{1,40}$/;
  const PIC = /^assets\/photos\/[a-z0-9-]{1,40}\.webp$/;
  const JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/;
  const BAD = /[<>\u0000-\u001F\u007F]/;

  /* Clean typed text: strip control characters and angle brackets, trim, cap length. */
  const text = (v, max = LIM.name) => String(v ?? '').replace(/[<>\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

  /* A typed number: null if empty, not a number or negative; 'big' if over the limit. */
  function amount(v, max) {
    const x = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/,/g, ''));
    if (!isFinite(x) || x < 0) return null;
    return x > max ? 'big' : x;
  }

  /* Photo files: images only, 10 MB at most. Returns an error message or ''. */
  function photoProblem(file) {
    if (!file) return tx('No photo chosen.');
    if (!/^image\/(jpeg|png|webp|gif|bmp|heic|heif)$/i.test(file.type || '')) return tx('That file is not a photo. Please pick a JPG or PNG.');
    if (file.size > LIM.photoBytes) return tx('That photo is over 10 MB. Please pick a smaller one.');
    return '';
  }

  /* Check a whole saved data blob. Returns {data, dropped} or null if it is not usable at all. */
  function check(d, outletIds, slotIds) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.menu)) return null;
    let dropped = 0;
    const keep = (arr, ok) => (Array.isArray(arr) ? arr : []).filter(r => {
      let good = false;
      try { good = !!r && typeof r === 'object' && ok(r); } catch (e) { good = false; }
      if (!good) dropped++;
      return good;
    });
    const id = v => typeof v === 'string' && ID.test(v);
    const str = (v, max) => typeof v === 'string' && v.length <= max && !BAD.test(v);
    const num = (v, max) => typeof v === 'number' && isFinite(v) && v >= 0 && v <= max;
    const date = v => typeof v === 'string' && DATE.test(v);
    const ts = v => v == null || num(v, 4102444800000);
    const outlet = v => outletIds.includes(v);
    const out = {
      v: 1,
      seededOn: date(d.seededOn) ? d.seededOn : undefined,
      menu: keep(d.menu, r => id(r.id) && str(r.name, LIM.name) && num(r.price, LIM.price) && (r.img == null || JPEG.test(r.img)) && typeof r.active === 'boolean' && typeof r.outlet === 'boolean' && (r.demo == null || typeof r.demo === 'boolean') && (r.nameHi == null || str(r.nameHi, LIM.name))
          && (r.pic == null || r.pic === '' || PIC.test(r.pic)) && (r.cat == null || r.cat === '' || /^[a-z0-9_-]{1,30}$/i.test(r.cat)) && (r.own == null || outlet(r.own)))
        .map(r => ({ id: r.id, nameHi: r.nameHi || '', name: r.name, price: r.price, img: r.img == null ? null : r.img, pic: r.pic || '', cat: r.cat || '', own: r.own || null, active: r.active, outlet: r.outlet, demo: r.demo === true || /^(m[1-7]|k\d{3})$/.test(r.id) })),
      sales: keep(d.sales, r => id(r.id) && outlet(r.outlet) && date(r.date) && slotIds.includes(r.slot) && id(r.itemId) && str(r.itemName, LIM.name) && num(r.qty, LIM.qty) && num(r.price, LIM.price) && str(r.by, LIM.person) && (r.comm == null || num(r.comm, LIM.rate)) && ts(r.ts)),
      purchases: keep(d.purchases, r => id(r.id) && outlet(r.outlet) && date(r.date) && str(r.name, LIM.name) && num(r.qty, LIM.qty) && str(r.unit, LIM.unit) && num(r.amount, LIM.amount) && str(r.by, LIM.person) && ts(r.ts) && (r.billId == null || id(r.billId))),
      staff: Array.isArray(d.staff) ? keep(d.staff, r => id(r.id) && outlet(r.outlet) && str(r.name, LIM.person) && r.name.length > 0 && num(r.rate, LIM.rate)
        && (r.rates == null || (typeof r.rates === 'object' && !Array.isArray(r.rates) && Object.keys(r.rates).length <= 200 && Object.keys(r.rates).every(k => id(k) && num(r.rates[k], LIM.rate)))))
        .map(r => ({ id: r.id, outlet: r.outlet, name: r.name, rate: r.rate, rates: Object.assign(Object.create(null), r.rates || {}) })) : undefined,
      invoices: keep(d.invoices, r => id(r.id) && outlet(r.outlet) && str(r.no, 20) && date(r.date) && str(r.customer, 40) && (r.phone == null || str(r.phone, 16)) && num(r.sub, 1e10) && num(r.total, 1e10) && num(r.discount, 1e10)
        && !!r.extra && typeof r.extra === 'object' && str(r.extra.label || '', 30) && num(r.extra.amount, 1e10) && Array.isArray(r.lines) && r.lines.length > 0 && r.lines.length <= 100
        && r.lines.every(l => !!l && str(l.name, LIM.name) && num(l.qty, LIM.qty) && num(l.price, LIM.price)) && ts(r.ts))
        .map(r => ({ id: r.id, outlet: r.outlet, no: r.no, date: r.date, customer: r.customer, phone: r.phone || '', sub: r.sub, total: r.total, discount: r.discount, extra: { label: r.extra.label || '', amount: r.extra.amount }, lines: r.lines.map(l => ({ name: l.name, qty: l.qty, price: l.price })), ts: r.ts || 0, by: typeof r.by === 'string' ? r.by.slice(0, 30) : '' })),
      bills: keep(d.bills, r => id(r.id) && (r.thumb == null || r.thumb === 'sample' || JPEG.test(r.thumb))),
    };
    return { data: out, dropped };
  }

  return { LIM, text, amount, photoProblem, check };
})();
