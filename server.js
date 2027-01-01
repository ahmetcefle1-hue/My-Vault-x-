import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
imporimport { cfg, ROOT, openDb, HttpError } from './lib/core.js';
import { restoreDb, syncSoon, flushDb, store } from './lib/storage.js';

await restoreDb();
openDb();
const auth = await import('./lib/auth.js');
const api = await import('./lib/api.js');
await auth.initPassword();
syncSoon();

const compile = (table, isPublic) => Object.entries(table).map(([k, fn]) => {
  const [method, p] = k.split(' ');
  return { method, re: new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn, isPublic };
});
const ROUTES = [...compile(auth.publicRoutes, true), ...compile(auth.routes), ...compile(api.routes)]
  .sort((a, b) => a.re.source.includes('(?<') - b.re.source.includes('(?<'));   // fixed paths before parameters

const STATIC = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/styles.css': ['styles.css', 'text/css'],
  '/sections.json': ['sections.json', 'application/json'], '/icon.svg': ['icon.svg', 'image/svg+xml'], '/manifest.json': ['manifest.json', 'application/manifest+json'] };

function send(res, status, data, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(type === 'application/json' && !Buffer.isBuffer(data) ? JSON.stringify(data) : data);
}
async function jsonBody(req) {
  const a = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > 5e6) throw new HttpError(413, 'too_large'); a.push(c); }
  if (!n) return {};
  try { const v = JSON.parse(Buffer.concat(a)); if (v && typeof v === 'object') return v; } catch {}
  throw new HttpError(400, 'bad_json');
}
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

function sharePage(res, token) {
  const { s, i } = api.shared(token, false);
  const full = s.max_uses && s.uses >= s.max_uses;
  send(res, 200, `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><link rel="stylesheet" href="/styles.css"><title>MY VAULT</title>
<body class="center"><main class="glass gate"><h1 class="brand">MY VAULT</h1><h2>${esc(i.name)}</h2><p class="muted">ينتهي الرابط: ${new Date(s.expires_at).toISOString().slice(0, 16).replace('T', ' ')} UTC</p>
${full ? '<p>انتهى عدد مرات الفتح المسموحة</p>' : `<form method="post" action="/s/${esc(token)}"><button class="btn primary">${s.allow_download ? 'تنزيل' : 'عرض'}</button></form>`}</main>`, 'text/html');
}
async function shareOpen(req, res, token) {
  const { s, i } = api.shared(token, false);
  delete req.headers.range;   // every request is a full, counted viewing
  if (!s.allow_download && i.kind === 'file' && !api.canPreview(i)) throw new HttpError(403, 'view_not_supported');
  api.shared(token, true); syncSoon();
  if (i.kind === 'file') return api.sendFile(req, res, i, !!s.allow_download);
  send(res, 200, [i.name, i.url, i.content].filter(Boolean).join('\n\n'), 'text/plain');
}

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'");
  if (req.headers['x-forwarded-proto'] === 'https') res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  try {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    if (req.method === 'GET' && Object.hasOwn(STATIC, p)) return send(res, 200, fs.readFileSync(path.join(ROOT, 'public', STATIC[p][0])), STATIC[p][1]);
    const sm = /^\/s\/([a-f0-9]{48})$/.exec(p);
    if (sm && req.method === 'GET') return sharePage(res, sm[1]);
    if (sm && req.method === 'POST') return await shareOpen(req, res, sm[1]);
    for (const r of ROUTES) {
      const m = r.method === req.method && r.re.exec(p);
      if (!m) continue;
      const write = req.method !== 'GET';
      if (write && req.headers['x-vault'] !== '1') throw new HttpError(403, 'csrf');
      const s = r.isPublic ? null : auth.session(req);
      if (!r.isPublic && !s) throw new HttpError(401, 'unauthorized');
      const raw = p === '/api/upload' || p === '/api/import';
      const body = write && !raw ? await jsonBody(req) : {};
      try {
        const out = await r.fn({ req, res, s, body, query: url.searchParams, params: { ...m.groups } });
        if (!res.headersSent && out !== undefined) send(res, 200, out);
      } finally { if (write || p.endsWith('/raw')) syncSoon(); }
      if (write && Date.now() - api.lastAutoBackup() > 86400000) api.snapshot(true).then(syncSoon).catch(e => console.error('auto backup', e.message));
      return;
    }
    throw new HttpError(404, 'not_found');
  } catch (e) {
    if (!(e instanceof HttpError)) console.error(e);
    if (res.headersSent) return res.destroy();
    if (!req.complete) { res.setHeader('Connection', 'close'); req.resume(); }
    send(res, e.status || 500, { error: e.status ? e.code : 'server_error', ...e.extra });
  }
});
server.requestTimeout = 0;   // large uploads
server.listen(cfg.port, () => console.log(`MY VAULT on http://localhost:${cfg.port}  (storage: ${store.name})`));
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, async () => { server.close(); await flushDb().catch(e => console.error(e.message)); process.exit(0); });
