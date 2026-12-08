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
  /* The Menu PDF: A4, one card per visible item (photo, name, price), built from the saved menu on the spot. */
  async pdf() {
    const items = Store.d.menu.filter(m => m.active);
    const imgs = await Promise.all(items.map(m => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = MenuArt.src(m); })));
    const C = Pdf.C, doc = new Pdf.Doc(), M = doc.M, IN = doc.inner;
    doc.footer = 'Kitchen Crayons';
    doc.rect(0, 0, doc.W, 10, C.saffron);
    doc.text('Kitchen Crayons', M, doc.y + 20, { size: 14, weight: 700, color: C.saffron });
    doc.text(tx('Menu'), M, doc.y + 66, { size: 40, weight: 800 });
    doc.text(tx('by') + ' Kitchen Crayons', M, doc.y + 90, { size: 14, color: C.muted });
    doc.text(tx('Updated {d}', { d: fmtDay(today()) + ' ' + today().slice(0, 4) }), M + IN, doc.y + 90, { size: 12, color: C.muted, align: 'right' });
    doc.y += 108; doc.hr(); doc.y += 20;
    if (!items.length) { doc.para(tx('No items on the menu yet.'), { size: 14, color: C.muted }); }
    const gap = 18, cw = (IN - gap) / 2, ch = 104;
    items.forEach((m, i) => {
      const col = i % 2; if (!col) doc.ensure(ch + 14);
      const x = M + col * (cw + gap), y = doc.y;
      doc.rect(x, y, cw, ch, C.tint, 12, C.line);
      const im = imgs[i];
      if (im) {
        const c = doc.x; c.save(); c.beginPath(); c.roundRect ? c.roundRect(x + 12, y + 12, 80, 80, 9) : c.rect(x + 12, y + 12, 80, 80); c.clip();
        const k = Math.max(80 / im.width, 80 / im.height), w = im.width * k, h = im.height * k;
        c.drawImage(im, x + 12 + (80 - w) / 2, y + 12 + (80 - h) / 2, w, h); c.restore();
      }
      doc.text(txn(m.name), x + 106, y + 48, { size: 16, weight: 700, max: cw - 118 });
      doc.text(inr(m.price), x + 106, y + 76, { size: 20, weight: 800, color: C.saffron });
      if (col || i === items.length - 1) doc.y += ch + 14;
    });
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
