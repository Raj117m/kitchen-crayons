/*
 * Motion. Everything here is transform + opacity (or a plain step), so it stays smooth on cheap phones.
 *   - page change: a field of pixel blocks flashes in at random, the new screen is put in
 *     underneath, the blocks flash out (the "tile cut" idea from the Moko demo). The swap runs on
 *     its own timer, so a slow phone can never be left on a half-changed page.
 *   - after a screen is drawn: cards rise in one after another (CSS, see css/style.css); owner tabs
 *     slide sideways on a phone; numbers roll up to the exact value.
 *   - small: a bump on the + and - buttons, a burst on punch-in.
 * All of it is skipped under "reduce motion".
 */
const Motion = (() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const px = document.getElementById('px');
  const COLOURS = ['#FD6D03', '#FD6D03', '#FD6D03', '#FFC93C', '#B84A00'];
  let first = true, busy = false, pending = null, enterT = 0;

  function jumpTop() { window.scrollTo(0, 0); }

  function build() {
    const cols = innerWidth < 600 ? 8 : 16, size = innerWidth / cols, rows = Math.ceil(innerHeight / size);
    px.style.setProperty('--cols', cols); px.style.setProperty('--rows', rows);
    px.innerHTML = Array.from({ length: cols * rows }, () => `<i style="background:${COLOURS[(Math.random() * COLOURS.length) | 0]}"></i>`).join('');
  }
  const shuffle = () => Array.prototype.forEach.call(px.children, i => i.style.setProperty('--d', Math.floor(Math.random() * 260) + 'ms'));

  function transition(render, instant) {
    if (first || reduce || instant || !px) { first = false; pending = null; render(); jumpTop(); return; }
    pending = render;                       // a newer page replaces an older one under the same cover
    if (busy) return;
    busy = true; build(); shuffle(); px.className = 'cover';
    setTimeout(() => {
      const r = pending; pending = null; if (r) r(); jumpTop();
      shuffle(); px.className = 'reveal';
      setTimeout(() => {
        px.className = ''; busy = false;
        if (pending) { const r2 = pending; pending = null; r2(); jumpTop(); }
      }, 340);
    }, 360);
  }

  /* flags the screen for ~1s so its parts animate in; dir: 0 = normal, 1 = owner tab moved on, -1 = moved back */
  function entered(app, dir) {
    if (reduce) return;
    clearTimeout(enterT);
    app.classList.remove('enter', 'slide-l', 'slide-r');
    void app.offsetWidth;
    app.classList.add(dir === 0 ? 'enter' : dir > 0 ? 'slide-l' : 'slide-r');
    enterT = setTimeout(() => app.classList.remove('enter', 'slide-l', 'slide-r'), 1100);
  }

  function countUp(root) {
    if (reduce) return;
    root.querySelectorAll('[data-count]').forEach(el => {
      const to = parseFloat(el.dataset.count); if (!isFinite(to)) return;
      const final = el.textContent, t0 = performance.now(), dur = 700;
      const step = now => { const p = Math.min(1, (now - t0) / dur); el.textContent = p >= 1 ? final : inr(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
      setTimeout(() => { el.textContent = final; }, dur + 120);   // always land on the exact value
    });
  }

  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.stepper button'); if (!b) return;
    const inp = b.parentElement.querySelector('input'); if (!inp) return;
    inp.classList.remove('bump'); void inp.offsetWidth; inp.classList.add('bump');
  });

  /* the one celebration: punch-in burst */
  function burst(el) {
    if (reduce || !el) return;
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const colours = ['#14803C', '#FD6D03', '#FFC93C', '#D6322B'];
    for (let i = 0; i < 20; i++) {
      const p = document.createElement('i'); p.className = 'burst';
      const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 110;
      p.style.cssText = `left:${cx}px;top:${cy}px;background:${colours[i % 4]};--tx:${Math.cos(a) * d}px;--ty:${Math.sin(a) * d - 30}px;--rot:${Math.random() * 540}deg`;
      document.body.appendChild(p); setTimeout(() => p.remove(), 1000);
    }
  }

  return { transition, entered, countUp, burst, jumpTop };
})();
