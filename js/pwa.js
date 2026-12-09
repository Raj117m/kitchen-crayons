/*
 * Install as an app.
 *  - Registers the service worker (so the app opens quickly and with no signal).
 *  - Shows an "Install app" button as soon as the phone says the app can be installed, plus a one-time card on first open.
 *  - iPhone has no install button for web apps, so a short "Share, then Add to Home Screen" hint is shown instead.
 * Nothing here sends any data anywhere.
 */
(() => {
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
  if (standalone()) return;
  const K = 'kc.inst.' + APP_MODE;
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  let ev = null;

  const ctl = document.querySelector('.ctl');
  const btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'install-btn'; btn.className = 'why-btn inst-btn'; btn.hidden = true;
  btn.innerHTML = `<i>↓</i><b>${tx('Install app')}</b>`;
  if (ctl) ctl.insertBefore(btn, ctl.firstChild);

  function card() {
    if (localStorage.getItem(K) || document.getElementById('install-card')) return;
    const c = document.createElement('div'); c.id = 'install-card'; c.className = 'install-card'; c.setAttribute('role', 'dialog');
    c.innerHTML = `<div class="ic-text"><b>${tx(APP_MODE === 'owner' ? 'Put the Owner app on your phone' : 'Put this app on your phone')}</b>
      <span>${isIos ? tx('Tap the Share button, then Add to Home Screen.') : tx('It opens like any app, with its own icon, and works with weak signal.')}</span></div>
      ${isIos ? '' : `<button type="button" class="btn btn-small" data-go>${tx('Install app')}</button>`}<button type="button" class="linklike" data-no>${tx('Not now')}</button>`;
    document.body.appendChild(c);
    c.querySelector('[data-no]').onclick = () => { localStorage.setItem(K, '1'); c.remove(); };
    const go = c.querySelector('[data-go]'); if (go) go.onclick = () => { c.remove(); install(); };
    requestAnimationFrame(() => c.classList.add('in'));
  }
  async function install() {
    if (!ev) return;
    ev.prompt(); const r = await ev.userChoice.catch(() => null); ev = null; btn.hidden = true;
    if (r && r.outcome === 'accepted') localStorage.setItem(K, '1');
  }
  btn.onclick = () => (ev ? install() : card());
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ev = e; btn.hidden = false; setTimeout(card, 1200); });
  addEventListener('appinstalled', () => { btn.hidden = true; const c = document.getElementById('install-card'); if (c) c.remove(); localStorage.setItem(K, '1'); });
  if (isIos) { btn.hidden = false; setTimeout(card, 1500); }
})();
