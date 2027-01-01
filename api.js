import fs from 'node:fs';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { cfg, ROOT, TMP, q, one, run, get, set, log, tx, now, rid, sha, encrypt, decrypt, HttpError } from './core.js';
import { store } from './storage.js';
import { needElevated } from './auth.js';
import { writeZip, readZip } from './zip.js';

const BUILTIN = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/sections.json'), 'utf8'));
const customSections = () => JSON.parse(get('custom_sections') || '[]');
const findSection = id => BUILTIN.sections.find(s => s.id === id) || customSections().find(s => s.id === id);

const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', bmp: 'image/bmp', heic: 'image/heic',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', m4v: 'video/mp4', mkv: 'video/x-matroska', '3gp': 'video/3gpp',
  mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac', opus: 'audio/ogg', pdf: 'application/pdf',
  apk: 'application/vnd.android.package-archive' };
const TEXT = new Set('txt md log json xml ini yaml yml csv py js mjs ts jsx tsx html htm css sh bat ps1 sql java c cpp h kt php rb go rs'.split(' '));
const INLINE = /^(image\/(jpeg|png|gif|webp|avif|bmp)|video\/|audio\/|application\/pdf)/;
const extOf = n => (/\.([A-Za-z0-9]{1,10})$/.exec(n)?.[1] || '').toLowerCase();
const mimeOf = ext => MIME[ext] || (TEXT.has(ext) ? 'text/plain' : 'application/octet-stream');

// ---------- helpers ----------
const clean = (v, max = 500) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, max);
const cleanName = v => { const n = clean(v, 250).replace(/[\/\\\n\r\t]/g, ' ').trim(); if (!n) throw new HttpError(400, 'name_required'); return n; };
const cleanTags = v => JSON.stringify([...new Set((Array.isArray(v) ? v : String(v || '').split(/[,،]/)).map(t => clean(t, 40).trim()).filter(Boolean))].slice(0, 30));
const folderId = v => { if (!v) return null; if (!one('SELECT 1 FROM folders WHERE id=? AND deleted_at IS NULL', String(v))) throw new HttpError(404, 'folder_missing'); return String(v); };
export const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
function reindex(id) {
  const i = one('SELECT name,description,content,url,tags FROM items WHERE id=?', id);
  run('UPDATE items SET search=? WHERE id=?', norm([i.name, i.description, i.content, i.url, JSON.parse(i.tags).join(' ')].join('\n')), id);
}
const view = i => { if (!i) throw new HttpError(404, 'not_found'); const { secret, storage_key, search, trash_batch, ...r } = i; return { ...r, tags: JSON.parse(r.tags), hasSecret: !!secret }; };
const item = id => { const i = one('SELECT * FROM items WHERE id=?', id); if (!i) throw new HttpError(404, 'not_found'); return i; };
const marks = a => a.map(() => '?').join(',');
const subtree = id => q(`WITH RECURSIVE t(id) AS (SELECT ? UNION SELECT f.id FROM folders f JOIN t ON f.parent_id=t.id) SELECT id FROM t`, id).map(r => r.id);

function sectionWhere(id) {
  if (id === 'favorites') return ['favorite=1 AND archived=0', []];
  if (id === 'archive') return ['archived=1', []];
  const s = findSection(id);
  if (!s) throw new HttpError(404, 'section_missing');
  const or = ['section=?'], p = [id];
  if (s.ext) { or.push(`ext IN (${marks(s.ext)})`); p.push(...s.ext); }
  if (s.kinds) { or.push(`kind IN (${marks(s.kinds)})`); p.push(...s.kinds); }
  return [`(${or.join(' OR ')}) AND archived=0`, p];
}
const stats = (where = '1', ...p) => one(`SELECT COUNT(*) n, COALESCE(SUM(size),0) size FROM items WHERE deleted_at IS NULL AND ${where}`, ...p);

function list({ query }) {
  const g = k => query.get(k) || '';
  const where = ['deleted_at IS NULL'], p = [];
  const searching = ['q', 'kind', 'tag', 'from', 'to', 'in'].some(g);
  if (g('section')) { const [w, sp] = sectionWhere(g('section')); where.push(w); p.push(...sp); }
  else if (g('folder')) { where.push('folder_id=? AND archived=0'); p.push(g('folder')); }
  else if (g('root')) where.push('folder_id IS NULL AND archived=0');
  for (const word of norm(g('q')).split(/\s+/).filter(Boolean).slice(0, 8)) { where.push("search LIKE ? ESCAPE '\\'"); p.push('%' + word.replace(/[\\%_]/g, '\\$&') + '%'); }
  if (g('kind')) { const s = findSection(g('kind')); if (s) { const [w, sp] = sectionWhere(s.id); where.push(w); p.push(...sp); } else { where.push('kind=?'); p.push(g('kind')); } }
  if (g('tag')) { where.push('EXISTS(SELECT 1 FROM json_each(items.tags) WHERE value=?)'); p.push(g('tag')); }
  const day = v => { const t = Date.parse(v); if (Number.isNaN(t)) throw new HttpError(400, 'bad_date'); return t - (+query.get('tz') || 0) * 60000; };
  if (g('from')) { where.push('created_at>=?'); p.push(day(g('from'))); }
  if (g('to')) { where.push('created_at<?'); p.push(day(g('to')) + 86400000); }
  if (g('in')) { const ids = subtree(g('in')); where.push(`folder_id IN (${marks(ids)})`); p.push(...ids); }
  const sort = { name: 'name COLLATE NOCASE', size: 'size', date: 'created_at', type: 'ext', used: 'use_count' }[g('sort')] || 'created_at';
  const dir = g('order') === 'asc' ? 'ASC' : 'DESC';
  const limit = 60, offset = Math.max(0, +g('offset') || 0), w = where.join(' AND ');
  const folders = !searching && !offset && (g('folder') || g('root'))
    ? q('SELECT id,name,parent_id,created_at FROM folders WHERE deleted_at IS NULL AND parent_id IS ? ORDER BY name COLLATE NOCASE', g('folder') || null) : [];
  const crumbs = []; let f = g('folder') && one('SELECT * FROM folders WHERE id=?', g('folder'));
  while (f && crumbs.length < 100) { crumbs.unshift({ id: f.id, name: f.name }); f = f.parent_id && one('SELECT * FROM folders WHERE id=?', f.parent_id); }
  return { folders, crumbs, total: one(`SELECT COUNT(*) n FROM items WHERE ${w}`, ...p).n,
    items: q(`SELECT * FROM items WHERE ${w} ORDER BY ${sort} ${dir}, id LIMIT ${limit} OFFSET ${offset}`, ...p).map(view) };
}

async function dashboard() {
  const sections = {};
  for (const s of [...BUILTIN.sections, ...customSections()]) { const [w, p] = sectionWhere(s.id); sections[s.id] = stats(w, ...p).n; }
  const files = stats("kind='file'"), all = one("SELECT COALESCE(SUM(size),0) size FROM items WHERE kind='file'");
  let available = null;
  if (cfg.quota) available = Math.max(0, cfg.quota - all.size);
  else if (store.name === 'local') { const d = await fs.promises.statfs(cfg.dataDir); available = d.bavail * d.bsize; }
  const pick = (w, o) => q(`SELECT * FROM items WHERE deleted_at IS NULL AND archived=0 AND ${w} ORDER BY ${o} LIMIT 6`).map(view);
  return {
    files: files.n, used: all.size, available, driver: store.name, sections,
    images: sections.images, videos: sections.videos,
    apps: stats("ext IN ('apk','aab','xapk','apks','ipa','exe','msi','dmg','deb','appimage','pkg')").n,
    folders: one('SELECT COUNT(*) n FROM folders WHERE deleted_at IS NULL').n, items: stats().n,
    recent: pick('1', 'created_at DESC'), favorites: pick('favorite=1', 'updated_at DESC'), popular: pick('use_count>0', 'use_count DESC'),
    activity: q('SELECT ts,action,detail FROM activity ORDER BY id DESC LIMIT 8')
  };
}

// ---------- create / edit ----------
function secretValue(b) { return encrypt(JSON.stringify({ username: clean(b.username, 500), password: clean(b.password, 5000), notes: clean(b.notes, 20000) })); }
function create({ body: b }) {
  const kind = ['note', 'link', 'code', 'secret', 'contact'].includes(b.kind) ? b.kind : null;
  if (!kind) throw new HttpError(400, 'bad_kind');
  const section = b.section && findSection(b.section) ? b.section : kind === 'secret' ? 'passwords' : null;
  const url = clean(b.url, 2000).trim();
  if (url && !/^https?:\/\//i.test(url)) throw new HttpError(400, 'bad_url');
  const content = kind === 'secret' ? '' : clean(b.content, 2_000_000);
  const id = rid();
  run(`INSERT INTO items(id,kind,section,folder_id,name,description,content,url,lang,tags,size,secret,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    id, kind, section, folderId(b.folder_id), cleanName(b.name), clean(b.description, 5000), content, url, clean(b.lang, 30), cleanTags(b.tags),
    Buffer.byteLength(content), kind === 'secret' ? secretValue(b) : null, now(), now());
  reindex(id); log('create', b.name);
  return view(item(id));
}
function edit({ params, body: b, s }) {
  const i = item(params.id), up = {};
  if ('name' in b) { up.name = cleanName(b.name); if (i.kind === 'file') up.ext = extOf(up.name); }
  if ('description' in b) up.description = clean(b.description, 5000);
  if ('tags' in b) up.tags = cleanTags(b.tags);
  if ('favorite' in b) up.favorite = b.favorite ? 1 : 0;
  if ('archived' in b) up.archived = b.archived ? 1 : 0;
  if ('folder_id' in b) up.folder_id = folderId(b.folder_id);
  if ('section' in b) up.section = b.section && findSection(b.section) ? b.section : null;
  if ('url' in b) { up.url = clean(b.url, 2000).trim(); if (up.url && !/^https?:\/\//i.test(up.url)) throw new HttpError(400, 'bad_url'); }
  if ('lang' in b) up.lang = clean(b.lang, 30);
  if ('content' in b && i.kind !== 'secret' && i.kind !== 'file') { up.content = clean(b.content, 2_000_000); up.size = Buffer.byteLength(up.content); }
  if (i.kind === 'secret' && ['username', 'password', 'notes'].some(k => k in b)) { needElevated(s); up.secret = secretValue({ ...JSON.parse(decrypt(i.secret)), ...b }); }
  const keys = Object.keys(up);
  if (keys.length) run(`UPDATE items SET ${keys.map(k => k + '=?')}, updated_at=? WHERE id=?`, ...keys.map(k => up[k]), now(), i.id);
  reindex(i.id); log('edit', up.name || i.name);
  return view(item(i.id));
}

// ---------- upload / download ----------
async function receive(req, max) {
  const tmp = path.join(TMP, rid()); let size = 0;
  const count = new Transform({ transform(c, _, cb) { size += c.length; cb(size > max ? new HttpError(413, 'too_large') : null, c); } });
  try { await pipeline(req, count, fs.createWriteStream(tmp)); } catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
  return { tmp, size };
}
async function upload({ req, query }) {
  const name = cleanName(query.get('name')), ext = extOf(name);
  const folder = folderId(query.get('folder'));
  const section = findSection(query.get('section')) ? query.get('section') : null;
  let max = cfg.maxUpload;
  if (cfg.quota) max = Math.min(max, cfg.quota - one('SELECT COALESCE(SUM(size),0) n FROM items').n);
  if (+req.headers['content-length'] > max) throw new HttpError(413, 'too_large');
  const { tmp, size } = await receive(req, max);
  const id = rid(), key = 'files/' + rid();
  try { await store.putFile(key, tmp); } finally { fs.rmSync(tmp, { force: true }); }
  run(`INSERT INTO items(id,kind,section,folder_id,name,ext,mime,size,storage_key,created_at,updated_at) VALUES(?,'file',?,?,?,?,?,?,?,?,?)`,
    id, section, folder, name, ext, mimeOf(ext), size, key, now(), now());
  reindex(id); log('upload', name);
  return view(item(id));
}

export const canPreview = i => INLINE.test(i.mime) || TEXT.has(i.ext);
export async function sendFile(req, res, i, download) {
  if (i.kind !== 'file') throw new HttpError(404, 'not_found');
  const type = TEXT.has(i.ext) ? 'text/plain; charset=utf-8' : i.mime;
  const inline = !download && canPreview(i);   // HTML/SVG are never rendered on this origin
  const headers = {
    'Content-Type': inline ? type : 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store',
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(i.name).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16))}`,
    'Content-Security-Policy': i.mime === 'application/pdf' ? "frame-ancestors 'self'" : "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'self'"
  };
  let range = null, status = 200;
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (m && (m[1] || m[2]) && i.size) {
    const start = m[1] ? +m[1] : Math.max(0, i.size - +m[2]), end = m[1] && m[2] ? Math.min(+m[2], i.size - 1) : i.size - 1;
    if (start > end || start >= i.size) { res.writeHead(416, { 'Content-Range': `bytes */${i.size}` }); return res.end(); }
    range = { start, end }; status = 206; headers['Content-Range'] = `bytes ${start}-${end}/${i.size}`;
  }
  headers['Content-Length'] = range ? range.end - range.start + 1 : i.size;
  const stream = await store.stream(i.storage_key, range);
  res.writeHead(status, headers);
  await pipeline(stream, res).catch(() => {});
}

// ---------- folders, trash, bulk ----------
function trash(itemIds, folderIds) {
  const batch = rid(8), t = now();
  for (const f of folderIds) {
    const ids = subtree(f);
    run(`UPDATE items SET deleted_at=?, trash_batch=? WHERE deleted_at IS NULL AND folder_id IN (${marks(ids)})`, t, batch, ...ids);
    run(`UPDATE folders SET deleted_at=?, trash_batch=? WHERE deleted_at IS NULL AND id IN (${marks(ids)})`, t, batch, ...ids);
  }
  for (const id of itemIds) run('UPDATE items SET deleted_at=?, trash_batch=? WHERE id=? AND deleted_at IS NULL', t, batch, id);
}
const alive = id => id && one('SELECT 1 FROM folders WHERE id=? AND deleted_at IS NULL', id);
function restore(itemIds, folderIds) {
  for (const id of folderIds) {
    const f = one('SELECT * FROM folders WHERE id=? AND deleted_at IS NOT NULL', id); if (!f) continue;
    const ids = subtree(id);
    run(`UPDATE folders SET deleted_at=NULL, trash_batch=NULL WHERE trash_batch=? AND id IN (${marks(ids)})`, f.trash_batch, ...ids);
    run(`UPDATE items SET deleted_at=NULL, trash_batch=NULL WHERE trash_batch=? AND folder_id IN (${marks(ids)})`, f.trash_batch, ...ids);
    if (f.parent_id && !alive(f.parent_id)) run('UPDATE folders SET parent_id=NULL WHERE id=?', id);
  }
  for (const id of itemIds) {
    const i = one('SELECT * FROM items WHERE id=?', id); if (!i) continue;
    run('UPDATE items SET deleted_at=NULL, trash_batch=NULL, folder_id=? WHERE id=?', alive(i.folder_id) ? i.folder_id : null, id);
  }
}
async function purge(itemIds, folderIds) {
  const items = new Set(itemIds), folders = new Set();
  for (const f of folderIds) for (const id of subtree(f)) if (one('SELECT 1 FROM folders WHERE id=? AND deleted_at IS NOT NULL', id)) {
    folders.add(id);
    for (const r of q('SELECT id FROM items WHERE folder_id=? AND deleted_at IS NOT NULL', id)) items.add(r.id);
  }
  for (const id of items) {
    const i = one('SELECT * FROM items WHERE id=? AND deleted_at IS NOT NULL', id); if (!i) continue;
    if (i.storage_key) await store.remove(i.storage_key);
    run('DELETE FROM items WHERE id=?', id); run('DELETE FROM shares WHERE item_id=?', id);
  }
  for (const id of folders) { run('UPDATE items SET folder_id=NULL WHERE folder_id=?', id); run('UPDATE folders SET parent_id=NULL WHERE parent_id=?', id); run('DELETE FROM folders WHERE id=?', id); }
}
async function bulk({ body: b }) {
  const ids = (b.ids || []).map(String).slice(0, 5000), fids = (b.folderIds || []).map(String).slice(0, 5000);
  const each = sql => (...v) => ids.forEach(id => run(sql, ...v, id));
  if (b.op === 'trash') tx(() => trash(ids, fids));
  else if (b.op === 'restore') tx(() => restore(ids, fids));
  else if (b.op === 'purge') await purge(ids, fids);
  else if (b.op === 'favorite') tx(() => each('UPDATE items SET favorite=? WHERE id=?')(b.value ? 1 : 0));
  else if (b.op === 'archive') tx(() => each('UPDATE items SET archived=? WHERE id=?')(b.value ? 1 : 0));
  else if (b.op === 'tag') tx(() => ids.forEach(id => { const t = JSON.parse(item(id).tags); run('UPDATE items SET tags=? WHERE id=?', cleanTags([...t, b.value]), id); reindex(id); }));
  else if (b.op === 'move') {
    const to = folderId(b.folder_id);
    tx(() => {
      for (const f of fids) { if (to && subtree(f).includes(to)) throw new HttpError(400, 'folder_cycle'); run('UPDATE folders SET parent_id=? WHERE id=?', to, f); }
      each('UPDATE items SET folder_id=? WHERE id=?')(to);
    });
  } else throw new HttpError(400, 'bad_op');
  log(b.op, `${ids.length + fids.length}`);
  return { ok: true };
}
const trashList = () => ({
  items: q(`SELECT * FROM items i WHERE deleted_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM folders f WHERE f.id=i.folder_id AND f.deleted_at IS NOT NULL AND f.trash_batch=i.trash_batch) ORDER BY deleted_at DESC`).map(view),
  folders: q(`SELECT * FROM folders f WHERE deleted_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM folders p WHERE p.id=f.parent_id AND p.deleted_at IS NOT NULL AND p.trash_batch=f.trash_batch) ORDER BY deleted_at DESC`)
});

// ---------- temporary share links ----------
export function shared(token, consume) {
  const s = one('SELECT * FROM shares WHERE token_hash=?', sha(token));
  const i = s && one('SELECT * FROM items WHERE id=? AND deleted_at IS NULL', s.item_id);
  if (!i || i.kind === 'secret' || s.expires_at < now() || (consume && s.max_uses && s.uses >= s.max_uses)) throw new HttpError(404, 'share_invalid');
  if (consume) { run('UPDATE shares SET uses=uses+1 WHERE id=?', s.id); log('share_access', i.name); }
  return { s, i };
}
function share({ body: b }) {
  const i = item(b.item_id);
  if (i.kind === 'secret' || i.deleted_at) throw new HttpError(400, 'not_shareable');
  const token = rid(24), hours = Math.min(Math.max(+b.hours || 24, 1), 720);
  run('INSERT INTO shares(id,token_hash,item_id,expires_at,max_uses,allow_download,created_at) VALUES(?,?,?,?,?,?,?)',
    rid(), sha(token), i.id, now() + hours * 3600e3, Math.max(0, Math.floor(+b.max_uses || 0)), b.allow_download ? 1 : 0, now());
  log('share', i.name);
  return { url: '/s/' + token };
}

// ---------- backups, export, import ----------
const dump = () => ({ version: 1, at: now(), canary: get('canary'), custom_sections: customSections(), folders: q('SELECT * FROM folders'), items: q('SELECT * FROM items') });
const backups = () => JSON.parse(get('backups') || '[]');
export async function snapshot(auto = false) {
  const name = new Date().toISOString().replace(/[:.]/g, '-') + (auto ? '-auto' : '');
  const buf = Buffer.from(JSON.stringify(dump()));
  await store.putBuffer('backups/' + name, buf);
  const all = [{ name, size: buf.length, at: now(), auto }, ...backups()];
  const drop = all.filter(x => x.auto).slice(14);
  for (const d of drop) await store.remove('backups/' + d.name);
  set('backups', JSON.stringify(all.filter(x => !drop.includes(x))));
  return { name };
}
const backup = name => { const b = backups().find(x => x.name === name); if (!b) throw new HttpError(404, 'not_found'); return b; };
const COLS = { folders: ['id', 'parent_id', 'name', 'created_at', 'deleted_at', 'trash_batch'],
  items: ['id', 'kind', 'section', 'folder_id', 'name', 'description', 'content', 'url', 'lang', 'tags', 'favorite', 'archived', 'ext', 'mime', 'size', 'storage_key', 'secret', 'use_count', 'search', 'created_at', 'updated_at', 'deleted_at', 'trash_batch'] };
const insert = (table, row) => run(`INSERT OR IGNORE INTO ${table}(${COLS[table]}) VALUES(${marks(COLS[table])})`, ...COLS[table].map(c => row[c] ?? null));

async function restoreBackup({ params, s }) {
  needElevated(s);
  backup(params.name);
  const d = JSON.parse(await store.getBuffer('backups/' + params.name));
  await snapshot(true);
  tx(() => {
    // Non-destructive: brings back what the snapshot had; items added later stay.
    for (const f of d.folders) { run('DELETE FROM folders WHERE id=?', f.id); insert('folders', f); }
    for (const i of d.items) {
      const cur = one('SELECT storage_key FROM items WHERE id=?', i.id);
      if (!cur && i.kind === 'file') continue;   // a permanently deleted file no longer exists in storage
      run('DELETE FROM items WHERE id=?', i.id); insert('items', i);
    }
    if (d.custom_sections) set('custom_sections', JSON.stringify(d.custom_sections));
  });
  log('backup_restore', params.name);
  return { ok: true };
}
async function exportAll({ res, s }) {
  needElevated(s);
  const d = dump(), files = d.items.filter(i => i.storage_key);
  if (files.reduce((a, i) => a + i.size, 0) > 3.9e9 || files.length > 65000) throw new HttpError(413, 'export_too_large');
  const entries = [{ name: 'data.json', open: () => Readable.from([Buffer.from(JSON.stringify(d))]) },
    ...files.map(i => ({ name: 'files/' + i.id, open: () => store.stream(i.storage_key) }))];
  log('export');
  res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="my-vault-${new Date().toISOString().slice(0, 10)}.zip"` });
  await writeZip(res, entries).catch(e => { console.error('export', e.message); res.destroy(); });
}
async function importAll({ req, s }) {
  needElevated(s);
  const { tmp } = await receive(req, 4e9);
  try {
    const zip = readZip(tmp), meta = zip.get('data.json');
    if (!meta) throw new HttpError(400, 'bad_zip');
    const part = e => e.size ? fs.createReadStream(tmp, { start: e.start, end: e.start + e.size - 1 }) : Readable.from([]);
    const chunks = []; for await (const c of part(meta)) chunks.push(c);
    let d; try { d = JSON.parse(Buffer.concat(chunks)); } catch { throw new HttpError(400, 'bad_zip'); }
    let sameKey = true; try { decrypt(d.canary); } catch { sameKey = false; }
    const known = new Set(customSections().map(x => x.id));
    set('custom_sections', JSON.stringify([...customSections(), ...(d.custom_sections || []).filter(x => /^c_[a-f0-9]+$/.test(x.id) && !known.has(x.id)).map(x => ({ id: x.id, g: x.g, ar: clean(x.ar, 60), en: clean(x.en, 60), i: 'folder', add: x.add }))]));
    let added = 0, skipped = 0;
    for (const f of d.folders || []) insert('folders', { ...f, name: clean(f.name, 250) });
    for (const i of d.items || []) {
      if (!/^[a-f0-9]{32}$/.test(i.id) || one('SELECT 1 FROM items WHERE id=?', i.id) || (i.kind === 'secret' && !sameKey)) { skipped++; continue; }
      let key = null;
      if (i.kind === 'file') {
        const e = zip.get('files/' + i.id); if (!e) { skipped++; continue; }
        const t = path.join(TMP, rid()); await pipeline(part(e), fs.createWriteStream(t));
        key = 'files/' + rid(); await store.putFile(key, t);
        i.size = e.size;
      }
      insert('items', { ...i, ext: extOf(String(i.name)), mime: i.kind === 'file' ? mimeOf(extOf(String(i.name))) : '', storage_key: key, tags: cleanTags(JSON.parse(i.tags || '[]')), url: /^https?:\/\//i.test(i.url) ? i.url : '' });
      reindex(i.id); added++;
    }
    log('import', added);
    return { added, skipped };
  } finally { fs.rmSync(tmp, { force: true }); }
}

export const routes = {
  'GET /api/dashboard': dashboard,
  'GET /api/items': list,
  'POST /api/items': create,
  'GET /api/items/:id': ({ params }) => { run('UPDATE items SET use_count=use_count+1 WHERE id=?', params.id); return view(item(params.id)); },
  'PATCH /api/items/:id': edit,
  'POST /api/items/:id/reveal': ({ params, s }) => { needElevated(s); const i = item(params.id); if (!i.secret) throw new HttpError(404, 'not_found'); log('reveal', i.name); return JSON.parse(decrypt(i.secret)); },
  'GET /api/items/:id/raw': ({ req, res, params, query }) => sendFile(req, res, item(params.id), query.has('dl')),
  'PUT /api/upload': upload,
  'POST /api/bulk': bulk,
  'GET /api/folders': () => ({ folders: q('SELECT id,parent_id,name FROM folders WHERE deleted_at IS NULL ORDER BY name COLLATE NOCASE') }),
  'POST /api/folders': ({ body: b }) => { const id = rid(), name = cleanName(b.name); run('INSERT INTO folders(id,parent_id,name,created_at) VALUES(?,?,?,?)', id, folderId(b.parent_id), name, now()); log('folder', name); return { id }; },
  'PATCH /api/folders/:id': ({ params, body: b }) => { run('UPDATE folders SET name=? WHERE id=?', cleanName(b.name), params.id); log('rename', b.name); return { ok: true }; },
  'GET /api/tags': () => ({ tags: q('SELECT DISTINCT j.value tag FROM items, json_each(items.tags) j WHERE deleted_at IS NULL ORDER BY 1').map(r => r.tag) }),
  'GET /api/trash': trashList,
  'POST /api/trash/empty': async () => { await purge(q('SELECT id FROM items WHERE deleted_at IS NOT NULL').map(r => r.id), q('SELECT id FROM folders WHERE deleted_at IS NOT NULL').map(r => r.id)); log('empty_trash'); return { ok: true }; },
  'GET /api/activity': ({ query }) => ({ activity: q('SELECT id,ts,action,detail FROM activity WHERE id<? ORDER BY id DESC LIMIT 100', +query.get('before') || 1e15), seen: +(get('seen') || 0) }),
  'POST /api/activity/seen': () => { set('seen', String(one('SELECT COALESCE(MAX(id),0) n FROM activity').n)); return { ok: true }; },
  'GET /api/notifications/count': () => ({ n: one("SELECT COUNT(*) n FROM activity WHERE id>? AND action IN ('login_failed','share_access','password_changed','backup_restore','import')", +(get('seen') || 0)).n }),
  'GET /api/shares': () => ({ shares: q('SELECT s.id,s.expires_at,s.max_uses,s.uses,s.allow_download,i.name FROM shares s JOIN items i ON i.id=s.item_id WHERE s.expires_at>? ORDER BY s.created_at DESC', now()) }),
  'POST /api/shares': share,
  'DELETE /api/shares/:id': ({ params }) => { run('DELETE FROM shares WHERE id=?', params.id); log('unshare'); return { ok: true }; },
  'GET /api/sections': () => ({ custom: customSections(), hidden: JSON.parse(get('hidden_sections') || '[]') }),
  'POST /api/sections': ({ body: b }) => {
    const s = { id: 'c_' + rid(6), g: BUILTIN.groups.some(g => g[0] === b.g) ? b.g : 'data', ar: cleanName(b.name).slice(0, 60), en: cleanName(b.name).slice(0, 60), i: 'folder', add: ['file', 'note', 'link', 'code'].includes(b.add) ? b.add : 'file' };
    set('custom_sections', JSON.stringify([...customSections(), s])); log('section_add', s.ar); return s;
  },
  'DELETE /api/sections/:id': ({ params }) => { set('custom_sections', JSON.stringify(customSections().filter(s => s.id !== params.id))); run('UPDATE items SET section=NULL WHERE section=?', params.id); return { ok: true }; },
  'PUT /api/sections/hidden': ({ body: b }) => { set('hidden_sections', JSON.stringify((b.hidden || []).map(String).slice(0, 200))); return { ok: true }; },
  'GET /api/backups': () => ({ backups: backups() }),
  'POST /api/backups': async () => { const r = await snapshot(); log('backup', r.name); return r; },
  'POST /api/backups/:name/restore': restoreBackup,
  'GET /api/backups/:name': async ({ res, params, s }) => { needElevated(s); backup(params.name); const b = await store.getBuffer('backups/' + params.name); res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="backup-${params.name}.json"` }); res.end(b); },
  'DELETE /api/backups/:name': async ({ params }) => { backup(params.name); await store.remove('backups/' + params.name); set('backups', JSON.stringify(backups().filter(x => x.name !== params.name))); return { ok: true }; },
  'GET /api/export': exportAll,
  'POST /api/import': importAll
};
export const lastAutoBackup = () => backups().find(b => b.auto)?.at || 0;
