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
    { id: 'swami', name: 'Swami Outlet (cart)', short: 'Swami', icon: '🛒' },
    { id: 'kitchen', name: 'Cloud Kitchen', short: 'Cloud Kitchen', icon: '🍳' },
  ];
  let data = null;
  const subs = new Set();

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
    catch (e) { toast('Phone storage is full. Remove some photos.', 'err'); return false; }
  }
  function load() {
    try { data = JSON.parse(localStorage.getItem(KEY)); } catch (e) { data = null; }
    if (!data || !data.menu) { data = Seed.make(); persist(); }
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
