/* Tiny hash router: #/  #/outlet  #/kitchen  #/admin[/dashboard|menu|records|attendance] */
let _cleanup = null;
function route() {
  const app = $('#app');
  if (_cleanup) { try { _cleanup(); } catch (e) { /* ignore */ } _cleanup = null; }
  const parts = (location.hash.replace(/^#\/?/, '') || '').split('/');
  app.className = 'page-' + (parts[0] || 'home');
  if (parts[0] === 'outlet') _cleanup = renderWorker(app, 'swami');
  else if (parts[0] === 'kitchen') _cleanup = renderWorker(app, 'kitchen');
  else if (parts[0] === 'admin') _cleanup = renderAdmin(app, parts[1]);
  else renderHome(app);
  window.scrollTo(0, 0);
}

const CREDITS_LINE = `<a href="credits.html">Food photographs: Wikimedia Commons contributors (stand-ins)</a>`;

function renderHome(app) {
  const t = today(), from = addDays(t, -6);
  const week = Store.d.sales.filter(s => s.date >= from && s.date <= t).reduce((a, s) => a + s.qty * s.price, 0);
  const short = week >= 1e5 ? (week / 1e5).toFixed(2) + 'L' : Math.round(week / 1000) + 'k';
  app.innerHTML = `
  <div class="h-strip">
    <img src="assets/photos/hero-outlet.webp" alt="Pav bhaji served on a paper plate at a street cart">
    <img src="assets/photos/vada-pav.webp" alt="Vada pav with a fried green chilli">
    <img src="assets/photos/masala-dosa.webp" alt="Masala dosa with three chutneys">
  </div>
  <div class="h-body">
    <h1>Kitchen &amp; Outlet Control</h1>
    <p class="lead">Sales, raw-material spend and attendance from the Swami cart and the cloud kitchen, in one place for the owner.</p>
    <nav class="h-list" aria-label="Screens">
      <a class="h-row" href="#/admin"><span class="h-fig">₹${short}<span>7 days</span></span><span><b>Owner dashboard</b><small>Revenue, costs, profit, best sellers and days worth a second look</small></span><span class="go" aria-hidden="true">›</span></a>
      <a class="h-row" href="#/outlet"><img src="assets/photos/pav-bhaji.webp" alt=""><span><b>Swami outlet</b><small>Cart staff: punch in, today's sales, what was bought</small></span><span class="go" aria-hidden="true">›</span></a>
      <a class="h-row" href="#/kitchen"><img src="assets/photos/hero-kitchen.webp" alt=""><span><b>Cloud kitchen</b><small>Kitchen staff: the same three steps, plus the menu</small></span><span class="go" aria-hidden="true">›</span></a>
    </nav>
    <p class="h-note">Demo with made-up numbers. Everything you enter stays in this browser.</p>
  </div>
  <footer class="foot">${CREDITS_LINE}</footer>`;
}

window.addEventListener('hashchange', route);
route();
