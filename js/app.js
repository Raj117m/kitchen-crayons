/* Tiny hash router: #/  #/outlet  #/kitchen  #/admin[/dashboard|menu|records|attendance|commission|invoice] */
let _cleanup = null;
const BACKDROP = { home: 'hero-outlet', outlet: 'hero-outlet', kitchen: 'hero-kitchen', admin: 'pav-bhaji' };

function route() {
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
  });
}

const creditsLine = () => `<a href="credits.html">${tx('Food photographs: Wikimedia Commons contributors (stand-ins)')}</a>`;

function renderHome(app) {
  const t = today(), from = addDays(t, -6), d = Store.d;
  const wk = d.sales.filter(s => s.date >= from && s.date <= t);
  const week = wk.reduce((a, s) => a + s.qty * s.price, 0);
  const units = wk.reduce((a, s) => a + s.qty, 0);
  const spend = d.purchases.filter(s => s.date >= from && s.date <= t).reduce((a, s) => a + s.amount, 0);
  const short = week >= 1e5 ? '₹' + (week / 1e5).toFixed(2) + 'L' : '₹' + Math.round(week / 1000) + 'k';
  const dishes = d.menu.filter(m => m.active && MenuArt.hasPhoto(m));
  const tiles = dishes.map(m => `<figure><img src="${MenuArt.src(m)}" alt="${esc(txn(m.name))}" loading="lazy"><span>${esc(txn(m.name))} · ${inr(m.price)}</span></figure>`).join('');

  app.innerHTML = `
  <section class="home-hero">
    <img src="assets/photos/hero-outlet.webp" alt="${tx('Pav bhaji served on a paper plate at a street cart')}" data-parallax="0.35">
    <div class="hh-in">
      <div class="label">${esc(tx('Kitchen & Outlet Control'))}</div>
      <h1 data-split>${tx('Every rupee, from the cart to the <em>kitchen</em>.')}</h1>
      <p class="lead">${tx('Sales, raw-material spend and attendance from the Swami cart and the cloud kitchen, live for the owner.')}</p>
      <div class="stats">
        <div class="stat"><b data-count="${week}" data-fmt="inr">${inr(week)}</b><span>${tx('sales, last 7 days')}</span></div>
        <div class="stat"><b data-count="${units}">${units.toLocaleString('en-IN')}</b><span>${tx('plates and cups sold')}</span></div>
        <div class="stat"><b data-count="${week - spend}" data-fmt="inr">${inr(week - spend)}</b><span>${tx('left after raw materials')}</span></div>
      </div>
      <div class="scroll-cue"><i></i>${tx('Scroll to open a screen')}</div>
    </div>
  </section>
  <div class="h-body">
    <h2 data-split>${tx('Pick a screen')}</h2>
    <nav class="h-list" aria-label="${tx('Screens')}">
      <a class="h-row" href="#/admin"><span class="h-fig">${short}<span>${tx('7 days')}</span></span><span><b>${tx('Owner dashboard')}</b><small>${tx('Revenue, costs, profit, best sellers and the days worth a second look')}</small></span><span class="go" aria-hidden="true">→</span></a>
      <a class="h-row" href="#/outlet"><img src="assets/photos/pav-bhaji.webp" alt=""><span><b>${tx('Swami outlet')}</b><small>${tx("Cart staff: punch in, today's sales, what was bought")}</small></span><span class="go" aria-hidden="true">→</span></a>
      <a class="h-row" href="#/kitchen"><img src="assets/photos/hero-kitchen.webp" alt=""><span><b>${tx('Cloud kitchen')}</b><small>${tx('Kitchen staff: the same three steps, plus the menu')}</small></span><span class="go" aria-hidden="true">→</span></a>
    </nav>
    <p class="h-note">${tx('Demo with made-up numbers. Everything you enter stays in this browser.')}</p>
  </div>
  <div class="marquee" aria-label="${tx('On the menu')}"><div class="marquee-track">${tiles}${tiles.replace(/alt="[^"]*"/g, 'alt="" aria-hidden="true"')}</div></div>
  <footer class="foot">${creditsLine()}</footer>`;
}

window.addEventListener('hashchange', route);
route();
