/*
 * Motion, kept small on purpose:
 *   - page change: a field of pixel blocks flashes in at random, the new screen is put in
 *     underneath, the blocks flash out (the same "tile cut" idea as the Moko demo). Plain CSS
 *     steps, no blur, nothing smooth to stutter. The swap runs on its own timer, so a slow
 *     phone can never be left on a half-changed page.
 *   - the soft background photo, a tiny bump on the + and - buttons, a small celebration on punch-in.
 * Everything else is still. Skipped entirely under "reduce motion".
 */
const Motion = (() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const px = document.getElementById('px');
  const COLOURS = ['#EE6A12', '#EE6A12', '#EE6A12', '#F58A3D', '#C95606'];
  let first = true, busy = false, pending = null;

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

  function setBackdrop(src) {
    const box = document.getElementById('bg'); if (!box) return;
    const old = box.querySelector('img');
    if (old && old.getAttribute('src') === src) return;
    const img = new Image(); img.alt = ''; img.src = src; img.className = 'out';
    box.prepend(img);
    img.onload = () => { requestAnimationFrame(() => img.classList.remove('out')); if (old) { old.classList.add('out'); setTimeout(() => old.remove(), 900); } };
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
    const colours = ['#12945B', '#EE6A12', '#FFB23E', '#D23A2E'];
    for (let i = 0; i < 20; i++) {
      const p = document.createElement('i'); p.className = 'burst';
      const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 110;
      p.style.cssText = `left:${cx}px;top:${cy}px;background:${colours[i % 4]};--tx:${Math.cos(a) * d}px;--ty:${Math.sin(a) * d - 30}px;--rot:${Math.random() * 540}deg`;
      document.body.appendChild(p); setTimeout(() => p.remove(), 1000);
    }
  }

  return { transition, setBackdrop, burst, jumpTop };
})();
