/*
 * Menu screens. One list in the Store; this file only draws it.
 *  - MenuUI.grid(): read-only picture grid (what customers would see)
 *  - MenuUI.editor(): edit name, price, picture, show/hide, "also sold at Swami", remove an item
 *  - MenuUI.manager(): the whole Menu section: items shown normally, a big Edit button that makes
 *    everything editable, Done to save, and always an "Export PDF" button ("Menu by Kitchen Crayons")
 *  - MenuUI.pdf(): builds that PDF from whatever is saved right now, so it is always up to date
 * Used by the Admin "Menu" tab and by the Cloud Kitchen screen: same data, same code.
 */
const MenuUI = {
  grid(el) {
    const items = Store.d.menu.filter(m => m.active);
    el.innerHTML = items.length ? `<div class="menu-grid">${items.map(m => `
      <article class="menu-tile">
        <div class="ph"><img src="${MenuArt.src(m)}" alt="${esc(txn(m.name))}" loading="lazy"><span class="mt-price">${inr(m.price)}</span></div>
        <div class="mt-body"><span class="mt-name">${esc(txn(m.name))}</span><span class="mt-tag${m.outlet ? '' : ' k'}">${tx(m.outlet ? 'Both places' : 'Cloud kitchen only')}</span></div>
      </article>`).join('')}</div>` : `<p class="muted">${tx('No items on the menu yet.')}</p>`;
  },

  editor(el) {
    const SRC = 'menu-editor';
    const draw = () => {
      const items = Store.d.menu;
      el.innerHTML = `<div class="menu-edit">${items.map(m => `
        <div class="me-card${m.active ? '' : ' me-off'}" data-id="${m.id}">
          <div class="me-img">
            <img src="${MenuArt.src(m)}" alt="">
            <label class="btn btn-small btn-ghost">${tx(MenuArt.hasPhoto(m) ? 'Change photo' : 'Add photo')}<input type="file" accept="image/*" hidden data-act="photo"></label>
            ${m.img ? `<button class="linklike" data-act="art">${tx('Remove my photo')}</button>` : ''}
          </div>
          <div class="me-fields">
            <label class="lbl">${tx('Item name')}<input type="text" data-f="name" value="${esc(m.name)}" maxlength="40"></label>
            <label class="lbl">${tx('Name in Hindi (optional)')}<input type="text" data-f="nameHi" maxlength="40" value="${esc(m.nameHi || '')}" placeholder="${esc(I18N.auto(m.name))}"></label>
            <label class="lbl">${tx('Price (₹)')}<input type="number" inputmode="numeric" min="0" step="1" data-f="price" max="100000" value="${m.price}"></label>
            <label class="check"><input type="checkbox" data-f="active" ${m.active ? 'checked' : ''}> ${tx('Show on menu')}</label>
            <label class="check"><input type="checkbox" data-f="outlet" ${m.outlet ? 'checked' : ''}> ${tx('Also sold at Swami outlet')}</label>
            <button class="linklike danger" data-act="del">${tx('Remove this item')}</button>
          </div>
        </div>`).join('')}
        <button class="btn btn-ghost btn-wide" data-act="add">${tx('+ Add a menu item')}</button>
      </div>`;
    };
    draw();

    el.onchange = async e => {
      const t = e.target, card = t.closest('.me-card'); if (!card) return;
      const id = card.dataset.id;
      if (t.dataset.f === 'name') {
        const v = Safe.text(t.value, Safe.LIM.name);
        if (!v) { toast(tx('Item name cannot be empty'), 'err'); t.value = Store.menuItem(id).name; return; }
        Store.update('menu', id, { name: v }, SRC); draw(); toast(tx('Saved'));
      } else if (t.dataset.f === 'nameHi') {
        Store.update('menu', id, { nameHi: Safe.text(t.value, Safe.LIM.name) }, SRC); toast(tx('Saved'));
      } else if (t.dataset.f === 'price') {
        const v = Safe.amount(t.value, Safe.LIM.price);
        if (v === null || v === 'big') { toast(tx(v === 'big' ? 'Price is too high' : 'Enter a price of 0 or more'), 'err'); t.value = Store.menuItem(id).price; return; }
        Store.update('menu', id, { price: v }, SRC); toast(tx('Price saved'));
      } else if (t.dataset.f === 'active' || t.dataset.f === 'outlet') {
        Store.update('menu', id, { [t.dataset.f]: t.checked }, SRC); draw(); toast(tx('Saved'));
      } else if (t.dataset.act === 'photo' && t.files[0]) {
        const prob = Safe.photoProblem(t.files[0]); if (prob) { toast(prob, 'err'); t.value = ''; return; }
        try { const img = await MenuArt.fromFile(t.files[0]); Store.update('menu', id, { img }, SRC); draw(); toast(tx('Photo saved')); }
        catch (err) { toast(tx('Could not read that photo'), 'err'); }
      }
    };
    el.onclick = e => {
      const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'INPUT') return;
      if (b.dataset.act === 'add') {
        Store.add('menu', { name: tx('New item'), price: 50, img: null, active: true, outlet: false }, SRC); draw();
        const last = $$('.me-card input[data-f=name]', el).pop(); if (last) { last.focus(); last.select(); }
      } else if (b.dataset.act === 'art') {
        Store.update('menu', b.closest('.me-card').dataset.id, { img: null }, SRC); draw();
      } else if (b.dataset.act === 'del') {
        const m = Store.menuItem(b.closest('.me-card').dataset.id);
        if (m && confirm(tx('Remove {n} from the menu? Sales already saved keep it.', { n: txn(m.name) }))) { Store.remove('menu', m.id, SRC); draw(); toast(tx('Removed')); }
      }
    };
    /* Redraw when someone else (another tab, another screen) changes the menu. */
    return Store.on(src => { if (src !== SRC) draw(); });
  },
  /* The Menu PDF: a dark, warm poster. Gold frame, serif title, one photo card per item (two a row, a last odd one wide).
     Built from the saved menu on the spot, so it is always current. Pages are pictures, so English and Hindi both come out right. */
  async pdf() {
    const items = Store.d.menu.filter(m => m.active);
    const imgs = await Promise.all(items.map(m => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = MenuArt.src(m); })));
    const doc = new Pdf.Doc(), W = doc.W, H = 1123;
    const SERIF = 'Georgia, "Times New Roman", "Segoe UI", "Nirmala UI", "Noto Sans Devanagari", serif';
    const GOLD = '#D9A66B', GOLD_L = '#EBC48F', CREAM = '#FBEBD3', CARD1 = '#33232F', CARD2 = '#241823';
    doc.noNum = true;
    const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    const leaf = (c, x, y, len, ang) => { c.save(); c.translate(x, y); c.rotate(ang); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * .5, -len * .28, len, 0); c.quadraticCurveTo(len * .5, len * .28, 0, 0); c.fill(); c.restore(); };
    const sprig = (c, x, y, ang, n, size) => { c.save(); c.translate(x, y); c.rotate(ang); c.strokeStyle = GOLD; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(size * 2, size * .3, size * 4.4, 0); c.stroke(); c.fillStyle = 'rgba(217,166,107,.85)';
      for (let i = 0; i < n; i++) { const px = size * (.4 + i * (4 / n)); leaf(c, px, 0, size * 1.1, -.9); leaf(c, px + size * .3, 0, size * 1.1, .9); } leaf(c, size * 4.4, 0, size * 1.1, 0); c.restore(); };
    const background = (first) => {
      const c = doc.x;
      const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2B1C28'); g.addColorStop(1, '#170F18'); c.fillStyle = g; c.fillRect(0, 0, W, H);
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
    const divider = (cx, y) => {
      const c = doc.x; c.strokeStyle = GOLD; c.lineWidth = 1.2; c.beginPath(); c.moveTo(cx - 150, y); c.lineTo(cx - 24, y); c.moveTo(cx + 24, y); c.lineTo(cx + 150, y); c.stroke();
      c.fillStyle = GOLD; c.save(); c.translate(cx, y); c.rotate(Math.PI / 4); c.fillRect(-5, -5, 10, 10); c.restore();
    };
    const header = () => {
      background(true);
      const cx = W / 2; hat(cx, 38);
      doc.text('Kitchen Crayons', cx, 140, { size: 38, family: SERIF, color: GOLD_L, align: 'center' });
      doc.text(tx('Menu').toUpperCase(), cx, 238, { size: 112, family: SERIF, weight: 400, color: CREAM, align: 'center' });
      divider(cx, 276);
      doc.text(tx('Updated'), W - 52, 74, { size: 13, family: SERIF, color: CREAM, align: 'right' });
      doc.text(fmtDay(today()) + ' ' + today().slice(0, 4), W - 52, 94, { size: 13, family: SERIF, color: CREAM, align: 'right' });
      doc.x.fillStyle = GOLD; doc.x.fillRect(W - 52 - 120, 106, 120, 1);
      doc.y = 330;
    };
    const small = () => { doc.add(); background(false); doc.text('Kitchen Crayons', W / 2, 62, { size: 24, family: SERIF, color: GOLD_L, align: 'center' }); divider(W / 2, 80); doc.y = 112; };
    header();
    if (!items.length) { doc.text(tx('No items on the menu yet.'), W / 2, doc.y + 60, { size: 20, family: SERIF, color: CREAM, align: 'center' }); }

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
      const lines = doc.wrap(txn(m.name), tw, { size: 25, family: SERIF }).slice(0, 2);
      lines.forEach((l, i) => doc.text(l, tx0, y + 62 + i * 30, { size: 25, family: SERIF, color: CREAM, max: tw }));
      const price = inr(m.price), pwid = Math.max(96, doc.width(price, { size: 26, family: SERIF }) + 40), py = y + ch - 76;
      c.strokeStyle = GOLD; c.lineWidth = 1.6; rr(c, x + w - pwid - 18, py, pwid, 46, 23); c.stroke();
      doc.text(price, x + w - 18 - pwid / 2, py + 32, { size: 26, family: SERIF, color: CREAM, align: 'center' });
    };
    for (let i = 0; i < items.length; i += 2) {
      if (doc.y + ch > H - 44) small();
      const lone = i === items.length - 1 && items.length % 2 === 1 && items.length > 1;
      if (lone) { const w = Math.round((W - 2 * PADX) * .82); card((W - w) / 2, doc.y, w, items[i], imgs[i]); }
      else {
        card(PADX, doc.y, cw, items[i], imgs[i]);
        if (items[i + 1]) card(PADX + cw + GAP, doc.y, cw, items[i + 1], imgs[i + 1]);
      }
      doc.y += ch + 18;
    }
    return { blob: doc.blob(), name: 'Menu by Kitchen Crayons.pdf' };
  },

  /* The whole Menu section. View: items as they are + a big Edit button + Export PDF. Edit: everything editable, Done saves. */
  manager(el) {
    let off = null, saved = false, busy = false;
    const stop = () => { if (off) { off(); off = null; } };
    const demoOn = () => Store.d.menu.some(m => m.demo);
    const sw = () => `<label class="switch"><input type="checkbox" data-mm="demo" ${demoOn() ? 'checked' : ''}><span class="sw" aria-hidden="true"></span><span class="swt"><b>${tx('Demo menu')}</b><small>${tx('Sample dishes and photos. Turn off to start with a blank menu.')}</small></span></label>`;
    /* Off: the sample dishes go and the menu is a blank canvas (her own items stay). On: they come back. */
    const setDemo = on => {
      if (on) { const have = new Set(Store.d.menu.map(m => m.id)); Seed.menu().filter(m => !have.has(m.id)).forEach(m => Store.add('menu', m, 'menu-demo')); toast(tx('Demo menu is on')); }
      else { Store.d.menu.filter(m => m.demo).forEach(m => Store.remove('menu', m.id, 'menu-demo')); toast(tx('Demo menu is off. Your menu is blank.')); }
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
      const hidden = Store.d.menu.filter(m => !m.active).length;
      const shown = Store.d.menu.filter(m => m.active).length;
      el.innerHTML = `<div class="mm-sum"><b>${shown}</b><span>${txp(shown, 'item on the menu', 'items on the menu')}</span></div>
        <div class="mm-bar">
          <button class="btn btn-big" data-mm="edit">${ICON.edit}${tx('Edit menu')}</button>
          <button class="btn btn-big btn-ghost" data-mm="pdf"${Store.d.menu.some(m => m.active) ? '' : ' disabled'}>${ICON.pdf}${tx('Export PDF: Menu by Kitchen Crayons')}</button>
          ${Pdf.canShareFiles() ? `<button class="btn btn-big btn-green" data-mm="share"${Store.d.menu.some(m => m.active) ? '' : ' disabled'}>${ICON.send}${tx('Send on WhatsApp')}</button>` : ''}
        </div>
        ${sw()}
        ${saved ? `<div class="msg good"><span class="tick"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><div><b>${tx('Menu saved.')}</b> ${tx('The PDF below always has the latest menu.')}</div></div>` : ''}
        <div class="mm-view"></div>
        ${Store.d.menu.some(m => m.active) ? '' : `<div class="mm-empty"><p class="muted">${tx('Your menu is empty. Add your first item.')}</p><button class="btn btn-big" data-mm="first">${tx('Add your first item')}</button></div>`}
        ${hidden ? `<p class="muted small">${txp(hidden, '{n} item is hidden from the menu. Tap Edit menu to show it.', '{n} items are hidden from the menu. Tap Edit menu to show them.')}</p>` : ''}`;
      MenuUI.grid($('.mm-view', el));
    }
    function view() {
      stop(); drawView();
      /* subscribe once per mode (never from inside a redraw: a Set visits entries added while it is being walked) */
      off = Store.on(() => { if (!busy) drawView(); });
    }
    function edit() {
      stop(); saved = false;
      el.innerHTML = `<div class="mm-editbar"><div><b>${tx('Editing menu')}</b><small>${tx('Everything saves as you type.')}</small></div><button class="btn btn-green" data-mm="done">${tx('Done')}</button></div>
        ${sw()}
        <div class="mm-edit"></div>
        <div class="mm-bar"><button class="btn btn-big btn-green" data-mm="done">${tx('Done')}</button></div>`;
      off = MenuUI.editor($('.mm-edit', el));
    }
    el.onclick = e => {
      const b = e.target.closest('[data-mm]'); if (!b) return;
      const a = b.dataset.mm;
      if (a === 'edit') { Motion.swap(el, edit); }
      else if (a === 'done') { saved = true; Motion.swap(el, view); toast(tx('Menu saved')); }
      else if (a === 'first') { Motion.swap(el, () => { edit(); const add = $('[data-act=add]', el); if (add) add.click(); }); }
      else if (a === 'pdf') exp(false);
      else if (a === 'share') exp(true);
    };
    el.onchange = e => {
      const t = e.target; if (!t.dataset || t.dataset.mm !== 'demo') return;
      if (!t.checked && !confirm(tx('Remove the sample dishes? Items you added yourself stay. You can turn the demo menu back on any time.'))) { t.checked = true; return; }
      setDemo(t.checked);
    };
    view();
    return stop;
  },
};
