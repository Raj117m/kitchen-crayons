/*
 * Motion. Kept quiet and cheap: opacity and a few pixels of transform only.
 *   - screen change: the new screen is drawn at once and its parts fade up (CSS, see css/style.css); owner tabs
 *     slide a little sideways on a phone; money numbers count up to the exact value.
 *   - small: a short bump on the + and - buttons.
 * All of it is skipped under "reduce motion".
 */
const Motion = (() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let enterT = 0, first = true;

  function jumpTop() { window.scrollTo(0, 0); }

  /* screen change: the old content eases out for a moment, then the new screen is drawn and its parts rise in.
     A newer click while this runs just replaces the screen that is waiting. */
  let busy = false, pending = null;
  function transition(render, instant) {
    if (first || reduce || instant) { first = false; pending = null; render(); jumpTop(); return; }
    pending = render;
    if (busy) return;
    busy = true;
    const app = document.getElementById('app'); app.classList.add('leave');
    setTimeout(() => { const r = pending; pending = null; busy = false; if (r) r(); app.classList.remove('leave'); jumpTop(); }, 150);
  }

  /* a change inside one screen (filters, Edit / Done): the block eases out, changes, eases back in */
  function swap(el, change) {
    if (reduce || !el) { change(); return; }
    el.classList.remove('sw-in'); el.classList.add('sw-out');
    setTimeout(() => { change(); el.classList.remove('sw-out'); void el.offsetWidth; el.classList.add('sw-in'); setTimeout(() => el.classList.remove('sw-in'), 380); }, 120);
  }

  /* flags the screen for ~0.7s so its parts animate in; dir: 0 = normal, 1 = owner tab moved on, -1 = moved back */
  function entered(app, dir) {
    if (reduce) return;
    clearTimeout(enterT);
    app.classList.remove('enter', 'slide-l', 'slide-r');
    void app.offsetWidth;
    app.classList.add(dir === 0 ? 'enter' : dir > 0 ? 'slide-l' : 'slide-r');
    enterT = setTimeout(() => app.classList.remove('enter', 'slide-l', 'slide-r'), 800);
  }

  /* an owner tab's body slides in from the side (up a little on a laptop); the header and the bottom bar do not move */
  function slide(el, dir) {
    if (reduce || !el || !el.animate) return;
    const wide = innerWidth >= 900;
    el.animate([{ transform: wide ? 'translateY(12px)' : `translateX(${dir >= 0 ? 18 : -18}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: wide ? 240 : 300, easing: 'cubic-bezier(.22,.8,.24,1)' });
  }

  function countUp(root) {
    if (reduce) return;
    root.querySelectorAll('[data-count]').forEach(el => {
      const to = parseFloat(el.dataset.count); if (!isFinite(to)) return;
      const final = el.textContent, t0 = performance.now(), dur = 520;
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

  const burst = () => {};   // no celebration effects in a working tool
  return { transition, swap, entered, slide, countUp, burst, jumpTop };
})();
