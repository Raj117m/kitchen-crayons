/* Tiny hash router: #/  #/outlet  #/kitchen  #/admin[/dashboard|menu|records|attendance|commission|invoice] */
let _cleanup = null;
const BACKDROP = { home: 'hero-outlet', outlet: 'hero-outlet', kitchen: 'hero-kitchen', admin: 'pav-bhaji' };

function route(instant) {
  if (FRAMED) return;   // never draw inside another site's frame (js/guard.js)
  Motion.transition(() => {
    const app = $('#app');
    if (_cleanup) { try { _cleanup(); } catch (e) { /* ignore */ } _cleanup = null; }
    const parts = (location.hash.replace(/^#\/?/, '') || '').split('/');
    const page = parts[0] || 'home';
    app.className = 'page-' + page;
    Motion.setBackdrop(`assets/photos/${BACKDROP[page] || BACKDROP.home}.webp`);
    if (page === 'outlet') _cleanup = renderWorker(app, 'swami');
    else if (page === 'kitchen') _cleanup = renderWorker(app, 'kitchen');
    else if (page === 'admin') _cleanup = renderAdmin(app, parts[1]);
    else renderHome(app);
  }, instant);
}

const creditsLine = () => `<a href="credits.html">${tx('Food photographs: Wikimedia Commons contributors (stand-ins)')}</a>`;

function renderHome(app) {
  const t = today(), from = addDays(t, -6);
  const week = Store.d.sales.filter(s => s.date >= from && s.date <= t).reduce((a, s) => a + s.qty * s.price, 0);
  const short = week >= 1e5 ? '₹' + (week / 1e5).toFixed(2) + 'L' : '₹' + Math.round(week / 1000) + 'k';
  app.innerHTML = `
  <section class="home">
    <div class="label">${esc(tx('Kitchen & Outlet Control'))}</div>
    <h1>${tx('Every rupee, from the cart to the <em>kitchen</em>.')}</h1>
    <p class="lead">${tx('Pick your screen.')}</p>
    <nav class="h-list" aria-label="${tx('Screens')}">
      <a class="h-row" href="#/outlet"><img src="assets/photos/pav-bhaji.webp" alt=""><span><b>${tx('Swami outlet')}</b><small>${tx("Cart staff: punch in, today's sales, what was bought")}</small></span><span class="go" aria-hidden="true">→</span></a>
      <a class="h-row" href="#/kitchen"><img src="assets/photos/hero-kitchen.webp" alt=""><span><b>${tx('Cloud kitchen')}</b><small>${tx('Kitchen staff: the same steps, plus the menu and invoices')}</small></span><span class="go" aria-hidden="true">→</span></a>
      <a class="h-row" href="#/admin"><span class="h-fig">${short}<span>${tx('7 days')}</span></span><span><b>${tx('Owner dashboard')}</b><small>${tx('Sales, costs, profit, staff commission, reports')}</small></span><span class="go" aria-hidden="true">→</span></a>
    </nav>
    <p class="h-note">${tx('Demo with made-up numbers. Everything you enter stays in this browser.')}</p>
  </section>
  <footer class="foot">${creditsLine()}</footer>`;
}

window.addEventListener('hashchange', () => route());
route();
