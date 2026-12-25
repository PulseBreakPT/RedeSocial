// Onde o servidor guarda as cópias de segurança: numa pasta só dele, ou na base de dados quando os ficheiros também lá vivem.
import { chmodSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import type { Shelf } from '../core/copias';
import type { Copy } from '../core/ctx';
import { disk, type Files } from './storage';

export function shelf(dir: string, pg?: Files): Shelf {
  const own = () => { const p = join(dir, 'copias'); mkdirSync(p, { recursive: true, mode: 0o700 }); chmodSync(p, 0o700); return disk(p); }, files = pg ?? own(), INDEX = 'copias-indice';
  const read = async (id: string) => { if (await files.size(id) === undefined) return; const parts: Buffer[] = []; for await (const b of files.get(id)) parts.push(b as Buffer); return Buffer.concat(parts); };
  const list = async () => { const b = await read(INDEX); return b ? JSON.parse(b.toString()) as Copy[] : []; }, put = async (id: string, b: Buffer) => { await files.drop([id]); await files.put(id, Readable.from([b]), Infinity); }, save = (l: Copy[]) => put(INDEX, Buffer.from(JSON.stringify(l)));
  return { list, async put(c, body) { await put(c.id, Buffer.from(body)); await save([...await list(), c]); }, async get(id) { const b = await read(id); return b && new Uint8Array(b); }, async note(c) { await save((await list()).map((k) => (k.id === c.id ? c : k))); }, async drop(id) { await files.drop([id]); await save((await list()).filter((k) => k.id !== id)); } };
}
