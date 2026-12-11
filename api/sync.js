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
const COLL = ['menu', 'sales', 'purchases', 'bills', 'staff'];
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
    return { menu: all.menu.filter((m) => !m.own || m.own === 'kitchen'), sales: all.sales.filter((r) => r.outlet === role), purchases: all.purchases.filter((r) => r.outlet === role), bills: [], staff: all.staff.filter((r) => r.outlet === role) };
  }
  return {
    menu: all.menu.filter((m) => m.active && (own ? m.own === role : !m.own && (role === 'kitchen' || m.outlet))),
    sales: all.sales.filter((r) => r.outlet === role),
    purchases: all.purchases.filter((r) => r.outlet === role),
    bills: [],
    staff: all.staff.filter((r) => r.outlet === role),
  };
}

/* The Swamy outlet's own menu, written in two one-time steps (the first 18 items, then the later ones), so a removed item stays removed. */
async function seedSwamy() {
  const steps = [['seeded_swami', (n) => n <= 18], ['seeded_swami2', (n) => n > 18]];
  const done = await store(steps.map(([k]) => ['GET', P + k]));
  for (let i = 0; i < steps.length; i++) {
    if (done[i]) continue;
    if (!(await one(['SET', P + steps[i][0], '1', 'NX']))) continue;
    const cmd = ['HSET', P + 'menu'];
    (MENU_SEED.swamy || []).filter((m) => steps[i][1](parseInt(String(m.id).slice(1), 10) || 0)).forEach((m) => { cmd.push(m.id, JSON.stringify({ ...m, nameHi: '', img: null, own: 'swami', active: true, demo: true, outlet: true })); });
    if (cmd.length > 2) { await one(cmd); await one(['INCR', P + 'ver']); }
  }
}

async function pull(role) {
  await seedMenu();
  await seedSwamy();
  const res = await store([...COLL.map((c) => ['HGETALL', P + c]), ['GET', P + 'ver']]);
  const all = {}; COLL.forEach((c, i) => { all[c] = hashToRows(res[i]); });
  return { ver: parseInt(res[COLL.length] || '0', 10) || 0, data: visible(role, all) };
}

async function push(role, ops) {
  const cmds = []; let skipped = 0;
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
      cmds.push(['HSET', key, op.r.id, JSON.stringify(op.r)]);
    } else if (op.o === 'del') {
      if (!ID_RE.test(String(op.id || ''))) { skipped++; continue; }
      cmds.push(['HDEL', key, op.id]);
    } else {
      if (!ID_RE.test(String(op.id || '')) || !op.p || typeof op.p !== 'object') { skipped++; continue; }
      const cur = parse(await one(['HGET', key, op.id]));
      if (!cur) { skipped++; continue; }
      const next = { ...cur, ...op.p, id: cur.id };
      if (!okRow(op.c, next)) { skipped++; continue; }
      cmds.push(['HSET', key, op.id, JSON.stringify(next)]);
    }
  }
  if (cmds.length) { await store(cmds); await one(['INCR', P + 'ver']); }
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
          if (b.since != null && Number(b.since) === ver && (await one(['GET', P + 'seeded'])) && (await one(['GET', P + 'seeded_swami']))) return out(200, { ok: true, same: true, ver });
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
        return out(400, { ok: false, error: 'unknown' });
      }
    }
  } catch (e) {
    return out(500, { ok: false, error: 'server' });
  }
}
