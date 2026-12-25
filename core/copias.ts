// Cópias de segurança: todas as linhas num ficheiro comprimido, com uma impressão que diz se ficou inteiro.
// As fotografias e os vídeos não vão na cópia: guardam-se à parte.
import type { Copies, Copy } from './ctx';
import type { Db, Table } from './store';
import { eraseUser } from './people';
import { newId } from './text';
import type { Ctx } from './ctx';

export interface Shelf { list(): Promise<Copy[]>; put(c: Copy, body: Uint8Array<ArrayBuffer>): Promise<void>; get(id: string): Promise<Uint8Array<ArrayBuffer> | undefined>; note(c: Copy): Promise<void>; drop(id: string): Promise<void> }
/** Isto nunca se repõe: o registo do que a equipa fez e a lista de quem apagou a conta. */
const FIXED = new Set(['audit', 'gone']);
const squeeze = async (b: Uint8Array<ArrayBuffer>, how: 'compress' | 'decompress') => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(how === 'compress' ? new CompressionStream('gzip') : new DecompressionStream('gzip'))).arrayBuffer());
const print = async (b: Uint8Array<ArrayBuffer>) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((k) => k.toString(16).padStart(2, '0')).join('');
type Any = Table<{ id: string }>; const tables = (o: object) => Object.values(o).filter((t): t is Any => typeof (t as Any)?.all === 'function');

export function copies(db: Db, vault: object, shelf: Shelf, ctx: () => Ctx): Copies {
  const names = () => [...tables(db), ...tables(vault).filter((t) => t.name === 's_creds' || t.name === 's_passkeys')];
  const open = async (id: string) => { const c = (await shelf.list()).find((k) => k.id === id), raw = c && await shelf.get(id); if (!c || !raw) throw new Error('Esta cópia já não existe.'); let body: Uint8Array<ArrayBuffer>; try { body = await squeeze(raw, 'decompress'); } catch { throw new Error('O ficheiro está estragado.'); } if (await print(body) !== c.id.split('_')[2]) throw new Error('O ficheiro não é igual ao que se guardou.'); const at = new Map<string, { id: string }[]>(); for (const l of new TextDecoder().decode(body).split('\n')) if (l) { const [t, row] = JSON.parse(l) as [string, { id: string }]; if (!at.has(t)) at.set(t, []); if (row) at.get(t)!.push(row); } return { c, at }; };
  const me: Copies = {
    list: async () => (await shelf.list()).sort((a, b) => b.at - a.at),
    async make(auto) {
      const lines: string[] = []; let rows = 0; const all = names(); for (const t of all) { lines.push(JSON.stringify([t.name, null])); for (const r of t.all()) { lines.push(JSON.stringify([t.name, r])); rows++; } }
      const body = new TextEncoder().encode(lines.join('\n')), raw = await squeeze(body, 'compress'), c: Copy = { id: `cp_${newId('k').replace(/_/g, '')}_${await print(body)}`, at: ctx().now, size: raw.length, rows, tables: all.length, auto }; await shelf.put(c, raw);
      for (const o of (await me.list()).filter((k) => k.auto).slice(14)) await shelf.drop(o.id); return c;
    },
    async check(id) { try { const { c, at } = await open(id), n = [...at.values()].reduce((t, l) => t + l.length, 0); if (n !== c.rows) throw new Error('Faltam linhas na cópia.'); await shelf.note({ ...c, ok: ctx().now, bad: undefined }); return { ok: true, note: `Está inteira: ${n} linhas em ${c.tables} tabelas.` }; } catch (e) { const c = (await shelf.list()).find((k) => k.id === id); if (c) await shelf.note({ ...c, bad: (e as Error).message, ok: undefined }); return { ok: false, note: (e as Error).message }; } },
    async rehearse(id) { const { at } = await open(id); return names().map((t) => ({ table: t.name, now: t.size, then: at.get(t.name)?.length ?? 0 })).filter((r) => r.now !== r.then && !FIXED.has(r.table)); },
    async restore(id) {
      const { at } = await open(id); let n = 0;
      for (const t of names()) { if (FIXED.has(t.name) || !at.has(t.name)) continue; const rows = at.get(t.name)!; if (t.name.startsWith('s_')) { for (const r of rows) if (!t.has(r.id)) { t.put(r); n++; } continue; } const keep = new Set(rows.map((r) => r.id)); for (const r of t.all()) if (!keep.has(r.id)) { t.del(r.id); n++; } for (const r of rows) { t.put(r); n++; } }
      // Quem apagou a conta depois da cópia continua apagado.
      for (const g of db.gone.all()) if (db.users.has(g.id)) { eraseUser(ctx(), g.id); ctx().env.closeAccount?.(g.id); } return n;
    },
    drop: (id) => shelf.drop(id),
  };
  return me;
}
