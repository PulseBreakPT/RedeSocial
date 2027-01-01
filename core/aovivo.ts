// Quem está agora a ler os comentários de uma publicação e quem está a responder. Vive só na memória do servidor: nada disto se guarda.
import { blocked, face, friends, limit, minor, postRow, seesPost, as, write, type Ctx } from './ctx';
import { canComment } from './posts';
import { bool, id, obj, opt } from './schema';
import type * as T from './types';

interface Seat { at: number; typed: number }
const rooms = new WeakMap<object, Map<string, Map<string, Seat>>>(), STAY = 60_000, TYPING = 6_000;
const seats = (x: Ctx, post: string) => { const m = rooms.get(x.db)?.get(post); if (m) for (const [u, s] of m) if (s.at < x.now - STAY) m.delete(u); return m; };
/** Quem tem os comentários abertos e pode ver a publicação. */
export const readers = (x: Ctx, p: T.PostRow) => [...seats(x, p.id)?.keys() ?? []].filter((u) => u !== x.me && x.db.users.has(u) && !blocked(x, x.me, u) && seesPost(as(x, u), p));
/** Só aparece quem deixa que se saiba quando está cá. Menores nunca aparecem. */
const open = (x: Ctx, who: string) => { const u = x.db.users.get(who); return !!u && u.settings.online && !minor(x, u); };
export function saidIt(x: Ctx, post: string) { const s = rooms.get(x.db)?.get(post)?.get(x.me); if (s) s.typed = 0; }

export const aovivo = {
  commentPulse: write('posts', obj({ post: id, writing: opt(bool), bye: opt(bool) }), (x, i) => {
    const p = postRow(x, i.post); limit(x, 'pulso', 120); let all = rooms.get(x.db); if (!all) rooms.set(x.db, all = new Map());
    if (all.size > 500) for (const k of all.keys()) if (!seats(x, k)?.size) all.delete(k);
    let room = all.get(p.id); if (!room) all.set(p.id, room = new Map());
    if (i.bye) { room.delete(x.me); if (!room.size) all.delete(p.id); return { here: 0, writing: [] as T.Face[] }; }
    // Quem publicou sem nome nunca aparece a escrever na sua própria publicação.
    const show = !!i.writing && p.veil !== x.me && open(x, x.me) && canComment(x, p), was = room.get(x.me); room.set(x.me, { at: x.now, typed: show ? x.now : i.writing === false ? 0 : was?.typed ?? 0 });
    const others = readers(x, p); if (show) x.env.emit(others, { t: 'escreve', chat: `post:${p.id}`, who: x.me });
    const seen = others.filter((u) => open(x, u));
    return { here: seen.length, writing: seen.filter((u) => room.get(u)!.typed > x.now - TYPING).sort((a, b) => Number(friends(x, x.me, b)) - Number(friends(x, x.me, a))).slice(0, 3).map((u) => face(x, x.db.users.get(u)!)) };
  }, true),
};
