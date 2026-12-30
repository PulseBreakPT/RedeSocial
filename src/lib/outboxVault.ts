// O que ficou por enviar, cifrado neste aparelho, para não se perder ao fechar a app sem rede.
// A chave é de cada conta, não se consegue exportar, e tudo se apaga ao fim de 24 horas, ao sair da conta ou ao entrar outra pessoa.
import { openIdb, type Idb } from './idb';
import type { Waiting } from './outbox';

export const KEEP = 24 * 36e5;
interface Row { user: string; until: number; iv: Uint8Array<ArrayBuffer>; data: ArrayBuffer }
let box: Promise<Idb | undefined> | undefined, line: Promise<unknown> = Promise.resolve();
const open = () => (box ??= typeof indexedDB === 'undefined' || !globalThis.crypto?.subtle ? Promise.resolve(undefined) : openIdb('largo-fila', ['chaves', 'mensagens']).catch(() => undefined));
/** Um de cada vez e pela ordem: apagar nunca passa à frente de guardar. Sem armazenamento, fica tudo só em memória. */
const next = <T>(fn: (db: Idb) => Promise<T>, none: T) => { const p = line.then(async () => { const db = await open(); return db ? fn(db) : none; }).catch(() => none); line = p; return p; };
const bind = (user: string, key: string) => new TextEncoder().encode(`${user}:${key}`);
async function keyOf(db: Idb, user: string) {
  const had = await db.get<CryptoKey>('chaves', user); if (had) return had;
  const made = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await db.write('chaves', [[user, made]]); return made;
}
export const put = (w: Waiting) => next(async (db) => {
  if (w.input.place || w.sent) return; const { error: _e, ...rest } = w, iv = crypto.getRandomValues(new Uint8Array(12)), key = await keyOf(db, w.user);
  await db.write('mensagens', [[w.key, { user: w.user, until: w.at + KEEP, iv, data: await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: bind(w.user, w.key) }, key, new TextEncoder().encode(JSON.stringify(rest))) } satisfies Row]]);
}, undefined);
export const drop = (keys: string[]) => next((db) => db.write('mensagens', keys.map((k) => [k, null])), undefined);
export const wipe = () => next(async (db) => { await db.clear('mensagens'); await db.clear('chaves'); }, undefined);
/** O que esta conta deixou por enviar. O que passou do prazo ou é de outra conta apaga-se sem se abrir. */
export const load = (user: string) => next(async (db) => {
  const rows = await db.all<Row>('mensagens'), stale = rows.filter(([, r]) => r.user !== user || !(r.until > Date.now())).map(([k]) => k), others = (await db.all<CryptoKey>('chaves')).filter(([u]) => u !== user).map(([u]) => u);
  const key = await db.get<CryptoKey>('chaves', user), out: Waiting[] = [];
  for (const [k, r] of rows) if (!stale.includes(k)) try { if (!key) throw Error(); const w = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: r.iv, additionalData: bind(user, k) }, key, r.data))) as Waiting; if (w.key !== k || w.user !== user || w.input.place) throw Error(); out.push(w); } catch { stale.push(k); }
  if (stale.length) await db.write('mensagens', stale.map((k) => [k, null])); if (others.length) await db.write('chaves', others.map((k) => [k, null]));
  return out.sort((a, b) => a.at - b.at);
}, [] as Waiting[]);
