/*
 * Shared online data (only on the Vercel site, SYNC_ON). Talks to api/sync.js.
 *  - login(role, pin): the server checks the PIN and gives a pass (kept for this tab only), then the first copy of the data is fetched.
 *  - queue(ops): every change made on this phone is kept in a small outbox (survives a reload or no signal) and sent in the background.
 *  - pull: every few seconds (and when the app comes back to the front) the phone asks "has anything changed?" and refreshes if so.
 * Screens never call this directly; js/store.js does.
 */
const Sync = (() => {
  const API = 'api/sync', K_TOK = 'kc.tok', K_ROLE = 'kc.role', K_Q = 'kc.q', K_VER = 'kc.ver';
  let token = sessionStorage.getItem(K_TOK) || '', role = sessionStorage.getItem(K_ROLE) || '', ver = null, timer = 0, sending = false, pill = null, state = 'idle';
  let queue = []; try { queue = JSON.parse(localStorage.getItem(K_Q)) || []; } catch (e) { queue = []; }
  const saveQ = () => { try { localStorage.setItem(K_Q, JSON.stringify(queue)); } catch (e) { /* storage full: the change is already on screen; it will not be re-sent after a reload */ } };

  async function call(body) {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store', credentials: 'omit' });
    let j = null; try { j = await r.json(); } catch (e) { j = null; }
    if (!j) throw new Error('bad reply');
    j.status = r.status; return j;
  }
  function show(s) {
    state = s;
    if (!pill) { pill = document.createElement('div'); pill.id = 'sync-pill'; pill.setAttribute('role', 'status'); document.body.appendChild(pill); }
    pill.className = 'sync-' + s; pill.textContent = s === 'ok' ? tx('Saved online') : s === 'wait' ? tx('Sending…') : tx('Offline. Will send when back online.');
    pill.hidden = !token;
    pill.classList.remove('fade'); clearTimeout(pill._t);
    if (s === 'ok') pill._t = setTimeout(() => pill.classList.add('fade'), 2200);   // all is well: tuck it away
  }

  /* After a real change the owner sees on another phone within a few seconds. */
  async function flush() {
    if (sending || !token || !queue.length) return;
    sending = true; show('wait');
    try {
      while (queue.length) {
        const batch = queue.slice(0, 200);
        const r = await call({ a: 'push', t: token, ops: batch });
        if (r.status === 401) { forget(); show('off'); sending = false; return; }
        if (!r.ok) throw new Error('push');
        queue.splice(0, batch.length); saveQ();
      }
      show('ok');
    } catch (e) { show('off'); }
    sending = false;
  }

  async function pull(force) {
    if (!token) return;
    if (queue.length) await flush();
    if (queue.length) return;
    try {
      const r = await call({ a: 'pull', t: token, since: force ? null : ver });
      if (r.status === 401) { forget(); return; }
      if (!r.ok) throw new Error('pull');
      if (!r.same) { ver = r.ver; Store.replaceAll(r.data, 'sync'); }
      if (state !== 'ok') show('ok');
    } catch (e) { show('off'); }
  }

  function start() {
    clearInterval(timer);
    timer = setInterval(() => { if (!document.hidden) pull(); }, 6000);
    show('ok');
  }
  function forget() { token = ''; role = ''; ver = null; sessionStorage.removeItem(K_TOK); sessionStorage.removeItem(K_ROLE); clearInterval(timer); if (pill) pill.hidden = true; }

  addEventListener('online', () => { flush().then(() => pull()); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); });
  if (token) setTimeout(() => { start(); pull(true); }, 0);

  return {
    on: SYNC_ON,
    get role() { return role; },
    get ready() { return !!token; },
    async login(r, pin) {
      try {
        const j = await call({ a: 'login', role: r, pin });
        if (!j.ok) return { ok: false, error: j.error, wait: j.wait };
        if (role && role !== r) Store.clear();                 // a different place on the same phone: start from that place's data
        token = j.token; role = r; sessionStorage.setItem(K_TOK, token); sessionStorage.setItem(K_ROLE, role);
        await pull(true); start();
        return { ok: true };
      } catch (e) { return { ok: false, error: 'net' }; }
    },
    async setPin(r, pin) { try { const j = await call({ a: 'setpin', t: token, role: r, pin }); return { ok: !!j.ok }; } catch (e) { return { ok: false }; } },
    /* The owner's Google Sheet copy (see docs/google-sheet/): save its address, read its status, send everything again */
    async sheetSet(url) { try { return await call({ a: 'setsheet', t: token, url }); } catch (e) { return { ok: false }; } },
    async restoreMenu() { try { return await call({ a: 'restoremenu', t: token }); } catch (e) { return { ok: false }; } },
    async sheetStatus() { try { return await call({ a: 'sheetstatus', t: token }); } catch (e) { return { ok: false }; } },
    async sheetSync(c, from) { try { return await call({ a: 'sheetsync', t: token, c, from }); } catch (e) { return { ok: false, why: 'No internet' }; } },
    queue(ops) { queue.push(...ops); saveQ(); clearTimeout(Sync._t); Sync._t = setTimeout(flush, 250); },
    /* Wait until everything this phone still has to send has been sent (up to ~2 minutes). */
    async drain() { for (let i = 0; i < 400 && (queue.length || sending); i++) { if (!sending) await flush(); await new Promise(r => setTimeout(r, 300)); } return !queue.length; },
    pull, forget, flush,
  };
})();
