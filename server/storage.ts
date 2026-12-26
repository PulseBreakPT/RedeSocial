// Onde os dados ficam. O motor trabalha em memória e cada linha alterada é gravada antes de a resposta sair.
import { createHash } from 'node:crypto';
import { constants, createReadStream, createWriteStream, openSync } from 'node:fs';
import { rename, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable, type Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { Config } from './config';
import { postgresConnection, privateDatabaseFile, privateDir } from './storageSecurity';

export type Change = { table: string; id: string; json: string | null };
export interface Store { load(each: (table: string, row: { id: string }) => void): Promise<void>; save(list: Change[]): Promise<void>; close(): Promise<void> }
export interface Files { put(id: string, body: Readable, max: number): Promise<number>; get(id: string, from?: number, to?: number): Readable; size(id: string): Promise<number | undefined>; drop(ids: string[]): Promise<void> }

export async function sqlite(dir: string): Promise<Store> {
  const { DatabaseSync } = await import('node:sqlite'); dir=privateDir(dir); const path=join(dir,'rede.db'); privateDatabaseFile(path); const db=new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; CREATE TABLE IF NOT EXISTS linhas (tabela TEXT NOT NULL, id TEXT NOT NULL, dados TEXT NOT NULL, PRIMARY KEY (tabela, id)) WITHOUT ROWID;');
  const put = db.prepare('INSERT INTO linhas VALUES (?, ?, ?) ON CONFLICT (tabela, id) DO UPDATE SET dados = excluded.dados'), del = db.prepare('DELETE FROM linhas WHERE tabela = ? AND id = ?');
  return {
    async load(each) { for (const r of db.prepare('SELECT tabela, dados FROM linhas').iterate() as Iterable<{ tabela: string; dados: string }>) each(r.tabela, JSON.parse(r.dados)); },
    async save(list) { db.exec('BEGIN'); try { for (const c of list) if (c.json === null) del.run(c.table, c.id); else put.run(c.table, c.id, c.json); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } }, async close() { db.close(); },
  };
}
export async function postgres(cfg: Config): Promise<{ store: Store; files: Files }> {
  const {default:pg}=await import('pg'), pool=new pg.Pool({...postgresConnection(cfg),max:6});
  pool.on('error', () => console.error('Falha na ligação à base de dados.'));
  // Só um processo de cada vez é dono dos dados: numa atualização, o novo espera que o antigo saia.
  const lock = await pool.connect(); let waited = false; while (!(await lock.query('SELECT pg_try_advisory_lock(7203115) ok')).rows[0].ok) { if (!waited) console.log('à espera que o processo anterior termine…'); waited = true; await new Promise((r) => setTimeout(r, 1000)); }
  lock.on('error', () => { console.error('perdida a posse da base de dados'); process.exit(1); });
  await pool.query('CREATE TABLE IF NOT EXISTS linhas (tabela text NOT NULL, id text NOT NULL, dados jsonb NOT NULL, PRIMARY KEY (tabela, id)); CREATE TABLE IF NOT EXISTS ficheiros (id text NOT NULL, parte int NOT NULL, dados bytea NOT NULL, PRIMARY KEY (id, parte));'); const PART = 1024 * 1024;
  const store: Store = {
    async load(each) { let after = ['', '']; for (;;) { const { rows } = await pool.query('SELECT tabela, id, dados FROM linhas WHERE (tabela, id) > ($1, $2) ORDER BY tabela, id LIMIT 5000', after); for (const r of rows) each(r.tabela, r.dados); if (rows.length < 5000) return; const l = rows.at(-1); after = [l.tabela, l.id]; } },
    async save(list) { const c = await pool.connect(), last = [...new Map(list.map((k) => [`${k.table}\0${k.id}`, k])).values()], put = last.filter((k) => k.json !== null), del = last.filter((k) => k.json === null); try { await c.query('BEGIN'); if (put.length) await c.query('INSERT INTO linhas SELECT * FROM unnest($1::text[], $2::text[], $3::jsonb[]) ON CONFLICT (tabela, id) DO UPDATE SET dados = excluded.dados', [put.map((k) => k.table), put.map((k) => k.id), put.map((k) => k.json)]); if (del.length) await c.query('DELETE FROM linhas USING unnest($1::text[], $2::text[]) d(t, i) WHERE tabela = d.t AND id = d.i', [del.map((k) => k.table), del.map((k) => k.id)]); await c.query('COMMIT'); } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); } },
    async close() { lock.release(true); await pool.end(); },
  };
  const files: Files = {
    async put(id, body, max) { const c = await pool.connect(); let part = 0, size = 0, hold: Buffer[] = [], held = 0; const flush = async () => { if (!held) return; await c.query('INSERT INTO ficheiros VALUES ($1, $2, $3)', [id, part++, Buffer.concat(hold)]); hold = []; held = 0; }; try { await c.query('BEGIN'); for await (const k of body) { let b = k as Buffer; size += b.length; if (size > max) throw new Error('grande'); while (b.length) { const n = Math.min(PART - held, b.length); hold.push(b.subarray(0, n)); held += n; b = b.subarray(n); if (held === PART) await flush(); } } await flush(); await c.query('COMMIT'); return size; } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); } },
    get(id, from = 0, to = Infinity) { return Readable.from((async function* () { for (let p = Math.floor(from / PART); p * PART <= to; p++) { const { rows } = await pool.query('SELECT dados FROM ficheiros WHERE id = $1 AND parte = $2', [id, p]); if (!rows[0]) return; const b = rows[0].dados as Buffer; yield b.subarray(Math.max(0, from - p * PART), Math.min(b.length, to + 1 - p * PART)); } })()); },
    async size(id) { const { rows } = await pool.query('SELECT sum(octet_length(dados))::bigint n FROM ficheiros WHERE id = $1', [id]); return rows[0].n === null ? undefined : Number(rows[0].n); }, async drop(ids) { await pool.query('DELETE FROM ficheiros WHERE id = ANY($1)', [ids]); },
  };
  return { store, files };
}
export function disk(dir: string): Files {
  dir=privateDir(dir); const path = (id: string) => join(dir, createHash('sha256').update(id).digest('hex'));
  return {
    async put(id, body, max) { const p = path(id), tmp = `${p}.parte`; let size = 0; try { await pipeline(body, async function* (src: AsyncIterable<Buffer>) { for await (const b of src) { size += b.length; if (size > max) throw new Error('grande'); yield b; } }, createWriteStream(tmp,{flags:'wx',mode:0o600}) as Writable); await rename(tmp, p); return size; } catch (e) { await rm(tmp, { force: true }); throw e; } },
    get: (id, from, to) => createReadStream(path(id), { fd:openSync(path(id),constants.O_RDONLY|constants.O_NOFOLLOW),autoClose:true, ...(from !== undefined && { start: from }), ...(to !== undefined && { end: to }) }), size: async (id) => (await stat(path(id)).catch(() => undefined))?.size, async drop(ids) { await Promise.all(ids.map((i) => rm(path(i), { force: true }))); },
  };
}
