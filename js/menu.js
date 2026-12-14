/*
 * Menu screens. One list in the Store; this file only draws it.
 *  - The menu is grouped in categories (Tortilla Wraps, Main Course, Burgers...). A category opens when tapped,
 *    and a search box finds an item across all of them.
 *  - MenuUI.manager(): the whole Menu section. One flat list with a search box and group chips; tap an item to
 *    change name, price, tag or photo and Save. "Export PDF" (named "Menu by Kitchen Crayons") is built from the saved menu.
 *  - One menu is shared by both places. "+ Separate menu" gives one place its own list (the owner can edit both).
 * Used by the owner's Menu tab and by the Cloud Kitchen screen: same data, same code.
 */
const MenuUI = {
  /* Items of one menu, grouped by category, in the built-in order. Unknown categories go last as "Other items". */
  groups(scope, q) { return MenuUI.groupItems(Store.scopeItems(scope), q); },
  groupItems(all, q) {
    const needle = (q || '').trim().toLowerCase();
    const items = needle ? all.filter(m => m.name.toLowerCase().includes(needle) || (m.nameHi || '').includes(needle) || txn(m.name).toLowerCase().includes(needle)) : all;
    const cats = Store.cats(items);
    return cats.map(c => ({ id: c.id, label: c.id ? tx(c.label) : tx('Other items'), items: items.filter(m => c.id ? m.cat === c.id : !m.cat || !(REAL_MENU.cats.some(k => k.id === m.cat))) })).filter(g => g.items.length || !needle);
  },
  tile(m) {
    return `<article class="menu-tile">
        <div class="ph"><img src="${MenuArt.src(m)}" alt="${esc(txn(m.name))}" loading="lazy" decoding="async"><span class="mt-price">${inr(m.price)}</span></div>
        <div class="mt-body"><span class="mt-name">${esc(txn(m.name))}</span></div>
      </article>`;
  },
  /* Collapsible category list. fill(group) gives the inner html of an opened category; filled only when opened (keeps 350 items light). */
  cats(el, groups, fill, open) {
    const q = open.q, all = !!open.all && !q;
    const bar = groups.length > 1 && !q ? `<div class="cats-bar"><button type="button" class="chip-btn" data-expand aria-pressed="${all}">${all ? tx('Compact') : tx('Expand all')}</button></div>` : '';
    el.innerHTML = bar + groups.map(g => `<details class="mm-cat" data-cat="${esc(g.id)}"${q || all || open.set.has(g.id) ? ' open' : ''}><summary><span>${esc(g.label)}</span><small>${g.items.length}</small></summary><div class="mm-cat-in"></div></details>`).join('')
      || `<p class="muted">${tx('Nothing matches your search.')}</p>`;
    const fillOne = d => { const g = groups.find(x => x.id === d.dataset.cat); const box = $('.mm-cat-in', d); if (g && !box.dataset.done) { box.innerHTML = fill(g); box.dataset.done = '1'; } };
    $$('details[open]', el).forEach(fillOne);
    $$('details', el).forEach(d => d.addEventListener('toggle', () => { if (d.open) { open.set.add(d.dataset.cat); fillOne(d); } else open.set.delete(d.dataset.cat); }));
    const eb = $('[data-expand]', el);
    if (eb) eb.onclick = () => { open.all = !all; open.set.clear(); MenuUI.cats(el, groups, fill, open); };
  },

  /* The Menu PDF. A few items: a poster with a photo card per item. A full menu: a booklet with a section per category. Always built from the saved menu. */
  async pdf() {
    const items = Store.d.menu.filter(m => m.active && !m.own);
    const Cdark = '#170F18';
    const doc = new Pdf.Doc(), W = doc.W, H = 1123;
    const SERIF = 'Georgia, "Times New Roman", "Segoe UI", "Nirmala UI", "Noto Sans Devanagari", serif';
    const GOLD = '#D9A66B', GOLD_L = '#EBC48F', CREAM = '#FBEBD3', CARD1 = '#33232F', CARD2 = '#241823';
    doc.noNum = true;
    const load = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
    const cache = {}; const pic = async m => { const s = MenuArt.src(m); return cache[s] || (cache[s] = await load(s)); };
    const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    const leaf = (c, x, y, len, ang) => { c.save(); c.translate(x, y); c.rotate(ang); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * .5, -len * .28, len, 0); c.quadraticCurveTo(len * .5, len * .28, 0, 0); c.fill(); c.restore(); };
    const sprig = (c, x, y, ang, n, size) => { c.save(); c.translate(x, y); c.rotate(ang); c.strokeStyle = GOLD; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(size * 2, size * .3, size * 4.4, 0); c.stroke(); c.fillStyle = 'rgba(217,166,107,.85)';
      for (let i = 0; i < n; i++) { const px = size * (.4 + i * (4 / n)); leaf(c, px, 0, size * 1.1, -.9); leaf(c, px + size * .3, 0, size * 1.1, .9); } leaf(c, size * 4.4, 0, size * 1.1, 0); c.restore(); };
    const background = () => {
      const c = doc.x;
      const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2B1C28'); g.addColorStop(1, Cdark); c.fillStyle = g; c.fillRect(0, 0, W, H);
      const glow = c.createRadialGradient(40, 60, 10, 40, 60, 460); glow.addColorStop(0, 'rgba(232,170,110,.55)'); glow.addColorStop(.5, 'rgba(190,120,80,.18)'); glow.addColorStop(1, 'rgba(190,120,80,0)'); c.fillStyle = glow; c.fillRect(0, 0, W, H);
      const warm = c.createRadialGradient(W, H, 10, W, H, 380); warm.addColorStop(0, 'rgba(150,90,70,.55)'); warm.addColorStop(1, 'rgba(150,90,70,0)'); c.fillStyle = warm; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(217,166,107,.7)'; c.lineWidth = 1.4; rr(c, 14, 14, W - 28, H - 28, 30); c.stroke();
      sprig(c, 40, 52, .22, 5, 11); sprig(c, 12, H - 20, -.75, 4, 10);
    };
    const hat = (cx, top) => {
      const c = doc.x; c.save(); c.translate(cx, top); c.strokeStyle = GOLD; c.lineWidth = 2.2; c.fillStyle = '#251925';
      [[-17, 26, 15], [17, 26, 15], [0, 17, 19]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke(); });
      c.fillRect(-24, 26, 48, 24); c.beginPath(); c.moveTo(-24, 30); c.lineTo(-24, 50); c.moveTo(24, 30); c.lineTo(24, 50); c.stroke();
      rr(c, -26, 46, 52, 18, 4); c.fill(); c.stroke(); c.restore();
    };
    const divider = (cx, y, half = 150) => {
      const c = doc.x; c.strokeStyle = GOLD; c.lineWidth = 1.2; c.beginPath(); c.moveTo(cx - half, y); c.lineTo(cx - 24, y); c.moveTo(cx + 24, y); c.lineTo(cx + half, y); c.stroke();
      c.fillStyle = GOLD; c.save(); c.translate(cx, y); c.rotate(Math.PI / 4); c.fillRect(-5, -5, 10, 10); c.restore();
    };
    const header = () => {
      background();
      const cx = W / 2; hat(cx, 38);
      doc.text('Kitchen Crayons', cx, 140, { size: 38, family: SERIF, color: GOLD_L, align: 'center' });
      doc.text(tx('Menu').toUpperCase(), cx, 238, { size: 112, family: SERIF, weight: 400, color: CREAM, align: 'center' });
      divider(cx, 276);
      doc.text(tx('Updated'), W - 52, 74, { size: 13, family: SERIF, color: CREAM, align: 'right' });
      doc.text(fmtDay(today()) + ' ' + today().slice(0, 4), W - 52, 94, { size: 13, family: SERIF, color: CREAM, align: 'right' });
      doc.x.fillStyle = GOLD; doc.x.fillRect(W - 52 - 120, 106, 120, 1);
      doc.y = 330;
    };
    const small = () => { doc.add(); background(); doc.text('Kitchen Crayons', W / 2, 62, { size: 24, family: SERIF, color: GOLD_L, align: 'center' }); divider(W / 2, 80); doc.y = 112; };
    header();
    if (!items.length) { doc.text(tx('No items on the menu yet.'), W / 2, doc.y + 60, { size: 20, family: SERIF, color: CREAM, align: 'center' }); return { blob: doc.blob(), name: 'Menu by Kitchen Crayons.pdf' }; }

    if (items.length <= 14) {
      /* ----- poster: a photo card per item, two a row, a last odd one wide ----- */
      const imgs = await Promise.all(items.map(pic));
      const PADX = 46, GAP = 20, cw = (W - 2 * PADX - GAP) / 2, ch = 208;
      const card = (x, y, w, m, im) => {
        const c = doc.x, pw = Math.round(w * (w > cw + 10 ? .42 : .46));
        c.save(); rr(c, x, y, w, ch, 24); c.clip();
        const g = c.createLinearGradient(x, y, x + w, y + ch); g.addColorStop(0, CARD1); g.addColorStop(1, CARD2); c.fillStyle = g; c.fillRect(x, y, w, ch);
        if (im) {
          const k = Math.max((pw + 30) / im.width, ch / im.height), iw = im.width * k, ih = im.height * k;
          c.save(); c.beginPath(); c.rect(x, y, pw + 30, ch); c.clip();
          c.drawImage(im, x + (pw + 30 - iw) / 2, y + (ch - ih) / 2, iw, ih);
          const f = c.createLinearGradient(x + pw - 50, 0, x + pw + 30, 0); f.addColorStop(0, 'rgba(40,27,38,0)'); f.addColorStop(1, 'rgba(40,27,38,1)'); c.fillStyle = f; c.fillRect(x + pw - 50, y, 81, ch); c.restore();
        }
        c.restore();
        c.strokeStyle = 'rgba(217,166,107,.75)'; c.lineWidth = 1.4; rr(c, x, y, w, ch, 24); c.stroke();
        const tx0 = x + pw + 18, tw = w - pw - 34;
        doc.wrap(txn(m.name), tw, { size: 25, family: SERIF }).slice(0, 3).forEach((l, i) => doc.text(l, tx0, y + 58 + i * 28, { size: 25, family: SERIF, color: CREAM, max: tw }));
        const price = inr(m.price), pwid = Math.max(96, doc.width(price, { size: 26, family: SERIF }) + 40), py = y + ch - 70;
        c.strokeStyle = GOLD; c.lineWidth = 1.6; rr(c, x + w - pwid - 18, py, pwid, 46, 23); c.stroke();
        doc.text(price, x + w - 18 - pwid / 2, py + 32, { size: 26, family: SERIF, color: CREAM, align: 'center' });
      };
      for (let i = 0; i < items.length; i += 2) {
        if (doc.y + ch > H - 44) small();
        const lone = i === items.length - 1 && items.length % 2 === 1 && items.length > 1;
        if (lone) { const w = Math.round((W - 2 * PADX) * .82); card((W - w) / 2, doc.y, w, items[i], imgs[i]); }
        else { card(PADX, doc.y, cw, items[i], imgs[i]); if (items[i + 1]) card(PADX + cw + GAP, doc.y, cw, items[i + 1], imgs[i + 1]); }
        doc.y += ch + 18;
      }
    } else {
      /* ----- booklet: a section per category (photo, name), then the items as "name ..... price" in two columns ----- */
      const PADX = 52, COLG = 34, colw = (W - 2 * PADX - COLG) / 2, RH = 27;
      const groups = MenuUI.groups('shared', '').map(g => ({ ...g, items: g.items.filter(m => m.active) })).filter(g => g.items.length);
      for (const g of groups) {
        const rows = Math.ceil(g.items.length / 2), need = 74 + Math.min(rows, 3) * RH;
        if (doc.y + need > H - 50) small();
        const im = await pic(g.items[0]), c = doc.x, y0 = doc.y + 4;
        c.save(); rr(c, PADX, y0, 58, 58, 29); c.clip();
        if (im) { const k = Math.max(58 / im.width, 58 / im.height), iw = im.width * k, ih = im.height * k; c.drawImage(im, PADX + (58 - iw) / 2, y0 + (58 - ih) / 2, iw, ih); }
        c.restore(); c.strokeStyle = GOLD; c.lineWidth = 1.5; rr(c, PADX, y0, 58, 58, 29); c.stroke();
        doc.text(g.label, PADX + 74, y0 + 38, { size: 27, family: SERIF, color: GOLD_L, max: W - 2 * PADX - 80 });
        c.fillStyle = 'rgba(217,166,107,.55)'; c.fillRect(PADX, y0 + 68, W - 2 * PADX, 1);
        doc.y = y0 + 84;
        for (let i = 0; i < rows; i++) {
          if (doc.y + RH > H - 44) { small(); }
          [0, 1].forEach(col => {
            const m = g.items[i * 2 + col]; if (!m) return;
            const x = PADX + col * (colw + COLG), pr = inr(m.price), pw = doc.width(pr, { size: 15, family: SERIF });
            doc.text(txn(m.name), x, doc.y + 17, { size: 14.5, family: SERIF, color: CREAM, max: colw - pw - 18 });
            doc.text(pr, x + colw, doc.y + 17, { size: 15, family: SERIF, color: GOLD_L, align: 'right' });
            c.fillStyle = 'rgba(251,235,211,.09)'; c.fillRect(x, doc.y + RH - 3, colw, 1);
          });
          doc.y += RH;
        }
        doc.y += 22;
      }
    }
    return { blob: doc.blob(), name: 'Menu by Kitchen Crayons.pdf' };
  },

  /* The whole Menu section: one flat list of every item with a search box. Tap an item to change it (name, price, tag, photo), then Save. */
  manager(el, opts = {}) {
    const SRC = 'menu-editor';
    let off = null, busy = false, scope = 'shared', pend = null;
    const st = { q: '', cat: '', limit: 40, openId: null };
    const multi = opts.scopes !== false && APP_MODE === 'owner';
    const stop = () => { if (off) { off(); off = null; } };
    const demoOn = () => Store.d.menu.some(m => m.demo);
    const waMenuText = () => tx('Hello! Here is the Kitchen Crayons menu. Tell us what you would like to order and we will get it ready for you.');
    const catLabel = id => { const c = REAL_MENU.cats.find(k => k.id === id); return c ? tx(c.label) : tx('Other items'); };
    const catOpts = cur => REAL_MENU.cats.map(c => `<option value="${c.id}"${c.id === cur ? ' selected' : ''}>${esc(tx(c.label))}</option>`).join('') + `<option value=""${!cur || !REAL_MENU.cats.some(c => c.id === cur) ? ' selected' : ''}>${tx('Other items')}</option>`;
    const sw = () => `<label class="switch"><input type="checkbox" data-mm="demo" ${demoOn() ? 'checked' : ''}><span class="sw" aria-hidden="true"></span><span class="swt"><b>${tx('Kitchen Crayons menu')}</b><small>${tx('The ready-made menu with photos. Turn off to start with a blank menu.')}</small></span></label>`;
    const setDemo = on => {
      if (on) { const have = new Set(Store.d.menu.map(m => m.id)); const add = Seed.menu().filter(m => !have.has(m.id)); if (add.length) Store.addMany('menu', add, 'menu-demo'); toast(tx('Kitchen Crayons menu is on')); }
      else { Store.d.menu.filter(m => m.demo).forEach(m => Store.remove('menu', m.id, 'menu-demo')); toast(tx('Menu is off. Your menu is blank.')); }
    };
    /* One tap brings back every missing item of the ready-made menus (both places), at the catalog prices. Nothing that exists is changed. */
    const restore = async () => {
      if (busy) return; busy = true; toast(tx('Bringing the menu back…'));
      try {
        if (Sync.on) {
          if (!(await Sync.drain())) { toast(tx('Could not reach the server. Try again.'), 'err'); busy = false; return; } const r = await Sync.restoreMenu();
          if (r && r.ok) { await Sync.pull(true); toast(r.added ? txp(r.added, '{n} item brought back', '{n} items brought back') : tx('Nothing was missing')); }
          else toast(tx('Could not reach the server. Try again.'), 'err');
        } else { setDemo(true); }
      } catch (e) { toast(tx('Could not reach the server. Try again.'), 'err'); }
      busy = false; draw();
    };
    const makeSeparate = o => {
      const copies = Store.scopeItems('shared').map(m => ({ ...m, id: uid(), own: o, outlet: true, demo: false }));
      Store.addMany('menu', copies, 'menu-scope'); scope = o; toast(tx('{n} now has its own menu', { n: tx(Store.outlet(o).short) }));
    };
    const dropSeparate = o => {
      if (!confirm(tx('Remove the separate menu of {n}? It goes back to the shared menu.', { n: tx(Store.outlet(o).short) }))) return;
      Store.scopeItems(o).forEach(m => Store.remove('menu', m.id, 'menu-scope')); scope = 'shared';
    };
    /* Two big tabs at the top of the owner's Menu: who sells what is always clear. */
    const topTabs = () => {
      if (!multi) return '';
      const own = Store.hasOwnMenu('swami'), n = s => Store.scopeItems(s).length;
      return `<div class="mm-tabs" role="group" aria-label="${tx('Which menu')}">
        <button class="mm-tab${scope === 'shared' ? ' on' : ''}" data-mm="scope" data-s="shared"><b>${tx('Cloud kitchen menu')}</b><small>${txp(n('shared'), '{n} item', '{n} items')}</small></button>
        ${own ? `<button class="mm-tab${scope === 'swami' ? ' on' : ''}" data-mm="scope" data-s="swami"><b>${tx('Swamy outlet menu')}</b><small>${txp(n('swami'), '{n} item', '{n} items')}</small></button>`
              : `<button class="mm-tab plus" data-mm="sep" data-s="swami"><b>+ ${tx('Swamy outlet menu')}</b><small>${tx('Give Swamy its own list')}</small></button>`}</div>
        <p class="mm-who">${tx(scope === 'shared' ? (own ? 'Only the Cloud kitchen sells these items.' : 'Both places sell these items.') : 'Only the Swamy outlet sells these items.')}</p>`;
    };
    const scopeBar = () => {
      if (!multi) return '';
      return scope !== 'shared' ? `<div class="mm-scope"><button class="linklike danger" data-mm="unsep" data-s="${scope}">${tx('Remove this separate menu')}</button></div>` : '';
    };
    const exp = async (share) => {
      if (busy) return; busy = true;
      try {
        const r = await MenuUI.pdf();
        if (share) await Pdf.share(r.blob, r.name, waMenuText()); else { Pdf.save(r.blob, r.name); toast(tx('Menu saved as PDF')); }
      } catch (e) { console.error(e); toast(tx('Could not make the menu PDF'), 'err'); }
      busy = false;
    };

    /* ---- the form that opens under an item (or at the top for a new item) ---- */
    const form = (m, isNew) => {
      const img = pend && pend.id === (m.id || 'new') && pend.img !== undefined ? pend.img : m.img;
      return `<div class="mi-form" data-id="${m.id || 'new'}">
        <div class="mi-ph"><img class="mi-prev" src="${MenuArt.src({ ...m, img })}" alt="">
          <label class="btn btn-small btn-ghost">${tx(img ? 'Change photo' : 'Add photo')}<input type="file" accept="image/*" hidden data-mi="photo"></label>
          ${img ? `<button type="button" class="linklike" data-mi="nophoto">${tx('Remove my photo')}</button>` : ''}</div>
        <div class="mi-fields">
          ${isNew ? `<p class="mi-where">${tx('Adding to')}: <b>${tx(scope === 'swami' ? 'Swamy outlet menu' : 'Cloud kitchen menu')}</b></p>` : ''}
          <label class="lbl">${tx('Item name')}<input type="text" data-f="name" value="${esc(m.name)}" maxlength="60" autocomplete="off"${isNew ? ` placeholder="${tx('e.g. Veg Toast')}"` : ''}></label>
          <div class="mi-two"><label class="lbl">${tx('Price (₹)')}<input type="number" inputmode="numeric" min="0" step="1" data-f="price" max="100000" value="${isNew ? '' : m.price}"${isNew ? ` placeholder="${tx('e.g. 80')}"` : ''}></label>
          <label class="lbl">${tx('Tag (group)')}<select data-f="cat">${catOpts(m.cat)}</select></label></div>
          <label class="lbl">${tx('Name in Hindi (optional)')}<input type="text" data-f="nameHi" maxlength="60" value="${esc(m.nameHi || '')}" placeholder="${esc(I18N.auto(m.name))}"></label>
          ${scope === 'shared' && !Store.hasOwnMenu('swami') ? `<label class="check"><input type="checkbox" data-f="outlet" ${m.outlet ? 'checked' : ''}> ${tx('Also sold at Swamy outlet')}</label>` : ''}
          <div class="mi-act"><button class="btn btn-green" data-mi="save">${tx('Save')}</button>${isNew ? `<button class="btn btn-ghost" data-mi="again">${tx('Save and add another')}</button>` : ''}<button class="btn btn-ghost" data-mi="cancel">${tx('Cancel')}</button>
          ${isNew ? '' : `<button class="linklike danger" data-mi="del">${tx('Remove this item')}</button>`}</div>
        </div></div>`;
    };
    const row = m => `<div class="mi${m.active ? '' : ' mi-off'}${st.openId === m.id ? ' open' : ''}" data-id="${m.id}">
        <button class="mi-head" data-mi="open" aria-expanded="${st.openId === m.id}"><img src="${MenuArt.src(m)}" alt="" loading="lazy" decoding="async"><span class="mi-nm"><b>${esc(txn(m.name))}</b><small>${esc(catLabel(m.cat))}</small></span><span class="mi-pr">${inr(m.price)}</span></button>
        <label class="mi-sw" title="${tx('Show on menu')}"><input type="checkbox" data-mi="active" ${m.active ? 'checked' : ''} aria-label="${tx('Show on menu')}"><span class="sw" aria-hidden="true"></span></label>
        ${st.openId === m.id ? form(m, false) : ''}</div>`;

    function list() {
      const all = Store.scopeItems(scope);
      let groups = MenuUI.groupItems(all, st.q);
      if (st.cat !== '') groups = groups.filter(g => g.id === st.cat);
      const items = groups.flatMap(g => g.items);
      const shown = items.slice(0, st.limit);
      if (st.openId && st.openId !== 'new' && !shown.some(m => m.id === st.openId)) { const o = items.find(m => m.id === st.openId); if (o) shown.push(o); }
      $('.mi-list', el).innerHTML = (st.openId === 'new' ? `<div class="mi open mi-new">${form({ name: '', price: '', cat: st.cat, nameHi: '', outlet: true, img: null }, true)}</div>` : '')
        + (shown.map(row).join('') || `<p class="muted mi-none">${tx('Nothing matches your search.')}</p>`)
        + (items.length > st.limit ? `<button class="btn btn-ghost btn-wide" data-mi="more">${tx('Show more ({n} left)', { n: items.length - st.limit })}</button>` : '');
      const n = all.filter(m => m.active).length;
      $('.mm-sum', el).innerHTML = `<b>${n}</b><span>${txp(n, 'item on the menu', 'items on the menu')}</span><small>${tx('{n} in the list', { n: items.length })}</small>`;
    }
    function chips() {
      const g = MenuUI.groupItems(Store.scopeItems(scope), '');
      $('.mi-chips', el).innerHTML = `<button class="chip${st.cat === '' ? ' on' : ''}" data-mi="cat" data-c="">${tx('All')}</button>` + g.map(x => `<button class="chip${st.cat === x.id ? ' on' : ''}" data-mi="cat" data-c="${esc(x.id)}">${esc(x.label)}<small>${x.items.length}</small></button>`).join('');
    }
    function draw() {
      const has = Store.d.menu.some(m => m.active && !m.own);
      const short = multi && Store.d.menu.filter(m => !m.own).length < 50;
      el.innerHTML = `${short ? `<div class="mm-restore"><b>${tx('The menu looks empty or short.')}</b><button class="btn btn-big btn-green" data-mm="restore">${tx('Bring back the full menu')}</button></div>` : ''}${topTabs()}<div class="mm-sum"></div>
        <div class="mm-find"><input type="search" id="mm-q" placeholder="${tx('Search the menu')}" value="${esc(st.q)}" autocomplete="off"><button class="btn btn-add" data-mi="new">+ ${tx('Add item')}</button></div>
        <div class="mi-chips" role="group" aria-label="${tx('Groups')}"></div>
        <div class="mi-list"></div>
        <div class="mm-bar"><button class="btn btn-ghost" data-mm="pdf"${has ? '' : ' disabled'}>${ICON.pdf}${tx('Export PDF: Menu by Kitchen Crayons')}</button>
          ${Pdf.canShareFiles() ? `<button class="btn btn-ghost" data-mm="share"${has ? '' : ' disabled'}>${ICON.send}${tx('Send on WhatsApp')}</button>` : ''}
          <a class="btn btn-ghost" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(waMenuText())}">${ICON.send}${tx('WhatsApp chat')}</a></div>
        ${(multi || scope !== 'shared' || opts.demo !== false) ? `<details class="mm-more"><summary>${tx('More options')}</summary>${multi ? `<button class="btn btn-ghost btn-wide" data-mm="restore">${tx('Bring back any missing items of the ready-made menu')}</button>` : ''}${scopeBar()}${sw()}</details>` : ''}`;
      chips(); list();
      const q = $('#mm-q', el); let qt = 0;
      q.oninput = () => { clearTimeout(qt); qt = setTimeout(() => { st.q = q.value.trim(); st.limit = 40; list(); }, 160); };
    }
    const close = () => { st.openId = null; pend = null; list(); };

    const save = async (form, again) => {
      const id = form.dataset.id, isNew = id === 'new', g = f => $(`[data-f=${f}]`, form);
      const name = Safe.text(g('name').value, Safe.LIM.name);
      if (!name) { toast(tx('Item name cannot be empty'), 'err'); g('name').focus(); return; }
      const price = Safe.amount(g('price').value, Safe.LIM.price);
      if (price === null || price === 'big') { toast(tx(price === 'big' ? 'Price is too high' : 'Enter a price of 0 or more'), 'err'); g('price').focus(); return; }
      const patch = { name, nameHi: Safe.text(g('nameHi').value, Safe.LIM.name), price, cat: g('cat').value };
      if (g('outlet')) patch.outlet = g('outlet').checked;
      if (pend && pend.id === id && pend.img !== undefined) patch.img = pend.img;
      if (isNew) Store.add('menu', { img: null, pic: '', own: scope === 'shared' ? null : scope, active: true, demo: false, outlet: true, ...patch }, SRC);
      else Store.update('menu', id, patch, SRC);
      toast(tx('Saved')); st.openId = null; pend = null; chips(); list();
      if (again) { st.openId = 'new'; list(); const n = $('.mi-new [data-f=name]', el); if (n) { n.scrollIntoView({ block: 'center' }); n.focus(); } }
    };

    el.onclick = e => {
      const mm = e.target.closest('[data-mm]');
      if (mm) {
        const a = mm.dataset.mm;
        if (a === 'pdf') exp(false); else if (a === 'share') exp(true);
        else if (a === 'scope') { scope = mm.dataset.s; st.cat = ''; st.openId = null; draw(); }
        else if (a === 'restore') restore();
        else if (a === 'sep') { makeSeparate(mm.dataset.s); draw(); }
        else if (a === 'unsep') { dropSeparate(mm.dataset.s); draw(); }
        return;
      }
      const b = e.target.closest('[data-mi]'); if (!b || b.tagName === 'INPUT') return;
      const a = b.dataset.mi, host = b.closest('[data-id]'), id = host && host.dataset.id;
      if (a === 'open') { st.openId = st.openId === id ? null : id; pend = null; list(); const f = $('.mi.open', el); if (f && st.openId) f.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      else if (a === 'new') { st.openId = 'new'; pend = null; list(); const n = $('.mi-new [data-f=name]', el); if (n) { n.scrollIntoView({ block: 'center' }); n.focus(); } }
      else if (a === 'cat') { st.cat = b.dataset.c; st.limit = 40; chips(); list(); }
      else if (a === 'more') { st.limit += 60; list(); }
      else if (a === 'cancel') close();
      else if (a === 'save') save($('.mi-form', host.closest('.mi') || el));
      else if (a === 'again') save($('.mi-form', host.closest('.mi') || el), true);
      else if (a === 'nophoto') { const fm = b.closest('.mi-form'); pend = { id: fm.dataset.id, img: null }; fm.querySelector('.mi-prev').src = MenuArt.src({ name: $('[data-f=name]', fm).value || '-', cat: $('[data-f=cat]', fm).value }); b.remove(); }
      else if (a === 'del') {
        const m = Store.menuItem(id);
        if (m && confirm(tx('Remove {n} from the menu? Sales already saved keep it.', { n: txn(m.name) }))) { Store.remove('menu', m.id, SRC); st.openId = null; chips(); list(); toast(tx('Removed')); }
      }
    };
    el.onchange = async e => {
      const t = e.target;
      if (t.dataset && t.dataset.mm === 'demo') {
        if (!t.checked && !confirm(tx('Remove the ready-made menu? Items you added yourself stay. You can turn it back on any time.'))) { t.checked = true; return; }
        setDemo(t.checked); return;
      }
      if (t.dataset && t.dataset.mi === 'active') { const id = t.closest('.mi').dataset.id; Store.update('menu', id, { active: t.checked }, SRC); t.closest('.mi').classList.toggle('mi-off', !t.checked); toast(tx('Saved')); return; }
      if (t.dataset && t.dataset.mi === 'photo' && t.files[0]) {
        const fm = t.closest('.mi-form'), prob = Safe.photoProblem(t.files[0]); if (prob) { toast(prob, 'err'); t.value = ''; return; }
        try { const img = await MenuArt.fromFile(t.files[0]); pend = { id: fm.dataset.id, img }; fm.querySelector('.mi-prev').src = img; toast(tx('Photo ready. Tap Save.')); }
        catch (err) { toast(tx('Could not read that photo'), 'err'); }
      }
    };
    el.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('.mi-form input')) { e.preventDefault(); save(e.target.closest('.mi-form')); } };

    draw();
    off = Store.on(src => { if (busy || src === SRC) return; if (src === 'sync' && !Store.changed.has('menu')) return; if (el.contains(document.activeElement) && document.activeElement.matches('input,select,textarea')) return; chips(); list(); });
    return stop;
  },
};
