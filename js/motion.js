/*
 * Motion layer. Screens never call animation code directly for reveals: a MutationObserver
 * finds new elements and animates them, so every redraw (filters, saves, menu edits) gets
 * the same entrance. Spec lives at the top of css/style.css. All of it is skipped under
 * "reduce motion".
 */
const Motion = (() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const REVEAL = '.sec,.panel,.kpis,.h-list,.stats,.item-row,.menu-tile,.me-card,.h-row,.leak,.seller,.bar-row,.mini tbody tr,.filters,.callout,.marquee,.h-body > h2';
  const easeOut = t => 1 - Math.pow(1 - t, 4);

  /* ---------- smooth wheel scrolling (desktop mouse only; touch stays native) ---------- */
  let target = scrollY, cur = scrollY, raf = 0;
  function tick() {
    cur += (target - cur) * 0.11;
    if (Math.abs(target - cur) < 0.4) { cur = target; window.scrollTo(0, cur); raf = 0; return; }
    window.scrollTo(0, cur); raf = requestAnimationFrame(tick);
  }
  if (!reduce && fine) {
    addEventListener('wheel', e => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (e.target.closest('select, textarea, input[type=number]:focus')) return;
      e.preventDefault();
      const max = document.documentElement.scrollHeight - innerHeight;
      if (!raf) { target = cur = scrollY; }
      target = Math.max(0, Math.min(max, target + e.deltaY * (e.deltaMode === 1 ? 36 : 1)));
      if (!raf) raf = requestAnimationFrame(tick);
    }, { passive: false });
  }
  function jumpTop() { if (raf) cancelAnimationFrame(raf); raf = 0; target = cur = 0; window.scrollTo(0, 0); }

  /* ---------- scroll progress + parallax ---------- */
  const prog = document.getElementById('prog');
  let ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const max = document.documentElement.scrollHeight - innerHeight;
      sweep();
      if (prog) prog.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
      if (!reduce) document.querySelectorAll('[data-parallax]').forEach(el => {
        el.style.transform = `translate3d(0,${(scrollY * parseFloat(el.dataset.parallax)).toFixed(1)}px,0)`;
      });
    });
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);

  /* ---------- reveals ---------- */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); if (en.target.dataset.count != null) count(en.target); en.target.querySelectorAll('[data-count]').forEach(count); } });
  }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' }) : null;

  function split(el) {
    if (el.dataset.splitDone) return; el.dataset.splitDone = 1;
    let i = 0;
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const w = document.createElement('span'); w.className = 'w';
            const s = document.createElement('span'); s.textContent = part; s.style.setProperty('--d', i++);
            w.appendChild(s); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el); el.classList.add('split');
  }

  function count(el) {
    if (el.dataset.counted) return; el.dataset.counted = 1;
    const to = parseFloat(el.dataset.count), fmt = el.dataset.fmt;
    const f = fmt === 'inr' ? v => inr(v) : fmt === 'pct' ? v => v.toFixed(1) + '%' : v => Math.round(v).toLocaleString('en-IN');
    const final = el.textContent;
    if (reduce || !isFinite(to)) { el.textContent = final; return; }
    const t0 = performance.now(), dur = 1100;
    const step = now => {
      const p = Math.min(1, (now - t0) / dur);
      if (p >= 1 || el.textContent === final && p > .5) { el.textContent = final; return; }
      el.textContent = f(to * easeOut(p));
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    setTimeout(() => { el.textContent = final; }, dur + 80); // land on the exact value even if frames were throttled
  }

  /* Insurance: never leave something hidden if the observer is late (throttled tab, fast jump). */
  function sweep() {
    document.querySelectorAll('.rv:not(.in),[data-split]:not(.in)').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) { el.classList.add('in'); el.querySelectorAll('[data-count]').forEach(count); if (el.dataset.count != null) count(el); }
    });
  }
  setInterval(sweep, 1500);

  let pending = false;
  function scan() {
    pending = false;
    const root = document.getElementById('app');
    root.querySelectorAll('[data-split]').forEach(split);
    if (reduce || !io) { root.querySelectorAll('[data-split]').forEach(e => e.classList.add('in')); return; }
    const groups = new Map();
    root.querySelectorAll(REVEAL).forEach(el => {
      if (el.classList.contains('rv') || el.closest('[hidden]')) return;
      el.classList.add('rv'); if (el.matches('.sec,.panel,.kpis,.h-list,.stats,.me-card')) el.classList.add('sheen');
      const p = el.parentElement; const n = groups.get(p) || 0; groups.set(p, n + 1);
      el.style.setProperty('--i', Math.min(n, 10));
      io.observe(el);
    });
    root.querySelectorAll('[data-split]:not(.in),[data-count]:not([data-counted])').forEach(el => { if (!el.closest('.rv')) io.observe(el); });
    root.querySelectorAll('.bt:not(.in)').forEach((el, k) => { el.style.setProperty('--i', k % 12); if (!el.closest('.rv')) io.observe(el); });
  }
  new MutationObserver(() => { if (!pending) { pending = true; requestAnimationFrame(scan); } })
    .observe(document.getElementById('app'), { childList: true, subtree: true });

  /* ---------- pointer sheen, ripple, stepper bump ---------- */
  document.addEventListener('pointermove', e => {
    const g = e.target.closest && e.target.closest('.sheen'); if (!g) return;
    const r = g.getBoundingClientRect();
    g.style.setProperty('--mx', (e.clientX - r.left) + 'px'); g.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }, { passive: true });
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('.btn'); if (!b || reduce) return;
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
    const s = document.createElement('span'); s.className = 'ripple';
    s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    b.appendChild(s); setTimeout(() => s.remove(), 700);
  });
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.stepper button'); if (!b) return;
    const inp = b.parentElement.querySelector('input'); if (!inp) return;
    inp.classList.remove('bump'); void inp.offsetWidth; inp.classList.add('bump');
  });

  /* ---------- the one celebration: punch-in burst ---------- */
  function burst(el) {
    if (reduce || !el) return;
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const colours = ['#3DDC97', '#FF8A2A', '#F6F0E7', '#FFC24B'];
    for (let i = 0; i < 26; i++) {
      const p = document.createElement('i'); p.className = 'burst';
      const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 110;
      p.style.cssText = `left:${cx}px;top:${cy}px;background:${colours[i % 4]};--tx:${Math.cos(a) * d}px;--ty:${Math.sin(a) * d - 30}px;--rot:${Math.random() * 540}deg`;
      document.body.appendChild(p); setTimeout(() => p.remove(), 1000);
    }
  }

  /* ---------- route wipe + background photo ---------- */
  const wipe = document.getElementById('wipe');
  let first = true;
  function transition(render) {
    if (first || reduce || !wipe) { first = false; render(); jumpTop(); onScroll(); return; }
    wipe.className = 'cover';
    setTimeout(() => {
      render(); jumpTop(); onScroll();
      wipe.className = 'reveal';
      setTimeout(() => { wipe.className = ''; }, 520);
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

  return { transition, setBackdrop, burst, jumpTop };
})();
