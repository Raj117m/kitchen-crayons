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

function renderHome(app) {
  app.innerHTML = `
  <div class="home">
    <div class="demo-banner">DEMO · sample data only · stored in this browser</div>
    <h1>Kitchen &amp; Outlet Control</h1>
    <p class="lead">One admin app for the founder, and one simple screen for each place that sells.</p>
    <a class="home-card admin" href="#/admin"><span class="hi">📊</span><span><b>Founder Admin</b><small>Revenue, costs, profit, best sellers, menu, where money may leak</small></span></a>
    <a class="home-card" href="#/outlet"><span class="hi">🛒</span><span><b>Swami Outlet</b><small>For the worker at the cart: punch in, sales, raw materials</small></span></a>
    <a class="home-card" href="#/kitchen"><span class="hi">🍳</span><span><b>Cloud Kitchen</b><small>Same screen, plus the menu</small></span></a>
    <p class="muted small">No login in this demo. A real version would give each worker and the founder their own sign-in.</p>
  </div>`;
}

window.addEventListener('hashchange', route);
route();
