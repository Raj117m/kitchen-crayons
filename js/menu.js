/*
 * Menu screens. One list in the Store; this file only draws it.
 *  - MenuUI.grid(): read-only picture grid (what customers would see)
 *  - MenuUI.editor(): edit name, price, picture, show/hide, "also sold at Swami"
 * Used by the Admin "Menu" tab and by the Cloud Kitchen screen: same data, same code.
 */
const MenuUI = {
  grid(el) {
    const items = Store.d.menu.filter(m => m.active);
    el.innerHTML = items.length ? `<div class="menu-grid">${items.map(m => `
      <div class="menu-tile">
        <div class="ph"><img src="${MenuArt.src(m)}" alt="${esc(txn(m.name))}" loading="lazy"></div>
        <div class="mt-row"><span class="mt-name">${esc(txn(m.name))}</span><span class="mt-price">${inr(m.price)}</span></div>
      </div>`).join('')}</div>` : `<p class="muted">${tx('No items on the menu yet.')}</p>`;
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
            <label class="lbl">${tx('Price (₹)')}<input type="number" inputmode="numeric" min="0" step="1" data-f="price" max="100000" value="${m.price}"></label>
            <label class="check"><input type="checkbox" data-f="active" ${m.active ? 'checked' : ''}> ${tx('Show on menu')}</label>
            <label class="check"><input type="checkbox" data-f="outlet" ${m.outlet ? 'checked' : ''}> ${tx('Also sold at Swami outlet')}</label>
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
      }
    };
    /* Redraw when someone else (another tab, another screen) changes the menu. */
    return Store.on(src => { if (src !== SRC) draw(); });
  },
};
