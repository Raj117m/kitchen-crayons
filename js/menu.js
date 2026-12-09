/*
 * Menu screens. One list in the Store; this file only draws it.
 *  - The menu is grouped in categories (Tortilla Wraps, Main Course, Burgers...). A category opens when tapped,
 *    and a search box finds an item across all of them.
 *  - MenuUI.manager(): the whole Menu section. Items shown normally, a big Edit button that makes everything
 *    editable, Done to save, "Export PDF" (named "Menu by Kitchen Crayons") built from the saved menu on the spot.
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
    const q = open.q;
    el.innerHTML = groups.map(g => `<details class="mm-cat" data-cat="${esc(g.id)}"${q || open.set.has(g.id) ? ' open' : ''}><summary><span>${esc(g.label)}</span><small>${g.items.length}</small></summary><div class="mm-cat-in"></div></details>`).join('')
      || `<p class="muted">${tx('Nothing matches your search.')}</p>`;
    const fillOne = d => { const g = groups.find(x => x.id === d.dataset.cat); const box = $('.mm-cat-in', d); if (g && !box.dataset.done) { box.innerHTML = fill(g); box.dataset.done = '1'; } };
    $$('details[open]', el).forEach(fillOne);
    $$('details', el).forEach(d => d.addEventListener('toggle', () => { if (d.open) { open.set.add(d.dataset.cat); fillOne(d); } else open.set.delete(d.dataset.cat); }));
  },

  grid(el, scope = 'shared', q = '', open = { set: new Set(), q: '' }) {
    const groups = MenuUI.groups(scope, q); open.q = (q || '').trim();
    if (!Store.scopeItems(scope).some(m => m.active)) { el.innerHTML = `<p class="muted">${tx('No items on the menu yet.')}</p>`; return; }
    MenuUI.cats(el, groups.map(g => ({ ...g, items: g.items.filter(m => m.active) })).filter(g => g.items.length), g => `<div class="menu-grid">${g.items.map(MenuUI.tile).join('')}</div>`, open);
  },

  /* Edit name, price, picture, category, show/hide, "also sold at Swamy", remove. scope = 'shared' or an outlet that has its own menu. */
  editor(el, scope = 'shared', open = { set: new Set(), q: '' }) {
    const SRC = 'menu-editor';
    const catOpts = cur => REAL_MENU.cats.map(c => `<option value="${c.id}"${c.id === cur ? ' selected' : ''}>${esc(tx(c.label))}</option>`).join('') + `<option value=""${!cur || !REAL_MENU.cats.some(c => c.id === cur) ? ' selected' : ''}>${tx('Other items')}</option>`;
    const card = m => `
        <div class="me-card${m.active ? '' : ' me-off'}" data-id="${m.id}">
          <div class="me-img">
            <img src="${MenuArt.src(m)}" alt="" loading="lazy" decoding="async">
            <label class="btn btn-small btn-ghost">${tx(m.img ? 'Change photo' : 'Add photo')}<input type="file" accept="image/*" hidden data-act="photo"></label>
            ${m.img ? `<button class="linklike" data-act="art">${tx('Remove my photo')}</button>` : ''}
          </div>
          <div class="me-fields">
            <label class="lbl">${tx('Item name')}<input type="text" data-f="name" value="${esc(m.name)}" maxlength="60"></label>
            <label class="lbl">${tx('Name in Hindi (optional)')}<input type="text" data-f="nameHi" maxlength="60" value="${esc(m.nameHi || '')}" placeholder="${esc(I18N.auto(m.name))}"></label>
            <label class="lbl">${tx('Price (₹)')}<input type="number" inputmode="numeric" min="0" step="1" data-f="price" max="100000" value="${m.price}"></label>
            <label class="lbl">${tx('Group')}<select data-f="cat">${catOpts(m.cat)}</select></label>
            <label class="check"><input type="checkbox" data-f="active" ${m.active ? 'checked' : ''}> ${tx('Show on menu')}</label>
            ${scope === 'shared' ? `<label class="check"><input type="checkbox" data-f="outlet" ${m.outlet ? 'checked' : ''}> ${tx('Also sold at Swamy outlet')}</label>` : ''}
            <button class="linklike danger" data-act="del">${tx('Remove this item')}</button>
          </div>
        </div>`;
    const draw = () => {
      const groups = MenuUI.groups(scope, open.q);
      MenuUI.cats($('.me-list', el), groups, g => `<div class="menu-edit">${g.items.map(card).join('')}<button class="btn btn-ghost btn-wide" data-act="add" data-cat="${esc(g.id)}">${tx('+ Add an item to this group')}</button></div>`, open);
    };
    el.innerHTML = `<div class="mm-search"><input type="search" id="mm-q" placeholder="${tx('Search the menu')}" value="${esc(open.q)}" autocomplete="off"></div>
      <div class="me-list"></div><button class="btn btn-ghost btn-wide" data-act="addnew">${tx('+ Add a menu item')}</button>`;
    draw();
    const q = $('#mm-q', el); let qt = 0;
    q.oninput = () => { clearTimeout(qt); qt = setTimeout(() => { open.q = q.value.trim(); draw(); }, 160); };

    const add = cat => {
      const m = Store.add('menu', { name: tx('New item'), price: 50, img: null, pic: '', cat: cat || '', own: scope === 'shared' ? null : scope, active: true, demo: false, outlet: true }, SRC);
      open.set.add(cat || ''); open.q = ''; q.value = ''; draw();
      const inp = $(`.me-card[data-id="${m.id}"] input[data-f=name]`, el); if (inp) { inp.scrollIntoView({ block: 'center' }); inp.focus(); inp.select(); }
    };
    el.onchange = async e => {
      const t = e.target, cardEl = t.closest('.me-card'); if (!cardEl) return;
      const id = cardEl.dataset.id;
      if (t.dataset.f === 'name') {
        const v = Safe.text(t.value, Safe.LIM.name);
        if (!v) { toast(tx('Item name cannot be empty'), 'err'); t.value = Store.menuItem(id).name; return; }
        Store.update('menu', id, { name: v }, SRC); toast(tx('Saved'));
      } else if (t.dataset.f === 'nameHi') {
        Store.update('menu', id, { nameHi: Safe.text(t.value, Safe.LIM.name) }, SRC); toast(tx('Saved'));
      } else if (t.dataset.f === 'price') {
        const v = Safe.amount(t.value, Safe.LIM.price);
        if (v === null || v === 'big') { toast(tx(v === 'big' ? 'Price is too high' : 'Enter a price of 0 or more'), 'err'); t.value = Store.menuItem(id).price; return; }
        Store.update('menu', id, { price: v }, SRC); toast(tx('Price saved'));
      } else if (t.dataset.f === 'cat') {
        const m = Store.menuItem(id), pic = m.img || !m.pic ? m.pic : m.pic;
        Store.update('menu', id, { cat: t.value, pic }, SRC); draw(); toast(tx('Saved'));
      } else if (t.dataset.f === 'active' || t.dataset.f === 'outlet') {
        Store.update('menu', id, { [t.dataset.f]: t.checked }, SRC); cardEl.classList.toggle('me-off', t.dataset.f === 'active' && !t.checked); toast(tx('Saved'));
      } else if (t.dataset.act === 'photo' && t.files[0]) {
        const prob = Safe.photoProblem(t.files[0]); if (prob) { toast(prob, 'err'); t.value = ''; return; }
        try { const img = await MenuArt.fromFile(t.files[0]); Store.update('menu', id, { img }, SRC); draw(); toast(tx('Photo saved')); }
        catch (err) { toast(tx('Could not read that photo'), 'err'); }
      }
    };
    el.onclick = e => {
      const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'INPUT') return;
      if (b.dataset.act === 'add') add(b.dataset.cat);
      else if (b.dataset.act === 'addnew') add('');
      else if (b.dataset.act === 'art') { Store.update('menu', b.closest('.me-card').dataset.id, { img: null }, SRC); draw(); }
      else if (b.dataset.act === 'del') {
        const m = Store.menuItem(b.closest('.me-card').dataset.id);
        if (m && confirm(tx('Remove {n} from the menu? Sales already saved keep it.', { n: txn(m.name) }))) { Store.remove('menu', m.id, SRC); draw(); toast(tx('Removed')); }
      }
    };
    /* Redraw when someone else changes the menu (another phone, another tab) - but never while a menu change is not in it. */
    return Store.on(src => { if (src === SRC) return; if (src === 'sync' && !Store.changed.has('menu')) return; if (!el.contains(document.activeElement)) draw(); });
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

  /* The whole Menu section. View: items as they are + a big Edit button + Export PDF. Edit: everything editable, Done saves. */
  manager(el, opts = {}) {
    let off = null, saved = false, busy = false, scope = 'shared';
    const open = { set: new Set(), q: '' };
    const multi = opts.scopes !== false && APP_MODE === 'owner';
    const stop = () => { if (off) { off(); off = null; } };
    const demoOn = () => Store.d.menu.some(m => m.demo);
    const sw = () => `<label class="switch"><input type="checkbox" data-mm="demo" ${demoOn() ? 'checked' : ''}><span class="sw" aria-hidden="true"></span><span class="swt"><b>${tx('Kitchen Crayons menu')}</b><small>${tx('The ready-made menu with photos. Turn off to start with a blank menu.')}</small></span></label>`;
    /* Off: the ready-made items go (items she added herself stay). On: they come back. */
    const setDemo = on => {
      if (on) { const have = new Set(Store.d.menu.map(m => m.id)); const add = Seed.menu().filter(m => !have.has(m.id)); if (add.length) Store.addMany('menu', add, 'menu-demo'); toast(tx('Kitchen Crayons menu is on')); }
      else { Store.d.menu.filter(m => m.demo).forEach(m => Store.remove('menu', m.id, 'menu-demo')); toast(tx('Menu is off. Your menu is blank.')); }
    };
    /* + Separate menu: a place gets its own copy of the shared menu to change freely. */
    const makeSeparate = o => {
      const copies = Store.scopeItems('shared').map(m => ({ ...m, id: uid(), own: o, outlet: true, demo: false }));
      Store.addMany('menu', copies, 'menu-scope'); scope = o; toast(tx('{n} now has its own menu', { n: tx(Store.outlet(o).short) }));
    };
    const dropSeparate = o => {
      if (!confirm(tx('Remove the separate menu of {n}? It goes back to the shared menu.', { n: tx(Store.outlet(o).short) }))) return;
      Store.scopeItems(o).forEach(m => Store.remove('menu', m.id, 'menu-scope')); scope = 'shared';
    };
    const scopeBar = () => {
      if (!multi) return '';
      const own = Store.OUTLETS.filter(o => Store.hasOwnMenu(o.id));
      const plus = Store.OUTLETS.filter(o => !Store.hasOwnMenu(o.id));
      return `<div class="mm-scope"><button class="chip${scope === 'shared' ? ' on' : ''}" data-mm="scope" data-s="shared">${tx(own.length ? 'Shared menu' : 'Menu for both places')}</button>
        ${own.map(o => `<button class="chip${scope === o.id ? ' on' : ''}" data-mm="scope" data-s="${o.id}">${tx('{n} own menu', { n: tx(o.short) })}</button>`).join('')}
        ${plus.map(o => `<button class="chip plus" data-mm="sep" data-s="${o.id}" title="${tx('Give {n} a menu of its own', { n: tx(o.short) })}">+ ${tx('Separate menu for {n}', { n: tx(o.short) })}</button>`).join('')}
        ${scope !== 'shared' ? `<button class="linklike danger" data-mm="unsep" data-s="${scope}">${tx('Remove this separate menu')}</button>` : ''}</div>`;
    };
    const exp = async (share) => {
      if (busy) return; busy = true;
      try {
        const r = await MenuUI.pdf();
        if (share) await Pdf.share(r.blob, r.name, tx('Menu by Kitchen Crayons')); else { Pdf.save(r.blob, r.name); toast(tx('Menu saved as PDF')); }
      } catch (e) { console.error(e); toast(tx('Could not make the menu PDF'), 'err'); }
      busy = false;
    };
    function drawView() {
      const shown = Store.scopeItems(scope).filter(m => m.active).length;
      const hidden = Store.scopeItems(scope).length - shown;
      el.innerHTML = `<div class="mm-sum"><b>${shown}</b><span>${txp(shown, 'item on the menu', 'items on the menu')}</span></div>
        <div class="mm-bar">
          <button class="btn btn-big" data-mm="edit">${ICON.edit}${tx('Edit menu')}</button>
          <button class="btn btn-big btn-ghost" data-mm="pdf"${Store.d.menu.some(m => m.active && !m.own) ? '' : ' disabled'}>${ICON.pdf}${tx('Export PDF: Menu by Kitchen Crayons')}</button>
          ${Pdf.canShareFiles() ? `<button class="btn btn-big btn-ghost" data-mm="share"${Store.d.menu.some(m => m.active && !m.own) ? '' : ' disabled'}>${ICON.send}${tx('Send on WhatsApp')}</button>` : ''}
        </div>
        ${scopeBar()}${sw()}
        <div class="mm-search"><input type="search" id="mm-vq" placeholder="${tx('Search the menu')}" value="${esc(open.q)}" autocomplete="off"></div>
        <div class="mm-view"></div>
        ${shown ? '' : `<div class="mm-empty"><p class="muted">${tx('Your menu is empty. Add your first item.')}</p><button class="btn btn-big" data-mm="first">${tx('Add your first item')}</button></div>`}
        ${hidden ? `<p class="muted small">${txp(hidden, '{n} item is hidden from the menu. Tap Edit menu to show it.', '{n} items are hidden from the menu. Tap Edit menu to show them.')}</p>` : ''}`;
      const view = $('.mm-view', el), q = $('#mm-vq', el); let qt = 0;
      MenuUI.grid(view, scope, open.q, open);
      q.oninput = () => { clearTimeout(qt); qt = setTimeout(() => { open.q = q.value.trim(); MenuUI.grid(view, scope, open.q, open); }, 160); };
    }
    function view() {
      stop(); drawView();
      /* subscribe once per mode (never from inside a redraw: a Set visits entries added while it is being walked) */
      off = Store.on(src => { if (busy) return; if (src === 'sync' && !Store.changed.has('menu')) return; if (!el.contains(document.activeElement) || document.activeElement.tagName !== 'INPUT') drawView(); });
    }
    function edit() {
      stop(); saved = false;
      el.innerHTML = `<div class="mm-editbar"><div><b>${tx('Editing menu')}</b><small>${tx('Everything saves as you type.')}</small></div><button class="btn btn-green" data-mm="done">${tx('Done')}</button></div>
        ${scopeBar()}
        <div class="mm-edit"></div>
        <div class="mm-bar"><button class="btn btn-big btn-green" data-mm="done">${tx('Done')}</button></div>`;
      off = MenuUI.editor($('.mm-edit', el), scope, open);
    }
    el.onclick = e => {
      const b = e.target.closest('[data-mm]'); if (!b) return;
      const a = b.dataset.mm, editing = !!$('.mm-editbar', el);
      if (a === 'edit') { Motion.swap(el, edit); }
      else if (a === 'done') { saved = true; Motion.swap(el, view); toast(tx('Menu saved')); }
      else if (a === 'first') { Motion.swap(el, () => { edit(); const add = $('[data-act=addnew]', el); if (add) add.click(); }); }
      else if (a === 'pdf') exp(false);
      else if (a === 'share') exp(true);
      else if (a === 'scope') { scope = b.dataset.s; open.set.clear(); editing ? edit() : drawView(); }
      else if (a === 'sep') { makeSeparate(b.dataset.s); editing ? edit() : view(); }
      else if (a === 'unsep') { dropSeparate(b.dataset.s); editing ? edit() : view(); }
    };
    el.onchange = e => {
      const t = e.target; if (!t.dataset || t.dataset.mm !== 'demo') return;
      if (!t.checked && !confirm(tx('Remove the ready-made menu? Items you added yourself stay. You can turn it back on any time.'))) { t.checked = true; return; }
      setDemo(t.checked);
    };
    view();
    return stop;
  },
};
