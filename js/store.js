/*
 * The one data store. Everything (menu, sales, purchases) lives here.
 * Two modes:
 *  - DEMO (GitHub page): saved in this browser's localStorage, nothing leaves the device.
 *  - SHARED (the Vercel site, SYNC_ON): the same store, but every change is also sent to the
 *    shared online database (js/sync.js, api/sync.js), so the owner's phone and the outlets'
 *    phones see the same data. The browser copy is a cache so screens open fast and work offline.
 * Screens never know the difference: they only call Store.add / update / remove and read Store.d.
 */
const Store = (() => {
  const KEY = SYNC_ON ? 'kod.sync.v1' : 'kod.demo.v1';
  const OUTLETS = [
    { id: 'swami', name: 'Swamy outlet', short: 'Swamy' },
    { id: 'kitchen', name: 'Cloud kitchen', short: 'Cloud kitchen' },
  ];
  let data = null;
  const subs = new Set();
  const blank = () => ({ v: 1, menu: [], sales: [], purchases: [], bills: [], staff: [], invoices: [] });

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
    catch (e) { toast(tx('Phone storage is full. Remove some photos.'), 'err'); return false; }
  }
  /* Everything read back from storage is checked first (js/guard.js): tampered or broken
     rows are dropped, and data that cannot be used at all is replaced with fresh data. */
  function load() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = null; }
    const ok = Safe.check(raw, OUTLETS.map(o => o.id), SLOTS.map(s => s.id));
    if (!ok) { data = SYNC_ON ? blank() : Seed.make(); persist(); return; }
    data = ok.data; if (!data.invoices) data.invoices = [];
    if (!SYNC_ON && !localStorage.getItem('kod.sw1')) { if (!data.menu.some(m => m.own === 'swami')) data.menu.push(...Seed.swamyMenu()); localStorage.setItem('kod.sw1', '1'); persist(); }
    if (!SYNC_ON && !localStorage.getItem('kod.sw2')) { const have = new Set(data.menu.map(m => m.id)); Seed.swamyMenu().forEach(m => { if (!have.has(m.id)) data.menu.push(m); }); localStorage.setItem('kod.sw2', '1'); persist(); }
    if (!SYNC_ON && !localStorage.getItem('kod.sw3')) {
      const have = new Set(data.menu.map(m => m.id)); Seed.swamyMenu().forEach(m => { if (!have.has(m.id)) data.menu.push(m); });
      if (data.menu.some(m => m.demo && !m.own)) Seed.menu().filter(m => !m.own && (parseInt(String(m.id).slice(1), 10) || 0) > 353 && !have.has(m.id)).forEach(m => data.menu.push(m));
      localStorage.setItem('kod.sw3', '1'); persist();
    }
    if (!SYNC_ON && !localStorage.getItem('kod.sw4')) { const have = new Set(data.menu.map(m => m.id)); Seed.swamyMenu().forEach(m => { if (!have.has(m.id)) data.menu.push(m); }); localStorage.setItem('kod.sw4', '1'); persist(); }
    if (!data.staff) { data.staff = SYNC_ON ? [] : Seed.staff(); persist(); }   // data saved before commissions existed
    if (ok.dropped) { persist(); setTimeout(() => toast(txp(ok.dropped, '{n} damaged entry was skipped', '{n} damaged entries were skipped'), 'err'), 400); }
  }
  function emit(src) { subs.forEach(f => f(src)); }
  window.addEventListener('storage', e => { if (e.key === KEY) { load(); emit('external'); } });
  const send = ops => { if (SYNC_ON && typeof Sync !== 'undefined') Sync.queue(ops); };

  load();
  return {
    OUTLETS,
    outlet: id => OUTLETS.find(o => o.id === id),
    get d() { return data; },
    /* Subscribe to changes. Callback gets the "source" tag of whoever changed data. Returns an unsubscribe fn. */
    on(f) { subs.add(f); return () => subs.delete(f); },
    add(coll, row, src) { row.id = row.id || uid(); data[coll].push(row); persist(); send([{ c: coll, o: 'add', r: row }]); emit(src); return row; },
    addMany(coll, rows, src) { rows.forEach(r => { r.id = r.id || uid(); data[coll].push(r); }); persist(); send(rows.map(r => ({ c: coll, o: 'add', r }))); emit(src); },
    update(coll, id, patch, src) { const r = data[coll].find(x => x.id === id); if (r) { Object.assign(r, patch); persist(); send([{ c: coll, o: 'upd', id, p: patch }]); emit(src); } return r; },
    remove(coll, id, src) { data[coll] = data[coll].filter(x => x.id !== id); persist(); send([{ c: coll, o: 'del', id }]); emit(src); },
    reset(src) { data = SYNC_ON ? blank() : Seed.make(); persist(); emit(src); },
    /* The shared database sent a fresh copy: check it, keep it, redraw. */
    changed: new Set(),
    replaceAll(raw, src = 'sync') {
      const ok = Safe.check(Object.assign(blank(), raw || {}), OUTLETS.map(o => o.id), SLOTS.map(s => s.id));
      if (!ok) return false;
      const next = ok.data; if (!next.staff) next.staff = [];
      const ch = new Set(['menu', 'sales', 'purchases', 'bills', 'staff', 'invoices'].filter(c => JSON.stringify(next[c] || []) !== JSON.stringify(data[c] || [])));
      if (!ch.size) return true;               // same as what is already here: nothing to redraw
      data = next; persist(); this.changed = ch; emit(src); return true;
    },
    clear() { data = blank(); persist(); emit('sync'); },
    menuItem: id => data.menu.find(m => m.id === id),
    /* Items shown on each screen: an outlet with its own menu sees only that; otherwise the shared menu (kitchen: all of it, outlet: items flagged for it). */
    itemsFor(outletId) {
      const own = data.menu.some(m => m.own === outletId);
      return data.menu.filter(m => m.active && (own ? m.own === outletId : (!m.own && (outletId === 'kitchen' || m.outlet))));
    },
    /* The menu a screen edits: 'shared' (everyone) or an outlet id that has its own list. */
    scopeItems(scope) { return data.menu.filter(m => scope === 'shared' ? !m.own : m.own === scope); },
    hasOwnMenu(outletId) { return data.menu.some(m => m.own === outletId); },
    /* Category list for grouping: the built-in categories in order, then anything the owner added. */
    cats(items) {
      const known = (typeof REAL_MENU !== 'undefined' ? REAL_MENU.cats : []);
      const used = new Set(items.map(m => m.cat || ''));
      const out = known.filter(c => used.has(c.id));
      if (items.some(m => !m.cat || !known.some(c => c.id === m.cat))) out.push({ id: '', label: 'Other items' });
      return out;
    },
  };
})();
