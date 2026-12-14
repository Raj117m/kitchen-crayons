// Shared data for Kitchen Crayons on Vercel. The owner's phone and both outlets' phones read and write here,
// so what an outlet saves reaches the owner's dashboard.
// Storage: Upstash Redis from the Vercel Marketplace (free tier). Vercel adds its address and key as
// environment variables when the store is connected to the project; nothing is typed by hand.
// With no store connected (for example on a laptop) it keeps data in memory, only to test the screens.
//
// Who can do what (checked here, not in the browser):
//   owner   reads and writes everything, sets the PINs
//   outlet  (Swamy or Cloud kitchen) reads the menu for its place and its own entries, adds its own sales and raw materials
//           (the Cloud kitchen may also edit the shared menu)
import crypto from 'node:crypto';
import MENU_SEED from './_menu.json' with { type: 'json' };

function findEnv(suffixes, avoid) {
  const keys = Object.keys(process.env);
  for (const suf of suffixes) {
    const k = keys.find((x) => x.endsWith(suf) && !(avoid && x.includes(avoid)) && process.env[x]);
    if (k) return process.env[k];
  }
  return '';
}
let STORE_URL = findEnv(['KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL', 'REDIS_REST_URL']);
let STORE_TOKEN = findEnv(['KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN', 'REDIS_REST_TOKEN'], 'READ_ONLY');
const REDIS_URL = findEnv(['REDIS_URL', 'KV_URL']);
let MODE = STORE_URL && STORE_TOKEN ? 'rest' : null;
if (!MODE && REDIS_URL) {
  try {
    const u = new URL(REDIS_URL);
    if (u.hostname.endsWith('.upstash.io') && u.password) { STORE_URL = `https://${u.hostname}`; STORE_TOKEN = decodeURIComponent(u.password); MODE = 'rest'; }
    else MODE = 'tcp';
  } catch {}
}
if (!MODE) MODE = 'memory';

let tcpClient = null;
async function tcp() {
  if (tcpClient && tcpClient.isOpen) return tcpClient;
  const { createClient } = await import('redis');
  tcpClient = createClient({ url: REDIS_URL, socket: { connectTimeout: 5000 } });
  tcpClient.on('error', () => {});
  await tcpClient.connect();
  return tcpClient;
}

/* In-memory stand-in with the few commands used below (testing only). */
const MEM = globalThis.__kcMem || (globalThis.__kcMem = { kv: new Map(), h: new Map(), exp: new Map() });
function memRun(cmd) {
  const [c, k, ...a] = cmd.map(String);
  const alive = () => { const e = MEM.exp.get(k); if (e && e < Date.now()) { MEM.kv.delete(k); MEM.h.delete(k); MEM.exp.delete(k); } };
  alive();
  switch (c.toUpperCase()) {
    case 'GET': return MEM.kv.has(k) ? MEM.kv.get(k) : null;
    case 'SET': { if (a.includes('NX') && MEM.kv.has(k)) return null; MEM.kv.set(k, a[0]); return 'OK'; }
    case 'INCR': { const v = (parseInt(MEM.kv.get(k) || '0', 10) || 0) + 1; MEM.kv.set(k, String(v)); return v; }
    case 'EXPIRE': MEM.exp.set(k, Date.now() + parseInt(a[0], 10) * 1000); return 1;
    case 'DEL': MEM.kv.delete(k); MEM.h.delete(k); return 1;
    case 'HSET': { const m = MEM.h.get(k) || new Map(); MEM.h.set(k, m); for (let i = 0; i < a.length; i += 2) m.set(a[i], a[i + 1]); return 1; }
    case 'HGET': return (MEM.h.get(k) || new Map()).get(a[0]) ?? null;
    case 'HDEL': { const m = MEM.h.get(k); if (m) a.forEach((f) => m.delete(f)); return 1; }
    case 'HGETALL': { const out = []; (MEM.h.get(k) || new Map()).forEach((v, f) => out.push(f, v)); return out; }
    default: throw new Error('unsupported ' + c);
  }
}

async function store(commands) {
  if (MODE === 'memory') return commands.map(memRun);
  if (MODE === 'tcp') { const c = await tcp(); return Promise.all(commands.map((cmd) => c.sendCommand(cmd.map((x) => String(x))))); }
  const res = await fetch(`${STORE_URL}/pipeline`, { method: 'POST', headers: { Authorization: `Bearer ${STORE_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(commands) });
  if (!res.ok) throw new Error(`Store error ${res.status}`);
  const out = await res.json();
  return out.map((x) => { if (x && x.error) throw new Error(x.error); return x ? x.result : null; });
}
const one = async (cmd) => (await store([cmd]))[0];

const P = 'kc:';
const COLL = ['menu', 'sales', 'purchases', 'bills', 'staff', 'invoices'];
const OUTLETS = ['swami', 'kitchen'];
const ROLES = ['owner', ...OUTLETS];
const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ROW = 150000;          // one row, as text (a menu photo is the biggest)
const MAX_OPS = 400;
const DEFAULT_PIN = '1234';
const SESSION_DAYS = 30;

/* ---------- PINs (stored as salted scrypt hashes, never as typed) ---------- */
const hashPin = (pin, salt) => crypto.scryptSync(String(pin), salt, 32).toString('hex');
async function checkPin(role, pin) {
  const stored = await one(['HGET', P + 'pins', role]);
  if (!stored) return String(pin) === DEFAULT_PIN;
  const [salt, h] = stored.split(':');
  const a = Buffer.from(hashPin(pin, salt), 'hex'), b = Buffer.from(h, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
async function setPin(role, pin) {
  const salt = crypto.randomBytes(12).toString('hex');
  await one(['HSET', P + 'pins', role, `${salt}:${hashPin(pin, salt)}`]);
}

/* ---------- sign-in tokens: role + expiry, signed with a secret kept in the store ---------- */
let SECRET = process.env.KC_SECRET || '';
async function secret() {
  if (SECRET) return SECRET;
  let s = await one(['GET', P + 'secret']);
  if (!s) { await one(['SET', P + 'secret', crypto.randomBytes(32).toString('hex'), 'NX']); s = await one(['GET', P + 'secret']); }
  return (SECRET = s);
}
const b64 = (x) => Buffer.from(x).toString('base64url');
async function sign(role) {
  const body = b64(JSON.stringify({ r: role, e: Date.now() + SESSION_DAYS * 864e5 }));
  return body + '.' + crypto.createHmac('sha256', await secret()).update(body).digest('base64url');
}
async function verify(token) {
  if (typeof token !== 'string' || token.length > 300) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const want = crypto.createHmac('sha256', await secret()).update(body).digest('base64url');
  const a = Buffer.from(sig), b = Buffer.from(want);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { const o = JSON.parse(Buffer.from(body, 'base64url').toString()); return o.e > Date.now() && ROLES.includes(o.r) ? o.r : null; } catch { return null; }
}

/* ---------- row checks ---------- */
const clean = (v, max) => String(v ?? '').replace(/[<>\u0000-\u001F\u007F]/g, '').slice(0, max);
const isNum = (v, max) => typeof v === 'number' && isFinite(v) && v >= 0 && v <= max;
function okRow(coll, r) {
  if (!r || typeof r !== 'object' || !ID_RE.test(String(r.id || ''))) return false;
  if (JSON.stringify(r).length > MAX_ROW) return false;
  switch (coll) {
    case 'menu': return typeof r.name === 'string' && r.name.length <= 60 && isNum(r.price, 100000);
    case 'staff': return typeof r.name === 'string' && r.name.length <= 30 && OUTLETS.includes(r.outlet);
    case 'sales': return OUTLETS.includes(r.outlet) && DATE_RE.test(r.date) && isNum(r.qty, 10000) && isNum(r.price, 100000) && typeof r.itemName === 'string';
    case 'purchases': return OUTLETS.includes(r.outlet) && DATE_RE.test(r.date) && isNum(r.amount, 1000000) && typeof r.name === 'string';
    case 'invoices': return OUTLETS.includes(r.outlet) && typeof r.no === 'string' && r.no.length <= 20 && typeof r.customer === 'string' && r.customer.length <= 40 && DATE_RE.test(r.date) && isNum(r.total, 1e10) && Array.isArray(r.lines) && r.lines.length > 0 && r.lines.length <= 100;
    case 'bills': return true;
    default: return false;
  }
}
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };
function hashToRows(flat) { const out = []; if (!Array.isArray(flat)) return out; for (let i = 1; i < flat.length; i += 2) { const o = parse(flat[i]); if (o) out.push(o); } return out; }

/* The built-in menu, written to the store the first time anyone asks. */
async function seedMenu() {
  if (await one(['GET', P + 'seeded'])) return;
  const cmd = ['HSET', P + 'menu'];
  MENU_SEED.items.forEach((m) => { cmd.push(m.id, JSON.stringify({ ...m, nameHi: '', img: null, own: null, active: true, demo: true, outlet: true })); });
  await one(['SET', P + 'seeded', '1', 'NX']);
  if (cmd.length > 2) { await one(cmd); await one(['INCR', P + 'ver']); }
}

/* What a role is allowed to see. */
function visible(role, all) {
  if (role === 'owner') return all;
  const own = all.menu.some((m) => m.own === role);
  if (role === 'kitchen') {
    // the kitchen looks after the shared menu, so it also sees items that are switched off
    return { menu: all.menu.filter((m) => !m.own || m.own === 'kitchen'), sales: all.sales.filter((r) => r.outlet === role), purchases: all.purchases.filter((r) => r.outlet === role), bills: [], staff: all.staff.filter((r) => r.outlet === role), invoices: all.invoices.filter((r) => r.outlet === role) };
  }
  return {
    menu: all.menu.filter((m) => m.active && (own ? m.own === role : !m.own && (role === 'kitchen' || m.outlet))),
    sales: all.sales.filter((r) => r.outlet === role),
    purchases: all.purchases.filter((r) => r.outlet === role),
    bills: [],
    staff: all.staff.filter((r) => r.outlet === role),
    invoices: [],
  };
}

/* The Swamy outlet's own menu, written in two one-time steps (the first 18 items, then the later ones), so a removed item stays removed. */
async function seedSwamy() {
  const steps = [['seeded_swami', (n) => n <= 18], ['seeded_swami2', (n) => n > 18 && n <= 28], ['seeded_swami3', (n) => n > 28 && n <= 30], ['seeded_swami4', (n) => n > 30]];
  const done = await store(steps.map(([k]) => ['GET', P + k]));
  for (let i = 0; i < steps.length; i++) {
    if (done[i]) continue;
    if (!(await one(['SET', P + steps[i][0], '1', 'NX']))) continue;
    const cmd = ['HSET', P + 'menu'];
    (MENU_SEED.swamy || []).filter((m) => steps[i][1](parseInt(String(m.id).slice(1), 10) || 0)).forEach((m) => { cmd.push(m.id, JSON.stringify({ ...m, nameHi: '', img: null, own: 'swami', active: true, demo: true, outlet: true })); });
    if (cmd.length > 2) { await one(cmd); await one(['INCR', P + 'ver']); }
  }
}

/* Cloud kitchen items added after the first seed (k354 and later), each written once. */
async function seedKitchenExtras() {
  if (await one(['GET', P + 'seeded_kitchen2'])) return;
  if (!(await one(['SET', P + 'seeded_kitchen2', '1', 'NX']))) return;
  const cmd = ['HSET', P + 'menu'];
  MENU_SEED.items.filter((m) => (parseInt(String(m.id).slice(1), 10) || 0) > 353).forEach((m) => { cmd.push(m.id, JSON.stringify({ ...m, nameHi: '', img: null, own: null, active: true, demo: true, outlet: true })); });
  if (cmd.length > 2) { await one(cmd); await one(['INCR', P + 'ver']); }
}

/* One-time price corrections, read from the owner's catalogs. A price is changed only while it is still the one that was seeded (so nothing the owner edited is overwritten). */
const PRICE_FIX = [["s019", 140, 320], ["s020", 170, 320], ["s021", 130, 300], ["s022", 100, 220], ["s023", 90, 240], ["s024", 110, 280], ["s026", 190, 0], ["s028", 25, 0], ["s030", 60, 50]];
async function seedPriceFix() {
  if (await one(['GET', P + 'fixed_prices_1'])) return;
  if (!(await one(['SET', P + 'fixed_prices_1', '1', 'NX']))) return;
  let any = false;
  for (const [id, was, now] of PRICE_FIX) {
    const row = parse(await one(['HGET', P + 'menu', id]));
    if (row && row.price === was) { row.price = now; await one(['HSET', P + 'menu', id, JSON.stringify(row)]); any = true; }
  }
  if (any) await one(['INCR', P + 'ver']);
}

async function pull(role) {
  await seedMenu();
  await seedKitchenExtras();
  await seedSwamy();
  await seedPriceFix();
  const res = await store([...COLL.map((c) => ['HGETALL', P + c]), ['GET', P + 'ver']]);
  const all = {}; COLL.forEach((c, i) => { all[c] = hashToRows(res[i]); });
  return { ver: parseInt(res[COLL.length] || '0', 10) || 0, data: visible(role, all) };
}


/* ---------- Optional Google Sheet copy (a separate Sheet for the owner) ----------
   The owner pastes the Web app address of her Google Apps Script (docs/google-sheet/) in the dashboard. It is kept here in the
   store (never in the code), and every saved sale, raw material, invoice, commission rule and menu change is also sent to it.
   The shared database stays the main copy: if the Sheet is slow or down, saving still works and the owner can press "Send everything now". */
const SHEET_RE = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,200}\/exec$/;
const TABS = { sales: 'Sales', purchases: 'Raw materials', invoices: 'Invoices', staff: 'Commission', menu: 'Menu' };
const HEAD = {
  sales: ['ID', 'Date', 'Place', 'Item', 'Qty', 'Price', 'Amount', 'Sold by', 'Commission per item', 'Commission total', 'Saved at'],
  purchases: ['ID', 'Date', 'Place', 'Item', 'Qty', 'Unit', 'Amount paid', 'Entered by', 'Saved at'],
  invoices: ['ID', 'Invoice no', 'Date', 'Customer', 'Phone', 'Items', 'Subtotal', 'Extra charge', 'Discount', 'Total', 'Saved at'],
  staff: ['ID', 'Place', 'Name', 'Rate per item', 'Kind'],
  menu: ['ID', 'Name', 'Price', 'Group', 'Menu', 'Shown'],
};
const PLACE = { swami: 'Swamy outlet', kitchen: 'Cloud kitchen' };
const cell = (v) => { const t = String(v == null ? '' : v).slice(0, 500); return /^[=+\-@]/.test(t) ? "'" + t : t; };   // text that starts like a formula stays plain text
const fx = (v, i) => (i === 0 || typeof v === 'number' ? v : cell(v));
const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
const stamp = (t) => (t ? new Date(t + 19800000).toISOString().replace('T', ' ').slice(0, 16) : '');
function sheetRow(c, r) {
  switch (c) {
    case 'sales': return [r.id, r.date, PLACE[r.outlet] || r.outlet, r.itemName, r.qty, r.price, money(r.qty * r.price), r.by, r.comm || 0, money(r.qty * (r.comm || 0)), stamp(r.ts)].map(fx);
    case 'purchases': return [r.id, r.date, PLACE[r.outlet] || r.outlet, r.name, r.qty, r.unit, r.amount, r.by, stamp(r.ts)].map(fx);
    case 'invoices': return [r.id, r.no, r.date, r.customer, r.phone || '', (r.lines || []).map((l) => `${l.qty} x ${l.name} @ ${l.price}`).join('; '), r.sub, (r.extra && r.extra.amount) || 0, r.discount || 0, r.total, stamp(r.ts)].map(fx);
    case 'staff': { const n = String(r.name || ''); return [r.id, PLACE[r.outlet] || r.outlet, cell(n.replace(/^[@#]/, '')), r.rate || 0, n.charAt(0) === '@' ? 'Commission item (all staff)' : n.charAt(0) === '#' ? 'Person in charge' : 'Person']; }
    case 'menu': return [r.id, cell(r.name), r.price, cell(r.cat || ''), r.own ? (PLACE[r.own] || r.own) : 'Cloud kitchen', r.active ? 'Yes' : 'No'];
    default: return null;
  }
}
/* The owner's Sheet script is connected from the start (Raj's choice: the Sheet is only a readable copy and stays his). The owner can still
   replace it in the dashboard, or disconnect (stored as 'off'). */
const DEFAULT_SHEET = 'https://script.google.com/macros/s/AKfycbxrFLqDL5XKxZtel4o8WpfUwLWJi58duvJxABfgDfmNVWK-Utg96natkZ4t6V8QsnTrdw/exec';
async function sheetUrl() { const u = await one(['GET', P + 'sheet']); if (u === 'off') return ''; return typeof u === 'string' && SHEET_RE.test(u) ? u : DEFAULT_SHEET; }
const FILL = ['sales', 'purchases', 'invoices', 'staff', 'menu'];
/* One chunk of everything already saved goes along with each save, until the Sheet has it all (no button needed). */
async function backfillSheet(url) {
  const cur = await one(['GET', P + 'sheet_fill']); if (cur === 'done') return;
  let [ci, from] = String(cur || '0:0').split(':').map((n) => parseInt(n, 10) || 0);
  while (ci < FILL.length) {
    const c = FILL[ci], rows = hashToRows(await one(['HGETALL', P + c])).sort((x, y) => String(x.id).localeCompare(String(y.id)));
    const part = rows.slice(from, from + 250).map((r) => sheetRow(c, r)).filter(Boolean);
    if (part.length || from === 0) { const r = await sendSheet(url, [{ tab: TABS[c], head: HEAD[c], rows: part, del: [] }]); if (!r.ok) return; }
    if (from + 250 < rows.length) { await one(['SET', P + 'sheet_fill', ci + ':' + (from + 250)]); return; }
    ci++; from = 0; await one(['SET', P + 'sheet_fill', ci >= FILL.length ? 'done' : ci + ':0']);
    return;
  }
}
async function sendSheet(url, tabs) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 7000); let ok = false, why = '';
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ tabs }), signal: ctl.signal, redirect: 'follow' });
    const txt = await res.text(); ok = res.ok && /"ok"\s*:\s*true/.test(txt); if (!ok) why = 'The Sheet did not accept it (check the Web app is set to "Anyone")';
  } catch (e) { why = 'Could not reach the Sheet'; } finally { clearTimeout(t); }
  try { await one(['SET', P + 'sheet_status', JSON.stringify({ t: Date.now(), ok, why })]); } catch {}
  return { ok, why };
}
/* After a save: the changed rows go to the Sheet. Never lets a Sheet problem stop saving. */
async function forwardSheet(fwd) {
  try {
    if (!fwd.length) return;
    const url = await sheetUrl(); if (!url) return;
    const tabs = {};
    for (const f of fwd) {
      if (!TABS[f.c]) continue;
      const x = (tabs[f.c] = tabs[f.c] || { tab: TABS[f.c], head: HEAD[f.c], rows: [], del: [] });
      if (f.o === 'del') x.del.push(f.id); else { const row = sheetRow(f.c, f.r); if (row) x.rows.push(row); }
    }
    const list = Object.values(tabs).filter((x) => x.rows.length || x.del.length);
    if (list.length) await sendSheet(url, list);
    await backfillSheet(url);
  } catch {}
}

async function push(role, ops) {
  const cmds = []; const fwd = []; let skipped = 0;
  const ownerOnly = new Set(['menu', 'staff']);
  const existing = {};
  for (let op of ops) {
    if (!op || !COLL.includes(op.c) || !['add', 'upd', 'del'].includes(op.o)) { skipped++; continue; }
    const key = P + op.c;
    if (role !== 'owner') {
      if (role === 'kitchen' && op.c === 'menu') {
        // the cloud kitchen may edit the shared menu (and its own), never another place's menu or who a menu belongs to
        if (op.o === 'add') { if (op.r && op.r.own && op.r.own !== 'kitchen') { skipped++; continue; } }
        else {
          const cur = parse(await one(['HGET', key, String(op.id || '')]));
          if (!cur || (cur.own && cur.own !== 'kitchen') || (op.p && 'own' in op.p)) { skipped++; continue; }
        }
      } else if (op.c === 'staff' && op.o === 'add' && op.r && op.r.id === 'lead_' + role && op.r.outlet === role && typeof op.r.name === 'string' && op.r.name.charAt(0) === '#') {
        // an outlet may change who is in charge of it (one hidden row, nothing else in the staff list)
        op = { c: 'staff', o: 'add', r: { id: op.r.id, outlet: role, name: op.r.name.slice(0, 30), rate: 0, rates: {} } };
      } else if (ownerOnly.has(op.c) || op.o !== 'add' || (op.c !== 'bills' && op.r && op.r.outlet !== role)) {
        // an outlet may only add its own sales, raw materials and bill pictures
        skipped++; continue;
      }
    }
    if (op.o === 'add') {
      if (!okRow(op.c, op.r)) { skipped++; continue; }
      cmds.push(['HSET', key, op.r.id, JSON.stringify(op.r)]); fwd.push({ c: op.c, o: 'add', r: op.r });
    } else if (op.o === 'del') {
      if (!ID_RE.test(String(op.id || ''))) { skipped++; continue; }
      cmds.push(['HDEL', key, op.id]); fwd.push({ c: op.c, o: 'del', id: op.id });
    } else {
      if (!ID_RE.test(String(op.id || '')) || !op.p || typeof op.p !== 'object') { skipped++; continue; }
      const cur = parse(await one(['HGET', key, op.id]));
      if (!cur) { skipped++; continue; }
      const next = { ...cur, ...op.p, id: cur.id };
      if (!okRow(op.c, next)) { skipped++; continue; }
      cmds.push(['HSET', key, op.id, JSON.stringify(next)]); fwd.push({ c: op.c, o: 'add', r: next });
    }
  }
  if (cmds.length) { await store(cmds); await one(['INCR', P + 'ver']); await forwardSheet(fwd); }
  return { applied: cmds.length, skipped };
}

/* Wrong PINs: 5 tries a minute per place and role. */
async function tooMany(ip, role) {
  const k = `${P}fail:${role}:${ip}`;
  const n = parseInt((await one(['GET', k])) || '0', 10) || 0;
  return n >= 5;
}
async function noteFail(ip, role) { const k = `${P}fail:${role}:${ip}`; const n = await one(['INCR', k]); if (n === 1) await one(['EXPIRE', k, 60]); }

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return parse(req.body) || {};
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > 4 * 1024 * 1024) throw new Error('too big'); chunks.push(c); }
  return parse(Buffer.concat(chunks).toString()) || {};
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  const out = (code, obj) => { res.statusCode = code; res.end(JSON.stringify(obj)); };
  if (req.method !== 'POST') return out(405, { ok: false, error: 'POST only' });
  /* only this site's own pages may call the API (a page on another site is refused) */
  const origin = req.headers.origin;
  if (origin) { let ok = false; try { ok = new URL(origin).host === req.headers.host; } catch { ok = false; } if (!ok) return out(403, { ok: false, error: 'origin' }); }
  if (Number(req.headers['content-length'] || 0) > 4 * 1024 * 1024) return out(413, { ok: false, error: 'too big' });
  try {
    const b = await readBody(req);
    const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'x').split(',')[0].trim().slice(0, 45);
    switch (b.a) {
      case 'ping': return out(200, { ok: true, mode: MODE });
      case 'login': {
        const role = b.role;
        if (!ROLES.includes(role)) return out(400, { ok: false, error: 'bad role' });
        if (await tooMany(ip, role)) return out(429, { ok: false, error: 'wait', wait: 60 });
        if (!/^\d{4,8}$/.test(String(b.pin || '')) || !(await checkPin(role, b.pin))) { await noteFail(ip, role); return out(401, { ok: false, error: 'pin' }); }
        return out(200, { ok: true, token: await sign(role), role });
      }
      default: {
        const role = await verify(b.t);
        if (!role) return out(401, { ok: false, error: 'auth' });
        if (b.a === 'pull') {
          const ver = parseInt((await one(['GET', P + 'ver'])) || '0', 10) || 0;
          if (b.since != null && Number(b.since) === ver && (await one(['GET', P + 'seeded'])) && (await one(['GET', P + 'seeded_swami'])) && (await one(['GET', P + 'seeded_swami2'])) && (await one(['GET', P + 'seeded_swami3'])) && (await one(['GET', P + 'seeded_swami4'])) && (await one(['GET', P + 'seeded_kitchen2'])) && (await one(['GET', P + 'fixed_prices_1']))) return out(200, { ok: true, same: true, ver });
          return out(200, { ok: true, ...(await pull(role)) });
        }
        if (b.a === 'push') {
          const ops = Array.isArray(b.ops) ? b.ops.slice(0, MAX_OPS) : [];
          const r = await push(role, ops);
          return out(200, { ok: true, ...r });
        }
        if (b.a === 'setpin') {
          if (role !== 'owner') return out(403, { ok: false, error: 'owner only' });
          if (!ROLES.includes(b.role) || !/^\d{4,8}$/.test(String(b.pin || ''))) return out(400, { ok: false, error: 'bad pin' });
          await setPin(b.role, b.pin);
          return out(200, { ok: true });
        }
        if (b.a === 'setsheet') {
          if (role !== 'owner') return out(403, { ok: false, error: 'owner only' });
          const u = String(b.url || '').trim();
          if (!u) { await one(['SET', P + 'sheet', 'off']); await one(['DEL', P + 'sheet_status']); return out(200, { ok: true, set: false }); }
          if (!SHEET_RE.test(u)) return out(400, { ok: false, error: 'bad url' });
          await one(['SET', P + 'sheet', u]); await one(['DEL', P + 'sheet_fill']);
          const r = await sendSheet(u, []);   // a hello: the script answers ok
          return out(200, { ok: true, set: true, reached: r.ok, why: r.why });
        }
        if (b.a === 'restoremenu') {
          /* One tap for the owner: every item of the built-in menus (Cloud kitchen and Swamy) that is missing is written back, at its catalog price.
             Items that exist are left as they are (nothing she changed is overwritten). */
          if (role !== 'owner') return out(403, { ok: false, error: 'owner only' });
          const have = new Set(hashToRows(await one(['HGETALL', P + 'menu'])).map((r) => r.id));
          const cmd = ['HSET', P + 'menu']; let n = 0;
          MENU_SEED.items.forEach((m) => { if (!have.has(m.id)) { cmd.push(m.id, JSON.stringify({ ...m, nameHi: '', img: null, own: null, active: true, demo: true, outlet: true })); n++; } });
          (MENU_SEED.swamy || []).forEach((m) => { if (!have.has(m.id)) { cmd.push(m.id, JSON.stringify({ ...m, nameHi: '', img: null, own: 'swami', active: true, demo: true, outlet: true })); n++; } });
          if (n) { await one(cmd); await one(['INCR', P + 'ver']); }
          return out(200, { ok: true, added: n });
        }
        if (b.a === 'sheetstatus') {
          if (role !== 'owner') return out(403, { ok: false, error: 'owner only' });
          const st = parse(await one(['GET', P + 'sheet_status']));
          return out(200, { ok: true, set: !!(await sheetUrl()), status: st });
        }
        if (b.a === 'sheetsync') {
          if (role !== 'owner') return out(403, { ok: false, error: 'owner only' });
          const url = await sheetUrl(); if (!url) return out(400, { ok: false, error: 'no sheet' });
          const c = String(b.c || ''); if (!TABS[c]) return out(400, { ok: false, error: 'bad tab' });
          const from = Math.max(0, parseInt(b.from, 10) || 0), STEP = 250;
          const rows = hashToRows(await one(['HGETALL', P + c])).sort((x, y) => String(x.id).localeCompare(String(y.id)));
          const part = rows.slice(from, from + STEP).map((r) => sheetRow(c, r)).filter(Boolean);
          const r = part.length || from === 0 ? await sendSheet(url, [{ tab: TABS[c], head: HEAD[c], rows: part, del: [] }]) : { ok: true };
          return out(200, { ok: r.ok, why: r.why || '', total: rows.length, next: from + STEP < rows.length ? from + STEP : -1 });
        }
        return out(400, { ok: false, error: 'unknown' });
      }
    }
  } catch (e) {
    return out(500, { ok: false, error: 'server' });
  }
}
