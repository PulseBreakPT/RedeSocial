import { TOPIC_NAMES, topicsOf } from './assuntos';
import { pageOf } from './paginas';
import { followersIKnow, signalsOf } from './pulso';
import { termsPending } from './termsGate';
import { canInteractMessage, messageAudience, seat } from './chats';
import { bridge, bucket, control, launch, FEED_STUDY_ENABLED, decay, friction, hiddenLikes, readingTime, recommendable } from './ordering';
import { communityWords, shows, shut, visibleCity } from './ctx';
import { brake, gate } from './site';
import { autoTag, caught, lately, refusal, watchOver } from './assistente';
import { ANON, groupAssociationVisible, muted, byline, frozenFor, hushed, isMine, ownerOf, active, age, allows, as, ban, changed, filtered, face, friendIds, friends, groupLog, has, isStaff, limit, memberOf, minor, need, notify, person, postRow, rank, read, seesPost, tooSoon, write, blocked, idFor, onceKey, type Ctx } from './ctx';
import { askFor, askOf } from './ask';
import { readers, saidIt } from './aovivo';
import { endStory, fimOf, type Fim } from './fim';
import { endOf, eventView, seesEvent } from './events';
import { liveNote, screen } from './mod';
import { challengeOver } from './juntos';
import { dropNotices, erasePost, eyes, mutuals, paused } from './people';
import { showsBirthday } from './birthdays';
import { sore, tender } from './sinais';
import { candidatas, daMinhaGente, deles, etiquetas, foldCurto } from './recentes';
import { bool, Fault, id, int, list, none, obj, one, opt, text, url, type Infer } from './schema';
import { naDuvida } from './porteiro';
import { mediaIn, useMedia, withoutMediaTags } from './stories';
import { clip, DAY, day, fold, hashtags, HOUR, links, mentions, newId } from './text';
import { townOf } from './vizinhas';
import { gifIn } from './moldes';
import { AUDIENCES, REACTIONS, RECUR, WORD_STYLES } from './types';
import type * as T from './types';

export const PAGE = 10;
export const canComment = (x: Ctx, p: T.PostRow) => { if (hushed(x, p.group)) return false; if (p.author === x.me) return true;
  if (p.veil) return (!!p.group && !!memberOf(x, p.group)) && (isMine(x, p) || p.comments !== 'ninguem');
  if (x.now - p.at > 30 * DAY && !friends(x,x.me,p.author)) return false; if (p.group && !memberOf(x, p.group)) return false; const a = x.db.users.get(p.author); if (p.comments === 'mencionados') return !!a && (mentions(p.text).includes(x.db.users.get(x.me)!.handle) || p.tagged.includes(x.me)); return allows(x, p.author, p.comments) && allows(x, p.author, a?.settings.comentarios ?? 'todos'); };

export function pollView(x: Ctx, target: string, poll: T.Poll, owner: string, eligibleVoter?:(user:string)=>boolean): NonNullable<T.Post['poll']> {
  const votes = x.db.votes.by('target', target).filter(v=>!eligibleVoter||eligibleVoter(v.user)), mine = votes.find((v) => v.user === x.me)?.options ?? [], closed = !!poll.until && poll.until < x.now, open = closed || mine.length > 0 || owner === x.me;
  const owns = owner === x.me;
  return { ...(poll.grow && { grow: true }), options: poll.options.map(({ by, ...o }) => ({ ...o, ...(by && !closed && (owns || (by === x.me && !votes.some((v) => v.user !== x.me && v.options.includes(o.id)))) && { drop: true }), votes: open ? votes.filter((v) => v.options.includes(o.id)).length : 0 })), mine, multi: !!poll.multi, total: votes.length, closed, open: !!poll.open, ...(poll.extra && { extra: true }), ...(poll.until && { until: poll.until }) };
}
export const newPoll = (i: { options: string[]; hours?: number; multi?: boolean; open?: boolean; grow?: boolean }, now: number): T.Poll => {
  if (new Set(i.options.map(fold)).size !== i.options.length) throw new Fault('Há opções repetidas na sondagem. Muda uma delas.');
  return { options: i.options.map((label, k) => ({ id: String.fromCharCode(97 + k), label })), ...(i.hours && { until: now + i.hours * HOUR }), ...(i.multi && { multi: true }), ...(i.open && { open: true }), ...(i.grow && { grow: true }) };
};
export const showComment = (x: Ctx, p: T.PostRow, c: T.CommentRow) => isMine(x, c) || (!blocked(x, x.me, c.author) && (isMine(x, p) || (!c.hidden && !has(x, 'restringe', p.author, c.author))));
const lost = (x: Ctx) => x.db.saves.by('user', x.me).filter((s) => { const p = x.db.posts.get(s.post); return !!p && !seesPost(x, p); }).sort((a, b) => b.at - a.at);
/** Quantas publicações da coleção posso ver, e a mais recente a servir de capa. */
function inBox(x: Ctx, b: T.BoxRow) {
  const all = x.db.saves.by('user', b.user).filter((s) => s.box === b.id).sort((m, n) => n.at - m.at).map((s) => x.db.posts.get(s.post)).filter((p): p is T.PostRow => !!p && seesPost(x, p)), top = all.find((p) => p.id === b.cover) ?? all.find((p) => p.media.some((m) => m.kind === 'foto')) ?? all[0], photo = top?.media.find((m) => m.kind === 'foto')?.id;
  return { count: all.length, ...(top && { cover: { text: clip(top.text || top.words?.lines.join(' ') || '', 90), tone: top.words?.tone ?? x.db.users.get(top.author)?.tone ?? 0, ...(photo && !top.sensitive && !top.warn && { photo }) } }) };
}
/** É a primeira coisa que esta pessoa me comenta, em qualquer publicação minha. */
const newHere = (x: Ctx, p: T.PostRow, c: T.CommentRow) => !x.db.comments.by('author', c.author).some((k) => k.id !== c.id && (k.at < c.at || (k.at === c.at && k.id < c.id)) && x.db.posts.get(k.post)?.author === p.author);
/** Comentários iguais de várias pessoas: fica o primeiro à vista, com a conta dos outros, e os repetidos descem. */
const copies = new WeakMap<T.PostRow, Map<string, number>>();
function copied(p: T.PostRow, all: T.CommentRow[]) {
  const by = new Map<string, T.CommentRow[]>(); for (const c of all) if (c.text.length > 15 && c.author !== p.author) { const k = fold(c.text).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); by.set(k, [...by.get(k) ?? [], c]); }
  const again = new Set<string>(), first = new Map<string, number>(); for (const l of by.values()) { const who = new Set(l.map((c) => c.author)).size; if (who < 3) continue; const [one, ...rest] = l.sort((a, b) => a.at - b.at); first.set(one!.id, who - 1); rest.forEach((c) => again.add(c.id)); }
  copies.set(p, first); return again;
}
export function visibleReaction(x:Ctx, id:string) {
  const who=x.db.users.get(id);
  return !!who && !blocked(x,x.me,id) && (!minor(x,who) || x.me===id || friends(x,x.me,id));
}
/** Quantas de cada reação, só das pessoas que quem pede pode ver. */
const kindsOf = (x: Ctx, target: string) => { const out: T.Post['counts'] = {}; for (const r of x.db.reactions.by('target', target)) if (visibleReaction(x, r.user)) out[r.kind] = (out[r.kind] ?? 0) + 1; return out; };
const commentView = (x: Ctx, p: T.PostRow, c: T.CommentRow, kids: Map<string, T.CommentRow[]>): T.Comment => ({
  ...(c.veil === x.me && { own: true as const }), id: c.id, author: c.veil ? byline(x, p) : person(x, c.author), text: c.text, at: c.at, edited: !!c.edited, pinned: !!c.pinned, hidden: !!c.hidden || (p.author === x.me && has(x, 'restringe', x.me, c.author)), hideLikes: hiddenLikes(x,c.author,c.at), likes: hiddenLikes(x,c.author,c.at) ? 0 : x.db.reactions.by('target',c.id).filter(r=>visibleReaction(x,r.user)).length,
  ...(!hiddenLikes(x,c.author,c.at) && (!p.hideCounts || isMine(x, p)) && { counts: kindsOf(x, c.id) }), folded: floods.get(p)?.has(c.id) && c.author !== x.me, canDelete: isMine(x, c) || isMine(x, p) || isStaff(x) || (!!p.group && rank(memberOf(x, p.group)) >= 1), canPin: isMine(x, p) && !c.parent, best: p.answer === c.id, loved: c.author !== p.author && visibleReaction(x,p.author) && x.db.reactions.has(`${c.id}:${p.author}`),
  ...(p.author === x.me && c.author !== x.me && newHere(x, p, c) && { first: true }), ...(copies.get(p)?.has(c.id) && { same: copies.get(p)!.get(c.id)! }),
  ...(c.was?.length && { was: c.was }), ...(c.media && { media: withoutMediaTags(c.media) }), ...(c.gif && { gif: c.gif }), ...(c.parent && { parent: c.parent }), ...(c.reply && x.db.comments.has(c.reply) && { to: { id: c.reply, name: (x.db.comments.get(c.reply)!.veil ? byline(x, p) : person(x, x.db.comments.get(c.reply)!.author)).name } }), ...(x.db.reactions.has(`${c.id}:${x.me}`) && { mine: x.db.reactions.get(`${c.id}:${x.me}`)!.kind }), replies: (kids.get(c.id) ?? []).sort((a, b) => a.at - b.at).map((k) => commentView(x, p, k, kids)),
});
const floods = new WeakMap<T.PostRow, Set<string>>();
function thread(x: Ctx, p: T.PostRow) {
  const kids = new Map<string, T.CommentRow[]>(), top: T.CommentRow[] = [];
  for (const c of x.db.comments.by('post', p.id)) if (showComment(x, p, c)) { if (c.parent && x.db.comments.has(c.parent)) kids.set(c.parent, [...(kids.get(c.parent) ?? []), c]); else top.push(c); }
  // Uma conversa a que quem publicou respondeu interessa mais; um texto copiado por várias pessoas interessa menos.
  const outside = top.filter(c => c.at > x.now - 10 * 60000 && c.author !== p.author && !friends(x,p.author,c.author));
  floods.set(p, new Set(new Set(outside.map(c => c.author)).size >= 8 ? outside.map(c => c.id) : []));
  const rank = new Map(top.map(c => [c.id, (bridge(x,c.id,c.author) ? 4 : 0) + (c.text.length >= 24 ? 2 / (1 + (x.now - c.at) / HOUR) : 0)]));
  const again = copied(p, top), w = (c: T.CommentRow) => (rank.get(c.id) ?? 0) + Number(!!c.pinned) * 1e6 + Number(p.answer === c.id) * 5e5 + Number(!!kids.get(c.id)?.some((k) => k.author === p.author && c.author !== p.author)) * 6 - Number(again.has(c.id) && c.author !== x.me) * 40 + x.db.reactions.count('target', c.id) * 3 + (kids.get(c.id)?.length ?? 0) * 2 + Number(friends(x, x.me, c.author)) * 4 + Number(c.author === x.me) * 5;
  return { kids, top, best: () => [...top].sort((a, b) => w(b) - w(a) || a.at - b.at) };
}
/** Quem comentou, com os amigos à frente. Quem respondeu sem nome e quem eu não posso ler ficam de fora. */
function talkersOf(x: Ctx, p: T.PostRow): T.Post['talkers'] {
  const ids = [...new Set(x.db.comments.by('post', p.id).filter((c) => !c.veil && c.author !== ANON && c.author !== p.author && c.author !== x.me && !c.hidden && showComment(x, p, c) && !muted(x, c.author)).map((c) => c.author))]; if (!ids.length) return;
  const pals = ids.filter((u) => friends(x, x.me, u)), who = [...pals, ...ids.filter((u) => !pals.includes(u))].flatMap((u) => x.db.users.get(u) ?? []).slice(0, 4);
  return { who: who.map((u) => face(x, u)), friends: pals.length };
}
/** O que tenho em comum com quem publicou e ainda não é meu amigo. Segue as mesmas regras do perfil: uma lista escondida não conta. */
function knownOf(x: Ctx, p: T.PostRow): T.Post['known'] {
  if (!x.db.users.has(x.me) || p.author === x.me || friends(x, x.me, p.author)) return; const n = mutuals(x, p.author).length, f = followersIKnow(x, p.author); if (n) return { friends: n }; if (f.length) return { friends: 0, followers: { n: f.length, who: f.slice(0, 2).flatMap((u) => x.db.users.get(u) ?? []).map((u) => face(x, u)) } };
  const g = x.db.members.by('user', `membro:${x.me}`).map((m) => x.db.groups.get(m.group)).find((k) => !!k && k.id !== p.group && !k.circle && !pageOf(k) && groupAssociationVisible(x, k, p.author)); return g && { friends: 0, group: { id: g.id, name: g.name } };
}

/** As continuações de um fio, por ordem. */
/** Publicações que contam sozinhas: tudo menos as partes de um fio que ainda não saiu. */
export const loose = (x: Ctx, p: T.PostRow) => !p.chain || x.db.posts.get(p.chain.id)?.status === 'publicado';
export const chainOf = (x: Ctx, root: string) => x.db.posts.by('chain', root).sort((a, b) => a.chain!.n - b.chain!.n);
/** Duetos e som só com vídeos que toda a gente pode ver, e se quem os fez deixar. */
export const canReuse = (x: Ctx, p: T.PostRow) => { const a = x.db.users.get(p.author); return !!p.short && p.status === 'publicado' && p.audience === 'publico' && !!a && !a.memorial && (p.author === x.me || (!a.settings.privado && !blocked(x, x.me, a.id) && allows(x, a.id, a.settings.dueto ?? 'todos') && (!p.group || x.db.groups.get(p.group)?.privacy === 'publico'))); };
function soundView(x: Ctx, p: T.PostRow): T.Sound | null {
  const from = p.sound ? x.db.posts.get(p.sound) : p; if (!from || !seesPost(x, from)) return null; const media = from.media.find((m) => m.kind === 'video');
  return { id: from.id, author: person(x, from.author), original: !p.sound, uses: x.db.posts.count('sound', from.id), ...(from.music && { music: from.music }), ...(media && { media: { ...withoutMediaTags(media), captions: undefined } }) };
}
/** A primeira publicação desta pessoa nesta comunidade. */
const debut = (x: Ctx, p: T.PostRow) => !p.veil && !!p.group && p.status === 'publicado' && !p.chain && !x.db.posts.by('author', p.author).some((k) => k.group === p.group && k.id !== p.id && k.status === 'publicado' && (k.at < p.at || (k.at === p.at && k.id < p.id)));
/** Mudou o que lá estava escrito depois de eu ter reagido. Reagir outra vez, ou tirar a reação, resolve. */
const turned = (x: Ctx, p: T.PostRow) => { const r = isMine(x, p) ? undefined : x.db.reactions.get(`${p.id}:${x.me}`); return !!r && (p.edits.at(-1)?.at ?? 0) > r.at; };
/** Localização estruturada não deve identificar pessoas menores nem idade desconhecida. */
export function allowsPostPlace(x:Ctx,p:Pick<T.PostRow,'author'|'tagged'|'co'|'coAsked'>&Partial<Pick<T.PostRow,'media'>>) {
  return [p.author,...p.tagged,...p.co,...p.coAsked,...(p.media??[]).flatMap(m=>m.tags?.map(t=>t.user)??[])].every(id=>{const u=x.db.users.get(id);return !!u&&age(u.birth,x.now)>=18&&!u.memorial;});
}
function approximatePlace(value:string) {
  const match=value.trim().match(/^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/);
  if(!match)return value.trim();const a=Number(match[1]),b=Number(match[2]);if(!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a)>90||Math.abs(b)>180)throw new Fault('Indica uma zona válida.');return `${a.toFixed(2)}, ${b.toFixed(2)}`;
}
export function safePostPlace(value:string|undefined){if(!value)return undefined;try{return approximatePlace(value)}catch{return undefined}}
export function visiblePostPlace(x:Ctx,p:T.PostRow) {return allowsPostPlace(x,p)&&seesPost(x,p)?safePostPlace(p.place):undefined;}
/** Uma marcação não é autorização para mostrar uma identidade a toda a audiência. */
export function canSeePostTag(x:Ctx,p:T.PostRow,id:string) {
  const u=x.db.users.get(id);if(!u||!active(x,u)||u.memorial||!p.tagged.includes(id)||p.but?.includes(id)||blocked(x,p.author,id)||blocked(x,x.me,id))return false;
  if(x.me===p.author||x.me===id)return true;
  if(p.tagAsked?.includes(id))return false;
  return age(u.birth,x.now)>=18||(friends(x,x.me,id)&&friends(x,id,x.me));
}
function mediaForPost(x:Ctx,p:T.PostRow,m:T.MediaUse) {
  const tags=m.tags?.filter(k=>canSeePostTag(x,p,k.user))??[],plain=withoutMediaTags(m);
  return {...plain,...(tags.length&&{...(p.author===x.me&&{tags}),people:tags.map(k=>({person:person(x,k.user),x:k.x,y:k.y}))})};
}
const filterMediaTags=(m:T.MediaUse,ids:string[])=>{const tags=m.tags?.filter(k=>ids.includes(k.user));return {...withoutMediaTags(m),...(tags?.length&&{tags})};};
export function postView(x: Ctx, p: T.PostRow, o: { depth?: number; why?: string[]; part?: T.Part; same?: number } = {}): T.Post & { fim?: Fim } {
  const depth = o.depth ?? 1, me = x.db.users.get(x.me), mine = isMine(x, p), reacts = x.db.reactions.by('target', p.id).filter(r=>visibleReaction(x,r.user)), counts: T.Post['counts'] = {}, g = p.group ? x.db.groups.get(p.group) : undefined, t = thread(x, p);
  for (const r of reacts) counts[r.kind] = (counts[r.kind] ?? 0) + 1;
  const inner = (pid?: string) => { const r = x.db.posts.get(pid); return !pid ? undefined : r && depth > 0 && seesPost(x, r) ? postView(x, r, { depth: depth - 1 }) : null; };
  const quote = inner(p.quote), repostOf = inner(p.repost), chain = p.chain?.id ?? p.id, parts = x.db.posts.count('chain', chain), duet = inner(p.duet), ev = p.event ? x.db.events.get(p.event) : undefined, note = liveNote(x, p.id), hide = (!!p.hideCounts && !mine) || hiddenLikes(x,p.author);
  const reposts = x.db.posts.by('repost', p.id), fim = depth > 0 ? fimOf(x, p) : undefined;
  const pals = hide ? [] : reacts.filter((r) => friends(x, x.me, r.user) && !muted(x, r.user)), talkers = talkersOf(x, p), known = depth > 0 && !mine && !p.veil ? knownOf(x, p) : undefined, signals = depth > 0 ? signalsOf(x, p, hide) : undefined;
  return {
    ...(fim && { fim }),
    ...(p.veil && { veiled: { ...(mine && { mine: true as const }), ...(!mine && (isStaff(x) || (!!p.group && rank(memberOf(x, p.group)) >= 1)) && { who: person(x, p.veil) }) } }),
    id: p.id, author: byline(x, p), co: p.co.map((c) => person(x, c)), at: p.at, edited: p.edits.length > 0, text: p.text, audience: p.audience, status: p.status, media: p.media.map(m=>mediaForPost(x,p,m)),
    ...(p.reviewBy && g && rank(memberOf(x,g.id))>=1 && {awaitingReview:true}),
    ...(p.slow && { slow: p.slow }), ...(p.every && (mine || (!!g && rank(memberOf(x, g.id)) >= 1)) && { every: p.every }), ...((mine || (!!p.group && rank(memberOf(x, p.group)) >= 1)) && { canSlow: true }), ...(!p.veil && autoTag(x, g, p.author) && { tag: autoTag(x, g, p.author)! }),
    survey: !mine && !minor(x,me!) && bucket(x.me + ':' + p.id) < 3 && x.db.views.get(p.id + ':' + x.me)?.worth === undefined,
    question: !!p.question, short: !!p.short, reposts: reposts.length + x.db.posts.count('quote', p.id), reposted: reposts.some((r) => r.author === x.me), counts: hide ? {} : counts, likes: hide ? null : reacts.length, friendsWho: pals.slice(0, 4).map((r) => person(x, r.user)), ...(pals.length > 0 && { friendsLiked: pals.length }), ...(talkers && { talkers }), ...(signals && { signals }), ...(known && { known }), saved: x.db.saves.has(`${x.me}:${p.id}`), commentCount: x.db.comments.count('post', p.id), top: t.best().slice(0, 2).map((c) => commentView(x, p, c, new Map())), canComment: canComment(x, p), ai: !!p.ai,
    sensitive: !!p.sensitive && (!me?.settings.sensivel || minor(x,me)) && !mine, pinned: !!p.pinned || (me?.pinned.includes(p.id) ?? false) || (x.db.users.get(p.author)?.pinned.includes(p.id) ?? false), views: mine ? p.views : 0, why: o.why ?? [], ...(o.part && { part: o.part }), ...(o.same && { same: o.same }), ...(turned(x, p) && { turned: true }), ...(tender(p.text) && { tender: true }), ...(debut(x, p) && { debut: true }), canModerate: isStaff(x) || (!!p.group && rank(memberOf(x, p.group)) >= 1), coAsked: p.coAsked.includes(x.me), tagAsked: !!p.tagAsked?.includes(x.me), answered: !!p.answer && x.db.comments.has(p.answer), seen: !mine && x.db.views.has(`${p.id}:${x.me}`),
    ...(p.warn && { warn: p.warn }), ...(mine && p.but?.length && { but: p.but.map((k) => person(x, k)) }), ...(mine && p.tagged.length && { tagged: p.tagged.filter(k=>canSeePostTag(x,p,k)).map((k) => person(x, k)) }), ...(x.db.saves.get(`${x.me}:${p.id}`)?.note && { savedNote: x.db.saves.get(`${x.me}:${p.id}`)!.note }), ...(x.db.saves.get(`${x.me}:${p.id}`)?.remind && { remind: x.db.saves.get(`${x.me}:${p.id}`)!.remind }),
    ...(g && { group: { id: g.id, name: g.name } }), ...(p.challenge && x.db.challenges.has(p.challenge) && { challenge: { id: p.challenge, title: x.db.challenges.get(p.challenge)!.title, ...(p.step !== undefined && x.db.challenges.get(p.challenge)!.steps?.[p.step] && { step: x.db.challenges.get(p.challenge)!.steps![p.step]! }) } }), ...(p.poll && { poll: pollView(x, p.id, p.poll, ownerOf(p)) }), ...(p.link && { link: p.link }), ...(ev && seesEvent(x, ev) && { event: eventView(x, ev) }), ...(p.daily && { daily: p.daily }), ...(p.asked && { asked: p.asked }), ...(mine && p.pendingPlace && allowsPostPlace(x,p) && {pendingPlace:safePostPlace(p.pendingPlace)}), ...(visiblePostPlace(x,p) && { place: visiblePostPlace(x,p) }), ...(p.words && { words: p.words }), ...(p.music && { music: p.music }), ...(quote !== undefined && { quote }), ...(repostOf !== undefined && { repostOf }),
    ...(x.db.reactions.has(`${p.id}:${x.me}`) && { mine: x.db.reactions.get(`${p.id}:${x.me}`)!.kind }), ...(note && { note }), ...(p.lang && { lang: p.lang }), ...(p.reason && mine && { reason: p.reason }),
    canDuet: canReuse(x, p), ...(parts > 0 && { chain: { id: chain, n: p.chain?.n ?? 0, total: parts + 1 } }), ...(duet !== undefined && { duet }), ...(p.short && { sound: soundView(x, p) }),
  };
}

// ---------- o que aparece no Início ----------
export { topicsOf };
const learn = (x: Ctx, p: T.PostRow, w: number) => {
  if (isMine(x, p) || minor(x,x.db.users.get(x.me)!)) return; const s = decay(x.db.signals.get(x.me),x.now) ?? { id: x.me, authors: {}, topics: {}, at: x.now };
  const add = (m: Record<string, number>, k: string) => ({ ...m, [k]: Math.max(-5, Math.min(20, (m[k] ?? 0) + w)) }); let topics = s.topics; for (const k of topicsOf(p.text)) topics = add(topics, k);
  x.db.signals.put({ id: x.me, authors: p.veil ? s.authors : add(s.authors, p.author), topics, at: x.now });
};
/** Com quem falo mais, nos últimos quinze dias. Só conta quantas mensagens houve dos dois lados, nunca o que dizem. */
const talks = new WeakMap<Ctx, Map<string, number>>();
function talkers(x: Ctx) {
  const had = talks.get(x); if (had) return had; const out = new Map<string, number>(), since = x.now - 15 * DAY; talks.set(x, out);
  for (const s of x.db.chatMembers.by('user', x.me)) { const c = x.db.chats.get(s.chat); if (c?.kind !== 'privada') continue; const other = x.db.chatMembers.by('chat', s.chat).find((m) => m.user !== x.me)?.user; if (!other) continue; let a = 0, b = 0; for (const m of x.db.messages.by('chat', s.chat)) if (m.at > since) { if (m.from === x.me) a++; else b++; } if (Math.min(a, b) > 1) out.set(other, Math.min(a, b)); }
  return out;
}
/** De onde vem cada razão, para se poder mexer nela. */
export type Ref = { person?: string; topic?: string; group?: string };
/** Quanto pesa cada coisa no Início, em cem. Quem pode ver e quem está bloqueado decide-se antes, em `listed`: nunca entra nesta conta. */
export const WEIGHTS = { pessoa: 30, assunto: 25, tempo: 20, conversa: 15, descoberta: 10 } as const;
/** Quantas publicações de cada pessoa vi nos últimos dois dias, para dar vez às outras. */
const recent = new WeakMap<Ctx, Map<string, number>>();
function seenOf(x: Ctx, before: number) { const had = recent.get(x); if (had) return had; const out = new Map<string, number>(); recent.set(x, out); for (const v of x.db.views.by('user', x.me)) if (v.at < before && (v.last ?? v.at) > before - 2 * DAY) { const a = x.db.posts.get(v.post)?.author; if (a && a !== ANON) out.set(a, (out.get(a) ?? 0) + 1); } return out; }
/** Assuntos de que já vi muito hoje: descansam até amanhã. */
const tired = new WeakMap<Ctx, Map<string, number>>();
function tiredOf(x: Ctx, before: number) { const had = tired.get(x); if (had) return had; const out = new Map<string, number>(); tired.set(x, out); for (const v of x.db.views.by('user', x.me)) if (v.at < before && (v.last ?? v.at) > before - DAY) { const p = x.db.posts.get(v.post); if (p?.text) for (const t of topicsOf(p.text)) out.set(t, (out.get(t) ?? 0) + 1); } return out; }
export const TIRED = 5;
/** Quem passo sempre à frente: oito vezes ou mais em duas semanas, sem parar nem reagir uma única. */
const skips = new WeakMap<Ctx, Set<string>>();
function skipped(x: Ctx, before: number) {
  const had = skips.get(x); if (had) return had; const n = new Map<string, number>(), kept = new Set<string>();
  for (const v of x.db.views.by('user', x.me)) if (v.at < before && v.at > before - 14 * DAY) { const a = x.db.posts.get(v.post)?.author; if (!a || a === ANON) continue; if (v.ms < 1500 && !x.db.reactions.has(`${v.post}:${x.me}`)) n.set(a, (n.get(a) ?? 0) + 1); else kept.add(a); }
  const out = new Set([...n].filter(([a, k]) => k >= 8 && !kept.has(a)).map(([a]) => a)); skips.set(x, out); return out;
}
/** Cada razão diz-se em português e entra numa das cinco parcelas. Não há mais nada escondido. */
export function rate(x: Ctx, p: T.PostRow, seen = x.db.views.has(`${p.id}:${x.me}`), /** Quando se abriu a lista: ler não muda a ordem do que falta ler. */ now = x.now): { score: number; why: string[]; refs: { text: string; ref: Ref }[] } {
  const why: [number, string, Ref?][] = [], me = x.db.users.get(x.me)!, s = x.db.signals.get(x.me), hours = Math.max(0, (now - p.at) / HOUR), a = x.db.users.get(p.author);
  if (minor(x, me)) return {score: p.at / DAY, why: ['Por ordem de publicação'], refs: []};
  const old = control(x), pref = me.settings.prioridade, factor = !s?.at || old ? 1 : 2 ** (-Math.max(0, now - s.at) / (60 * DAY));
  if (has(x, 'favorito', x.me, p.author)) why.push([9, `${a?.name} está nos teus favoritos`, { person: p.author }]); const pal = friends(x, x.me, p.author); if (pal) why.push([6, `És amigo de ${a?.name}`, { person: p.author }]); else if (has(x, 'segue', x.me, p.author)) why.push([5, `Segues ${a?.name}`, { person: p.author }]);
  if (pal && a && showsBirthday(x, a) && a.birth.slice(5, 10) === day(now).slice(5, 10)) why.push([6, `${a.name} faz anos hoje`, { person: p.author }]);
  // Não é castigo: é o que os próprios dedos já disseram. Quem está nos favoritos ou nos próximos fica de fora disto.
  if (skipped(x, now).has(p.author) && !has(x, 'favorito', x.me, p.author) && !has(x, 'proximo', x.me, p.author)) why.push([-5, `Tens passado à frente do que ${a?.name} publica`, { person: p.author }]);
  const chat = talkers(x).get(p.author) ?? 0; if (chat) why.push([Math.min(5, 1.5 + chat / 8), `Falas muito com ${a?.name}`, { person: p.author }]);
  const aff = (s?.authors[p.author] ?? 0) * factor; if (aff > 1) why.push([Math.min(6, aff / 2), `Costumas reagir ao que ${a?.name} publica`, { person: p.author }]);
  if (p.group && memberOf(x, p.group)) why.push([4, `Fazes parte de ${x.db.groups.get(p.group)?.name}`, { group: p.group }]);
  const about = why.length; for (const t of p.text && me.tags ? hashtags(p.text) : []) if (me.tags!.includes(t)) why.push([5, `Segues #${t}`, { topic: t }]);
  for (const t of topicsOf(p.text)) { const v = (me.settings.temas[t] ?? 0) * 4 + Math.min(4, (s?.topics[t] ?? 0) * factor / 3) * (/* Só cansa o que foi aprendido. O que a pessoa pediu para ver fica como ela pediu. */ (tiredOf(x, now).get(t) ?? 0) >= TIRED ? 0.5 : 1); if (v > 0.5) why.push([v, me.settings.temas[t] ? `Pediste para ver mais sobre ${t}` : `Interessas-te por ${t}`, { topic: t }]); else if (v < 0) why.push([v, '']); }
  const reacts = x.db.reactions.by('target', p.id), heard = x.db.comments.by('post', p.id);
  const crowd = (l: { by: string }[]) => new Set(l.map((k) => k.by).filter((k) => k !== p.author)).size,
    // Contam pessoas, e nunca quem publicou: comentar-se a si próprio não faz uma publicação popular.
    buzz = crowd(reacts.map((r) => ({ by: r.user }))) + crowd(heard.map((r) => ({ by: r.author }))) * (old ? 2 : 3) + crowd(x.db.posts.by('repost', p.id).map((r) => ({ by: r.author }))) * (old ? 3 : 2), circle = reacts.filter((r) => friends(x, x.me, r.user)).length;
  const talk = why.length;
  const local = a && me.city && a.city && shows(x,a,'cidade') && fold(a.city) === fold(me.city);
  if (!old) {
    if (pal && !seen && p.views < 5 && hours < 48) why.push([4, 'De um amigo que ainda teve poucos leitores']);
    if (bridge(x,p.id,p.author)) why.push([3, 'Agradou em círculos diferentes']);
    if (heard.some(c => c.author === p.author && c.parent && x.db.comments.get(c.parent)?.author !== p.author && !c.hidden)) why.push([4, 'Quem publicou respondeu']);
    if (local) why.push([2, 'Da tua terra']);
  }
  if (circle) why.push([Math.min(5, circle * 1.5), circle === 1 ? 'Um amigo teu reagiu' : `${circle} amigos teus reagiram`]);
  const said = [...new Set(heard.filter((c) => c.author !== p.author && c.author !== x.me && showComment(x, p, c) && friends(x, x.me, c.author)).map((c) => c.author))]; if (said.length) why.push([Math.min(5, 1 + said.length * 1.5), said.length === 1 ? `${x.db.users.get(said[0])?.name} comentou` : `${said.length} amigos teus comentaram`]);
  if (pal && (p.question || p.text.trim().endsWith('?')) && !heard.length && hours > 1 && hours < 48) why.push([4, `${a?.name} fez uma pergunta e ainda ninguém respondeu`, { person: p.author }]); 
  // Quem acabou de chegar precisa de uma primeira resposta: a primeira publicação sem conversa sobe para quem a pode ler.
  if (a && !a.demo && p.author !== x.me && a.at > now - 14 * DAY && hours < 72 && !crowd(heard.map((r) => ({ by: r.author }))) && (pal || !minor(x, a)) && !x.db.posts.by('author', a.id).some((k) => k.status === 'publicado' && k.at < p.at)) why.push([7, `${a.name} chegou há pouco e ainda ninguém respondeu`, { person: p.author }]);
  if (buzz > (old ? 5 : 1)) why.push([Math.min(4, Math.log2(buzz) / 1.6), 'Está a gerar conversa']); const end = why.length; if (hours < 3) why.push([3, 'É recente']);
  const sum = (from: number, to: number) => why.slice(from, to).reduce((t, [n]) => t + n, 0), part = (n: number, full: number) => Math.max(-1, Math.min(1, n / full));
  const score = friction(x,p,now) * ((pref === 'terra' && local ? 30 : 0) + (pref === 'amigos' && pal ? 25 : 0) + (pref === 'assuntos' ? 25 : 0) * part(sum(about,talk),8) + WEIGHTS.pessoa * part(sum(0, about) + Math.min(0, aff), 18) + WEIGHTS.assunto * part(sum(about, talk), 8) + WEIGHTS.tempo / (1 + hours / 12) + WEIGHTS.conversa * part(sum(talk, end), 10) + WEIGHTS.descoberta / (1 + (seenOf(x, now).get(p.author) ?? 0))) / 10 * (seen ? 0.35 : 1);
  const best = why.filter(([n, w]) => w && n > 0).sort((m, n) => n[0] - m[0]), less = why.filter(([n, w]) => w && n < 0); return { score, why: best.slice(0, 3).map(([, w]) => w), refs: [...best.slice(0, 6 - less.length), ...less].map(([, text, ref]) => ({ text, ref: ref ?? {} })) };
}
/** A ligação partilhada sem quase nada por cima: se várias pessoas a puserem, basta vê-la uma vez. Quem acrescentou palavras suas aparece sempre. */
export const bare = (p: T.PostRow) => (p.link && !p.repost && !p.media.length && p.text.replace(/https?:\/\/\S+/g, '').trim().length <= 40 ? `lig|${sameUrl(p.link.url)}` : undefined);
/** O endereço sem o que só serve para seguir quem o partilhou. */
function sameUrl(url: string) { try { const u = new URL(url); for (const k of [...u.searchParams.keys()]) if (/^(utm_.*|fbclid|gclid|igshid?|si|ref|ref_src|mc_[ce]id)$/.test(k)) u.searchParams.delete(k); return `${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/$/, '')}${u.search}`; } catch { return url; } }
/** Junta variedade: a mesma pessoa espera duas publicações pela vez, a mesma comunidade uma, e nunca há três vídeos ou fotografias a seguir. */
export function mix<R extends { p: T.PostRow }>(rated: R[], by: (p: T.PostRow) => string = (p) => p.author, max = 400): R[] {
  const out: R[] = [], wait = [...rated], shown = new Set<string>(), look = (p: T.PostRow): string => p.short ? 'video' : p.media[0]?.kind ?? (p.poll ? 'sondagem' : 'texto');
  while (wait.length && out.length < max) {
    const [a, b] = [out.at(-1)?.p, out.at(-2)?.p], head = wait.slice(0, 14), fits = (p: T.PostRow, strict: boolean) => by(p) !== (a && by(a)) && (!strict || (by(p) !== (b && by(b)) && !(p.group && p.group === a?.group) && !(a && b && look(p) !== 'texto' && look(p) === look(a) && look(a) === look(b))));
    let k = head.findIndex((w) => fits(w.p, true)); if (k < 0) k = head.findIndex((w) => fits(w.p, false)); const [next] = wait.splice(Math.max(0, k), 1), key = next!.p.repost ?? next!.p.id;
    // Uma republicação do que já apareceu, ou o mesmo texto da mesma pessoa, não volta a aparecer.
    const said = next!.p.text.length > 25 ? `${next!.p.author}|${fold(next!.p.text)}` : key, tie = bare(next!.p) ?? key; if (!shown.has(key) && !shown.has(said) && !shown.has(tie)) { shown.add(key).add(said).add(tie); out.push(next!); }
  }
  return out;
}
const soundOf = (p: T.PostRow) => p.sound ?? p.music ?? p.id;
/** Vídeos com variedade: nem a mesma pessoa, nem o mesmo som, nem o mesmo assunto a seguir. O som que já cansa e os meus ficam para o fim. */
function vary<R extends { id: string; p: T.PostRow }>(x: Ctx, rows: R[], since: number, first?: string): R[] {
  const left = new Map<string, number>(), kept = new Set<string>(); for (const v of x.db.views.by('user', x.me)) if (v.at < since && v.at > since - 7 * DAY) { const p = x.db.posts.get(v.post); if (!p?.short) continue; if (v.ms < 1500 && !x.db.reactions.has(`${v.post}:${x.me}`)) left.set(soundOf(p), (left.get(soundOf(p)) ?? 0) + 1); else kept.add(soundOf(p)); }
  const last = (r: R) => r.id !== first && (r.p.author === x.me ? 2 : (left.get(soundOf(r.p)) ?? 0) >= 3 && !kept.has(soundOf(r.p)) ? 1 : 0), out: R[] = [];
  for (const part of [0, 1, 2]) { const wait = rows.filter((r) => Number(last(r)) === part); while (wait.length) { const a = out.at(-1)?.p, about = a ? topicsOf(a.text) : [], k = a ? wait.slice(0, 8).findIndex(({ p }) => p.author !== a.author && soundOf(p) !== soundOf(a) && !topicsOf(p.text).some((t) => about.includes(t))) : 0; out.push(...wait.splice(Math.max(0, k), 1)); } }
  return out;
}
/** Uma recordação é para saber bem: fica de fora o luto, e quem já não é da nossa vida. */
export const fond = (x: Ctx, p: T.PostRow) => !sore(p.text) && [p.author, ...p.co, ...p.tagged].every((u) => u === x.me || friends(x, x.me, u));
/** A coleção onde isto fica bem: três ou mais guardados da mesma pessoa ou do mesmo assunto, e pelo menos metade do que lá está. */
function boxFor(x: Ctx, p: T.PostRow) {
  const about = topicsOf(p.text), all = x.db.saves.by('user', x.me); let best: { id: string; name: string; n: number } | undefined;
  for (const b of x.db.boxes.by('user', x.me)) { if (b.user !== x.me) continue; const has = all.filter((s) => s.box === b.id && s.post !== p.id).map((s) => x.db.posts.get(s.post)).filter((k): k is T.PostRow => !!k), n = has.filter((k) => k.author === p.author || topicsOf(k.text).some((t) => about.includes(t))).length; if (n >= 3 && n * 2 >= has.length && n > (best?.n ?? 0)) best = { id: b.id, name: b.name, n }; }
  return best && { id: best.id, name: best.name };
}
/** Quantas publicações de cada parte se mostram de seguida, antes de passar à próxima. O que sobra volta na ronda seguinte. */
const TURN = [['gente', 5], ['grupos', 3], ['novos', 3]] as const, OLD = 10 * DAY;
/** «Para ti» arrumado por partes, para se perceber de quem é o que se lê e onde acabam as novidades. */
function byPart(x: Ctx, all: T.PostRow[], near: (p: T.PostRow) => boolean, since: number) {
  const today = askOf(x.now).day, calm = (x.db.users.get(x.me)?.settings.semSugestoes ?? 0) > x.now, links = new Map<string, Set<string>>(), parts: Record<T.Part, { p: T.PostRow; id: string; score: number; why: string[]; part: T.Part; same?: number }[]> = { gente: [], grupos: [], novos: [], antes: [] };
  for (const p of all) {
    const known = near(p); if (!known && (calm || p.repost || p.audience !== 'publico' || p.group)) continue;
    // A quem não os conhece não se sugere um encontro que já passou nem a dor de ninguém.
    const e = p.event ? x.db.events.get(p.event) : undefined, late = !!e && (!!e.cancelled || endOf(e) < x.now); if (!known && (late || tender(p.text))) continue;
    const tie = bare(p); if (tie) links.set(tie, (links.get(tie) ?? new Set()).add(p.author));
    // As respostas de hoje vivem no cartão da pergunta e os vídeos curtos têm a sua fila.
    if (p.daily?.day === today || (p.repost ? x.db.posts.get(p.repost) : p)?.short) continue;
    // Conta como nova até se voltar a abrir o feed: o que se vai vendo não muda de sítio a meio.
    const view = x.db.views.get(`${p.repost ?? p.id}:${x.me}`), seen = !!view && view.at < since, part: T.Part = seen || (late && p.author !== x.me) || x.now - p.at > (p.author === x.me ? DAY : OLD) ? 'antes' : p.group && memberOf(x, p.group) ? 'grupos' : known ? 'gente' : 'novos', { score, why } = rate(x, p, seen, since);
    parts[part].push({ p, id: p.id, score, why, part });
  }
  const by = (p: T.PostRow) => (p.repost && x.db.posts.get(p.repost)?.author) || p.author, line = (k: T.Part) => mix(parts[k].sort((a, b) => b.score - a.score), by, 200), wait = { gente: line('gente'), grupos: line('grupos'), novos: line('novos') }, out: typeof parts.gente = [];
  const me = x.db.users.get(x.me)!;
  if (minor(x,me)) return [...parts.gente,...parts.grupos,...parts.antes].filter(r=>near(r.p)).sort((a,b)=>b.p.at-a.p.at);
  if (!control(x) && wait.novos.length > 3) {
    const learned = x.db.signals.get(x.me)?.topics;
    const surprise = wait.novos.findIndex((r,i) => i >= 3 && topicsOf(r.p.text).some(t => !learned?.[t] && !me.settings.temas[t] && !me.tags?.includes(t)) && friction(x,r.p,since) === 1);
    if (surprise >= 0) wait.novos.splice(2,0,...wait.novos.splice(surprise,1));
  }
  while (wait.gente.length + wait.grupos.length + wait.novos.length) for (const [k, n] of TURN) out.push(...wait[k].splice(0, n));
  const shown = new Set<string>(); return [...out, ...line('antes')].filter((r) => { const k = r.p.repost ?? r.p.id, tie = bare(r.p) ?? k, more = (links.get(tie)?.size ?? 1) - 1; if (more) r.same = more; return !shown.has(k) && !shown.has(tie) && shown.add(k).add(tie); });
}
/** O que dois amigos têm em comum. Do outro só entram reações e publicações que eu também posso ver. */
function pairTaste(x: Ctx, who: string) {
  const other = need(x.db.users.get(who)), first = other.name.split(' ')[0]!, like = (u: string) => { const authors = new Map<string, number>(), topics = new Map<string, number>(), add = (m: Map<string, number>, k: string, n: number) => m.set(k, (m.get(k) ?? 0) + n); for (const r of x.db.reactions.by('user', u)) { const p = x.db.posts.get(r.target); if (!p || !seesPost(x, p)) continue; add(authors, p.author, 1); for (const t of topicsOf(`${p.text} ${p.words?.lines.join(' ') ?? ''}`)) add(topics, t, 1); } for (const p of x.db.posts.by('author', u)) if (seesPost(x, p)) for (const t of topicsOf(`${p.text} ${p.words?.lines.join(' ') ?? ''}`)) add(topics, t, 1); return { authors, topics }; };
  const a = like(x.me), b = like(who), common = () => [...a.topics].map(([t, n]) => [t, Math.min(n, b.topics.get(t) ?? 0)] as const).filter(([, n]) => n > 0).sort((m, n) => n[1] - m[1]).slice(0, 4).map(([t]) => t);
  const score = (p: T.PostRow, mine: { score: number; why: string[] }) => {
    const why: [number, string][] = [], r = x.db.reactions, me = r.has(`${p.id}:${x.me}`), them = r.has(`${p.id}:${who}`), hours = Math.max(0, (x.now - p.at) / HOUR); if (me && them) why.push([6, 'Os dois gostaram']); else if (them) why.push([5, `${first} gostou disto`]); else if (me) why.push([3, `Podes mostrar a ${first}`]);
    if (p.author === who) why.push([4, `É de ${first}`]); if (friends(x, x.me, p.author) && friends(x, who, p.author)) why.push([4, 'É de um amigo dos dois']); const fan = Math.min(a.authors.get(p.author) ?? 0, b.authors.get(p.author) ?? 0); if (fan) why.push([3 + Math.min(3, fan), `Os dois gostam do que ${x.db.users.get(p.author)?.name.split(' ')[0]} publica`]);
    for (const t of topicsOf(`${p.text} ${p.words?.lines.join(' ') ?? ''}`)) { const n = Math.min(a.topics.get(t) ?? 0, b.topics.get(t) ?? 0); if (n) why.push([2 + Math.min(4, n), `Interessa aos dois: ${t}`]); }
    return { score: (why.reduce((t, [n]) => t + n, 0) + Math.sqrt(Math.max(0, mine.score))) / Math.pow(hours + 24, 0.25) * (x.db.views.has(`${p.id}:${x.me}`) ? 0.6 : 1), why: why.sort((m, n) => n[0] - m[0]).slice(0, 2).map(([, w]) => w) };
  };
  return Object.assign(score, { common });
}
/** Numa comunidade com regras, quem ainda lá não publicou lê-as primeiro. Quem modera já as conhece. */
export const mustAgree = (x: Ctx, g: T.GroupRow, m = memberOf(x, g.id)) => !!m && g.rules.length > 0 && !g.circle && !m.agreed && rank(m) < 1 && !x.db.posts.by('author', x.me).some((p) => p.group === g.id && ['publicado','arquivado'].includes(p.status));
export const listed = (x: Ctx, p: T.PostRow) => p.status === 'publicado' && p.at <= x.now && recommendable(x,p) && seesPost(x, p) && !has(x, 'silencia', x.me, p.author) && !x.db.hides.has(`${x.me}:${p.id}`) && !tooSoon(x, p) && !filtered(x, p.text) && !(p.repost && (!x.db.posts.has(p.repost) || !seesPost(x, x.db.posts.get(p.repost)!)));
/** O que saiu sem nome só chega a quem é da comunidade: `listed` recusa-o em tudo o resto (explorar, pesquisa, sugestões). */
const unsigned = (x: Ctx, p: T.PostRow) => !!p.veil && !!p.group && !!memberOf(x, p.group) && p.status === 'publicado' && p.at <= x.now && seesPost(x, p) && !x.db.hides.has(`${x.me}:${p.id}`) && !tooSoon(x, p) && !filtered(x, p.text);
/** A pergunta de hoje: o que os outros disseram só se abre a quem também já respondeu. Amanhã fica à vista de todos. */
export const answered = (x: Ctx, d: string) => x.db.posts.by('author', x.me).some((p) => p.author === x.me && p.status === 'publicado' && p.daily?.day === d);
export const cut = <R extends { id: string }>(rows: R[], after: string | undefined, n = PAGE) => { const from = after ? rows.findIndex((r) => r.id === after) + 1 : 0, page = rows.slice(from, from + n); return { page, next: rows.length > from + n ? page.at(-1)!.id : undefined }; };
const newest = (a: T.PostRow, b: T.PostRow) => b.at - a.at || (a.id < b.id ? 1 : -1);

/** A mesma publicação feita em várias comunidades aparece uma vez: na primeira onde estou, ou na mais antiga. */
const onlyOnce = (x: Ctx) => { const pick = new Map<string, string>(); return (p: T.PostRow) => { const root = p.mirror ?? p.id, all = x.db.posts.by('mirror', root); if (!all.length) return true; let id = pick.get(root); if (!id) { const rows = [x.db.posts.get(root), ...all].filter((k): k is T.PostRow => !!k && (listed(x, k))).sort((a, b) => Number(!!memberOf(x, b.group ?? '')) - Number(!!memberOf(x, a.group ?? '')) || (a.id < b.id ? -1 : 1)); id = rows[0]?.id ?? p.id; pick.set(root, id); } return id === p.id; }; };
/** A quem se esconde: amigos e quem me segue. */
const hidden = (x: Ctx, ids: string[]) => [...new Set(ids)].filter((k) => k !== x.me && x.db.users.has(k));
const askTag = (x: Ctx, who: string) => {const u=x.db.users.get(who);return !!u&&(!(age(u.birth,x.now)>=18)||u.settings.marcas==='pedir');};
/** Uma animação de palavras: até quatro linhas curtas. */
export { gifIn };
const POST = {
  text: text(5000), audience: one(...AUDIENCES), media: list(mediaIn, 10), group: opt(id), poll: opt(obj({ options: list(text(60, 1), 6, 2), hours: opt(int(1, 720)), multi: opt(bool), open: opt(bool), grow: opt(bool) })), event: opt(id), question: opt(bool), daily: opt(bool), /** A pergunta de um amigo ou da comunidade. */ ask: opt(id), place: opt(text(80)),
  words: opt(obj({ lines: list(text(80, 1), 12, 1), tone: int(0, 5), style: one(...WORD_STYLES) })), music: opt(text(30)), short: opt(bool), challenge: opt(id), step: opt(int(0, 9)), tagged: opt(list(id, 20)), co: opt(list(id, 3)), quote: opt(id), comments: opt(one('todos', 'amigos', 'ninguem', 'mencionados')), hideCounts: opt(bool), ai: opt(bool), sensitive: opt(bool), warn: opt(text(60)), but: opt(list(id, 100)), at: opt(int(0, 9e15)), draft: opt(bool), link: opt(url), lang: opt(text(5)), from: opt(id),
  /** Fio: as partes seguintes, ou a publicação minha que esta continua. */ more: opt(list(obj({ text: text(5000), media: list(mediaIn, 10) }), 14)), after: opt(id), /** Conta como acabou a história de `after`. */ fim: opt(bool), duet: opt(id), sound: opt(id),
  /** Sem nome, só em comunidades que o deixem. Com `alias`, assina com um nome inventado. */ nameless: opt(bool), alias: opt(text(24)),
  /** Volta a sair de tanto em tanto tempo. Só a equipa de uma comunidade. */ every: opt(one(...RECUR)), /** Outras comunidades onde sai ao mesmo tempo. */ also: opt(list(id, 9)),
};
export type NewPost = Infer<typeof POST>;
/** Uma comunidade onde cada um pode publicar sem nome. Nas páginas só fala a equipa e num círculo toda a gente se conhece. */
export const takesNameless = (g: T.GroupRow | undefined) => !!g?.nameless && !g.circle && !pageOf(g);
const STAYS = 'O que se publica sem nome fica na comunidade: não dá para republicar nem citar.';
/** Um nome inventado não pode passar pelo de alguém, nem pelo da equipa. */
function safeAlias(x: Ctx, group: string, alias: string) {
  const a = fold(alias).replace(/[^a-z0-9]+/g, ' ').trim(); if (!a) throw new Fault('A alcunha precisa de letras ou números.');
  if (/(^| )(admin|administracao|administrador[a]?|moderador[a]?|moderacao|equipa|suporte|lusorae|oficial)( |$)/.test(a)) ban('Essa alcunha confunde-se com a da equipa. Escolhe outra.');
  if (x.db.users.by('handle', alias.replace(/^@/, '').toLowerCase()).length || x.db.members.by('group', `membro:${group}`).some((m) => fold(x.db.users.get(m.user)?.name ?? '').replace(/[^a-z0-9]+/g, ' ').trim() === a)) ban('Essa alcunha é o nome de alguém. Escolhe outra.');
}
/** A publicação espera pela equipa: ou a comunidade aprova tudo, ou caiu numa das regras automáticas. */
export function waits(x: Ctx, g: T.GroupRow, m: T.MemberRow | undefined, p: Pick<T.PostRow, 'text' | 'link'> & { media?: T.MediaUse[] }): boolean {
  if (rank(m) >= 1) return false; if (g.askPost || caught(x, g, x.me, 'publicacao', p).some((r) => r.then !== 'avisa')) return true; const a = g.auto; if (!a) return false;
  return (!!a.links && (!!p.link || links(p.text).length > 0)) || (!!a.fresh && (x.db.users.get(x.me)?.at ?? 0) > x.now - a.fresh * DAY)
    || (!!a.first && ![...x.db.posts.by('author', x.me), ...x.db.posts.by('veil', x.me)].some((k) => k.group === g.id && k.status === 'publicado'));
}

/** Avisa quem interessa quando a publicação fica mesmo visível. */
export function announce(x: Ctx, p: T.PostRow, quiet = false) {
  const href = `/p/${p.id}`, told = new Set([ownerOf(p)]), tell = (to: string, kind: T.NoticeKind, extra: { key?: string; name?: string } = {}) => { const v = x.db.users.get(to); if (!v || told.has(to) || !seesPost(as(x, to), p)) return; told.add(to); notify(x, to, kind, { href, key: p.id, from: p.veil ? ANON : p.author, text: p.text.slice(0, 120), ...extra }); };
  const parts = p.chain ? [p] : [p, ...chainOf(x, p.id)];
  for (const h of new Set(parts.flatMap((k) => mentions(k.text)))) { const u = x.db.users.by('handle', h)[0]; if (u && allows(as(x, p.author), u.id, u.settings.mencoes)) tell(u.id, 'mencao'); }
  for (const t of p.tagged) tell(t, 'marcado'); for (const c of p.coAsked) tell(c, 'coautor');
  if (p.group) { watchOver(x, p.group, ownerOf(p), { text: [...parts.map((k) => k.text), ...(p.poll?.options.map((o) => o.label) ?? [])].join('\n'), media: parts.flatMap((k) => k.media), link: p.link }, { post: p.id, veiled: !!p.veil }); }
  const q = p.quote ? x.db.posts.get(p.quote) : undefined; if (q) tell(q.author, 'citou');
  for (const [k, kind] of [[p.duet, 'dueto'], [p.sound, 'somUsado']] as const) { const o = k ? x.db.posts.get(k) : undefined; if (o) tell(o.author, kind); }
  if (quiet) { changed(x, [ownerOf(p)], 'posts', 'people'); return; }
  // Quem pediu para saber de tudo nesta comunidade. Vários avisos seguidos juntam-se num só.
  const club = p.group ? x.db.groups.get(p.group) : undefined; if (club) for (const m of x.db.marks.by('target', `tudoGrupo:${club.id}`)) if (memberOf(x, club.id, m.user) && !x.db.marks.has(`${m.user}:calaGrupo:${club.id}`)) tell(m.user, 'grupoPublicou', { key: club.id, name: club.name });
  // Sem nome: quem é da comunidade sabe que há novidades, e mais ninguém. O sino de quem segue a pessoa não toca, porque a denunciava.
  if (p.veil) {
    const to = x.db.members.by('group', `membro:${p.group}`).map((m) => m.user).filter((u) => u !== p.veil && active(x, x.db.users.get(u)) && seesPost(as(x, u), p)), { id: who, name, tone } = byline(x, p);
    x.env.emit(to, { t: 'novo', post: p.id, who: { id: who, name, tone } }); changed(x, [p.veil], 'posts'); return;
  }
  for (const e of x.db.edges.by('to', `aviso:${p.author}`)) if (!p.group || !x.db.marks.has(`${e.from}:calaGrupo:${p.group}`)) tell(e.from, 'publicou');
  const crowd = p.group ? x.db.members.by('group', `membro:${p.group}`).map((m) => m.user) : [...friendIds(x, p.author), ...x.db.edges.by('to', `segue:${p.author}`).map((e) => e.from)];
  const author=need(x.db.users.get(p.author));
  // A group post may be visible to strangers, but its author's protected avatar
  // is a separate permission. Batch recipients by the actual face projection.
  const audiences=new Map<string|undefined,{to:string[];who:T.Face}>();
  for(const id of new Set(crowd)){
    const viewer=x.db.users.get(id),y=as(x,id);
    if(id===p.author||!active(x,viewer)||viewer.memorial||!seesPost(y,p))continue;
    const who=face(y,author),key=who.photo,batch=audiences.get(key);
    if(batch)batch.to.push(id);else audiences.set(key,{to:[id],who});
  }
  for(const {to,who} of audiences.values())x.env.emit(to,{t:'novo',post:p.id,who});
  changed(x,[p.author,...p.co],'posts','people');
}

function measure(x:Ctx, field:'views'|'yes'|'no') {
  if (!FEED_STUDY_ENABLED || x.now<launch || x.now>=launch+365*DAY || minor(x,x.db.users.get(x.me)!))return;
  const id=control(x)?'referencia':'nova';
  const base=x.db.feedStudy.get(id)??{id,views:0,yes:0,no:0,participants:0};
  const u=x.db.users.get(x.me)!;
  if (!u.studyCounted) x.db.users.patch(x.me,{studyCounted:true});
  x.db.feedStudy.put({...base,participants:base.participants+Number(!u.studyCounted),[field]:base[field]+1});
}
export interface Sent { id: string; status: T.PostRow['status']; closer?: boolean; /** O que aconteceu em cada uma das outras comunidades. */ also?: { group: string; id?: string; status?: string; why?: string }[] }
export const posts = {
  answerWorth: write('posts',obj({id,yes:bool}),(x,i)=>{
    const p = postRow(x,i.id), k = p.id + ':' + x.me, v = x.db.views.get(k);
    if (isMine(x, p) || bucket(x.me + ':' + p.id) >= 3 || v?.worth !== undefined || minor(x,x.db.users.get(x.me)!)) return;
    if (!v) {x.db.posts.patch(p.id,{views:p.views+1});measure(x,'views');}
    measure(x,i.yes?'yes':'no');
    x.db.views.put({...(v ?? {id:k,user:x.me,post:p.id,at:x.now,ms:0}),worth:i.yes});
    learn(x,p,i.yes ? 4 : -4);
    changed(x,[x.me],'posts');
  }),
  revealPlace: write('posts',obj({id}),(x,i)=>{
    const p = postRow(x,i.id);
    if (p.author !== x.me || !p.pendingPlace || !allowsPostPlace(x,p)) return ban('Não há um local autorizado por confirmar.');
    x.db.posts.patch(p.id,{place:approximatePlace(p.pendingPlace),pendingPlace:undefined});
    changed(x,[x.me],'posts');
  }),
  similarQuestions: read('posts',obj({q:text(5000,5)}),(x,i)=>{
    const keys = (v:string) => new Set(fold(v).match(/[a-z0-9]{4,}/g));
    const q = keys(i.q);
    if (q.size < 2) return [];
    return x.db.posts.all().filter(p => p.question && listed(x,p)).map(p=>{
      const terms = keys(p.text);
      return {id:p.id,text:clip(p.text),n:[...q].filter(k=>terms.has(k)).length/Math.max(terms.size,q.size)};
    }).filter(r=>r.n>=0.5).sort((a,b)=>b.n-a.n).slice(0,3);
  }),
  requestPeerReview: write('posts',obj({id}),(x,i)=>{
    const p=postRow(x,i.id), gid=need(p.group);
    if(p.status!=='pendente'||rank(memberOf(x,gid))<1 || p.reviewBy) ban('Revisão indisponível.');
    const peers=x.db.members.by('group','membro:'+gid).filter(m=>m.user!==x.me && m.user!==ownerOf(p) && rank(m)>=1);
    if(!peers.length) ban('Faz falta outra pessoa a moderar.');
    x.db.posts.patch(p.id,{reviewBy:x.me});
    for(const m of peers) notify(x,m.user,'grupoPendente',{key:gid,href:'/grupos/'+gid+'/gestao',text:'Pedido de segunda opinião.'});
    changed(x,[x.me,...peers.map(m=>m.user)],'posts','groups');
  }),
  detachQuote: write('posts',obj({id}),(x,i)=>{
    const q = postRow(x,i.id), original = need(x.db.posts.get(q.quote));
    if (original.author !== x.me) ban('Só o autor pode retirar a citação.');
    x.db.posts.patch(q.id,{quote:undefined});
    changed(x,[x.me,q.author],'posts');
  }),
  getFeed: read('posts', obj({ scope: text(80, 1), after: opt(id), /** Só o que ainda não vi. */ fresh: opt(bool) }), (x, i) => {
    const began = Number(i.after?.split('~')[0]) || x.now, ask = askOf(x.now).day, shut = !answered(x, ask), pal = i.scope.startsWith('com:') ? i.scope.slice(4) : undefined, ver = (de: T.PostRow[], serve: (p: T.PostRow) => boolean = () => true) => de.filter((p) => serve(p) && p.author !== 'apagado' && !(shut && p.daily?.day === ask && p.author !== x.me) && (!i.fresh || (!isMine(x, p) && !((x.db.views.get(`${p.repost ?? p.id}:${x.me}`)?.at ?? Infinity) < began))) && !p.chain && (listed(x, p) || unsigned(x, p))).filter(onlyOnce(x)), me = need(x.db.users.get(x.me)), tagged = (p: T.PostRow) => !!me.tags?.length && p.audience === 'publico' && !p.group && etiquetas(p).some((t) => me.tags!.includes(t)), near = (p: T.PostRow) => p.author === x.me || friends(x, x.me, p.author) || has(x, 'segue', x.me, p.author) || (!!p.group && !!memberOf(x, p.group)), of = (l: string) => { const r = x.db.lists.get(l); return r?.user === x.me ? new Set(r.people) : new Set<string>(); };
    if (i.scope === 'paraTi') {
      // A hora a que se abriu vai na marca da página seguinte.
      const [from, last] = i.after?.split('~') ?? [], since = Number(from) || x.now, { page, next } = cut(byPart(x, ver(candidatas(x)), near, since), last), items = page.map((r) => postView(x, r.p, { why: r.why, part: r.part, ...(r.same && { same: r.same }) }));
      return { items, ...(next && { next: `${since}~${next}` }) };
    }
    // O feed a dois: só o que ambos já podiam ver, com o gosto dos dois. Do amigo usa-se apenas o que ele mostrou à vista de todos.
    if (pal) {
      if (!friends(x, x.me, pal)) ban('O feed a dois é só entre amigos.'); const [from, last] = i.after?.split('~') ?? [], since = Number(from) || x.now, both = pairTaste(x, pal), y = as(x, pal);
      const rows = ver([...new Set([...candidatas(x), ...deles(x, [pal])])], (p) => p.at > since - 45 * DAY).filter((p) => !p.repost && !p.short && !p.veil && p.author !== x.me && p.at <= since && p.at > since - 45 * DAY && !tender(p.text) && seesPost(y, p) && !tooSoon(y, p) && !blocked(x, pal, p.author)).map((p) => { const r = rate(x, p, false, since); return { id: p.id, p, ...both(p, r) }; }).filter((r) => r.why.length > 0).sort((a, b) => b.score - a.score), { page, next } = cut(rows, last);
      return { items: page.map((r) => postView(x, r.p, { why: r.why })), ...(next && { next: `${since}~${next}` }) };
    }
    const town = i.scope.startsWith('perto:') ? fold(i.scope.slice(6)).trim() : undefined, spot = town ? townOf(town) : undefined, home = (c: string) => !!c && (foldCurto(c).trim() === town || (!!spot && townOf(c) === spot)), there = (p: T.PostRow) => !p.repost && !p.group && (home(visibleCity(x, p.author) ?? '') || fold(visiblePostPlace(x,p) ?? '').includes(town!));
    // Antes de ver se a pessoa pode mostrar a terra, vê-se se a terra é esta: poupa a pergunta em quase todas.
    const maybe = (p: T.PostRow) => home(x.db.users.get(p.author)?.city ?? '') || fold(`${p.place ?? ''} ${p.pendingPlace ?? ''}`).includes(town!);
    const lst = i.scope.startsWith('lista:') ? of(i.scope.slice(6)) : undefined;
    const fits = (p: T.PostRow) => town !== undefined ? !!town && maybe(p) && there(p) : lst ? lst.has(p.author) : i.scope === 'amigos' ? friends(x, x.me, p.author) || p.author === x.me : i.scope === 'grupos' ? !!p.group && !!memberOf(x, p.group) : i.scope === 'favoritos' ? has(x, 'favorito', x.me, p.author) : near(p) || tagged(p);
    // Cada lista vai buscar só as publicações de quem lhe diz respeito.
    const from = town !== undefined || (!lst && !['amigos', 'grupos', 'favoritos'].includes(i.scope) && me.tags?.length) ? x.db.posts.all() : lst ? [...deles(x, lst)] : i.scope === 'favoritos' ? [...deles(x, x.db.edges.by('from', `favorito:${x.me}`).map((e) => e.to))] : daMinhaGente(x);
    const rows = ver(from, fits).sort(newest), { page, next } = cut(rows, i.after);
    return { items: page.map((p) => postView(x, p)), ...(next && { next }) };
  }),
  getPosts: read('posts', obj({ author: opt(id), group: opt(id), challenge: opt(id), ask: opt(id), tag: opt(text(40)), box: opt(id), show: opt(one('tudo', 'multimedia', 'videos', 'marcado', 'guardadas', 'arquivo', 'rascunhos', 'agendadas', 'pendentes', 'ficheiros', 'memorias', 'pergunta', 'lembretes', 'fixadas', 'marcas')), after: opt(id), /** Procura nos guardados. */ q: opt(text(60)), /** Dias para trás, na pergunta do dia. */ back: opt(int(0, 365)), /** Guardados: pela data da publicação em vez da de guardar. Perfil: do mais antigo para o mais novo. */ order: opt(one('publicacao', 'antigas', 'populares')), kind: opt(one('texto', 'foto', 'video', 'audio', 'sondagem', 'ficheiro')), /** Na pergunta do dia: só dos meus amigos. */ close: opt(bool), /** O meu perfil, visto por outra pessoa. */ by: opt(id) }), (x, i) => {
    let rows: T.PostRow[]; const show = i.show ?? 'tudo', saved = () => x.db.saves.by('user', x.me).filter((s) => !i.box || s.box === i.box).sort((a, b) => b.at - a.at).map((s) => x.db.posts.get(s.post)).filter((p): p is T.PostRow => !!p && seesPost(x, p));
    if (i.box && show !== 'guardadas') { const b = need(x.db.boxes.get(i.box)); if (b.user !== x.me && !b.shared.includes(x.me)) ban('Esta coleção não é tua.'); rows = x.db.saves.by('user', b.user).filter((s) => s.box === b.id).sort((m, n) => n.at - m.at).map((s) => x.db.posts.get(s.post)).filter((p): p is T.PostRow => !!p && seesPost(x, p)); }
    else if (show === 'guardadas') rows = saved(); else if (show === 'lembretes') rows = x.db.saves.by('user', x.me).filter((k) => k.remind).sort((m, n) => m.remind! - n.remind!).map((k) => x.db.posts.get(k.post)).filter((p): p is T.PostRow => !!p && seesPost(x, p));
    else if (show === 'fixadas') { need(i.group); rows = x.db.posts.by('group', i.group!).filter((p) => p.pinned && p.status === 'publicado' && seesPost(x, p)).sort(newest); }
    else if (show === 'marcas') rows = x.db.posts.by('tagged', x.me).filter((p) => p.tagAsked?.includes(x.me) && p.status === 'publicado' && seesPost(x, p)).sort(newest);
    else if (show === 'pergunta') { const { day: d } = askOf(x.now - (i.back ?? 0) * DAY), close = (p: T.PostRow) => Number(friends(x, x.me, p.author)); const shut = d === askOf(x.now).day && !answered(x, d); rows = x.db.posts.all().filter((p) => p.daily?.day === d && listed(x, p) && (!shut || p.author === x.me)).sort((m, n) => close(n) - close(m) || newest(m, n)); }
    else if (show === 'memorias') { const d = new Date(x.now); rows = x.db.posts.by('author', x.me).filter((p) => { const k = new Date(p.at); return p.status === 'publicado' && k.getMonth() === d.getMonth() && k.getDate() === d.getDate() && k.getFullYear() < d.getFullYear(); }); }
    else if (show === 'arquivo' || show === 'rascunhos' || show === 'agendadas') { const st = { arquivo: 'arquivado', rascunhos: 'rascunho', agendadas: 'agendado' }[show]; rows = x.db.posts.by('author', x.me).filter((p) => p.author === x.me && p.status === st && !p.chain).sort(newest); }
    else if (show === 'pendentes') { if (rank(memberOf(x, need(i.group))) < 1) ban('Só quem modera a comunidade vê isto.'); rows = x.db.posts.by('group', i.group!).filter((p) => p.status === 'pendente' && loose(x, p)).sort(newest); }
    else {
      const from = i.author ? (show === 'marcado' ? x.db.posts.by('tagged', i.author).filter((p) => !p.tagAsked?.includes(i.author!)&&canSeePostTag(x,p,i.author!)) : x.db.posts.by('author', i.author)) : i.group ? x.db.posts.by('group', i.group) : x.db.posts.all(), tag = i.tag && fold(i.tag), pins = i.author ? x.db.users.get(i.author)?.pinned ?? [] : [], order = i.author && show === 'tudo' ? x.db.users.get(i.author)?.order : undefined, spot = new Map(order?.ids.map((k, n) => [k, n]));
      // A ordem escolhida vale para o que já lá estava; o que se publicou depois aparece antes dela.
      const place = (a: T.PostRow, b: T.PostRow) => { if (!order) return 0; const at = (p: T.PostRow) => (p.at > order.at && !spot.has(p.id) ? -1 : spot.get(p.id) ?? order.ids.length); return at(a) - at(b); };
      rows = from.filter((p) => p.status === 'publicado' && (!tag || etiquetas(p).includes(tag)) && (!i.challenge || p.challenge === i.challenge) && (!i.ask || p.asked?.id === i.ask) && p.at <= x.now && seesPost(x, p) && (!p.chain || !!tag || show !== 'tudo') && (show !== 'multimedia' || p.media.some((m) => m.kind === 'foto' || m.kind === 'video')) && (show !== 'videos' || !!p.short || p.media.some((m) => m.kind === 'video')) && (show !== 'ficheiros' || p.media.some((m) => m.kind === 'ficheiro'))).sort((a, b) => Number(i.author ? pins.includes(b.id) : !!i.group && !!b.pinned) - Number(i.author ? pins.includes(a.id) : !!i.group && !!a.pinned) || place(a, b) || newest(a, b));
    }
    if (i.by && i.author === x.me) { const o = eyes(x, i.by); rows = rows.filter((p) => seesPost(o, p)); }
    if (i.close) rows = rows.filter((p) => p.author === x.me || friends(x, x.me, p.author));
    if (i.kind) { const k = i.kind; rows = rows.filter((p) => (k === 'texto' ? !p.media.length && !p.poll && !p.words : k === 'sondagem' ? !!p.poll : k === 'video' ? !!p.short || p.media.some((m) => m.kind === 'video') : p.media.some((m) => m.kind === k))); }
    if (i.order === 'publicacao') rows = [...rows].sort(newest); else if (i.order === 'antigas') rows = [...rows].sort((a, b) => -newest(a, b)); else if (i.order === 'populares') { const heat = new Map(rows.map((p) => [p.id, x.db.reactions.count('target', p.id) + x.db.comments.count('post', p.id) * 2])); rows = [...rows].sort((a, b) => heat.get(b.id)! - heat.get(a.id)! || newest(a, b)); }
    if (i.q && (i.box || i.group || i.author || show === 'guardadas' || show === 'pergunta')) { const q = fold(i.q).split(/\s+/).filter(Boolean); rows = rows.filter((p) => { const all = fold([p.text, p.words?.lines.join(' '), x.db.users.get(p.author)?.name, visiblePostPlace(x,p), p.link?.title, ...p.media.map((m) => m.alt)].filter(Boolean).join(' ')); return q.every((k) => all.includes(k)); }); }
    const { page, next } = cut(rows, i.after, show === 'multimedia' ? 24 : PAGE); return { items: page.map((p) => postView(x, p)), ...(next && { next }) };
  }),
  /** Com `with`, a lista serve duas pessoas. Do amigo só se usa o que eu já podia ver: a quem e a que reagiu à vista de todos. */
  getShorts: read('posts', obj({ after: opt(id), with: opt(id), first: opt(id), only: opt(one('amigos', 'recentes', 'guardados')) }), (x, i) => { if (i.with && !friends(x, x.me, i.with)) ban('Os vídeos a dois são só entre amigos.'); const [from, last] = i.after?.split('~') ?? [], since = Number(from) || x.now, both = i.with ? pairTaste(x, i.with) : undefined, kept = new Set(i.only === 'guardados' ? x.db.saves.by('user', x.me).map((k) => k.post) : []), rows = x.db.posts.all().filter((p) => p.short && listed(x, p) && (!minor(x,x.db.users.get(x.me)!) || p.author===x.me || friends(x,x.me,p.author) || has(x,'segue',x.me,p.author) || kept.has(p.id)) && (!i.with || seesPost(as(x, i.with), p)) && (i.only !== 'amigos' || friends(x, x.me, p.author)) && (i.only !== 'guardados' || kept.has(p.id))).map((p) => { const v = x.db.views.get(`${p.id}:${x.me}`), r = rate(x, p, !!v && v.at < since, since); return { id: p.id, p, ...(both ? both(p, r) : r), ...(i.only === 'recentes' && { score: p.at }), ...(p.id === i.first && { score: Infinity }) }; }).sort((a, b) => b.score - a.score), { page, next } = cut(i.only ? rows : vary(x, rows, since, i.first), last, 6); return { items: page.map((r) => postView(x, r.p, { why: r.why })), ...(next && { next: `${since}~${next}` }) }; }),
  /** Um fio inteiro, a partir de qualquer uma das partes. */
  getThread: read('posts', obj({ id }), (x, i) => { const p = postRow(x, i.id), root = p.chain ? postRow(x, p.chain.id) : p; return { root: postView(x, root), items: chainOf(x, root.id).filter((k) => seesPost(x, k) && k.status === root.status).map((k) => postView(x, k)) }; }),
  getSound: read('posts', obj({ id }), (x, i) => { const p = postRow(x, i.id), from = p.sound ? postRow(x, p.sound) : p; if (!from.short) throw new Fault('Esta publicação não tem som.', 'nada'); return { sound: need(soundView(x, from)), from: postView(x, from), items: x.db.posts.by('sound', from.id).filter((k) => listed(x, k)).sort(newest).slice(0, 60).map((k) => postView(x, k)) }; }),
  /** Os sons mais usados no último mês, com o vídeo de onde vieram. Só os que qualquer pessoa pode usar. */
  getSounds: read('posts', none, (x) => {
    const by = new Map<string, number>(); for (const p of x.db.posts.all()) if (p.short && p.at > x.now - 30 * DAY && listed(x, p)) { const k = p.sound ?? p.id; by.set(k, (by.get(k) ?? 0) + (p.sound ? 1 : 0)); }
    return [...by].map(([k, n]) => ({ p: x.db.posts.get(k), n })).filter((r): r is { p: T.PostRow; n: number } => !!r.p && !r.p.sound && listed(x, r.p) && canReuse(x, r.p) && !!soundView(x, r.p)).sort((a, b) => b.n - a.n || b.p.at - a.p.at).slice(0, 12).map(({ p }) => ({ sound: soundView(x, p)!, from: postView(x, p) }));
  }),
  /** O que duas pessoas amigas têm em comum, para os vídeos a dois. */
  getPair: read('posts', obj({ who: id }), (x, i) => { if (!friends(x, x.me, i.who)) ban('Os vídeos a dois são só entre amigos.'); return { person: person(x, i.who), topics: pairTaste(x, i.who).common() }; }),
  getPost: read('posts', obj({ id }), (x, i) => { const p = postRow(x, i.id); return postView(x, p, { why: isMine(x, p) ? [] : rate(x, p).why }); }),
  /** Volta a ler publicações já no ecrã, sem mexer na ordem. As que deixaram de estar disponíveis vêm a nulo. */
  getMany: read('posts', obj({ ids: list(id, 60) }), (x, i) => i.ids.map((k) => { const p = x.db.posts.get(k); return p && seesPost(x, p) && !has(x, 'silencia', x.me, p.author) && !x.db.hides.has(`${x.me}:${k}`) ? postView(x, p) : null; })),
  getEdits: read('posts', obj({ id }), (x, i) => postRow(x, i.id).edits),
  /** Porque é que isto me apareceu, com o que se pode fazer em relação a cada razão. */
  getWhy: read('posts', obj({ id }), (x, i) => { const p = postRow(x, i.id), me = need(x.db.users.get(x.me)), a = person(x, p.author); return { author: { ...a, favorite: has(x, 'favorito', x.me, p.author), muted: has(x, 'silencia', x.me, p.author) }, reasons: rate(x, p).refs, topics: topicsOf(p.text).slice(0, 6).map((name) => ({ name, choice: me.settings.temas[name] ?? 0 })) }; }),
  /** Quem escolheu o quê, nas sondagens que o dizem à partida. Só depois de votar, como os números. */
  getVoters: read('posts', obj({ id }), (x, i) => { const p = postRow(x, i.id), poll = need(p.poll, 'Esta sondagem já não existe.'); if (!poll.open) ban('Nesta sondagem ninguém sabe quem votou em quê.'); const votes = x.db.votes.by('target', p.id); if (!isMine(x, p) && !(poll.until && poll.until < x.now) && !votes.some((v) => v.user === x.me)) ban('Vota primeiro para veres os outros votos.'); return poll.options.map((o) => ({ ...o, people: votes.filter((v) => v.options.includes(o.id) && !blocked(x, x.me, v.user)).sort((m, n) => Number(friends(x, x.me, n.user)) - Number(friends(x, x.me, m.user)) || n.at - m.at).slice(0, 100).map((v) => person(x, v.user)) })); }),
  /** Quem republicou, e o que se disse por cima. */
  getReposts: read('posts', obj({ id }), (x, i) => { const p = postRow(x, i.id); return { people: x.db.posts.by('repost', p.id).filter((r) => seesPost(x, r)).sort(newest).slice(0, 200).map((r) => person(x, r.author)), quotes: x.db.posts.by('quote', p.id).filter((r) => listed(x, r)).sort(newest).slice(0, 40).map((r) => postView(x, r, { depth: 0 })) }; }),
  getReactors: read('posts', obj({ id }), (x, i) => { const c = x.db.comments.get(i.id), p = postRow(x, c?.post ?? i.id); if (hiddenLikes(x,c?.author ?? p.author,c?.at) || (c && !showComment(x,p,c)) || (p.hideCounts && !isMine(x, p))) ban('Quem publicou escondeu as reações.'); return x.db.reactions.by('target', i.id).filter((r) => visibleReaction(x,r.user)).sort((a, b) => b.at - a.at).slice(0, 500).map((r) => ({ person: person(x, r.user), kind: r.kind })); }),

  publish: write('posts', obj({ ...POST, key: opt(onceKey) }), async (x, i): Promise<Sent> => {
    const pid = idFor(x, 'p', i.key), sent = () => (i.key ? x.db.posts.get(pid) : undefined), done = sent(); if (done) return { id: done.id, status: done.status };
    limit(x, 'publicar', 12);
    // Antes de contactar o destino, confirma as permissões dos recursos referenciados; repete depois do I/O.
    const checkPreview = () => {
      if(i.place&&!allowsPostPlace(x,{author:x.me,tagged:i.tagged??[],co:[],coAsked:i.co??[]}))ban('Remove o local: esta funcionalidade só pode incluir pessoas adultas.');
      const up = i.after ? postRow(x, i.after) : undefined, head = up?.chain ? postRow(x, up.chain.id) : up;
      if (head && (head.author !== x.me || head.status !== 'publicado')) ban('Só dá para continuar um fio teu que já esteja publicado.');
      const group = head ? head.group : i.group;
      if (group) { const g = need(x.db.groups.get(group)), m = memberOf(x, group); if (!m) ban('Só quem é da comunidade publica aqui.'); if (pageOf(g) && rank(m) < 1) ban('Numa página só publica a equipa. Podes comentar o que lá está.'); if (!i.draft && mustAgree(x,g,m)) throw new Fault('Antes da primeira publicação, lê as regras da comunidade e diz que alinhas.', 'conflito'); }
      if (i.quote && postRow(x,i.quote).veil) ban(STAYS);
      for (const id of [i.duet,i.sound]) if (id) { const p=postRow(x,id), sound=id===i.sound&&p.sound?postRow(x,p.sound):p; if(!canReuse(x,sound)) ban('Quem fez este vídeo prefere que não o usem.'); }
      if (i.nameless) {
        if (!group || !takesNameless(x.db.groups.get(group))) return ban('Esta comunidade não aceita publicações sem nome.');
        if (i.after || i.more?.length || i.challenge || i.quote || i.duet || i.sound || i.short || i.words || i.event || i.daily || i.place || i.co?.length || i.tagged?.length || i.media.some((m) => m.tags?.length)) ban('Sem nome vai só texto, fotografias, ficheiros, pergunta ou sondagem: o resto podia dizer quem és.');
        if (i.draft || (i.at && i.at > x.now)) ban('O que sai sem nome publica-se na hora: não fica em rascunho nem agendado.');
        if (i.alias) { safeAlias(x, group, i.alias); communityWords(x, group, i.alias); }
      }
      communityWords(x,group,[i.text,...(i.poll?.options??[])].join(' '));
      const home = group ? x.db.groups.get(group) : undefined, no = home && !i.draft && refusal(caught(x, home, x.me, 'publicacao', { text: [i.text, ...(i.more ?? []).map((k) => k.text), ...(i.poll?.options ?? [])].join('\n'), media: [...i.media, ...(i.more ?? []).flatMap((k) => k.media)], link: i.link })); if (no) ban(no);
      if (i.every) { if (!home || rank(memberOf(x, home.id)) < 1) ban('Só a equipa de uma comunidade deixa publicações a repetir-se.'); if (i.draft || i.nameless || i.after || i.more?.length || i.challenge || i.event || i.short || i.words) ban('O que se repete leva texto, fotografias, ligação, pergunta ou sondagem.'); if (x.db.posts.by('group', home!.id).filter((k) => k.every && k.status === 'agendado').length >= 20) throw new Fault('Esta comunidade já tem 20 publicações a repetir-se. Para uma primeiro.', 'limite'); }
      if (i.also?.length) { if (!group || i.draft || i.nameless || i.after || i.challenge) ban('Só dá para publicar em várias comunidades o que não é de um desafio, de um fio nem sem nome.'); for (const k of i.also) { const g = need(x.db.groups.get(k), 'Uma das comunidades já não existe.'); if (!memberOf(x, k)) ban('Só quem é da comunidade publica aqui.'); if (pageOf(g) && rank(memberOf(x, k)) < 1) ban('Numa página só publica a equipa. Podes comentar o que lá está.'); } }
      for(const m of [...i.media,...(i.more??[]).flatMap(k=>k.media)]) useMedia(x,m);
    };
    checkPreview();
    const first = i.link ?? links(i.text)[0], card = first && x.env.preview ? await x.env.preview(first).catch(() => undefined) : undefined, plain = first && !card ? { url: first, title: new URL(first).hostname.replace(/^www\./, ''), site: new URL(first).hostname.replace(/^www\./, '') } : undefined;
    // Depois do único I/O externo, verifica novamente a sessão, conta e restrições, antes das validações e escritas.
    if(first && x.env.preview){ x=x.refreshSession?.()??x; const u=need(x.db.users.get(x.me));if(!active(x,u)||u.memorial)ban('Esta conta não pode publicar.');const why=paused(x,u);if(why)ban(why);gate(x,'publish',i); }
    const up = i.after ? postRow(x, i.after) : undefined, head = up?.chain ? postRow(x, up.chain.id) : up;
    if (head && (head.author !== x.me || head.status !== 'publicado')) ban('Só dá para continuar um fio teu que já esteja publicado.'); if (head && (i.draft || i.at || i.more?.length)) throw new Fault('Para continuar um fio, publica uma parte de cada vez.');
    if (i.more?.some((k) => !k.text && !k.media.length)) throw new Fault('Há uma parte do fio sem nada.'); if (i.short && i.more?.length) throw new Fault('Um vídeo curto não leva fio.');
    const duet = i.duet ? postRow(x, i.duet) : undefined, heard = i.sound ? postRow(x, i.sound) : undefined, sound = heard?.sound ? postRow(x, heard.sound) : heard; for (const k of [duet, sound]) if (k && !canReuse(x, k)) ban('Quem fez este vídeo prefere que não o usem.'); if ((duet || sound) && !i.short && !i.words) throw new Fault('Duetos e sons são para vídeos curtos.');
    communityWords(x,i.group,[i.text,...(i.poll?.options??[])].join(' '));
    if (!i.text && !i.media.length && !i.poll && !i.words && !i.event && !i.quote) throw new Fault('Escreve qualquer coisa, ou junta uma fotografia, um vídeo ou uma sondagem.');
    if (head) i = { ...i, audience: head.audience, group: head.group };
    let status: T.PostRow['status'] = i.draft ? 'rascunho' : i.at && i.at > x.now ? 'agendado' : 'publicado';
    if (i.group) { const g = need(x.db.groups.get(i.group)), m = memberOf(x, g.id); if (!m) ban('Só quem é da comunidade publica aqui.'); if (pageOf(g) && rank(m) < 1) ban('Numa página só publica a equipa. Podes comentar o que lá está.'); if (status !== 'rascunho' && mustAgree(x, g, m)) throw new Fault('Antes da primeira publicação, lê as regras da comunidade e diz que alinhas.', 'conflito'); if (status === 'publicado' && !head) { if (g.auto?.cap && rank(m) < 1 && lately(x, g.id) >= g.auto.cap) throw new Fault(`Aqui cada pessoa publica até ${g.auto.cap} ${g.auto.cap === 1 ? 'vez' : 'vezes'} em 24 horas. Volta amanhã.`, 'limite'); }
      if (status === 'publicado' && waits(x, g, m, { media: [...i.media, ...(i.more ?? []).flatMap((k) => k.media)] as T.MediaUse[], text: [i.text, ...(i.more ?? []).map((k) => k.text)].join('\n'), link: i.link ? { url: i.link, title: '', site: '' } : undefined })) status = 'pendente'; }
    if (i.challenge) { const c = need(x.db.challenges.get(i.challenge), 'Este desafio já não existe.'); if (c.group !== i.group) ban('Este desafio é de outra comunidade.'); if (challengeOver(x, c)) ban('Este desafio já acabou.'); if (i.step !== undefined && !c.steps?.[i.step]) throw new Fault('Essa etapa já não existe.'); }
    const q = i.ask ? need(x.db.asks.get(i.ask), 'Esta pergunta já não está cá.') : undefined; if (q) { if (i.nameless || i.challenge || i.daily || head) ban('Responde a uma coisa de cada vez.'); if (q.scope === 'amigos' ? !!i.group || (q.user !== x.me && !friends(x, x.me, q.user)) : q.scope !== `g:${i.group}`) ban('Esta pergunta é para outras pessoas.'); if (q.scope === 'amigos' ? q.at < x.now - 25 * HOUR : q.day !== askOf(x.now).day) throw new Fault('Esta pergunta já passou. Hoje há outra.'); }
    if (i.short && !i.words && !i.media.some((m) => m.kind === 'video')) throw new Fault('Um vídeo curto precisa de um vídeo ou de frases.');
    if (i.at && i.at > x.now + 365 * DAY) throw new Fault('Só dá para agendar até um ano.'); if (i.quote) { const q = postRow(x,i.quote); if (!i.text && x.db.posts.count('repost', q.id) >= 2) throw new Fault('Acrescenta palavras tuas à citação.'); }
    const rawMedia = i.media.map((m) => useMedia(x, m,true)), tagged = [...new Set([...(i.tagged ?? []), ...rawMedia.flatMap((m) => m.tags?.map((t) => t.user) ?? [])])].filter((t) => { const u = x.db.users.get(t); return u && active(x,u) && !u.memorial && t !== x.me && !i.but?.includes(t) && !blocked(x, x.me, t) && allows(x, t, u.settings.mencoes); });
    const media=rawMedia.map(m=>filterMediaTags(m,tagged));
    // Com menores de 18 marcados, o que era para toda a gente fica entre amigos.
    const kids = !i.group && !head && i.audience === 'publico' && tagged.some(t=>!(age(x.db.users.get(t)!.birth,x.now)>=18)); if (kids) i = { ...i, audience: 'amigos' };
    if(i.place&&!allowsPostPlace(x,{author:x.me,tagged,co:[],coAsked:i.co??[]}))ban('Remove o local: esta funcionalidade só pode incluir pessoas adultas.');
    const p: T.PostRow = {
      id: pid, author: i.nameless ? ANON : x.me, ...(i.nameless && { veil: x.me, ...(i.alias && { alias: i.alias }) }), at: i.at && i.at > x.now ? i.at : x.now, created: x.now, ...((i as { mirrorOf?: string }).mirrorOf && { mirror: (i as { mirrorOf?: string }).mirrorOf! }), text: i.text, audience: i.group ? 'publico' : i.audience, status, media, tagged, co: [], coAsked: (i.co ?? []).filter((c) => friends(x, x.me, c) && !i.but?.includes(c)), edits: [], comments: i.comments ?? 'todos', views: 0,
      ...(i.group && { group: i.group }), ...(i.poll && { poll: newPoll(i.poll, Math.max(x.now, i.at ?? 0)) }), ...(i.every && status === 'agendado' && { every: i.every }), ...((card ?? plain) && { link: card ?? plain }), ...(i.event && { event: i.event }), ...(i.challenge && { challenge: i.challenge, ...(i.step !== undefined && { step: i.step }) }), ...(i.question && { question: true }), ...(i.daily && !i.group && status === 'publicado' && { daily: { day: askOf(x.now).day, text: askFor(x, x.now).text } }), ...(q && { asked: { id: q.id, text: q.text } }), ...(i.place && { pendingPlace: approximatePlace(i.place) }), ...(i.words && { words: i.words as T.Words }), ...(i.music && { music: i.music }), ...((i.short || i.words) && { short: true }), ...(i.quote && { quote: i.quote }), ...(i.hideCounts && { hideCounts: true }),
      ...((i.ai || media.some((m) => x.db.media.get(m.id)?.ai)) && { ai: true }), ...((i.sensitive || i.warn) && { sensitive: true }), ...(i.warn && { warn: i.warn }), ...(!i.group && i.but?.length && { but: hidden(x, i.but) }), ...(tagged.some((k) => askTag(x, k)) && { tagAsked: tagged.filter((k) => askTag(x, k)) }), ...(i.lang && { lang: i.lang }), ...(duet && { duet: duet.id }), ...(sound && { sound: sound.id, ...(sound.music && { music: sound.music }) }), ...(head && { chain: { id: head.id, n: (chainOf(x, head.id).at(-1)?.chain!.n ?? 0) + 1 } }),
    };
    // O pedido repetido, por dois toques ou por a rede falhar a meio, devolve o que já ficou publicado.
    const same = (k: T.PostRow) => isMine(x, k) && !!k.veil === !!i.nameless && k.created > x.now - 2 * 6e4 && k.status === status && k.text === p.text && k.audience === p.audience && k.group === p.group && k.quote === p.quote && k.event === p.event && k.step === p.step && k.chain?.id === p.chain?.id && !k.repost && JSON.stringify([k.media.map((m) => m.id), k.poll?.options, k.words]) === JSON.stringify([media.map((m) => m.id), p.poll?.options, p.words]), twin = i.from ? undefined : x.db.posts.by(i.nameless ? 'veil' : 'author', x.me).find(same); if (twin) return { id: twin.id, status };
    const raced = sent(); if (raced) return { id: raced.id, status: raced.status };
    const more = (i.more ?? []).map((k, n): T.PostRow => ({ id: newId('p'), author: x.me, at: p.at, created: x.now, text: k.text, audience: p.audience, status, media: k.media.map((m) => useMedia(x, m)), tagged: [], co: [], coAsked: [], edits: [], comments: p.comments, views: 0, chain: { id: p.id, n: n + 1 }, ...(p.group && { group: p.group }), ...(p.but && { but: p.but }), ...(p.sensitive && { sensitive: true }), ...(p.warn && { warn: p.warn }), ...(k.media.some((m) => x.db.media.get(m.id)?.ai) && { ai: true }) }));
    for (const k of more) { x.db.posts.put(k); screen(x, k.id, 'publicacao', k.author, k.text); }
    x.db.posts.put(p); screen(x, p.id, 'publicacao', x.me, [p.text, p.alias].filter(Boolean).join('\n'), [...(p.words?.lines ?? []), ...(p.poll?.options.map((o) => o.label) ?? [])]);
    // Um rascunho que se publica dá lugar à publicação e os ficheiros passam para ela.
    const old = i.from ? x.db.posts.get(i.from) : undefined; if (old?.author === x.me && (old.status === 'rascunho' || old.status === 'agendado')) { const kept = new Set([p, ...more].flatMap((k) => k.media.map((m) => m.id))); for (const o of [old, ...chainOf(x, old.id)]) x.db.posts.patch(o.id, { media: o.media.filter((m) => !kept.has(m.id)) }); erasePost(x, old.id); }
    if (q && status === 'publicado' && seesPost(as(x, q.user), p)) notify(x, q.user, 'perguntaResposta', { href: `/p/${p.id}`, key: q.id, text: p.text.slice(0, 120) });
    if (status === 'publicado') { announce(x, p, !!head); if (i.fim && head) endStory(x, head, p); } else { changed(x, [x.me], 'posts'); if (status === 'pendente') for (const m of x.db.members.by('group', `membro:${p.group}`)) if (rank(m) >= 1) notify(x, m.user, 'grupoPendente', { href: `/grupos/${p.group}/gestao`, key: p.group! }); }
    if (i.every && status === 'publicado') comesBack(x, p, i.every);
    // Nas outras comunidades sai uma cópia com as regras de cada uma. O que falhar numa não estraga as outras.
    const extra: { group: string; id?: string; status?: string; why?: string }[] = [];
    for (const group of new Set(i.also ?? [])) if (group !== p.group) try { gate(x, 'publish', { group }); const r = await posts.publish.run(x, { ...i, group, also: undefined, from: undefined, every: undefined, link: i.link ?? p.link?.url, mirrorOf: p.id, key: i.key && `${i.key.slice(0, 20)}-${group.slice(-12)}` } as never); extra.push({ group, id: r.id, status: r.status }); } catch (e) { extra.push({ group, why: e instanceof Fault ? e.message : 'Não foi possível publicar aqui.' }); }
    return { id: p.id, status, ...(kids && { closer: true }), ...(extra.length && { also: extra }) };
  }),
  editPost: write('posts', obj({ /** Só numa agendada pela equipa. */ every: opt(one('nao', ...RECUR)), id, text: opt(text(5000)), audience: opt(one(...AUDIENCES)), comments: opt(one('todos', 'amigos', 'ninguem', 'mencionados')), hideCounts: opt(bool), place: opt(text(80)), at: opt(int(0, 9e15)), alt: opt(list(text(500), 10)), ai: opt(bool), sensitive: opt(bool), warn: opt(text(60)), but: opt(list(id, 100)), tagged: opt(list(id, 20)), /** Mudar o aspeto, a ordem, ou retirar. Não serve para juntar ficheiros. */ media: opt(list(mediaIn, 10)) }), (x, i) => {
    const p = postRow(x, i.id); if (!isMine(x, p)) ban('Só quem publicou pode editar.'); if (p.veil && (i.place || i.tagged?.length || i.media?.some((m) => m.tags?.length))) ban('Sem nome não dá para marcar pessoas nem indicar o local.'); const { id: _i, alt, at, text: t, but, tagged, media, every, ...rest } = i, kept = media?.flatMap(({ id: mid, kind: _k, ...e }) => { const o = p.media.find((k) => k.id === mid); if (!o) return []; const { alt: _a, filter: _f, from: _g, to: _t, captions: _c, ...file } = withoutMediaTags(o); const {tags,...edit}=e;return [{ ...file, ...edit, ...(o.kind==='foto'&&tags?.length&&{tags}) } as T.MediaUse]; }), gone = kept ? p.media.filter((k) => !kept.some((n) => n.id === k.id)).map((k) => k.id) : [];
    communityWords(x,p.group,t??p.text);
    // O que o computador tapou só uma pessoa da equipa destapa.
    if (rest.sensitive === false && p.media.some((m) => naDuvida(x, m.id))) ban('Esta imagem está à espera de que alguém da equipa a veja. Até lá fica tapada.');
    if(rest.place&&!allowsPostPlace(x,{...p,tagged:tagged??p.tagged}))ban('Remove o local: esta funcionalidade só pode incluir pessoas adultas.');
    if (kept && !kept.length && !(t ?? p.text) && !p.poll && !p.words && !p.event && !p.quote) throw new Fault('Assim a publicação fica vazia. Se já não a queres, apaga-a.');
    if (every) { if (p.status !== 'agendado' || !p.group || p.chain || rank(memberOf(x, p.group)) < 1) ban('Só dá para repetir o que a equipa de uma comunidade agenda.'); x.db.posts.patch(p.id, { every: every === 'nao' ? undefined : every }); }
    const lone = gone.filter((k) => x.db.posts.by('media', k).every((r) => r.id === p.id)); lone.forEach((k) => x.db.media.del(k)); if (lone.length) x.env.dropMedia(lone); const live = p.status === 'publicado', wide = (rest.audience ?? p.audience) === 'publico' && !p.group, names = (tagged||kept||but) ? [...new Set([...(tagged??p.tagged),...((kept??p.media).flatMap(m=>m.tags?.map(t=>t.user)??[]))])].filter(k=>k!==x.me&&!(but??p.but??[]).includes(k)&&active(x,x.db.users.get(k))&&!x.db.users.get(k)!.memorial&&!blocked(x,x.me,k)&&(p.tagged.includes(k)||allows(x,k,x.db.users.get(k)!.settings.mencoes))) : undefined, extra = names?.filter((k) => !p.tagged.includes(k)) ?? [];
    // Juntar a ligação depois não pode servir para fugir à regra.
    const home = p.group ? x.db.groups.get(p.group) : undefined; if (live && home?.auto?.links && t !== undefined && rank(memberOf(x, home.id)) < 1 && links(t).some((k) => !links(p.text).includes(k))) ban('Aqui, o que leva ligações passa primeiro pela equipa. Faz uma publicação nova com a ligação.');
    if (live && home && t !== undefined && t !== p.text) { const held = (v: string) => caught(x, home, x.me, 'publicacao', { text: v, media: kept ?? p.media, link: p.link }).filter((r) => r.then !== 'avisa').map((r) => r.id), was = held(p.text), fresh = held(t).filter((k) => !was.includes(k)); if (fresh.length) ban(refusal((home.combos ?? []).filter((r) => fresh.includes(r.id))) ?? 'Assim, o texto tem de passar primeiro pela equipa. Faz uma publicação nova.'); watchOver(x, home.id, x.me, { text: t, media: p.media }, { post: p.id, veiled: !!p.veil }, p.text); }
    if (live && t !== undefined && t !== p.text) {
      for (const who of new Set([...x.db.posts.by('repost',p.id),...x.db.posts.by('quote',p.id)].map(r=>r.author))) {
        if (seesPost(as(x,who),p)) notify(x,who,'edicao',{href:'/p/'+p.id,key:'edit:'+p.id,text:'O texto mudou depois de o partilhares.'});
      }
    }
    const was = [p, ...p.chain ? [] : chainOf(x, p.id)];
    x.db.posts.patch(p.id, { ...rest, ...(rest.place !== undefined && rest.place !== p.place && {place:undefined,pendingPlace:rest.place || undefined}), ...(rest.warn && { sensitive: true }), ...(but && !p.group && { but: hidden(x, but) }), ...(names && { tagged: names, tagAsked: [...(p.tagAsked ?? []).filter((k) => names.includes(k)), ...extra.filter((k) => askTag(x, k))] }), ...(p.group ? { audience: 'publico' as const } : wide && (names ?? p.tagged).some((k) => { const u = x.db.users.get(k); return !!u && !(age(u.birth,x.now)>=18); }) && { audience: 'amigos' as const }), ...(t !== undefined && t !== p.text && { text: t, ...(live && { edits: [...p.edits, { at: x.now, text: p.text }].slice(-30) }) }), ...(at && p.status === 'agendado' && at > x.now && { at }), ...(kept && { media: kept.map(m=>filterMediaTags(m,names??p.tagged)) }), ...(!kept && (alt||names) && { media: p.media.map((m,k)=>({...filterMediaTags(m,names??p.tagged),...(alt&&{alt:alt[k]??m.alt??''})})) }) }); const updated=need(x.db.posts.get(p.id));const widened=rest.audience!==undefined&&rest.audience!==p.audience; if(!allowsPostPlace(x,updated)||widened)x.db.posts.patch(p.id,{place:undefined,pendingPlace:undefined});else if(rest.place)x.db.posts.patch(p.id,{...(updated.pendingPlace&&{pendingPlace:approximatePlace(updated.pendingPlace)}),...(updated.place&&{place:approximatePlace(updated.place)})}); for (const k of p.chain ? [] : chainOf(x, p.id)) x.db.posts.patch(k.id, { ...(rest.audience && !p.group && { audience: rest.audience, ...(widened&&{place:undefined,pendingPlace:undefined}) }), ...(but && !p.group && { but: hidden(x, but) }), ...(at && p.status === 'agendado' && at > x.now && { at }) }); if (t) screen(x, p.id, 'publicacao', x.me, t); if (live) for (const k of extra) if (seesPost(as(x, k), x.db.posts.get(p.id)!)) notify(x, k, 'marcado', { href: `/p/${p.id}`, key: p.id, text: (t ?? p.text).slice(0, 120) }); changed(x, [x.me], 'posts'); shut(x, was);
  }),
  deletePost: write('posts', obj({ id, reason:opt(text(300,4)) }), (x, i) => { const p = postRow(x, i.id); if (!isMine(x, p)) { if (!p.group || rank(memberOf(x, p.group)) < 1) ban('Só quem publicou pode apagar.');
    if (p.reviewBy===x.me && p.status==='pendente') ban('Aguarda a segunda opinião.'); notify(as(x, 'sistema'), ownerOf(p), 'moderacao', { href: `/grupos/${p.group}`, text: 'Publicação retirada. '+(i.reason ?? 'Consulta as regras da comunidade.') }); groupLog(x, p.group!, 'retirou', ownerOf(p)); stopSeries(x, p.id); } const was = [p, ...p.chain ? [] : chainOf(x, p.id)]; erasePost(x, p.id); changed(x, [x.me, ownerOf(p)], 'posts', 'people'); shut(x, was); }),
  /** Ordem das publicações no perfil. Vazia, volta à ordem do tempo. */
  orderPosts: write('posts', obj({ ids: list(id, 300) }), (x, i) => { const ids = [...new Set(i.ids)].filter((k) => { const p = x.db.posts.get(k); return p?.author === x.me && !p.chain; }); x.db.users.patch(x.me, { order: ids.length ? { ids, at: x.now } : undefined }); changed(x, [x.me], 'posts', 'me'); }),
  /** Arrumar várias de uma vez: as que escolhi, ou tudo o que tem mais de tantos dias. */
  tidyPosts: write('posts', obj({ ids: opt(list(id, 300)), days: opt(int(1, 36500)), do: one('arquivar', 'publico', 'amigos', 'proximos', 'apagar') }), (x, i) => {
    if (!i.ids && !i.days) throw new Fault('Escolhe o que queres arrumar.'); if (i.do === 'apagar' && !i.ids) ban('Para apagar, escolhe as publicações uma a uma.'); let n = 0;
    const rows = (i.ids ? [...new Set(i.ids)].map((k) => x.db.posts.get(k)) : x.db.posts.by('author', x.me).filter((p) => p.at < x.now - i.days! * DAY)).filter((p): p is T.PostRow => !!p && p.author === x.me && !p.chain && p.status === 'publicado');
    // Numa comunidade é a comunidade que decide quem vê. E limitar nunca abre o que já estava mais fechado.
    const open = { publico: 0, amigos: 1, proximos: 2 } as Record<string, number>;
    const was = rows.flatMap((p) => [p, ...chainOf(x, p.id)]);
    for (const p of rows) { if (i.do === 'apagar') erasePost(x, p.id); else if (i.do === 'arquivar') x.db.posts.patch(p.id, { status: 'arquivado' }); else { if (p.group || p.audience === i.do || (i.days && (open[p.audience] ?? 9) >= open[i.do]!)) continue; for (const k of [p, ...chainOf(x, p.id)]) x.db.posts.patch(k.id, { audience: i.do, place:undefined,pendingPlace:undefined }); } n++; }
    changed(x, [x.me], 'posts', 'people'); shut(x, was); return { n };
  }),
  setPost: write('posts', obj({ id, reason:opt(text(300,4)), do: one('arquivar', 'publicar', 'recolher', 'fixar', 'desafixar', 'fixarNoGrupo', 'soltarDoGrupo', 'aprovar', 'recusar', 'encerrar') }), (x, i) => {
    const p = postRow(x, i.id), mod = !!p.group && rank(memberOf(x, p.group)) >= 1, u = x.db.users.get(x.me)!; if (['arquivar', 'publicar', 'recolher', 'fixar', 'desafixar', 'encerrar'].includes(i.do) ? !isMine(x, p) : !mod) ban('Não podes fazer isto a esta publicação.'); if (p.veil && ['arquivar', 'recolher', 'fixar'].includes(i.do)) ban('O que sai sem nome não vai para o teu perfil nem para os rascunhos. Podes editar ou apagar.'); if(p.reviewBy && (p.reviewBy===x.me || isMine(x, p)) && (i.do==='aprovar'||i.do==='recusar')) ban('A decisão cabe a outra pessoa que modera.');
    if (i.do === 'aprovar') {
      if (p.status !== 'pendente') return;
      if (p.chain) ban('A decisão tem de abranger a publicação completa.');
      const author=x.db.users.get(ownerOf(p)), y=as(x,ownerOf(p)), g=p.group?x.db.groups.get(p.group):undefined, m=g&&memberOf(y,g.id);
      if (!active(x,author)||author.memorial||paused(y,author)||!g||!m||mustAgree(y,g,m))return ban('A publicação já não reúne as condições para ser aprovada.');
      if (brake(x,'publicar')||frozenFor(x,g))ban('A publicação da comunidade está em pausa.');
    }
    if (i.do === 'fixarNoGrupo' && p.status === 'publicado' && !p.pinned) spotlight(x, p); if (p.group && ['fixarNoGrupo', 'soltarDoGrupo', 'aprovar', 'recusar'].includes(i.do)) groupLog(x, p.group, `${i.do}Pub`, ownerOf(p));
    // O resultado chega a quem votou pelo mesmo caminho de uma sondagem que termina sozinha.
    if (i.do === 'encerrar') { if (!p.poll || p.status !== 'publicado') throw new Fault('Esta publicação não tem sondagem.'); if (!p.poll.until || p.poll.until > x.now) { x.db.posts.patch(p.id, { poll: { ...p.poll, until: x.now - 1, extra: true } }); closePolls(x); } }
    if (i.do === 'arquivar') x.db.posts.patch(p.id, { status: 'arquivado' });
    // Anular logo a seguir: volta a rascunho e os avisos que saíram desaparecem.
    if (i.do === 'recolher') { if (p.status !== 'publicado' || p.chain || x.now - p.at > 5 * 6e4) ban('Já passou muito tempo. Podes arquivar ou apagar.'); x.db.posts.patch(p.id, { status: 'rascunho' }); for (const n of x.db.notices.all()) if (n.href.split('?')[0] === `/p/${p.id}`) { x.db.notices.del(n.id); changed(x, [n.user], 'notices'); } }
    if (i.do === 'publicar') { if (p.status === 'pendente' || p.status === 'publicado') return; const g = p.group ? x.db.groups.get(p.group) : undefined, m = g && memberOf(x,g.id); if (p.group && (!g || !m || mustAgree(x,g,m) || (pageOf(g) && rank(m) < 1))) ban('Confirma a pertença e as regras da comunidade antes de publicar.'); gate(x,'publish',{group:p.group}); const was = p.status, next = x.db.posts.patch(p.id, { status: g && !mod && waits(x, g, m, p) ? 'pendente' : 'publicado', ...(was !== 'arquivado' && { at: x.now }) }); if (was !== 'arquivado' && next.status === 'publicado') announce(x, next); }
    if (i.do === 'fixar') { if (u.pinned.filter((k) => k !== p.id && x.db.posts.has(k)).length >= 3) throw new Fault('Já tens três publicações fixadas. Solta uma primeiro.', 'limite'); x.db.users.patch(x.me, { pinned: [p.id, ...u.pinned.filter((k) => k !== p.id && x.db.posts.has(k))] }); }
    if (i.do === 'desafixar') x.db.users.patch(x.me, { pinned: u.pinned.filter((k) => k !== p.id) }); if (i.do === 'fixarNoGrupo' || i.do === 'soltarDoGrupo') x.db.posts.patch(p.id, { pinned: i.do === 'fixarNoGrupo' });
    if (i.do === 'aprovar' && p.status === 'pendente') { announce(x, x.db.posts.patch(p.id, { status: 'publicado', at: x.now }), !!p.chain); notify(x, ownerOf(p), 'grupoAceite', { href: `/p/${p.id}`, name: 'publicação aprovada' }); }
    if (i.do === 'recusar' && p.status === 'pendente') { notify(as(x, 'sistema'), ownerOf(p), 'moderacao', { href: `/grupos/${p.group}`, text: 'Publicação recusada. '+(i.reason ?? 'Consulta as regras da comunidade.') }); erasePost(x, p.id); }
    // As continuações seguem sempre a primeira parte.
    const before = [p, ...p.chain ? [] : chainOf(x, p.id)], now = x.db.posts.get(p.id); if (now && !p.chain && now.status !== p.status) for (const k of chainOf(x, p.id)) x.db.posts.patch(k.id, { status: now.status, at: now.at }); changed(x, [x.me, ownerOf(p)], 'posts', 'people', 'groups'); shut(x, before);
  }),
  repost: write('posts', obj({ id, on: bool }), (x, i) => {
    const o = postRow(x, i.id), p = o.repost ? postRow(x, o.repost) : o, old = x.db.posts.by('repost', p.id).find((r) => r.author === x.me); if (!i.on) { if (old) x.db.posts.del(old.id); changed(x, [x.me, p.author], 'posts'); return; } if (old) return;
    limit(x, 'publicar', 12); if (p.veil) ban(STAYS); if (p.audience !== 'publico' || (p.group && x.db.groups.get(p.group)?.privacy !== 'publico')) ban('Só dá para republicar publicações públicas.');
    if (x.db.posts.count('repost',p.id) >= 2) throw new Fault('Na terceira partilha, escolhe Citar e escreve algo teu.');
    const r = x.db.posts.put({ id: newId('p'), author: x.me, at: x.now, created: x.now, text: '', audience: 'publico', status: 'publicado', media: [], tagged: [], co: [], coAsked: [], edits: [], comments: 'todos', views: 0, repost: p.id }); learn(x, p, 2); notify(x, p.author, 'republicou', { href: `/p/${p.id}`, key: p.id }); announce(x, r);
  }),
  react: write('posts', obj({ id, kind: opt(one(...REACTIONS)) }), (x, i) => {
    const c = x.db.comments.get(i.id), p = postRow(x, c?.post ?? i.id), k = `${i.id}:${x.me}`, had = x.db.reactions.has(k); limit(x, 'reagir', 120); if (i.kind === 'riso' && !c && tender(p.text)) ban('Esta publicação fala de uma perda. Escolhe outra forma de dizer que estás aí.'); if (!i.kind) { if (had && !c) learn(x, p, x.db.reactions.get(k)!.kind === 'triste' ? -0.5 : -1); x.db.reactions.del(k); changed(x, [ownerOf(p)], 'posts'); return; }
    x.db.reactions.put({ id: k, target: i.id, user: x.me, kind: i.kind, at: x.now }); if (!had) { const who = ownerOf(c ?? p); if (!c) learn(x, p, i.kind === 'triste' ? 0.5 : 1); notify(x, who, c ? 'gostoComentario' : 'gosto', { href: c ? `/p/${p.id}?c=${c.id}` : `/p/${p.id}`, key: i.id, text: (c?.text ?? p.text).slice(0, 120) }); } changed(x, [ownerOf(p)], 'posts');
  }),
  vote: write('posts', obj({ id, options: list(id, 12) }), (x, i) => {
    const m = x.db.messages.get(i.id), poll = need(m?.poll ?? postRow(x, i.id).poll, 'Esta sondagem já não existe.'); if(m){const c=x.db.chats.get(m.chat),s=c&&seat(x,c);if(!c||!s||!canInteractMessage(x,c,m,s))ban('Esta sondagem não está disponível.');} if (poll.until && poll.until < x.now) ban('Esta sondagem já fechou. Vê como ficou.');
    if (i.options.some((o) => !poll.options.some((k) => k.id === o)) || (!poll.multi && i.options.length > 1)) throw new Fault('Escolhe uma das opções.'); const k = `${i.id}:${x.me}`; if (i.options.length) x.db.votes.put({ id: k, target: i.id, user: x.me, options: i.options, at: x.now }); else x.db.votes.del(k);
    if (m) changed(x,messageAudience(x,need(x.db.chats.get(m.chat)),x.me),'chats'); else changed(x, [x.me, ownerOf(x.db.posts.get(i.id)!)], 'posts');
  }),

  getComments: read('posts', obj({ post: id, sort: opt(one('melhores', 'recentes', 'amigos')) }), (x, i) => { const p = postRow(x, i.post); const t = thread(x, p), pal = (c: T.CommentRow) => isMine(x, c) || friends(x, x.me, c.author) || !!t.kids.get(c.id)?.some((k) => friends(x, x.me, k.author)); return (i.sort === 'amigos' ? t.best().filter(pal) : i.sort === 'recentes' ? [...t.top].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.at - a.at) : t.best()).map((c) => commentView(x, p, c, t.kids)); }),
  comment: write('posts', obj({ post: id, text: text(2000), parent: opt(id), media: opt(mediaIn), gif: opt(gifIn) }), (x, i) => {
    limit(x, 'comentar', 30); const p = postRow(x, i.post); communityWords(x,p.group,i.text); if (!canComment(x, p)) ban('Quem publicou escolheu quem pode comentar.'); if (!i.text && !i.media && !i.gif) throw new Fault('Falta escreveres o comentário.'); const up = i.parent ? need(x.db.comments.get(i.parent), 'Esse comentário já não existe.') : undefined; if (up && up.post !== p.id) ban('Esse comentário é de outra publicação.');
    const root = up && (up.parent ?? up.id), twin = x.db.comments.by('post', p.id).find((k) => isMine(x, k) && k.at > x.now - 6e4 && k.text === i.text && k.parent === root && k.media?.id === i.media?.id && JSON.stringify(k.gif) === JSON.stringify(i.gif)); if (twin) return { id: twin.id };
    const recent = x.db.comments.by('post',p.id).filter(k=>k.at > x.now - 10 * 60000);
    const own = recent.filter(k=>isMine(x, k));
    const boss0 = isMine(x, p) || (!!p.group && rank(memberOf(x, p.group)) >= 1), last = p.slow && !boss0 ? Math.max(0, ...x.db.comments.by('post', p.id).filter((k) => isMine(x, k)).map((k) => k.at)) : 0; if (last && last + p.slow! * 1000 > x.now) throw new Fault(`Comentários devagar: podes voltar a comentar daqui a ${wait(last + p.slow! * 1000 - x.now)}.`, 'limite');
    const home = p.group ? x.db.groups.get(p.group) : undefined, no = home && refusal(caught(x, home, x.me, 'comentario', { text: i.text, media: i.media ? [i.media] : [] })); if (no) ban(no);
    if (own.length >= 10 || (recent.length >= 15 && own.some(k=>k.at > x.now - 30000))) throw new Fault('Modo lento. Espera um pouco antes de voltares a comentar.','limite');
    // Só há dois níveis visíveis: responder a uma resposta fica ao lado dela.
    const c = x.db.comments.put({ id: newId('c'), post: p.id, /* Quem publicou sem nome responde sem nome, mesmo que se esqueça. */ author: p.veil === x.me ? ANON : x.me, ...(p.veil === x.me && { veil: x.me }), text: i.text, at: x.now, ...(up && { parent: up.parent ?? up.id }), ...(up?.parent && { reply: up.id }), ...(i.media && { media: useMedia(x, i.media) }), ...(i.gif && { gif: i.gif as T.Words }) }); learn(x, p, 2); const said = [c.text, ...(c.gif?.lines ?? [])].join(' ').trim(); screen(x, c.id, 'comentario', x.me, said); if (home) watchOver(x, home.id, x.me, { text: said, media: i.media ? [i.media] : [] }, { post: p.id, comment: c.id, veiled: !!c.veil });
    const href = `/p/${p.id}?c=${c.id}`, told = new Set<string>([x.me]), by = c.veil ? { from: ANON } : {}, boss = ownerOf(p); if (up) { const to = ownerOf(up); if (!told.has(to)) notify(x, to, 'resposta', { href, key: up.id, text: said.slice(0, 120), ...by }); told.add(to); } if (!told.has(boss)) { notify(x, boss, 'comentario', { href, key: p.id, text: said.slice(0, 120), ...by }); told.add(boss); }
    for (const h of mentions(c.text)) { const u = x.db.users.by('handle', h)[0]; if (u && !told.has(u.id) && allows(x, u.id, u.settings.mencoes) && seesPost(as(x, u.id), p)) notify(x, u.id, 'mencao', { href, key: p.id, text: c.text.slice(0, 120), ...by }); }
    saidIt(x, p.id); changed(x, [boss, ...x.db.comments.by('post', p.id).map(ownerOf), ...readers(x, p)], 'posts'); return commentView(x, p, c, new Map());
  }),
  editComment: write('posts', obj({ id, text: text(2000, 1) }), (x, i) => { const c = need(x.db.comments.get(i.id)); if (!isMine(x, c)) ban('Este comentário não é teu.'); const pg = x.db.posts.get(c.post)?.group, club = pg ? x.db.groups.get(pg) : undefined; communityWords(x,pg,i.text); if (club && c.text !== i.text) { const was = refusal(caught(x, club, x.me, 'comentario', { text: c.text, media: c.media ? [c.media] : [] })), no = refusal(caught(x, club, x.me, 'comentario', { text: i.text, media: c.media ? [c.media] : [] })); if (no && !was) ban(no); watchOver(x, club.id, x.me, { text: i.text }, { post: c.post, comment: c.id, veiled: !!c.veil }, c.text); } if (c.text !== i.text) x.db.comments.patch(c.id, { text: i.text, edited: x.now, was: [...c.was ?? [], { at: c.edited ?? c.at, text: c.text }].slice(-10) }); screen(x, c.id, 'comentario', x.me, i.text); const on = x.db.posts.get(c.post); changed(x, [x.me, on ? ownerOf(on) : x.me], 'posts'); }),
  deleteComment: write('posts', obj({ id }), (x, i) => { const c = need(x.db.comments.get(i.id)), p = postRow(x, c.post); if (!commentView(x, p, c, new Map()).canDelete) ban('Não podes apagar este comentário.'); for (const k of [c, ...x.db.comments.by('post', p.id).filter((r) => r.parent === c.id)]) { x.db.reactions.by('target', k.id).forEach((r) => x.db.reactions.del(r.id)); x.db.comments.del(k.id); dropNotices(x, `/p/${p.id}?c=${k.id}`); } changed(x, [x.me, ownerOf(p), ...readers(x, p)], 'posts'); }),
  setComment: write('posts', obj({ id, pinned: opt(bool), hidden: opt(bool), best: opt(bool) }), (x, i) => { const c = need(x.db.comments.get(i.id)), p = postRow(x, c.post), by = p.veil ? { from: ANON } : {}; if (!isMine(x, p)) ban('Só quem publicou pode fazer isto.'); if (i.best !== undefined) { if (!p.question && !p.text.includes('?')) throw new Fault('Isto não é uma pergunta.'); x.db.posts.patch(p.id, { answer: i.best ? c.id : undefined }); if (i.best && !isMine(x, c)) notify(x, ownerOf(c), 'escolhida', { href: `/p/${p.id}?c=${c.id}`, key: c.id, text: c.text.slice(0, 120), ...by }); } if (i.pinned) for (const k of x.db.comments.by('post', p.id)) if (k.pinned) x.db.comments.patch(k.id, { pinned: false }); x.db.comments.patch(c.id, { ...(i.pinned !== undefined && { pinned: i.pinned }), ...(i.hidden !== undefined && { hidden: i.hidden }) }); changed(x, [x.me, ownerOf(c)], 'posts'); }),

  /** Vários comentários de uma vez, por quem publicou. */
  manyComments: write('posts', obj({ post: id, ids: list(id, 100, 1), do: one('esconder', 'mostrar', 'apagar') }), (x, i) => {
    const p = postRow(x, i.post); if (!isMine(x, p)) ban('Só quem publicou pode fazer isto.'); let n = 0; const told = new Set([x.me]);
    for (const k of i.ids) { const c = x.db.comments.get(k); if (!c || c.post !== p.id) continue; n++; told.add(ownerOf(c)); if (i.do === 'apagar') posts.deleteComment.run(x, { id: c.id }); else x.db.comments.patch(c.id, { hidden: i.do === 'esconder' }); }
    changed(x, [...told], 'posts'); return { n };
  }),
  /** Arrumar vários guardados: mudar de coleção, tirar da coleção ou deixar de guardar. */
  manySaves: write('posts', obj({ ids: list(id, 200, 1), do: one('mover', 'soltar', 'retirar'), box: opt(id) }), (x, i) => {
    if (i.do === 'mover' && x.db.boxes.get(i.box)?.user !== x.me) ban('Escolhe uma coleção tua.'); let n = 0;
    for (const k of i.ids) { const s = x.db.saves.get(`${x.me}:${k}`); if (!s) continue; n++; if (i.do === 'retirar') x.db.saves.del(s.id); else { const { box: _b, ...r } = s; x.db.saves.put({ ...r, ...(i.do === 'mover' && { box: i.box! }) }); } }
    changed(x, [x.me, ...(x.db.boxes.get(i.box)?.shared ?? [])], 'posts'); return { n };
  }),
  save: write('posts', obj({ id, on: bool, box: opt(id), /** Zero desfaz o lembrete. */ remind: opt(int(0, 9e15)), /** Uma nota só minha. Vazia, apaga-se. */ note: opt(text(300)) }), (x, i) => { const p = postRow(x, i.id), old = x.db.saves.get(`${x.me}:${p.id}`), remind = i.remind ?? old?.remind, note = i.note ?? old?.note, same = i.remind !== undefined || i.note !== undefined; if (i.remind && (i.remind <= x.now || i.remind > x.now + 365 * DAY)) throw new Fault('Escolhe uma hora no próximo ano.'); if (i.box && x.db.boxes.get(i.box)?.user !== x.me) ban('Esta coleção não é tua.'); if (i.on) { const box = i.box ?? (same ? old?.box : undefined); x.db.saves.put({ id: `${x.me}:${p.id}`, user: x.me, post: p.id, at: old && same ? old.at : x.now, ...(box && { box }), ...(remind && { remind }), ...(note && { note }) }); if (!old) learn(x, p, 2); } else x.db.saves.del(`${x.me}:${p.id}`); changed(x, [x.me], 'posts'); const fit = i.on && !old && !i.box ? boxFor(x, p) : undefined; return { ...(fit && { fit }) }; }),
  /** O que guardei e entretanto deixou de se poder ver: arquivado, fechado a outras pessoas ou de quem me bloqueou. */
  getLostSaves: read('posts', none, (x) => lost(x).map((s) => ({ id: s.post, at: s.at, ...(s.note && { note: s.note }) }))),
  dropLostSaves: write('posts', none, (x) => { const all = lost(x); for (const s of all) x.db.saves.del(s.id); changed(x, [x.me], 'posts'); return { n: all.length }; }),
  getBoxes: read('posts', none, (x) => x.db.boxes.by('user', x.me).sort((a, b) => a.name.localeCompare(b.name, 'pt')).map((b) => ({ id: b.id, name: b.name, ...inBox(x, b), mine: b.user === x.me, owner: person(x, b.user), shared: b.shared.map((s) => person(x, s)) }))),
  saveBox: write('posts', obj({ id: opt(id), name: text(40, 1), shared: opt(list(id, 50)), /** Publicação que faz de capa. */ cover: opt(id) }), (x, i) => { const old = i.id ? need(x.db.boxes.get(i.id)) : undefined; if (old && old.user !== x.me) ban('Esta coleção não é tua.'); const b = x.db.boxes.put({ id: old?.id ?? newId('b'), user: x.me, name: i.name, at: old?.at ?? x.now, shared: (i.shared ?? old?.shared ?? []).filter((s) => friends(x, x.me, s)), ...((i.cover ?? old?.cover) && { cover: i.cover ?? old!.cover! }) }); changed(x, [x.me, ...b.shared], 'posts'); return { id: b.id }; }),
  deleteBox: write('posts', obj({ id }), (x, i) => { if (x.db.boxes.get(i.id)?.user !== x.me) ban('Esta coleção não é tua.'); for (const s of x.db.saves.by('user', x.me)) if (s.box === i.id) { const { box: _b, ...r } = s; x.db.saves.put(r); } x.db.boxes.del(i.id); changed(x, [x.me], 'posts'); }),

  /** Tempo passado em cada publicação. Serve para ordenar o Início e para as estatísticas de quem publicou. */
  seen: write('posts', obj({ list: list(obj({ id, ms: int(0, 600_000) }), 50) }), (x, i) => { const keep = x.db.users.get(x.me)!.settings.historico !== false; for (const { id: pid, ms } of i.list) { const p = x.db.posts.get(pid); if (!p || isMine(x, p) || !seesPost(x, p)) continue; const k = `${pid}:${x.me}`, v = x.db.views.get(k); if (!v) {x.db.posts.patch(pid, { views: p.views + 1 });measure(x,'views');} x.db.views.put({ ...v, id: k, post: pid, user: x.me, at: v?.at ?? x.now, last: x.now, ms: (v?.off ? 0 : v?.ms ?? 0) + ms, ...(keep ? {} : { off: true }) }); const threshold = readingTime(p.text); if (keep && (v?.ms ?? 0) < threshold && (v?.ms ?? 0) + ms >= threshold) learn(x, p, 0.4); } }),
  notInterested: write('posts', obj({ id, undo: opt(bool) }), (x, i) => { const p = postRow(x, i.id); if (i.undo) x.db.hides.del(`${x.me}:${p.id}`); else x.db.hides.put({ id: `${x.me}:${p.id}`, user: x.me, target: p.id, at: x.now }); learn(x, p, i.undo ? 3 : -3); changed(x, [x.me], 'posts'); }),
  getTuning: read('posts', none, (x) => { const s = decay(x.db.signals.get(x.me),x.now), t = x.db.users.get(x.me)!.settings.temas, names = new Set([...TOPIC_NAMES, ...Object.keys(s?.topics ?? {}), ...Object.keys(t)]); return { studyActive: FEED_STUDY_ENABLED, topics: [...names].map((n) => ({ name: n, learned: s?.topics[n] ?? 0, choice: t[n] ?? 0 })).sort((a, b) => Math.abs(b.choice) - Math.abs(a.choice) || b.learned - a.learned).slice(0, 40), people: Object.entries(s?.authors ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 8).filter(([u, n]) => n > 0 && x.db.users.has(u) && !blocked(x, x.me, u)).map(([u]) => person(x, u)) }; }),
  tune: write('posts', obj({ topic: text(40, 1), choice: int(-1, 1) }), (x, i) => { const u = x.db.users.get(x.me)!, temas = { ...u.settings.temas }; if (i.choice) temas[i.topic] = i.choice; else delete temas[i.topic]; x.db.users.patch(x.me, { settings: { ...u.settings, temas } }); changed(x, [x.me], 'posts', 'me'); }),
  resetFeed: write('posts', none, (x) => { x.db.signals.del(x.me); // A reposição de preferências não deve reexpor automaticamente uma publicação denunciada.
    const protectedHides=new Set(x.db.reports.by('by',x.me).filter(r=>r.what==='publicacao'&&r.reason!=='autolesao'&&!r.auto).map(r=>`${x.me}:${r.target}`));
    x.db.hides.by('user', x.me).forEach(h=>{if(!protectedHides.has(h.id))x.db.hides.del(h.id);}); const u = x.db.users.get(x.me)!; x.db.users.patch(x.me, { settings: { ...u.settings, temas: {} } }); changed(x, [x.me], 'posts', 'me'); }),
  answerCo: write('posts', obj({ id, on: bool }), (x, i) => { const p = need(x.db.posts.get(i.id)); if (!p.coAsked.includes(x.me)) ban('Este convite já não existe.'); x.db.posts.patch(p.id, { coAsked: p.coAsked.filter((c) => c !== x.me), co: i.on ? [...p.co, x.me] : p.co }); changed(x, [x.me, p.author], 'posts', 'people'); }),
  /** Aceitar, ou não, aparecer com esta marcação no meu perfil. */
  answerTag: write('posts', obj({ id, on: bool }), (x, i) => { const p = postRow(x, i.id); if (!p.tagAsked?.includes(x.me)) return; x.db.posts.patch(p.id, { tagAsked: p.tagAsked.filter((k) => k !== x.me), ...(!i.on && { tagged: p.tagged.filter((k) => k !== x.me), media: p.media.map((m) => ({ ...m, ...(m.tags && { tags: m.tags.filter((k) => k.user !== x.me) }) })) }) }); changed(x, [x.me, p.author], 'posts'); }),
  untag: write('posts', obj({ id }), (x, i) => { const p = postRow(x, i.id); x.db.posts.patch(p.id, { tagAsked: p.tagAsked?.filter((k) => k !== x.me), tagged: p.tagged.filter((t) => t !== x.me), co: p.co.filter((c) => c !== x.me), media: p.media.map((m) => ({ ...m, ...(m.tags && { tags: m.tags.filter((t) => t.user !== x.me) }) })) }); changed(x, [x.me, p.author], 'posts'); }),
};

/** Publicações agendadas cuja hora chegou. */
// The scheduler acts on behalf of the author, not on behalf of an administrator.
const wait = (ms: number) => { const m = Math.ceil(ms / 6e4); return m < 2 ? 'um minuto' : m < 60 ? `${m} minutos` : m < 90 ? 'uma hora' : `${Math.round(m / 60)} horas`; };
/** A data seguinte, à mesma hora do relógio. */
export function nextTime(at: number, every: T.Recur) { const d = new Date(at), n = d.getDate(); if (every === 'mes') { d.setMonth(d.getMonth() + 1, 1); d.setDate(Math.min(n, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); } else d.setDate(n + { dia: 1, semana: 7, quinzena: 14 }[every]); return +d; }
/** Deixa marcada a seguinte de uma publicação que se repete: limpa, sem votos, sem correções e com a sondagem outra vez aberta. */
function comesBack(x: Ctx, p: T.PostRow, every: T.Recur) {
  let at = nextTime(p.at, every); while (at <= x.now) at = nextTime(at, every);
  const { pinned: _p, answer: _a, mirror: _m, slow: _s, reason: _r, place: _l, pendingPlace: _e, ...kept } = p, poll = p.poll && (({ told: _t, extra: _x, until, options, ...k }) => ({ ...k, options: options.filter((o) => !o.by), ...(until && { until: at + Math.max(HOUR, until - p.at) }) }))(p.poll);
  x.db.posts.put({ ...kept, id: newId('p'), at, created: x.now, status: 'agendado', edits: [], views: 0, every, prev: p.id, ...(poll && { poll }) });
}
/** O que vinha a seguir numa série volta a rascunho de quem a fez. */
export function stopSeries(x: Ctx, pid: string) { for (const p of x.db.posts.by('status', 'agendado')) if (p.prev === pid) { x.db.posts.patch(p.id, { status: 'rascunho', every: undefined }); changed(x, [ownerOf(p)], 'posts'); } }
/** Uma publicação posta em destaque chega a quem quer pelo menos os destaques. Uma vez por dia em cada comunidade, para ninguém se fartar. */
function spotlight(x: Ctx, p: T.PostRow) {
  const g = p.group ? x.db.groups.get(p.group) : undefined; if (!g || g.log?.some((l) => l.do === 'fixarNoGrupoPub' && l.at > x.now - DAY)) return;
  for (const m of x.db.members.by('group', `membro:${g.id}`)) if (m.user !== ownerOf(p) && !x.db.marks.has(`${m.user}:calaGrupo:${g.id}`) && seesPost(as(x, m.user), p)) notify(x, m.user, 'grupoDestaque', { href: `/p/${p.id}`, key: p.id, name: g.name, text: (p.text || p.words?.lines.join(' ') || '').slice(0, 120) });
}
export function releasePosts(x: Ctx) {
  for (const p of x.db.posts.by('status', 'agendado')) {
    if (p.at > x.now || p.chain) continue;
    const author = x.db.users.get(p.author), y = as(x, p.author);
    if (!active(x, author) || author.memorial || paused(y, author)) continue;
    const g = p.group ? x.db.groups.get(p.group) : undefined, m = g && memberOf(y, g.id);
    // Loss of membership or newly applicable rules requires a fresh deliberate publication.
    // Deixou a equipa, ou a anterior da série foi retirada pela moderação: já não sai sozinha.
    const stopped = !!p.every && (rank(m) < 1 || (!!p.prev && x.db.posts.get(p.prev)?.status === 'removido'));
    const draft = stopped || termsPending(y) || !!p.group && (!g || !m || mustAgree(y, g, m) || (!!pageOf(g) && rank(m) < 1));
    if (!draft && (brake(x, 'publicar') || frozenFor(y, g)) && !isStaff(y)) continue;
    // Calada, não publica pelo relógio: fica à espera de que o prazo passe.
    if (!draft && hushed(y, p.group)) continue;
    const review = !draft && !!g && waits(y, g, m, p);
    const n = x.db.posts.patch(p.id, { status: draft ? 'rascunho' : review ? 'pendente' : 'publicado', every: undefined }); if (p.every && !draft) comesBack(y, n, p.every);
    for (const k of chainOf(x, p.id)) x.db.posts.patch(k.id, { status: n.status, at: n.at });
    if (draft) changed(y, [p.author], 'posts');
    else if (review) {
      changed(y, [p.author], 'posts');
      for (const mod of x.db.members.by('group', `membro:${g!.id}`)) if (rank(mod) >= 1) notify(y, mod.user, 'grupoPendente', { href: `/grupos/${g!.id}/gestao`, key: g!.id });
    } else announce(y, n);
  }
}

/** Guardados com hora marcada: quando chega, lembra uma vez. */
export function remindSaved(x: Ctx) { for (const s of x.db.saves.all()) { if (!s.remind || s.remind > x.now) continue; const p = x.db.posts.get(s.post), y = as(x, s.user), { remind: _r, ...row } = s; x.db.saves.put(row); if (p && seesPost(y, p)) notify(y, s.user, 'guardado', { href: `/p/${p.id}`, key: p.id, text: (p.text || p.words?.lines.join(' ') || 'Fotografia ou vídeo').slice(0, 120) }); changed(x, [s.user], 'posts'); } }
/** Sondagens que terminaram há menos de um dia: diz o resultado a quem perguntou e a quem votou. */
export function closePolls(x: Ctx) {
  for (const p of x.db.posts.all()) { const k = p.poll; if (!k?.until || k.told || k.until > x.now || k.until < x.now - DAY || p.status !== 'publicado') continue;
    const votes = x.db.votes.by('target', p.id), n = k.options.map((o) => votes.filter((v) => v.options.includes(o.id)).length), top = Math.max(...n);
    // Um empate ganha mais uma hora para desempatar, uma vez só. Fechada à mão, fica como está.
    if (top > 0 && !k.extra && n.filter((v) => v === top).length > 1) { x.db.posts.patch(p.id, { poll: { ...k, until: x.now + HOUR, extra: true } }); changed(x, [ownerOf(p), ...votes.map((v) => v.user)], 'posts'); continue; }
    x.db.posts.patch(p.id, { poll: { ...k, told: true } }); if (!votes.length) continue; const won = k.options.filter((_, j) => n[j] === top).map((o) => o.label), text = won.length > 1 ? `Empate: ${won.join(', ')}` : `${won[0]} (${Math.round((top / votes.length) * 100)}%)`;
    for (const u of new Set([ownerOf(p), ...votes.map((v) => v.user)])) { const y = as(x, u); if (seesPost(y, p)) notify(y, u, 'sondagem', { href: `/p/${p.id}`, key: p.id, name: text }); } changed(x, [ownerOf(p), ...votes.map((v) => v.user)], 'posts'); }
}
