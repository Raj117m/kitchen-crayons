/* Tiny hash router. Staff app: #/  #/outlet  #/kitchen.  Owner app: #/admin[/dashboard|commission|menu|invoice|records] and the same outlet screens. */
let _cleanup = null, _lastPage = null, _lastTab = null;
const ADMIN_ORDER = ['dashboard', 'commission', 'menu', 'invoice', 'records'];

function route(instant) {
  if (FRAMED) return;   // never draw inside another site's frame (js/guard.js)
  const parts = (location.hash.replace(/^#\/?/, '') || '').split('/');
  let page = parts[0] || 'home', tab = parts[1] || 'dashboard';
  /* the staff app has no owner screens at all; the owner app opens on the dashboard */
  if (APP_MODE === 'staff' && page === 'admin') { location.replace('#/'); return; }
  if (APP_MODE === 'owner' && page === 'home') { location.replace('#/admin'); return; }
  if (!['home', 'outlet', 'kitchen', 'admin'].includes(page)) { location.replace(APP_MODE === 'owner' ? '#/admin' : '#/'); return; }
  /* moving between owner tabs: no pixel cover, the content slides sideways instead (up and down on a laptop) */
  const tabMove = _lastPage === 'admin' && page === 'admin' && Lock.isOpen();
  const dir = tabMove ? Math.sign(ADMIN_ORDER.indexOf(tab) - ADMIN_ORDER.indexOf(_lastTab || 'dashboard')) : 0;
  _lastPage = page; _lastTab = tab;
  if (tabMove) { const cur = $('#app'); if (cur._admSwitch && cur.querySelector('.a-shell') && cur._admSwitch(tab, dir || 1)) return; }
  Motion.transition(() => {
    const app = $('#app');
    if (_cleanup) { try { _cleanup(); } catch (e) { /* ignore */ } _cleanup = null; }
    app.className = 'page-' + page;
    const scope = page === 'outlet' ? 'swami' : page;
    if ((page === 'outlet' || page === 'kitchen') && !Lock.isOpen(scope)) { app.className = 'page-admin'; _cleanup = Lock.render(app, () => route(), scope); return; }
    if (page === 'outlet') _cleanup = renderWorker(app, 'swami');
    else if (page === 'kitchen') _cleanup = renderWorker(app, 'kitchen');
    else if (page === 'admin') _cleanup = renderAdmin(app, parts[1]);
    else renderHome(app);
    Motion.entered(app, tabMove ? dir || 1 : 0);
    Motion.countUp(app);
    Explain.refresh();
  }, instant);
}

const creditsLine = () => `<a href="credits.html">${tx('Food photographs: Wikimedia Commons contributors (stand-ins)')}</a>`;

function renderHome(app) {
  const step = (n, h, p) => `<div class="how-step"><span class="hn">${n}</span><h3>${tx(h)}</h3><p>${tx(p)}</p></div>`;
  app.innerHTML = `
  <section class="home">
    <div class="home-hero">
      <div class="label">${esc(tx('Kitchen Crayons'))}</div>
      <h1>${tx('Every rupee, from the cart to the <em>kitchen</em>.')}</h1>
      <p class="lead">${tx('Pick your place, enter your PIN, and add what was sold and what was bought.')}</p>
      <div class="sticks" aria-hidden="true"><img src="assets/photos/pav-bhaji.webp" alt=""><img src="assets/photos/masala-dosa.webp" alt=""><img src="assets/photos/masala-chai.webp" alt=""></div>
    </div>
    <nav class="h-cards" aria-label="${tx('Screens')}">
      <a class="h-card" href="#/outlet"><img src="assets/photos/hero-outlet.webp" alt=""><span><span class="who">${tx('For cart staff')}</span><b>${tx('Swamy outlet')}</b><small>${tx("Enter today's sales, add what was bought")}</small></span><span class="go" aria-hidden="true">→</span></a>
      <a class="h-card" href="#/kitchen"><img src="assets/photos/hero-kitchen.webp" alt=""><span><span class="who">${tx('For kitchen staff')}</span><b>${tx('Cloud kitchen')}</b><small>${tx('The same steps, plus the menu and invoices')}</small></span><span class="go" aria-hidden="true">→</span></a>
    </nav>
    <section class="how" id="how">
      <h2>${tx('How it works')}</h2>
      <div class="how-row">
        ${step(1, 'Staff enter', 'Tap what was sold, and photograph the bill for what was bought.')}
        ${step(2, 'One shared list', 'Everything lands in one place. The menu is a single list, so a price change shows everywhere at once.')}
        ${step(3, 'Owner sees', 'Revenue, spending, profit, staff commission, PDF reports and invoices, on the owner app.')}
      </div>
    </section>
  </section>
  <footer class="foot">${creditsLine()}</footer>`;
}

window.addEventListener('hashchange', () => route());

/* Swipe sideways on a phone to move between the owner tabs (not on tables, chips, inputs or anything that scrolls sideways) */
(() => {
  let x0 = 0, y0 = 0, t0 = 0, ok = false;
  const stuck = el => { for (let n = el; n && n !== document.body; n = n.parentElement) { if (n.matches && n.matches('input,textarea,select,.tbl-wrap,.mi-chips,.seg,[data-noswipe]')) return true; if (n.scrollWidth > n.clientWidth + 4 && /(auto|scroll)/.test(getComputedStyle(n).overflowX)) return true; } return false; };
  document.addEventListener('touchstart', e => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); ok = e.touches.length === 1 && innerWidth < 900 && (!!document.querySelector('.a-shell') || !!document.querySelector('.w-bar')) && !stuck(e.target); }, { passive: true });
  document.addEventListener('touchend', e => {
    if (!ok) return; ok = false;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (Math.abs(dx) < 80 || Math.abs(dx) < Math.abs(dy) * 1.8 || Date.now() - t0 > 700 || x0 < 24) return;
    const app = document.getElementById('app'); if (app._wStep) { app._wStep(dx < 0 ? 1 : -1); return; }
    const parts = location.hash.replace(/^#\/?/, '').split('/'); if (parts[0] !== 'admin') return;
    const i = ADMIN_ORDER.indexOf(parts[1] || 'dashboard'), n = ADMIN_ORDER[i + (dx < 0 ? 1 : -1)];
    if (n) location.hash = '#/admin/' + n;
  }, { passive: true });
})();
route();
