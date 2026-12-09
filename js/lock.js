/*
 * PIN lock for the owner dashboard and for each outlet screen (Swamy, Cloud kitchen).
 *  - The PIN itself is never saved, only a salted, stretched SHA-256 hash of it.
 *  - 5 wrong tries lock the screen for 1 minute, then 2, 4, 8... (survives a reload).
 *  - Opening lasts for this tab only and locks again after 10 minutes with no taps or typing.
 *  - Demo PIN: 1234. The owner can change it in the dashboard footer.
 * Honest limit: in a static demo the data sits in the browser, so this keeps out a curious
 * worker on a shared phone, not a skilled attacker. Real protection = server sign-in (SECURITY.md).
 */
const Lock = (() => {
  const K_HASH = 'kod.pin', K_FAIL = 'kod.pinFail', K_OPEN = 'kod.open';
  const SALT = 'kod-demo-v1:', ROUNDS = 3000, IDLE = 10 * 60 * 1000, MAX_TRIES = 5;
  const DEMO_PIN = '1234';

  /* ---------- SHA-256 (plain JS, so it also works on http:// over home Wi-Fi) ---------- */
  const K = [], H0 = [];
  (() => {
    const frac = x => ((x - Math.floor(x)) * 4294967296) | 0;
    for (let n = 2, c = 0; c < 64; n++) {
      let prime = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
      if (prime) { if (c < 8) H0[c] = frac(Math.pow(n, 1 / 2)); K[c] = frac(Math.pow(n, 1 / 3)); c++; }
    }
  })();
  const ror = (x, n) => (x >>> n) | (x << (32 - n));
  function sha256(msg) {
    const b = Array.from(new TextEncoder().encode(msg)), bits = b.length * 8;
    b.push(0x80); while (b.length % 64 !== 56) b.push(0);
    for (let i = 7; i >= 0; i--) b.push(i > 3 ? 0 : (bits >>> (i * 8)) & 255);
    const h = H0.slice(), w = new Array(64);
    for (let j = 0; j < b.length; j += 64) {
      for (let i = 0; i < 16; i++) w[i] = (b[j + i * 4] << 24) | (b[j + i * 4 + 1] << 16) | (b[j + i * 4 + 2] << 8) | b[j + i * 4 + 3];
      for (let i = 16; i < 64; i++) {
        const x = w[i - 15], y = w[i - 2];
        w[i] = (w[i - 16] + (ror(x, 7) ^ ror(x, 18) ^ (x >>> 3)) + w[i - 7] + (ror(y, 17) ^ ror(y, 19) ^ (y >>> 10))) | 0;
      }
      let [a, bb, c, d, e, f, g, hh] = h;
      for (let i = 0; i < 64; i++) {
        const t1 = (hh + (ror(e, 6) ^ ror(e, 11) ^ ror(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        const t2 = ((ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      [a, bb, c, d, e, f, g, hh].forEach((v, i) => { h[i] = (h[i] + v) | 0; });
    }
    return h.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }
  function hashPin(pin) { let x = SALT + pin; for (let i = 0; i < ROUNDS; i++) x = sha256(SALT + x); return x; }

  /* ---------- state (one lock per scope: 'owner', 'swami', 'kitchen') ---------- */
  const SCOPES = ['owner', 'swami', 'kitchen'];
  const sfx = sc => (sc === 'owner' ? '' : '.' + sc);
  const stored = sc => localStorage.getItem(K_HASH + sfx(sc)) || hashPin(DEMO_PIN);
  const fails = sc => { try { return JSON.parse(localStorage.getItem(K_FAIL + sfx(sc))) || { n: 0, until: 0, rounds: 0 }; } catch (e) { return { n: 0, until: 0, rounds: 0 }; } };
  const setFails = (sc, f) => localStorage.setItem(K_FAIL + sfx(sc), JSON.stringify(f));
  const openOwn = sc => +(sessionStorage.getItem(K_OPEN + sfx(sc)) || 0) > Date.now();
  /* In the owner app the owner PIN opens every screen too. */
  const isOpen = (sc = 'owner') => (!SYNC_ON || (typeof Sync !== 'undefined' && Sync.ready)) && (openOwn(sc) || (sc !== 'owner' && APP_MODE === 'owner' && openOwn('owner')));
  const touch = () => SCOPES.forEach(sc => { if (openOwn(sc)) sessionStorage.setItem(K_OPEN + sfx(sc), String(Date.now() + IDLE)); });
  const usingDemoPin = sc => !localStorage.getItem(K_HASH + sfx(sc));
  const scopeOfHash = () => { const h = location.hash; return /^#\/admin/.test(h) ? 'owner' : /^#\/outlet/.test(h) ? 'swami' : /^#\/kitchen/.test(h) ? 'kitchen' : null; };

  ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, touch, { passive: true }));
  /* Lock the open screen once the idle time runs out. */
  setInterval(() => {
    const sc = scopeOfHash();
    if (sc && !isOpen(sc) && !document.querySelector('.lock')) route();
  }, 15000);

  function lock() { SCOPES.forEach(x => sessionStorage.removeItem(K_OPEN + sfx(x))); if (typeof Sync !== 'undefined') Sync.forget(); route(); }
  const opened = sc => sessionStorage.setItem(K_OPEN + sfx(sc), String(Date.now() + IDLE));

  function render(root, onOpen, sc = 'owner') {
    const who = sc === 'owner' ? tx('Owner only') : tx(Store.outlet(sc).name);
    root.innerHTML = `
    <div class="lock"><div class="lock-card panel">
      <div class="label">${who}</div>
      <h1>${tx(sc === 'owner' ? 'Enter the owner PIN' : 'Enter the PIN for this place')}</h1>
      <p>${!SYNC_ON && usingDemoPin(sc) ? tx('Demo PIN is <b>1234</b>. ') : ''}${tx(sc === 'owner' ? 'The dashboard locks itself after 10 minutes with no use.' : 'This screen locks itself after 10 minutes with no use.')}</p>
      <input id="pin" class="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" aria-label="${tx('PIN')}">
      <button class="btn btn-big" id="pin-go">${tx(sc === 'owner' ? 'Open dashboard' : 'Open')}</button>
      <div class="lock-err" id="pin-err" role="alert"></div>
      ${APP_MODE === 'owner' ? '' : `<p class="small"><a href="#/">${tx('‹ Back home')}</a></p>`}
    </div></div>`;
    const inp = $('#pin', root), err = $('#pin-err', root), card = $('.lock-card', root), btn = $('#pin-go', root);
    let timer = 0, waiting = false;
    const wait = () => {
      const left = Math.ceil((fails(sc).until - Date.now()) / 1000);
      if (left > 0) { err.textContent = tx('Too many wrong tries. Try again in {s} s.', { s: left }); waiting = true; inp.disabled = true; clearTimeout(timer); timer = setTimeout(wait, 1000); return true; }
      inp.disabled = false; if (waiting) { err.textContent = ''; waiting = false; }
      return false;
    };
    const good = () => { setFails(sc, { n: 0, until: 0, rounds: 0 }); opened(sc); onOpen(); };
    const bad = () => {
      const f = fails(sc); f.n++;
      if (f.n >= MAX_TRIES) { f.rounds++; f.n = 0; f.until = Date.now() + 60000 * Math.pow(2, Math.min(f.rounds - 1, 6)); }
      setFails(sc, f);
      inp.value = ''; card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
      if (!wait()) err.textContent = txp(MAX_TRIES - f.n, 'Wrong PIN. {n} try left before a short lock.', 'Wrong PIN. {n} tries left before a short lock.');
    };
    async function go() {
      if (wait()) return;
      const pin = inp.value.trim();
      if (!/^\d{4,8}$/.test(pin)) { err.textContent = tx('The PIN is 4 to 8 digits.'); return; }
      if (SYNC_ON) {
        /* shared mode: the server checks the PIN and gives back a pass for this role */
        btn.disabled = true; err.textContent = tx('Checking…');
        const r = await Sync.login(sc, pin);
        btn.disabled = false; err.textContent = '';
        if (r.ok) { good(); return; }
        if (r.error === 'wait') { err.textContent = tx('Too many wrong tries. Try again in {s} s.', { s: r.wait || 60 }); return; }
        if (r.error === 'pin') { bad(); return; }
        err.textContent = tx('Could not reach the server. Check the internet and try again.'); return;
      }
      if (hashPin(pin) === stored(sc)) { good(); return; }
      bad();
    }
    btn.onclick = go;
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    if (!wait()) setTimeout(() => inp.focus(), 50);
    return () => clearTimeout(timer);
  }

  /* Change PINs from inside the open dashboard: owner, Swamy and Cloud kitchen. */
  function changeForm(el) {
    const rows = [['owner', tx('Owner PIN')], ['swami', tx('PIN for {n}', { n: tx(Store.outlet('swami').short) })], ['kitchen', tx('PIN for {n}', { n: tx(Store.outlet('kitchen').short) })]];
    el.innerHTML = `<div class="panel" style="max-width:520px">
      <h2>${tx('Change PINs')}</h2>
      <p class="muted small">${tx('Each PIN is 4 to 8 digits. Staff of a place only get that place.')}</p>
      ${rows.map(([sc, l]) => `<div class="pin-row"><label class="lbl" for="pin-${sc}">${l}</label><div class="pin-in"><input id="pin-${sc}" data-sc="${sc}" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password" placeholder="${tx('New PIN')}"><button class="btn btn-small" data-save="${sc}">${tx('Save')}</button></div></div>`).join('')}</div>`;
    el.hidden = false;
    el.onclick = async e => {
      const b = e.target.closest('[data-save]'); if (!b) return;
      const sc = b.dataset.save, v = $('#pin-' + sc, el).value.trim();
      if (!/^\d{4,8}$/.test(v)) { toast(tx('The PIN must be 4 to 8 digits'), 'err'); return; }
      if (v === DEMO_PIN) { toast(tx('Pick a PIN other than 1234'), 'err'); return; }
      if (SYNC_ON) { const r = await Sync.setPin(sc, v); if (!r.ok) { toast(tx('Could not save the PIN. Check the internet.'), 'err'); return; } }
      else localStorage.setItem(K_HASH + sfx(sc), hashPin(v));
      $('#pin-' + sc, el).value = ''; toast(tx('New PIN saved'));
    };
  }

  return { isOpen, render, lock, changeForm, sha256 };
})();
