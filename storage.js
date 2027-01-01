// Two drivers behind one interface: local disk, or any S3-compatible cloud (Cloudflare R2, Backblaze B2, AWS S3, MinIO).
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import crypto from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { cfg, FILES, TMP, DB_FILE, db, rid, HttpError } from './core.js';

const hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest();
const hex = s => crypto.createHash('sha256').update(s).digest('hex');
const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());

export function signV4({ method, url, headers, keyId, secret, region, date, payloadHash = 'UNSIGNED-PAYLOAD' }) {
  const amz = date.toISOString().replace(/[-:]|\.\d{3}/g, ''), day = amz.slice(0, 8);
  const h = { ...headers, host: url.host, 'x-amz-content-sha256': payloadHash, 'x-amz-date': amz };
  const names = Object.keys(h).map(k => k.toLowerCase()).sort();
  const lower = Object.fromEntries(Object.entries(h).map(([k, v]) => [k.toLowerCase(), String(v).trim()]));
  const canonical = [method, url.pathname, url.searchParams.toString(), names.map(n => `${n}:${lower[n]}\n`).join(''), names.join(';'), payloadHash].join('\n');
  const scope = `${day}/${region}/s3/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', amz, scope, hex(canonical)].join('\n');
  const key = hmac(hmac(hmac(hmac('AWS4' + secret, day), region), 's3'), 'aws4_request');
  h.authorization = `AWS4-HMAC-SHA256 Credential=${keyId}/${scope}, SignedHeaders=${names.join(';')}, Signature=${hmac(key, toSign).toString('hex')}`;
  return h;
}

function s3(method, key, { headers = {}, body } = {}) {
  const c = cfg.s3;
  const url = new URL(`${c.endpoint.replace(/\/$/, '')}/${c.bucket}/${key.split('/').map(enc).join('/')}`);
  const h = signV4({ method, url, headers, keyId: c.keyId, secret: c.secret, region: c.region, date: new Date() });
  return new Promise((resolve, reject) => {
    const req = (url.protocol === 'https:' ? https : http).request(url, { method, headers: h }, resolve);
    req.on('error', reject);
    req.setTimeout(120000, () => req.destroy(new Error('storage timeout')));
    if (body?.pipe) pipeline(body, req).catch(reject); else req.end(body);
  });
}
async function ok(res, what) {
  if (res.statusCode < 300) return res;
  res.resume();
  throw new HttpError(res.statusCode === 404 ? 404 : 502, 'storage_error', { what, status: res.statusCode });
}
const drain = async res => { const a = []; for await (const c of res) a.push(c); return Buffer.concat(a); };

const local = {
  name: 'local',
  p: key => path.join(FILES, key.replace(/\//g, '_')),
  async putFile(key, tmp) { await fs.promises.rename(tmp, this.p(key)); },
  async putBuffer(key, buf) { await fs.promises.writeFile(this.p(key), buf); },
  async stream(key, range) {
    await fs.promises.access(this.p(key)).catch(() => { throw new HttpError(404, 'file_missing'); });
    return fs.createReadStream(this.p(key), range || {});
  },
  async getBuffer(key) { return fs.promises.readFile(this.p(key)); },
  async remove(key) { await fs.promises.rm(this.p(key), { force: true }); }
};
const cloud = {
  name: 's3',
  async putFile(key, tmp) {
    const { size } = await fs.promises.stat(tmp);
    const r = await s3('PUT', key, { headers: { 'content-length': size }, body: fs.createReadStream(tmp) });
    (await ok(r, 'put')).resume();
    await fs.promises.rm(tmp, { force: true });
  },
  async putBuffer(key, buf) { (await ok(await s3('PUT', key, { headers: { 'content-length': buf.length }, body: buf }), 'put')).resume(); },
  async stream(key, range) { return ok(await s3('GET', key, { headers: range ? { range: `bytes=${range.start}-${range.end}` } : {} }), 'get'); },
  async getBuffer(key) { return drain(await this.stream(key)); },
  async remove(key) { const r = await s3('DELETE', key); r.resume(); if (r.statusCode >= 300 && r.statusCode !== 404) throw new HttpError(502, 'storage_error'); }
};
export const store = cfg.s3 ? cloud : local;

// ---------- database persistence in cloud mode ----------
const DB_KEY = 'db/vault.db';
export async function restoreDb() {
  if (!cfg.s3 || fs.existsSync(DB_FILE)) return;
  const r = await s3('GET', DB_KEY);
  if (r.statusCode === 404) { r.resume(); return; }        // brand new vault
  await ok(r, 'restore database');                          // any other error must stop startup, never start empty
  await pipeline(r, fs.createWriteStream(DB_FILE + '.part'));
  fs.renameSync(DB_FILE + '.part', DB_FILE);
}
let timer, chain = Promise.resolve(), dirty = false;
export function syncSoon() {
  if (!cfg.s3) return;
  dirty = true; clearTimeout(timer);
  timer = setTimeout(() => flushDb().catch(e => console.error('DB sync failed, will retry', e.message)), 1500);
}
export function flushDb() {
  clearTimeout(timer);
  const job = chain.then(async () => {
    if (!cfg.s3 || !dirty) return;
    dirty = false;
    const snap = path.join(TMP, rid() + '.db');
    try {
      db.exec(`VACUUM INTO '${snap.replace(/'/g, "''")}'`);
      await store.putFile(DB_KEY, snap);
    } catch (e) { dirty = true; timer = setTimeout(() => flushDb().catch(() => {}), 15000); throw e; }
    finally { fs.rmSync(snap, { force: true }); }
  });
  chain = job.catch(() => {});
  return job;
}
