// Uma cópia de segurança antiga não pode trazer de volta o que entretanto se apagou ou fechou.
// Duas peças, na mesma pasta privada, fora das cópias da base de dados:
//  - o diário de eliminações de contas (deletionJournal.ts), com intenção antes e confirmação depois;
//  - o registo de recolhas: publicações, comentários, histórias e mensagens apagados, audiências reduzidas e bloqueios.
// Só existe com LUSORAE_ERASURE_DIR e LUSORAE_ERASURE_KEY. Com elas, se faltar ou estiver alterado, o servidor não abre.
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { closeSync, constants, existsSync, fstatSync, fsyncSync, ftruncateSync, lstatSync, openSync, readFileSync, renameSync, rmSync, unlinkSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { part, link, type Ctx } from '../core/ctx';
import { tombstone } from '../core/messagePrivacy';
import { erasePost, eraseUser } from '../core/people';
import type { Db } from '../core/store';
import type * as T from '../core/types';
import { confirmErasure, currentErasureAnchor, diagnoseErasureAnchor, dropTornErasureTail, erasureStates, initializeErasureLifecycle, prepareErasure, type DeletionAnchor } from './deletionJournal';

const DAY = 864e5, KEEP = 90 * DAY, KEY = /^[0-9a-f]{64}$/i, MARK = 'diario-apagados';
interface Kv { get(id: string): { value: string } | undefined; put(r: { id: string; value: string }): unknown; del(id: string): void }
export interface ApagadosConfig { dir: string; key: Buffer; iniciar: boolean }
export function apagadosConfig(dir: string | undefined, key: string | undefined, iniciar: boolean, others: (string | undefined)[] = []): ApagadosConfig | undefined {
  if (!dir && !key) return undefined;
  if (!dir || !key || !KEY.test(key)) throw new Error('LUSORAE_ERASURE_DIR e LUSORAE_ERASURE_KEY têm de existir as duas, e a chave tem de ter 64 caracteres hexadecimais.');
  if (others.some((k) => k?.toLowerCase() === key.toLowerCase())) throw new Error('LUSORAE_ERASURE_KEY não pode repetir outra chave do servidor.');
  return { dir, key: Buffer.from(key, 'hex'), iniciar };
}
const broken = () => new Error('O registo do que foi apagado falta ou está alterado. O servidor não abre para não mostrar o que já se apagou.');
function writePrivate(path: string, data: string) {
  const tmp = `${path}.tmp`; rmSync(tmp, { force: true }); const fd = openSync(tmp, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
  try { writeSync(fd, data); fsyncSync(fd); } finally { closeSync(fd); } renameSync(tmp, path);
}
const privateFile = (path: string) => { const st = lstatSync(path); if (!st.isFile() || st.nlink !== 1 || (st.mode & 0o077) !== 0) throw broken(); return readFileSync(path, 'utf8'); };

// ---------- registo de recolhas ----------
/** Cada linha vai cifrada e autenticada com AES-256-GCM: um número de conta ou de publicação não se lê sem a chave. */
type What = 'posts' | 'comments' | 'stories' | 'messages' | 'bloqueia';
/** n: nível de fecho de uma publicação (0 público a 3 só eu, 4 arquivada, 5 removida), 9 apagado. Num bloqueio, 1 posto e 0 tirado. */
interface Line { at: number; w: What; id: string; n: number }
const GONE = 9, LEVEL: Record<T.Audience, number> = { publico: 0, amigos: 1, proximos: 2, eu: 3 }, AUDIENCE = ['publico', 'amigos', 'proximos', 'eu'] as const;
const level = (p: Pick<T.PostRow, 'status' | 'audience'>) => (p.status === 'publicado' ? LEVEL[p.audience] : p.status === 'arquivado' ? 4 : p.status === 'removido' ? 5 : undefined);
const WATCHED = new Set(['posts', 'comments', 'stories', 'messages', 'edges']);
function seal(key: Buffer, line: Line) { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv), out = Buffer.concat([c.update(JSON.stringify(line)), c.final()]); return Buffer.concat([iv, c.getAuthTag(), out]).toString('base64url'); }
function unseal(key: Buffer, s: string): Line { const b = Buffer.from(s, 'base64url'), d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')) as Line; }

export function apagados(cfg: ApagadosConfig, db: Db, kv: Kv, now = Date.now) {
  const anchorPath = join(cfg.dir, 'ancora.json'), logPath = join(cfg.dir, 'recolhas.v1'), journal = join(cfg.dir, 'erasure.v2'), key = Buffer.from(hkdfSync('sha256', cfg.key, Buffer.alloc(0), 'lusorae-recolhas-v1', 32));
  const there = [journal, anchorPath, logPath].map((p) => existsSync(p));
  // Só se cria do zero a pedido, e nunca quando a base diz que já houve um: perder o diário não pode passar por nunca o ter tido.
  if (there.some((k) => !k) && (there.some(Boolean) || !cfg.iniciar || kv.get(MARK))) throw broken();
  // Um processo que caiu a meio de uma escrita deixa a tranca. Um minuto depois já ninguém a pode estar a usar.
  const lock = `${journal}.lock`; if (existsSync(lock) && lstatSync(lock).mtimeMs < now() - 60_000) unlinkSync(lock);
  let anchor: DeletionAnchor;
  const save = (a: DeletionAnchor) => { anchor = a; writePrivate(anchorPath, JSON.stringify(a)); };
  if (!there[0]) { save(initializeErasureLifecycle(cfg.dir, cfg.key)); writePrivate(logPath, ''); }
  else {
    anchor = JSON.parse(privateFile(anchorPath)) as DeletionAnchor;
    dropTornErasureTail(cfg.dir, cfg.key, anchor);
    // Adiantado: caiu entre escrever no diário e guardar a âncora. O que já estava ancorado continua lá, por isso pode-se avançar.
    if (diagnoseErasureAnchor(cfg.dir, cfg.key, anchor).state === 'adiantado') save(currentErasureAnchor(cfg.dir, cfg.key));
  }
  // ---------- recolhas ----------
  const last = new Map<string, Line>(), keyOf = (l: Pick<Line, 'w' | 'id'>) => `${l.w}:${l.id}`;
  const rows = privateFile(logPath).split('\n'), tail = rows.pop();
  // Uma última linha sem fim de linha é uma escrita que a queda interrompeu: essa mudança também não chegou à base.
  for (const s of rows) { let l: Line; try { l = unseal(key, s); } catch { throw broken(); } last.set(keyOf(l), l); }
  const fresh = [...last.values()].filter((l) => l.at > now() - KEEP); if (tail || fresh.length < rows.length) writePrivate(logPath, fresh.map((l) => `${seal(key, l)}\n`).join(''));
  const levels = new Map<string, number>(); for (const p of db.posts.all()) { const n = level(p); if (n !== undefined) levels.set(p.id, n); }
  let queue: Line[] = [], failed = false; const waiting = new Set<string>();
  const add = (w: What, id: string, n: number) => { if (last.get(`${w}:${id}`)?.n === n) return; const l = { at: now(), w, id, n }; last.set(keyOf(l), l); queue.push(l); };

  return {
    /** Vê passar cada linha que a base vai gravar. Só interessa o que apaga, fecha ou bloqueia, e o que volta a abrir. */
    saw(table: string, id: string, row: unknown) {
      if (!WATCHED.has(table)) return;
      if (table === 'posts') { const n = row === null ? GONE : level(row as T.PostRow), had = levels.get(id); if (n === undefined || n === had) return; if (n === GONE) levels.delete(id); else levels.set(id, n); if (had !== undefined) add('posts', id, n); }
      else if (table === 'edges') { if (id.startsWith('bloqueia:')) { if (row === null || last.get(`bloqueia:${id}`)?.n !== 1) add('bloqueia', id, row === null ? 0 : 1); } }
      else if (row === null || (table === 'messages' && (row as T.MessageRow).deleted && last.get(`messages:${id}`)?.n !== GONE)) add(table as What, id, GONE);
    },
    /** Grava o que está à espera. Corre antes da base: se cair entre as duas, o pior é repetir o que já se pediu. */
    flush() {
      if (!queue.length) return; const list = queue; queue = [];
      try { const fd = openSync(logPath, constants.O_WRONLY | constants.O_APPEND | constants.O_NOFOLLOW); const was = fstatSync(fd).size; try { const data = Buffer.from(list.map((l) => `${seal(key, l)}\n`).join('')); for (let n = 0; n < data.length;) n += writeSync(fd, data, n); fsyncSync(fd); } catch (e) { /* Meia linha não pode ficar no meio do ficheiro. */ ftruncateSync(fd, was); throw e; } finally { closeSync(fd); } failed = false; }
      // A escolha da pessoa vale na mesma já. Fica assinalado e tenta-se outra vez na gravação seguinte.
      catch { queue = [...list, ...queue]; if (!failed) console.error('Não foi possível gravar o registo do que foi apagado.'); failed = true; }
    },
    prepare(user: string, at: number): undefined { save(prepareErasure(cfg.dir, cfg.key, anchor, user, at)); waiting.add(user); return undefined; },
    /** Só depois de a base e os ficheiros estarem gravados. */
    confirm() { for (const u of waiting) if (!db.users.has(u)) { try { save(confirmErasure(cfg.dir, cfg.key, anchor, u, now())); waiting.delete(u); kv.del(`apagar-pendente:${u}`); } catch { console.error('Não foi possível confirmar uma eliminação no diário.'); return; } } },
    waiting: () => waiting.size, ok: () => !failed,
    /** Corre antes do primeiro pedido. Numa base que não veio de uma cópia não muda nada. */
    replay(x: Ctx, signOut: (user: string) => void, purge: (user: string) => void) {
      const done = { contas: 0, fechadas: 0, conteudos: 0, bloqueios: 0 }, states = erasureStates(cfg.dir, cfg.key, anchor, x.db.users.all().map((u) => u.id));
      for (const u of states.confirmed) { eraseUser(x, u); purge(u); done.contas++; }
      // Pediu para apagar mas não há prova de que acabou: a conta fica fechada. Entrar volta a abri-la, e apagar outra vez termina o pedido.
      for (const u of states.pending) { if (kv.get(`apagar-pendente:${u}`)) continue; kv.put({ id: `apagar-pendente:${u}`, value: '1' }); x.db.users.patch(u, { status: 'desativada' }); signOut(u); done.contas++; }
      for (const l of [...last.values()]) {
        if (l.w === 'posts') { const p = x.db.posts.get(l.id); if (!p) continue; if (l.n === GONE) { erasePost(x, p.id); done.conteudos++; continue; } const n = level(p); if (n === undefined || l.n <= n) continue; x.db.posts.patch(p.id, l.n === 5 ? { status: 'removido' } : l.n === 4 ? { status: 'arquivado' } : { audience: AUDIENCE[l.n]! }); done.conteudos++; }
        else if (l.w === 'comments') { if (x.db.comments.has(l.id)) { x.db.reactions.by('target', l.id).forEach((r) => x.db.reactions.del(r.id)); x.db.comments.del(l.id); done.conteudos++; } }
        else if (l.w === 'stories') { if (x.db.stories.has(l.id)) { x.db.storyViews.by('story', l.id).forEach((v) => x.db.storyViews.del(v.id)); x.db.stories.del(l.id); done.conteudos++; } }
        else if (l.w === 'messages') { const m = x.db.messages.get(l.id); if (m && !m.deleted) { x.env.dropMedia(m.media.map((f) => f.id).filter((f) => x.db.media.has(f) && x.db.messages.by('chat', m.chat).every((k) => k.id === m.id || !k.media.some((o) => o.id === f)))); x.db.messages.patch(m.id, tombstone); done.conteudos++; } }
        else { const [from, to] = l.id.slice('bloqueia:'.length).split('>'); if (l.n === 1 && from && to && x.db.users.has(from) && x.db.users.has(to) && !x.db.edges.has(l.id)) { part(x, from, to); link(x, 'bloqueia', from, to); done.bloqueios++; } }
      }
      if (!kv.get(MARK)) kv.put({ id: MARK, value: '1' });
      return done;
    },
  };
}
export type Apagados = ReturnType<typeof apagados>;
