/* Tiny hash router: #/  #/outlet  #/kitchen  #/admin[/dashboard|commission|menu|invoice|records] */
let _cleanup = null, _lastPage = null, _lastTab = null;
const ADMIN_ORDER = ['dashboard', 'commission', 'menu', 'invoice', 'records', 'attendance'];

function route(instant) {
  if (FRAMED) return;   // never draw inside another site's frame (js/guard.js)
  const parts = (location.hash.replace(/^#\/?/, '') || '').split('/');
  const page = parts[0] || 'home', tab = parts[1] || 'dashboard';
  /* moving between owner tabs: no pixel cover, the content slides sideways instead (up and down on a laptop) */
  const tabMove = _lastPage === 'admin' && page === 'admin' && Lock.isOpen();
  const dir = tabMove ? Math.sign(ADMIN_ORDER.indexOf(tab) - ADMIN_ORDER.indexOf(_lastTab || 'dashboard')) : 0;
  _lastPage = page; _lastTab = tab;
  Motion.transition(() => {
    const app = $('#app');
    if (_cleanup) { try { _cleanup(); } catch (e) { /* ignore */ } _cleanup = null; }
    app.className = 'page-' + page;
    if (page === 'outlet') _cleanup = renderWorker(app, 'swami');
    else if (page === 'kitchen') _cleanup = renderWorker(app, 'kitchen');
    else if (page === 'admin') _cleanup = renderAdmin(app, parts[1]);
    else renderHome(app);
    Motion.entered(app, tabMove ? dir || 1 : 0);
    Motion.countUp(app);
    Explain.refresh();
  }, instant || tabMove);
}

const creditsLine = () => `<a href="credits.html">${tx('Food photographs: Wikimedia Commons contributors (stand-ins)')}</a>`;

function renderHome(app) {
  const t = today(), from = addDays(t, -6);
  const week = Store.d.sales.filter(s => s.date >= from && s.date <= t).reduce((a, s) => a + s.qty * s.price, 0);
  const short = week >= 1e5 ? '₹' + (week / 1e5).toFixed(2) + 'L' : '₹' + Math.round(week / 1000) + 'k';
  const step = (n, h, p) => `<div class="how-step"><span class="hn">${n}</span><h3>${tx(h)}</h3><p>${tx(p)}</p></div>`;
  app.innerHTML = `
  <section class="home">
    <div class="home-hero">
      <div class="label">${esc(tx('Kitchen & Outlet Control'))}</div>
      <h1>${tx('Every rupee, from the cart to the <em>kitchen</em>.')}</h1>
      <p class="lead">${tx('One simple system for the Swami cart, the cloud kitchen and the owner. Pick your screen.')}</p>
      <div class="sticks" aria-hidden="true"><img src="assets/photos/pav-bhaji.webp" alt=""><img src="assets/photos/masala-dosa.webp" alt=""><img src="assets/photos/masala-chai.webp" alt=""></div>
      <p class="h-note" style="margin-top:22px">${tx('New here? Tap Explain (top right) on any screen for a plain-English tour.')}</p>
    </div>
    <nav class="h-cards" aria-label="${tx('Screens')}">
      <a class="h-card" href="#/outlet"><img src="assets/photos/hero-outlet.webp" alt=""><span><span class="who">${tx('For cart staff')}</span><b>${tx('Swami outlet')}</b><small>${tx("Punch in, enter today's sales, add what was bought")}</small></span><span class="go" aria-hidden="true">→</span></a>
      <a class="h-card" href="#/kitchen"><img src="assets/photos/hero-kitchen.webp" alt=""><span><span class="who">${tx('For kitchen staff')}</span><b>${tx('Cloud kitchen')}</b><small>${tx('The same steps, plus the menu and invoices')}</small></span><span class="go" aria-hidden="true">→</span></a>
      <a class="h-card" href="#/admin"><span class="h-fig">${short}<span>${tx('7 days')}</span></span><span><span class="who">${tx('For the owner')}</span><b>${tx('Owner dashboard')}</b><small>${tx('PIN protected. Sales, costs, profit, commission, reports')}</small></span><span class="go" aria-hidden="true">→</span></a>
    </nav>
    <section class="how" id="how">
      <h2>${tx('How it works')}</h2>
      <div class="how-row">
        ${step(1, 'Staff enter', 'Cart and kitchen staff use their phone: punch in, tap what was sold, add what was bought or photograph the bill.')}
        ${step(2, 'One shared list', 'Everything lands in one place. The menu is a single list, so a price change shows everywhere at once.')}
        ${step(3, 'Owner sees', 'Revenue, spending, profit, staff commission, days worth a second look, PDF reports and invoices.')}
      </div>
    </section>
  </section>
  <footer class="foot">${creditsLine()}</footer>`;
}

window.addEventListener('hashchange', () => route());
route();
