// Minimal ZIP (store method, under 4 GB) for full export / import. No dependencies.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { once } from 'node:events';
import { HttpError } from './core.js';

export async function writeZip(out, entries) {
  let offset = 0; const central = [];
  const write = async b => { offset += b.length; if (!out.write(b)) await Promise.race([once(out, 'drain'), once(out, 'close')]); if (out.destroyed) throw new Error('aborted'); };
  for (const e of entries) {
    const name = Buffer.from(e.name), at = offset;
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x808, 6); lh.writeUInt16LE(0x21, 12); lh.writeUInt16LE(name.length, 26);
    await write(lh); await write(name);
    let crc = 0, size = 0;
    for await (const c of await e.open()) { crc = zlib.crc32(c, crc); size += c.length; await write(c); }
    const dd = Buffer.alloc(16); dd.writeUInt32LE(0x08074b50, 0); dd.writeUInt32LE(crc, 4); dd.writeUInt32LE(size, 8); dd.writeUInt32LE(size, 12);
    await write(dd);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x808, 8); ch.writeUInt16LE(0x21, 14);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(size, 20); ch.writeUInt32LE(size, 24); ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(at, 42);
    central.push(ch, name);
  }
  const start = offset;
  for (const b of central) await write(b);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length / 2, 8); end.writeUInt16LE(central.length / 2, 10);
  end.writeUInt32LE(offset - start, 12); end.writeUInt32LE(start, 16);
  await write(end); out.end();
}

export function readZip(file) {
  const fd = fs.openSync(file, 'r'), total = fs.fstatSync(fd).size;
  const read = (pos, len) => { if (pos < 0 || pos + len > total) throw new HttpError(400, 'bad_zip'); const b = Buffer.alloc(len); fs.readSync(fd, b, 0, len, pos); return b; };
  try {
    const tail = read(Math.max(0, total - 22), Math.min(22, total));
    if (tail.length < 22 || tail.readUInt32LE(0) !== 0x06054b50) throw new HttpError(400, 'bad_zip');
    const map = new Map(); let p = tail.readUInt32LE(16);
    for (let i = 0; i < tail.readUInt16LE(10); i++) {
      const h = read(p, 46), n = h.readUInt16LE(28);
      if (h.readUInt16LE(10) !== 0) throw new HttpError(400, 'bad_zip');
      const name = read(p + 46, n).toString(), at = h.readUInt32LE(42), lh = read(at, 30);
      map.set(name, { start: at + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28), size: h.readUInt32LE(20) });
      p += 46 + n + h.readUInt16LE(30) + h.readUInt16LE(32);
    }
    return map;
  } finally { fs.closeSync(fd); }
}
