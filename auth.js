import crypto from 'node:crypto';
import { cfg, q, one, run, get, set, log, now, rid, sha, encrypt, decrypt, HttpError } from './core.js';

const SESSION_MS = 12 * 3600e3, IDLE_MS = 2 * 3600e3, ELEVATE_MS = 5 * 60e3, WINDOW = 15 * 60e3;
const scrypt = (pw, salt) => new Promise((res, rej) =>
  crypto.scrypt(String(pw).normalize('NFKC'), salt, 64, { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 }, (e, k) => e ? rej(e) : res(k)));
export async function hashPassword(pw) {
  if (typeof pw !== 'string' || pw.length < 8 || pw.length > 200) throw new HttpError(400, 'weak_password');
  const salt = crypto.randomBytes(16);
  return salt.toString('hex') + ':' + (await scrypt(pw, salt)).toString('hex');
}
async function verifyPassword(pw) {
  const [salt, hash] = get('password').split(':');
  return crypto.timingSafeEqual(await scrypt(pw ?? '', Buffer.from(salt, 'hex')), Buffer.from(hash, 'hex'));
}

export let setupCode = null;
export async function initPassword() {
  if (get('password')) return;
  if (process.env.VAULT_PASSWORD) set('password', await hashPassword(process.env.VAULT_PASSWORD));
  else { setupCode = rid(6); console.log(`\n=== MY VAULT setup code: ${setupCode} ===\n`); }
}

export function clientIp(req) {
  const x = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
  return (cfg.proxyHops && x[x.length - cfg.proxyHops]) || req.socket.remoteAddress || '';
}
const ua = req => String(req.headers['user-agent'] || '').slice(0, 200);

// ---------- brute-force protection: 5 failures per IP, 50 overall, per 15 minutes ----------
function guard(ip) {
  const since = now() - WINDOW;
  const mine = q('SELECT ts FROM attempts WHERE ok=0 AND ip=? AND ts>? ORDER BY ts', ip, since);
  const all = q('SELECT ts FROM attempts WHERE ok=0 AND ts>? ORDER BY ts', since);
  const hit = mine.length >= 5 ? mine[mine.length - 5] : all.length >= 50 ? all[all.length - 50] : null;
  if (hit) throw new HttpError(429, 'locked', { retry: Math.ceil((hit.ts + WINDOW - now()) / 1000) });
}
let queue = Promise.resolve();   // one password check at a time, so parallel requests cannot skip the limit
function serial(fn) { const p = queue.then(fn); queue = p.catch(() => {}); return p; }
function record(req, ok, reason) {
  run('INSERT INTO attempts(ts,ip,ua,ok,reason) VALUES(?,?,?,?,?)', now(), clientIp(req), ua(req), ok ? 1 : 0, reason);
}

// ---------- TOTP (RFC 6238) ----------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function b32(buf) { let bits = ''; for (const b of buf) bits += b.toString(2).padStart(8, '0'); return bits.match(/.{1,5}/g).map(x => B32[parseInt(x.padEnd(5, '0'), 2)]).join(''); }
export function totp(secret, step = Math.floor(now() / 30000)) {
  let bits = ''; for (const c of secret) bits += B32.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g).map(x => parseInt(x, 2)));
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', key).update(msg).digest(), o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
const totpOk = (secret, code) => [-1, 0, 1].some(d => totp(secret, Math.floor(now() / 30000) + d) === String(code || '').trim());

// ---------- sessions ----------
function cookie(req, value, maxAge) {
  const secure = req.headers['x-forwarded-proto'] === 'https' || req.socket.encrypted ? '; Secure' : '';
  return `mv_session=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`;
}
function start(req, res) {
  const token = rid(32);
  run('INSERT INTO sessions(id,created_at,last_at,expires_at,ip,ua) VALUES(?,?,?,?,?,?)', sha(token), now(), now(), now() + SESSION_MS, clientIp(req), ua(req));
  res.setHeader('Set-Cookie', cookie(req, token, SESSION_MS / 1000));
}
export function session(req) {
  const token = /(?:^|;\s*)mv_session=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];
  if (!token) return null;
  const s = one('SELECT * FROM sessions WHERE id=?', sha(token));
  if (!s) return null;
  if (s.expires_at < now() || s.last_at + IDLE_MS < now()) { run('DELETE FROM sessions WHERE id=?', s.id); return null; }
  run('UPDATE sessions SET last_at=? WHERE id=?', now(), s.id);
  return s;
}
export const needElevated = s => { if (s.elevated_until < now()) throw new HttpError(403, 'elevate'); };

export const publicRoutes = {
  'GET /api/status': ({ req }) => ({ setup: !get('password'), authed: !!session(req), totp: !!get('totp') }),
  'POST /api/setup': ({ req, res, body }) => serial(async () => {
    if (get('password')) throw new HttpError(409, 'already_setup');
    guard(clientIp(req));
    if (String(body.code).trim() !== setupCode) { record(req, false, 'setup'); throw new HttpError(401, 'bad_code'); }
    set('password', await hashPassword(body.password)); setupCode = null;
    log('setup'); start(req, res); return { ok: true };
  }),
  'POST /api/login': ({ req, res, body }) => serial(async () => {
    const ip = clientIp(req);
    guard(ip);
    if (!get('password')) throw new HttpError(409, 'needs_setup');
    let reason = null;
    if (!await verifyPassword(body.password)) reason = 'password';
    else if (get('totp') && !totpOk(decrypt(get('totp')), body.code)) reason = 'code';
    if (reason) { record(req, false, reason); log('login_failed', ip); throw new HttpError(401, 'bad_credentials'); }
    record(req, true, ''); run('DELETE FROM attempts WHERE ok=0 AND ip=?', ip);
    run('DELETE FROM sessions WHERE expires_at<?', now());
    log('login', ip); start(req, res); return { ok: true };
  })
};

async function checkAgain(req, password) {
  guard(clientIp(req));
  if (!await verifyPassword(password)) { record(req, false, 'verify'); throw new HttpError(401, 'bad_password'); }
}

export const routes = {
  'POST /api/logout': ({ req, res, s }) => { run('DELETE FROM sessions WHERE id=?', s.id); res.setHeader('Set-Cookie', cookie(req, '', 0)); return { ok: true }; },
  'POST /api/logout-all': ({ req, res }) => { run('DELETE FROM sessions'); log('logout_all'); res.setHeader('Set-Cookie', cookie(req, '', 0)); return { ok: true }; },
  'POST /api/elevate': ({ req, s, body }) => serial(async () => {
    await checkAgain(req, body.password);
    run('UPDATE sessions SET elevated_until=? WHERE id=?', now() + ELEVATE_MS, s.id);
    return { ok: true };
  }),
  'POST /api/password': ({ req, s, body }) => serial(async () => {
    await checkAgain(req, body.current);
    set('password', await hashPassword(body.next));
    run('DELETE FROM sessions WHERE id<>?', s.id); log('password_changed'); return { ok: true };
  }),
  'GET /api/security': ({ s }) => ({
    totp: !!get('totp'),
    sessions: q('SELECT id,created_at,last_at,ip,ua FROM sessions ORDER BY last_at DESC').map(x => ({ ...x, current: x.id === s.id })),
    attempts: q('SELECT ts,ip,ua,ok,reason FROM attempts ORDER BY id DESC LIMIT 50')
  }),
  'DELETE /api/sessions/:id': ({ params }) => { run('DELETE FROM sessions WHERE id=?', params.id); return { ok: true }; },
  'POST /api/2fa/start': ({ s }) => {
    needElevated(s);
    if (get('totp')) throw new HttpError(409, 'already_enabled');
    const secret = b32(crypto.randomBytes(20));
    set('totp_pending', encrypt(secret));
    return { secret, uri: `otpauth://totp/MY%20VAULT:owner?secret=${secret}&issuer=MY%20VAULT` };
  },
  'POST /api/2fa/enable': ({ s, body }) => {
    needElevated(s);
    const p = get('totp_pending');
    if (!p || !totpOk(decrypt(p), body.code)) throw new HttpError(400, 'bad_code');
    set('totp', p); run("DELETE FROM settings WHERE key='totp_pending'"); log('2fa_on'); return { ok: true };
  },
  'POST /api/2fa/disable': ({ s }) => { needElevated(s); run("DELETE FROM settings WHERE key='totp'"); log('2fa_off'); return { ok: true }; }
};
