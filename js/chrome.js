/*
 * Floating controls (Explain, language, Install, and Lock on the owner's phone view).
 *  - They sit in one row in the top-right corner and fade away after a few seconds so they never cover the screen.
 *  - Any tap or scroll brings them back for a moment.
 *  - The Lock button joins this row on phones (the owner header has no button of its own there).
 */
(() => {
  const ctl = document.querySelector('.ctl'); if (!ctl) return;
  const lock = document.createElement('button');
  lock.type = 'button'; lock.id = 'ctl-lock'; lock.className = 'lock-btn ctl-lock'; lock.textContent = tx('Lock');
  lock.onclick = () => { if (typeof Lock !== 'undefined') Lock.lock(); };
  ctl.insertBefore(lock, ctl.firstChild);
  const app = document.getElementById('app');
  const mark = () => document.documentElement.classList.toggle('has-admin', !!(app && app.querySelector('.a-shell')));
  if (app) new MutationObserver(mark).observe(app, { childList: true });
  mark();

  let t = 0;
  const hold = () => document.documentElement.classList.contains('explain') || ctl.contains(document.activeElement) || ctl.matches(':hover');
  const sleep = () => { if (hold()) { wake(); return; } ctl.classList.add('idle'); };
  function wake() { ctl.classList.remove('idle'); clearTimeout(t); t = setTimeout(sleep, 3800); }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, wake, { passive: true }));
  addEventListener('scroll', () => { if (ctl.classList.contains('idle')) wake(); }, { passive: true });
  addEventListener('hashchange', wake);
  wake();
})();
