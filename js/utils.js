/* Small helpers shared by every screen. No libraries. */
/* Which app this page is: the staff app (outlet screens only) or the owner app (dashboard first). Set on <html data-mode>. */
const APP_MODE = document.documentElement.dataset.mode === 'owner' ? 'owner' : 'staff';
/* Shared online data (js/sync.js) is on for the Vercel site; the GitHub demo stays on-device. Add ?sync to test elsewhere. */
const SYNC_ON = /\.vercel\.app$/.test(location.hostname) || localStorage.getItem('kc.sync') === '1' || /[?&]sync(?![A-Za-z])/.test(location.search);
if (/[?&]sync(?![A-Za-z])/.test(location.search)) { try { localStorage.setItem('kc.sync', '1'); } catch (e) { /* private mode */ } }
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return ymd(new Date(y, m - 1, d + n)); };
const dayDiff = (a, b) => { // days from a to b
  const pa = a.split('-').map(Number), pb = b.split('-').map(Number);
  return Math.round((new Date(pb[0], pb[1] - 1, pb[2]) - new Date(pa[0], pa[1] - 1, pa[2])) / 864e5);
};
const nowHM = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const inr = n => (n < 0 ? '-' : '') + '₹' + Math.round(Math.abs(n)).toLocaleString('en-IN');
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const _hi = () => typeof I18N !== 'undefined' && I18N.lang === 'hi';
const fmtDay = s => { const [y, m, d] = s.split('-').map(Number); const w = new Date(y, m - 1, d).getDay(); return _hi() ? `${I18N.DOW[w]} ${d} ${I18N.MON[m - 1]}` : `${DOW[w]} ${d} ${MON[m - 1]}`; };
const shortDay = s => { const [, m, d] = s.split('-').map(Number); return `${d} ${(_hi() ? I18N.MON : MON)[m - 1]}`; };
const tsToDate = ts => ymd(new Date(ts));
const num = v => { const n = parseFloat(String(v).replace(/,/g, '')); return isFinite(n) ? n : 0; };

/* Labels are getters so they follow the language switch (js/i18n.js). */
const SLOTS = [
  ['morning', 'Morning', 'before 12'], ['afternoon', 'Afternoon', '12 to 4'],
  ['evening', 'Evening', '4 to 9'], ['night', 'Night', 'after 9'],
].map(([id, l, h]) => ({ id, get label() { return tx(l); }, get hint() { return tx(h); } }));
const slotLabel = id => (SLOTS.find(s => s.id === id) || {}).label || id;
const currentSlot = () => { const h = new Date().getHours(); return h < 12 ? 'morning' : h < 16 ? 'afternoon' : h < 21 ? 'evening' : 'night'; };

let _toastTimer;
function toast(msg, kind = 'ok') {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.className = 'show ' + kind;
  clearTimeout(_toastTimer); _toastTimer = setTimeout(() => { t.className = ''; }, 3200);
}

/* A late entry = saved on a later calendar day than the day it is for. */
const isLate = r => r.ts && tsToDate(r.ts) > r.date;

/* Small line icons for the bottom bars and the owner sidebar. */
const ICON = (() => {
  const P = {
    grid: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
    pay: '<circle cx="12" cy="12" r="8.5"/><path d="M9 8h6M9 11.5h6M9 8c4.5 0 4.5 5 0 5l4.5 4"/>',
    menu: '<path d="M7 3v8M4.5 3v5a2.5 2.5 0 005 0V3M7 11v10M18 3c-2.2 2-3.2 5-3.2 8H18v10"/>',
    doc: '<path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    cart: '<path d="M3 4h3l2 11h10l2-8H7"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
    bag: '<path d="M5 8h14l-1 12H6zM9 8a3 3 0 016 0"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',
    pdf: '<path d="M7 3h7l4 4v14H7zM14 3v4h4M12 11v6M9.5 14.5L12 17l2.5-2.5"/>',
    person: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c.8-4 3.8-6 7.5-6s6.7 2 7.5 6"/>',
    send: '<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>',
  };
  const out = {};
  Object.keys(P).forEach(k => { out[k] = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k]}</svg>`; });
  return out;
})();
