// Ver sem conta: só o que o autor abriu, com uma ligação que caduca e que ele pode fechar quando quiser.
// A ligação não guarda conteúdo nenhum. A cada pedido volta a perguntar-se se um desconhecido o podia ver agora.
import type { AuthEnv, CodeRow, Vault } from './auth';
import { active, blocked, minor, seesPost, type Ctx } from './ctx';
import { recommendable } from './ordering';
import { Fault } from './schema';
import { DAY } from './text';
import type * as T from './types';

/** Trinta dias chegam para uma conversa. Abrir outra vez renova o prazo da mesma ligação. */
export const OPEN_FOR = 30 * DAY;
const MOST = 50, SHOWN = 12, KEY = /^[A-Za-z0-9_-]{32}$/;
export interface PeekPost { id: string; at: number; text: string; media: Pick<T.MediaUse, 'id' | 'kind' | 'alt' | 'w' | 'h' | 'filter' | 'from' | 'to' | 'cover' | 'tom' | 'captions'>[]; words?: T.Words; music?: string; poll: boolean; likes?: number; comments: number }
export interface Peek { until: number; who: { id: string; name: string; handle: string; tone: number; photo?: string; bio?: string }; post?: PeekPost; posts?: PeekPost[] }
export interface Door { token: string; until: number; post?: string }
interface Held { user: string; post?: string }

const held = (r: CodeRow): Held => JSON.parse(r.data!) as Held;
/** Como se ninguém tivesse entrado: não há amizades, papéis nem equipa que abram mais nada. */
const stranger = (x: Ctx): Ctx => ({ ...x, me: '', staffScope: undefined });
const openAccount = (x: Ctx, u: T.UserRow | undefined): u is T.UserRow => active(x, u) && !u.memorial && !minor(x, u) && !u.settings.privado;
/** Só o que é de uma pessoa: nada de comunidades, de outras pessoas marcadas, nem do trabalho de quem não abriu a porta. */
export function canOpen(x: Ctx, p: T.PostRow | undefined): p is T.PostRow {
  if (!p) return false; const s = stranger(x);
  return openAccount(s, s.db.users.get(p.author)) && p.status === 'publicado' && p.audience === 'publico' && !p.group && !p.sensitive && !p.warn && !p.but?.length && !p.repost && !p.quote && !p.duet && !p.sound && !p.chain && !p.event && !p.pendingPlace
    && !p.co.length && !p.coAsked.length && !p.tagged.length && !p.media.some((m) => m.tags?.length || m.kind === 'ficheiro') && seesPost(s, p) && recommendable(s, p);
}
const doorsOf = (v: Vault, who: string, now: number) => v.codes.all().filter((r) => r.id.startsWith('ver:') && r.until > now && held(r).user === who);
const doorOf = (r: CodeRow): Door => { const h = held(r); return { token: r.id.slice(4), until: r.until, ...(h.post && { post: h.post }) }; };
export const doors = (a: AuthEnv, who: string) => doorsOf(a.vault, who, a.x.now).map(doorOf);
export function openDoor(a: AuthEnv, who: string, token: string, post?: string): Door {
  const u = a.x.db.users.get(who), p = post === undefined ? undefined : a.x.db.posts.get(post);
  if (!openAccount(a.x, u)) throw new Fault('Só contas de adultos, ativas e sem perfil privado podem abrir ligações a quem não tem conta.', 'proibido');
  if (post !== undefined && (p?.author !== who || !canOpen(a.x, p))) throw new Fault('Só dá para abrir publicações tuas, públicas, fora de comunidades, sem outras pessoas marcadas e sem conteúdo sensível.', 'proibido');
  const mine = doorsOf(a.vault, who, a.x.now), had = mine.find((r) => held(r).post === post), until = a.x.now + OPEN_FOR;
  if (had) return doorOf(a.vault.codes.patch(had.id, { until }));
  if (mine.length >= MOST) throw new Fault('Já tens muitas ligações abertas. Fecha alguma primeiro.', 'limite');
  return doorOf(a.vault.codes.put({ id: `ver:${token}`, hash: '', until, tries: 0, data: JSON.stringify({ user: who, ...(post !== undefined && { post }) } satisfies Held) }));
}
export function closeDoors(v: Vault, who: string, only?: { post?: string | undefined }) { let n = 0; for (const r of v.codes.all()) if (r.id.startsWith('ver:')) { const h = held(r); if (h.user === who && (!only || h.post === only.post)) { v.codes.del(r.id); n++; } } return n; }

function look(x: Ctx, p: T.PostRow): PeekPost {
  // As pessoas mencionadas no texto não escolheram aparecer a quem não tem conta.
  const names = (t: string) => t.replace(/@[\p{L}\p{N}_.]+/gu, '@…'), live = (id: string) => active(x, x.db.users.get(id));
  return {
    id: p.id, at: p.at, text: names(p.text), poll: !!p.poll, comments: x.db.comments.by('post', p.id).filter((c) => !c.hidden && live(c.author)).length,
    media: p.media.map(({ id, kind, alt, w, h, filter, from, to, cover, tom, captions }) => ({ id, kind, ...(alt && { alt: names(alt) }), ...(w && { w }), ...(h && { h }), ...(filter && { filter }), ...(from && { from }), ...(to && { to }), ...(cover && { cover }), ...(tom && { tom }), ...(captions && { captions }) })),
    ...(p.words && { words: { ...p.words, lines: p.words.lines.map(names) } }), ...(p.music && { music: p.music }), ...(!p.hideCounts && !x.db.users.get(p.author)!.settings.esconderGostos && { likes: x.db.reactions.by('target', p.id).filter((r) => live(r.user)).length }),
  };
}
/** O que está do outro lado, ou nada. Não diz porquê: fechada, caducada e inventada respondem o mesmo. */
export function peekAt(x: Ctx, v: Vault, token: string, viewer?: string): Peek | undefined {
  const r = KEY.test(token) ? v.codes.get(`ver:${token}`) : undefined; if (!r || r.until <= x.now) return;
  const h = held(r), u = x.db.users.get(h.user), s = stranger(x); if (!openAccount(s, u) || (viewer && blocked(x, viewer, u.id))) return;
  const who = { id: u.id, name: u.name, handle: u.handle, tone: u.tone, ...(u.photo && { photo: u.photo }) };
  if (h.post !== undefined) { const p = x.db.posts.get(h.post); return canOpen(x, p) && p.author === u.id ? { until: r.until, who, post: look(s, p) } : undefined; }
  return { until: r.until, who: { ...who, ...(u.bio && { bio: u.bio.replace(/@[\p{L}\p{N}_.]+/gu, '@…') }) }, posts: x.db.posts.by('author', u.id).filter((p) => canOpen(x, p)).sort((a, b) => b.at - a.at).slice(0, SHOWN).map((p) => look(s, p)) };
}
/** Um ficheiro só sai por aqui se estiver mesmo à vista nessa ligação. */
export function peekMedia(x: Ctx, v: Vault, token: string, id: string, viewer?: string) {
  const k = peekAt(x, v, token, viewer); return !!k && (k.who.photo === id || [...(k.post ? [k.post] : k.posts ?? [])].some((p) => p.media.some((m) => m.id === id)));
}
