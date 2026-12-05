/*
 * Owner PIN lock for the dashboard.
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

  /* ---------- state ---------- */
  const stored = () => localStorage.getItem(K_HASH) || hashPin(DEMO_PIN);
  const fails = () => { try { return JSON.parse(localStorage.getItem(K_FAIL)) || { n: 0, until: 0, rounds: 0 }; } catch (e) { return { n: 0, until: 0, rounds: 0 }; } };
  const setFails = f => localStorage.setItem(K_FAIL, JSON.stringify(f));
  const isOpen = () => +(sessionStorage.getItem(K_OPEN) || 0) > Date.now();
  const touch = () => { if (isOpen()) sessionStorage.setItem(K_OPEN, String(Date.now() + IDLE)); };
  const usingDemoPin = () => !localStorage.getItem(K_HASH);

  ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, touch, { passive: true }));
  /* Lock the open dashboard once the idle time runs out. */
  setInterval(() => {
    if (/^#\/admin/.test(location.hash) && !isOpen() && !document.querySelector('.lock')) route();
  }, 15000);

  function lock() { sessionStorage.removeItem(K_OPEN); route(); }

  function render(root, onOpen) {
    root.innerHTML = `
    <div class="lock"><div class="lock-card panel">
      <div class="label">${tx('Owner only')}</div>
      <h1>${tx('Enter the owner PIN')}</h1>
      <p>${usingDemoPin() ? tx('Demo PIN is <b>1234</b>. ') : ''}${tx('The dashboard locks itself after 10 minutes with no use.')}</p>
      <input id="pin" class="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" aria-label="${tx('Owner PIN')}">
      <button class="btn btn-big" id="pin-go">${tx('Open dashboard')}</button>
      <div class="lock-err" id="pin-err" role="alert"></div>
      <p class="small"><a href="#/">${tx('‹ Back home')}</a></p>
    </div></div>`;
    const inp = $('#pin', root), err = $('#pin-err', root), card = $('.lock-card', root);
    let timer = 0, waiting = false;
    const wait = () => {
      const left = Math.ceil((fails().until - Date.now()) / 1000);
      if (left > 0) { err.textContent = tx('Too many wrong tries. Try again in {s} s.', { s: left }); waiting = true; inp.disabled = true; clearTimeout(timer); timer = setTimeout(wait, 1000); return true; }
      inp.disabled = false; if (waiting) { err.textContent = ''; waiting = false; }
      return false;
    };
    function go() {
      if (wait()) return;
      const pin = inp.value.trim();
      if (!/^\d{4,8}$/.test(pin)) { err.textContent = tx('The PIN is 4 to 8 digits.'); return; }
      if (hashPin(pin) === stored()) {
        setFails({ n: 0, until: 0, rounds: 0 });
        sessionStorage.setItem(K_OPEN, String(Date.now() + IDLE));
        onOpen(); return;
      }
      const f = fails(); f.n++;
      if (f.n >= MAX_TRIES) { f.rounds++; f.n = 0; f.until = Date.now() + 60000 * Math.pow(2, Math.min(f.rounds - 1, 6)); }
      setFails(f);
      inp.value = ''; card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
      if (!wait()) err.textContent = txp(MAX_TRIES - f.n, 'Wrong PIN. {n} try left before a short lock.', 'Wrong PIN. {n} tries left before a short lock.');
    }
    $('#pin-go', root).onclick = go;
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    if (!wait()) setTimeout(() => inp.focus(), 50);
    return () => clearTimeout(timer);
  }

  /* Change the PIN from inside the open dashboard. */
  function changeForm(el) {
    el.innerHTML = `<div class="panel" style="max-width:420px">
      <h2>${tx('Change owner PIN')}</h2>
      <label class="lbl" for="pin-new">${tx('New PIN (4 to 8 digits)')}</label><input id="pin-new" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password">
      <label class="lbl" for="pin-new2">${tx('Type it again')}</label><input id="pin-new2" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password">
      <button class="btn btn-wide" id="pin-save">${tx('Save new PIN')}</button></div>`;
    el.hidden = false;
    $('#pin-save', el).onclick = () => {
      const a = $('#pin-new', el).value.trim(), b = $('#pin-new2', el).value.trim();
      if (!/^\d{4,8}$/.test(a)) { toast(tx('The PIN must be 4 to 8 digits'), 'err'); return; }
      if (a !== b) { toast(tx('The two PINs do not match'), 'err'); return; }
      if (a === DEMO_PIN) { toast(tx('Pick a PIN other than 1234'), 'err'); return; }
      localStorage.setItem(K_HASH, hashPin(a)); el.hidden = true; el.innerHTML = ''; toast(tx('New PIN saved'));
    };
  }

  return { isOpen, render, lock, changeForm, sha256 };
})();
