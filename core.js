import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const env = process.env;
export const ROOT = path.resolve(import.meta.dirname, '..');
export const cfg = {
  port: +(env.PORT || 3000),
  dataDir: path.resolve(env.DATA_DIR || path.join(ROOT, 'data')),
  quota: +(env.STORAGE_QUOTA_GB || 0) * 1024 ** 3,
  maxUpload: +(env.MAX_UPLOAD_MB || 5000) * 1024 ** 2,
  proxyHops: +(env.TRUST_PROXY_HOPS || (env.RENDER ? 1 : 0)),
  s3: env.S3_BUCKET ? {
    endpoint: env.S3_ENDPOINT, bucket: env.S3_BUCKET, region: env.S3_REGION || 'auto',
    keyId: env.S3_ACCESS_KEY_ID, secret: env.S3_SECRET_ACCESS_KEY
  } : null
};
export const TMP = path.join(cfg.dataDir, 'tmp');
export const FILES = path.join(cfg.dataDir, 'files');
export const DB_FILE = path.join(cfg.dataDir, 'vault.db');
if (env.RENDER && !cfg.s3 && !env.DATA_DIR) throw new Error('This host erases its disk on every restart. Set the S3_* variables (cloud storage) or DATA_DIR on a persistent disk.');
fs.rmSync(TMP, { recursive: true, force: true });
for (const d of [cfg.dataDir, TMP, FILES]) fs.mkdirSync(d, { recursive: true, mode: 0o700 });

export class HttpError extends Error { constructor(status, code, extra) { super(code); this.status = status; this.code = code; this.extra = extra; } }
export const now = () => Date.now();
export const rid = (n = 16) => crypto.randomBytes(n).toString('hex');
export const sha = s => crypto.createHash('sha256').update(s).digest('hex');

// ---------- encryption (AES-256-GCM) ----------
function loadSecret() {
  if (env.SECRET_KEY) {
    if (env.SECRET_KEY.length < 24) throw new Error('SECRET_KEY must be at least 24 characters');
    return env.SECRET_KEY;
  }
  if (cfg.s3) throw new Error('SECRET_KEY is required when S3 storage is used');
  const f = path.join(cfg.dataDir, 'secret.key');
  if (!fs.existsSync(f)) fs.writeFileSync(f, rid(32), { mode: 0o600 });
  return fs.readFileSync(f, 'utf8').trim();
}
const KEY = crypto.scryptSync(loadSecret(), 'myvault-data-v1', 32);
export function encrypt(text) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const enc = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64');
}
export function decrypt(b64) {
  const b = Buffer.from(b64, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', KEY, b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}

// ---------- database ----------
export let db;
export function openDb() {
  db = new DatabaseSync(DB_FILE);
  db.exec(`
  PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
  CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, created_at INTEGER, last_at INTEGER, expires_at INTEGER, elevated_until INTEGER DEFAULT 0, ip TEXT, ua TEXT);
  CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY, ts INTEGER, ip TEXT, ua TEXT, ok INTEGER, reason TEXT);
  CREATE TABLE IF NOT EXISTS folders(id TEXT PRIMARY KEY, parent_id TEXT, name TEXT NOT NULL, created_at INTEGER, deleted_at INTEGER, trash_batch TEXT);
  CREATE TABLE IF NOT EXISTS items(id TEXT PRIMARY KEY, kind TEXT, section TEXT, folder_id TEXT, name TEXT NOT NULL, description TEXT DEFAULT '', content TEXT DEFAULT '',
    url TEXT DEFAULT '', lang TEXT DEFAULT '', tags TEXT DEFAULT '[]', favorite INTEGER DEFAULT 0, archived INTEGER DEFAULT 0, ext TEXT DEFAULT '', mime TEXT DEFAULT '',
    size INTEGER DEFAULT 0, storage_key TEXT, secret TEXT, use_count INTEGER DEFAULT 0, search TEXT DEFAULT '', created_at INTEGER, updated_at INTEGER, deleted_at INTEGER, trash_batch TEXT);
  CREATE INDEX IF NOT EXISTS i_items ON items(deleted_at, folder_id, created_at);
  CREATE TABLE IF NOT EXISTS shares(id TEXT PRIMARY KEY, token_hash TEXT UNIQUE, item_id TEXT, expires_at INTEGER, max_uses INTEGER, uses INTEGER DEFAULT 0, allow_download INTEGER, created_at INTEGER);
  CREATE TABLE IF NOT EXISTS activity(id INTEGER PRIMARY KEY, ts INTEGER, action TEXT, detail TEXT);
  `);
  const canary = get('canary');
  if (!canary) set('canary', encrypt('ok'));
  else try { decrypt(canary); } catch { throw new Error('SECRET_KEY does not match this database. Restore the original key.'); }
}
export const q = (sql, ...p) => db.prepare(sql).all(...p);
export const one = (sql, ...p) => db.prepare(sql).get(...p);
export const run = (sql, ...p) => db.prepare(sql).run(...p);
export const get = k => one('SELECT value FROM settings WHERE key=?', k)?.value;
export const set = (k, v) => run('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, v);
export const log = (action, detail = '') => run('INSERT INTO activity(ts,action,detail) VALUES(?,?,?)', now(), action, String(detail).slice(0, 300));
export function tx(fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
