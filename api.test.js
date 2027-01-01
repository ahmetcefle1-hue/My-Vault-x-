// End-to-end API test: starts real servers (local disk and a mock S3 cloud) and exercises every feature.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';

const root = path.resolve(import.meta.dirname, '..');
const dirs = []; const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mv-')); dirs.push(d); return d; };
let passed = 0; const ok = name => { passed++; console.log('  ✓', name); };

async function start(port, env) {
  const p = spawn('node', ['server.js'], { cwd: root, env: { ...process.env, PORT: port, VAULT_PASSWORD: 'correct-horse-1', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  p.out = ''; p.stdout.on('data', d => p.out += d); p.stderr.on('data', d => p.out += d);
  for (let i = 0; i < 100; i++) { if (p.out.includes('MY VAULT on')) return p; await new Promise(r => setTimeout(r, 50)); }
  throw new Error('server did not start: ' + p.out);
}
const stop = p => new Promise(r => { p.once('exit', r); p.kill('SIGTERM'); });
function client(port) {
  let cookie = '';
  const call = async (method, url, body, headers = {}) => {
    const raw = Buffer.isBuffer(body);
    const r = await fetch(`http://127.0.0.1:${port}${url}`, { method, headers: { 'X-Vault': '1', cookie, ...(body && !raw ? { 'content-type': 'application/json' } : {}), ...headers }, body: body && (raw ? body : JSON.stringify(body)) });
    const c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0];
    const buf = Buffer.from(await r.arrayBuffer());
    let data; try { data = JSON.parse(buf); } catch { data = buf; }
    return { status: r.status, data, headers: r.headers, buf };
  };
  call.good = async (...a) => { const r = await call(...a); assert.ok(r.status < 300, `${a[0]} ${a[1]} -> ${r.status} ${r.buf.toString().slice(0, 200)}`); return r.data; };
  return call;
}

// ---- SigV4 against the official AWS documentation example ----
process.env.DATA_DIR = tmp();
const { signV4 } = await import('../lib/storage.js');
const h = signV4({ method: 'GET', url: new URL('https://examplebucket.s3.amazonaws.com/test.txt'), headers: { range: 'bytes=0-9' }, keyId: 'AKIAIOSFODNN7EXAMPLE', secret: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', region: 'us-east-1', date: new Date('2013-05-24T00:00:00Z'), payloadHash: crypto.createHash('sha256').update('').digest('hex') });
assert.match(h.authorization, /Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41$/); ok('S3 request signing matches AWS published example');

console.log('local storage');
const dir = tmp();
let server = await start(4111, { DATA_DIR: dir });
const c = client(4111);
for (const u of ['/api/dashboard', '/api/items', '/api/export', '/api/backups']) assert.equal((await c('GET', u)).status, 401);
assert.equal((await c('GET', '/sections.json')).data.sections.length, 42); assert.equal((await c('GET', '/../lib/core.js')).status, 404); assert.equal((await c('GET', '/data/vault.db')).status, 404); ok('no access without login');
assert.equal((await c('POST', '/api/login', { password: 'nope' })).status, 401);
await c.good('POST', '/api/login', { password: 'correct-horse-1' }); ok('login');
assert.equal((await c('POST', '/api/folders', { name: 'x' }, { 'X-Vault': '' })).status, 403); ok('CSRF header required');

const f1 = (await c.good('POST', '/api/folders', { name: 'أب' })).id;
const f2 = (await c.good('POST', '/api/folders', { name: 'ابن', parent_id: f1 })).id;
const payload = crypto.randomBytes(300000);
const file = await c.good('PUT', `/api/upload?name=${encodeURIComponent('صورة.png')}&folder=${f2}`, payload);
const dl = await c('GET', `/api/items/${file.id}/raw?dl=1`); assert.ok(dl.buf.equals(payload)); ok('upload and download are byte-identical');
const part = await c('GET', `/api/items/${file.id}/raw`, null, { range: 'bytes=10-19' }); assert.equal(part.status, 206); assert.ok(part.buf.equals(payload.subarray(10, 20))); ok('range requests (video seeking)');
const html = await c.good('PUT', '/api/upload?name=x.svg', Buffer.from('<svg onload=alert(1)>'));
assert.match((await c('GET', `/api/items/${html.id}/raw`)).headers.get('content-disposition'), /^attachment/); ok('SVG is never rendered on the vault origin');

const note = await c.good('POST', '/api/items', { kind: 'note', name: 'ملاحظة', content: 'أحبّ الشاورما', tags: 'أكل, مهم', section: 'ideas' });
await c.good('POST', '/api/items', { kind: 'code', name: 'hello', content: 'print(1)', lang: 'python', section: 'python' });
await c.good('POST', '/api/items', { kind: 'link', name: 'Example', url: 'https://example.com' });
assert.equal((await c('POST', '/api/items', { kind: 'link', name: 'bad', url: 'javascript:alert(1)' })).status, 400); ok('notes, code, links saved; script URLs refused');
const search = async s => (await c.good('GET', '/api/items?' + s)).items.map(i => i.name);
assert.deepEqual(await search('q=' + encodeURIComponent('احب الشاورما')), ['ملاحظة']);
assert.deepEqual(await search('tag=' + encodeURIComponent('مهم')), ['ملاحظة']);
assert.deepEqual((await search('kind=images')).sort(), ['x.svg', 'صورة.png']);
assert.ok((await search('in=' + f1)).includes('صورة.png'));
const today = new Date().toISOString().slice(0, 10);
assert.ok((await search(`from=${today}&to=${today}`)).length >= 5); assert.equal((await search('to=2000-01-01')).length, 0); ok('search by text, tag, type, folder, date');

const sections = JSON.parse(fs.readFileSync(path.join(root, 'public/sections.json'))).sections;
assert.equal(sections.length, 42);
for (const s of sections) await c.good('GET', '/api/items?section=' + s.id);
const dash = await c.good('GET', '/api/dashboard'); assert.equal(dash.folders, 2); assert.equal(dash.images, 2); assert.equal(dash.used, 300021); ok('all 42 sections and dashboard');

assert.equal((await c('POST', '/api/bulk', { op: 'move', folderIds: [f1], folder_id: f2 })).status, 400);
await c.good('POST', '/api/bulk', { op: 'trash', folderIds: [f1] });
assert.ok(!(await search('')).includes('صورة.png'));
const tr = await c.good('GET', '/api/trash'); assert.deepEqual(tr.folders.map(f => f.name), ['أب']);
await c.good('POST', '/api/bulk', { op: 'restore', folderIds: [f1] });
assert.deepEqual(await search('folder=' + f2), ['صورة.png']); ok('folders nest, trash and restore, no cycles');

const pw = await c.good('POST', '/api/items', { kind: 'secret', name: 'بنك', username: 'ahmad', password: 'S3cret!pass', section: 'passwords' });
assert.ok(!JSON.stringify(await c.good('GET', '/api/items/' + pw.id)).includes('S3cret'));
assert.equal((await c('POST', `/api/items/${pw.id}/reveal`)).status, 403);
await c.good('POST', '/api/elevate', { password: 'correct-horse-1' });
assert.equal((await c.good('POST', `/api/items/${pw.id}/reveal`)).password, 'S3cret!pass');
const rawDb = Buffer.concat(['vault.db', 'vault.db-wal'].map(n => fs.existsSync(path.join(dir, n)) ? fs.readFileSync(path.join(dir, n)) : Buffer.alloc(0)));
assert.ok(!rawDb.includes('S3cret!pass') && !rawDb.includes('correct-horse-1')); ok('secrets encrypted on disk and need re-authentication');
assert.equal((await c('POST', '/api/shares', { item_id: pw.id })).status, 400);

const anon = client(4111);
const sh = await c.good('POST', '/api/shares', { item_id: file.id, hours: 1, max_uses: 1, allow_download: true });
assert.equal((await anon('GET', sh.url)).status, 200);
assert.ok((await anon('POST', sh.url, null, { range: 'bytes=0-1' })).buf.equals(payload));
assert.equal((await anon('POST', sh.url, null, { range: 'bytes=0-1' })).status, 404); ok('temporary share link, use limit enforced');

const snap = await c.good('POST', '/api/backups');
await c.good('PATCH', '/api/items/' + note.id, { name: 'changed' });
await c.good('POST', `/api/backups/${snap.name}/restore`);
assert.equal((await c.good('GET', '/api/items/' + note.id)).name, 'ملاحظة'); ok('backup and restore');
const zip = (await c('GET', '/api/export')).buf; assert.equal(zip.readUInt32LE(0), 0x04034b50);
fs.writeFileSync(path.join(os.tmpdir(), 'mv-export.zip'), zip);
await c.good('POST', '/api/bulk', { op: 'trash', ids: [file.id] }); await c.good('POST', '/api/trash/empty');
assert.equal((await c('GET', `/api/items/${file.id}/raw`)).status, 404);
const imp = await c.good('POST', '/api/import', zip); assert.equal(imp.added, 1);
assert.ok((await c('GET', `/api/items/${file.id}/raw`)).buf.equals(payload)); ok('ZIP export, permanent delete, ZIP import brings the file back');

const custom = await c.good('POST', '/api/sections', { name: 'قسمي', g: 'data', add: 'note' });
await c.good('GET', '/api/items?section=' + custom.id); ok('custom sections');

const code = (secret) => { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; const bits = [...secret].map(x => A.indexOf(x).toString(2).padStart(5, '0')).join(''); const key = Buffer.from(bits.match(/.{8}/g).map(b => parseInt(b, 2))); const m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000))); const d = crypto.createHmac('sha1', key).update(m).digest(); const o = d[19] & 15; return String((d.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0'); };
const tf = await c.good('POST', '/api/2fa/start'); await c.good('POST', '/api/2fa/enable', { code: code(tf.secret) });
assert.equal((await anon('POST', '/api/login', { password: 'correct-horse-1' })).status, 401);
await anon.good('POST', '/api/login', { password: 'correct-horse-1', code: code(tf.secret) }); ok('two-factor authentication');
await c.good('POST', '/api/password', { current: 'correct-horse-1', next: 'brand-new-pass-2' });
assert.equal((await anon('GET', '/api/dashboard')).status, 401); ok('password change signs out other devices');
await c.good('POST', '/api/logout-all'); assert.equal((await c('GET', '/api/dashboard')).status, 401); ok('logout everywhere');
for (let i = 0; i < 5; i++) await anon('POST', '/api/login', { password: 'wrong' });
const locked = await anon('POST', '/api/login', { password: 'brand-new-pass-2' }); assert.equal(locked.status, 429); ok('lockout after 5 failures');
await stop(server);
server = await start(4111, { DATA_DIR: dir });
assert.equal((await client(4111)('POST', '/api/login', { password: 'brand-new-pass-2' })).status, 429); ok('lockout and data survive restart');
await stop(server);

console.log('cloud storage (mock S3)');
const bucket = new Map();
const mock = http.createServer(async (req, res) => {
  const a = []; for await (const x of req) a.push(x);
  if (!/^AWS4-HMAC-SHA256 Credential=k\//.test(req.headers.authorization || '')) { res.writeHead(403); return res.end(); }
  const key = req.url;
  if (req.method === 'PUT') { bucket.set(key, Buffer.concat(a)); return res.end(); }
  if (req.method === 'DELETE') { bucket.delete(key); res.writeHead(204); return res.end(); }
  const v = bucket.get(key); if (!v) { res.writeHead(404); return res.end(); }
  const m = /bytes=(\d+)-(\d+)/.exec(req.headers.range || ''); if (m) { res.writeHead(206); return res.end(v.subarray(+m[1], +m[2] + 1)); }
  res.end(v);
}).listen(4199);
const env = { S3_ENDPOINT: 'http://127.0.0.1:4199', S3_BUCKET: 'vault', S3_ACCESS_KEY_ID: 'k', S3_SECRET_ACCESS_KEY: 's', SECRET_KEY: 'a-long-test-secret-key-123456' };
server = await start(4112, { ...env, DATA_DIR: tmp() });
let d = client(4112); await d.good('POST', '/api/login', { password: 'correct-horse-1' });
const up = await d.good('PUT', '/api/upload?name=a.bin', payload);
assert.ok((await d('GET', `/api/items/${up.id}/raw?dl=1`)).buf.equals(payload));
await stop(server);
assert.ok(bucket.has('/vault/db/vault.db'));
server = await start(4112, { ...env, DATA_DIR: tmp() });   // brand new empty disk, like a redeploy on Render
d = client(4112); await d.good('POST', '/api/login', { password: 'correct-horse-1' });
assert.equal((await d.good('GET', '/api/items')).items[0].name, 'a.bin');
assert.ok((await d('GET', `/api/items/${up.id}/raw?dl=1`)).buf.equals(payload)); ok('files and database survive losing the server disk');
await stop(server); mock.close();
for (const x of dirs) fs.rmSync(x, { recursive: true, force: true });
console.log(`\nAll ${passed} checks passed.`);
process.exit(0);
