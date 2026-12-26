// @vitest-environment node
import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { config } from './config';
import { postgres } from './storage';

const url = process.env.TEST_DATABASE_URL;
const part = 1024 * 1024, get = async (s: Readable) => { const chunks: Buffer[] = []; for await (const c of s) chunks.push(Buffer.from(c)); return Buffer.concat(chunks); };
/** Recusa usar estes ensaios contra uma base externa, mesmo por erro de configuração. */
function isolated() { const target = new URL(url!); if (!['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) || target.pathname !== '/largo_test') throw Error('Base descartável local largo_test obrigatória.'); return postgres({ ...config, database: url, databaseSsl: false, production: false }); }
describe.skipIf(!url)('PostgreSQL: atomicidade de ficheiros', () => {
  it('um erro ou repetição não apaga media anterior e um ficheiro novo incompleto nunca fica acessível', async () => {
    const db = await isolated(), old = randomUUID(), pending = randomUUID(), failed = randomUUID(), bytes = Buffer.from('original');
    let release!: () => void, reached!: () => void;
    const gate = new Promise<void>(r => { release = r; }), first = new Promise<void>(r => { reached = r; });
    let write: Promise<number> | undefined;
    try {
      await db.files.put(old, Readable.from([bytes]), part);
      await expect(db.files.put(old, Readable.from([Buffer.from('duplicado')]), part)).rejects.toThrow();
      expect(await get(db.files.get(old))).toEqual(bytes);
      write = db.files.put(pending, Readable.from((async function* () { yield Buffer.alloc(part, 7); reached(); await gate; yield Buffer.from('fim'); })()), 2 * part);
      await first;
      expect(await db.files.size(pending)).toBeUndefined();
      expect((await get(db.files.get(pending))).length).toBe(0);
      release();
      expect(await write).toBe(part + 3);
      expect(await db.files.size(pending)).toBe(part + 3);
      await expect(db.files.put(failed, Readable.from((async function* () { yield Buffer.alloc(part); throw Error('falha simulada'); })()), 2 * part)).rejects.toThrow('falha simulada');
      expect(await db.files.size(failed)).toBeUndefined();
    } finally { release(); await write?.catch(() => {}); await db.files.drop([old, pending, failed]); await db.store.close(); }
  }, 20000);
  it('os bytes persistem após reinício e a eliminação impede leitura posterior', async () => {
    const id = randomUUID(), bytes = Buffer.from('conteúdo sintético'); let db = await isolated();
    try { await db.files.put(id, Readable.from([bytes]), part); await db.store.close(); db = await isolated(); expect(await get(db.files.get(id))).toEqual(bytes); await db.files.drop([id]); expect(await db.files.size(id)).toBeUndefined(); expect((await get(db.files.get(id))).length).toBe(0); } finally { await db.store.close(); }
  }, 20000);
});