/* Small helpers shared by every screen. No libraries. */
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
