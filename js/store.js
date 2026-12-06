/*
 * The one data store. Everything (menu, sales, purchases, attendance) lives here.
 * DEMO: saved in this browser's localStorage, so nothing is in the repo and nothing
 * leaves the device. Both modules and the admin read the same store, so a menu edit
 * in admin shows in the cloud kitchen screen straight away (one source of truth).
 * A real build would swap this file for a server database; screens stay the same.
 */
const Store = (() => {
  const KEY = 'kod.demo.v1';
  const OUTLETS = [
    { id: 'swami', name: 'Swami outlet', short: 'Swami' },
    { id: 'kitchen', name: 'Cloud kitchen', short: 'Cloud kitchen' },
  ];
  let data = null;
  const subs = new Set();

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
    catch (e) { toast(tx('Phone storage is full. Remove some photos.'), 'err'); return false; }
  }
  /* Everything read back from storage is checked first (js/guard.js): tampered or broken
     rows are dropped, and data that cannot be used at all is replaced with fresh sample data. */
  function load() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = null; }
    const ok = Safe.check(raw, OUTLETS.map(o => o.id), SLOTS.map(s => s.id));
    if (!ok) { data = Seed.make(); persist(); return; }
    data = ok.data;
    if (!data.staff) { data.staff = Seed.staff(); persist(); }   // data saved before commissions existed
    if (ok.dropped) { persist(); setTimeout(() => toast(txp(ok.dropped, '{n} damaged entry was skipped', '{n} damaged entries were skipped'), 'err'), 400); }
  }
  function emit(src) { subs.forEach(f => f(src)); }
  window.addEventListener('storage', e => { if (e.key === KEY) { load(); emit('external'); } });

  load();
  return {
    OUTLETS,
    outlet: id => OUTLETS.find(o => o.id === id),
    get d() { return data; },
    /* Subscribe to changes. Callback gets the "source" tag of whoever changed data. Returns an unsubscribe fn. */
    on(f) { subs.add(f); return () => subs.delete(f); },
    add(coll, row, src) { row.id = row.id || uid(); data[coll].push(row); persist(); emit(src); return row; },
    addMany(coll, rows, src) { rows.forEach(r => { r.id = r.id || uid(); data[coll].push(r); }); persist(); emit(src); },
    update(coll, id, patch, src) { const r = data[coll].find(x => x.id === id); if (r) { Object.assign(r, patch); persist(); emit(src); } return r; },
    remove(coll, id, src) { data[coll] = data[coll].filter(x => x.id !== id); persist(); emit(src); },
    reset(src) { data = Seed.make(); persist(); emit(src); },
    menuItem: id => data.menu.find(m => m.id === id),
    /* Items shown on each screen: the kitchen sells everything active, the outlet only items flagged for it. */
    itemsFor(outletId) { return data.menu.filter(m => m.active && (outletId === 'kitchen' || m.outlet)); },
  };
})();
