// O que se passa à volta: sinais numa publicação, o resumo do dia, o que duas pessoas têm em comum e a vida de uma comunidade.
// Conta-se só o que já está guardado e quem pergunta já podia ver. O que não tem nada para dizer não vai na resposta.
import { active, blocked, face, friendIds, friends, groupAssociationVisible, isMine, memberOf, minor, muted, need, ownerOf, person, protectedProfile, read, seesPost, visibleCity, type Ctx } from './ctx';
import { trending } from './discover';
import { eventAssociationVisible } from './events';
import { pageOf } from './paginas';
import { sawToo } from './lacos';
import { likesOf, shownFollowers } from './people';
import { canSeePostTag, showComment, topicsOf } from './posts';
import { daPraca, etiquetas, foldCurto } from './recentes';
import { id, none, obj } from './schema';
import { DAY, fold, HOUR } from './text';
import type * as T from './types';

const MIN = 6e4, some = <K extends string>(k: K, n: number) => (n > 0 ? { [k]: n } as Record<K, number> : {});
/** Sinais de uma publicação para quem a vê. `quiet`: as reações estão escondidas, e por isso também não se contam aqui. */
export function signalsOf(x: Ctx, p: T.PostRow, quiet: boolean): T.Signals | undefined {
  if (!x.db.users.has(x.me)) return;
  const seen = x.db.views.get(`${p.id}:${x.me}`), since = isMine(x, p) ? undefined : seen?.last ?? seen?.at, all = x.db.comments.by('post', p.id).filter((c) => !c.hidden && showComment(x, p, c)), rest = all.filter((c) => !isMine(x, c) && !muted(x, c.author)), later = since === undefined ? [] : rest.filter((c) => c.at > since);
  const toMe = later.filter((c) => [c.parent, c.reply].some((k) => { const r = k ? x.db.comments.get(k) : undefined; return !!r && isMine(x, r); })).length;
  const talking = new Set(rest.filter((c) => c.at > x.now - 15 * MIN).map(ownerOf)).size, hot = quiet ? 0 : x.db.reactions.by('target', p.id).filter((r) => r.at > x.now - HOUR && r.user !== x.me && !blocked(x, x.me, r.user)).length, saved = x.db.saves.get(`${x.me}:${p.id}`)?.at;
  // Numa sondagem sem nomes não se diz que amigos votaram: com um só amigo, o número já o dizia.
  const voted = p.poll?.open ? x.db.votes.by('target', p.id).filter((v) => friends(x, x.me, v.user) && !muted(x, v.user)).length : 0;
  // Ver de passagem não conta, e quem não guarda o que vê também não aparece aqui.
  const watched = p.short && !p.veil && !p.group && (p.audience === 'publico' || p.audience === 'amigos') && !isMine(x, p) ? sawToo(x, friendIds(x, x.me).filter((f) => { const v = x.db.views.get(`${p.id}:${f}`); return !!v && !v.off && v.ms >= 1500; }), p.author, p.audience === 'publico' && !x.db.users.get(p.author)?.settings.privado) : undefined;
  const out: T.Signals = { ...(since !== undefined && { since }), ...some('fresh', later.length), ...some('toMe', toMe), ...(talking > 1 && { talking }), ...(hot > 4 && { hot }), ...some('voted', voted), ...(all.some((c) => isMine(x, c)) && { spoke: true as const }), ...(saved && { saved }), ...(watched && { watched }) };
  return Object.keys(out).length ? out : undefined;
}
/** Amigos meus que seguem esta pessoa, quando ela e eles deixam ver isso. */
export const followersIKnow = (x: Ctx, who: string) => shownFollowers(x, who).filter((f) => friends(x, x.me, f) && !muted(x, f));

/** O dia em Portugal, seja qual for a hora do servidor. */
const LISBON = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }), today = (at: number) => LISBON.format(at);
const few = (x: Ctx, ids: string[]) => ({ n: ids.length, who: ids.slice(0, 3).flatMap((u) => x.db.users.get(u) ?? []).map((u) => face(x, u)) });
/** As comunidades onde as duas pessoas estão e que posso dizer. */
const clubs = (x: Ctx, who: string) => x.db.members.by('user', `membro:${x.me}`).map((m) => x.db.groups.get(m.group)).filter((g): g is T.GroupRow => !!g && !g.circle && !pageOf(g) && groupAssociationVisible(x, g, who));

/** O que conta a mais na página de uma comunidade: quem está cá, quem chegou e quantas conversas andam. */
export function groupLife(x: Ctx, g: T.GroupRow) {
  // Lá dentro só: quem está de fora não fica a saber quem anda por lá nem a que horas.
  if (!memberOf(x, g.id)) return {}; const rows = x.db.members.by('group', `membro:${g.id}`).slice(-2000), here = rows.filter((m) => m.user !== x.me && x.env.online(m.user) && groupAssociationVisible(x, g, m.user) && person(x, m.user).online).length;
  return { ...some('here', here), ...some('joinedWeek', rows.filter((m) => m.at > x.now - 7 * DAY && m.user !== x.me).length), ...some('talks', x.db.posts.by('group', g.id).filter((p) => p.status === 'publicado' && seesPost(x, p) && x.db.comments.by('post', p.id).some((c) => c.at > x.now - DAY && showComment(x, p, c))).length) };
}

export const pulso = {
  /** O resumo do dia, para o cimo do Início. Cada parte só vai quando tem alguém. */
  getPulse: read('notices', none, (x): T.Pulse => {
    const d = x.db, me = need(d.users.get(x.me)), date = today(x.now), /* O que já se viu nos avisos não volta a pedir atenção aqui. */ unread = d.notices.by('user', x.me).filter((n) => !n.read && (n.kind === 'resposta' || n.kind === 'comentario')), keys = new Set(unread.map((n) => n.key.replace(/^\w+:/, ''))), where = new Set<string>(), pals = friendIds(x, x.me).filter((f) => !muted(x, f) && !blocked(x, x.me, f)), said = new Set<string>();
    const take = (p: T.PostRow | undefined, c: T.CommentRow) => { if (p && (keys.has(p.id) || keys.has(c.reply ?? c.parent ?? '')) && c.at > x.now - DAY && today(c.at) === date && !c.veil && !isMine(x, c) && !muted(x, c.author) && p.status === 'publicado' && seesPost(x, p) && !c.hidden && showComment(x, p, c)) { said.add(c.author); where.add(p.id); } };
    for (const p of d.posts.by('author', x.me)) for (const c of d.comments.by('post', p.id)) take(p, c);
    for (const mine of d.comments.by('author', x.me)) for (const c of d.comments.by('post', mine.post)) if (c.parent === mine.id || c.reply === mine.id) take(d.posts.get(c.post), c);
    const came = pals.filter((f) => { const u = d.users.get(f); return active(x, u) && !u.memorial && u.at > x.now - 7 * DAY; });
    // O assunto de que mais se fala na minha terra. Conta pessoas, e só as que mostram de onde são.
    const town = me.city && fold(me.city).trim(), /* Primeiro o que é da minha terra e tem etiqueta: quase nada, e só se isso chegar é que vale a pena saber as tendências. */ here = town && !minor(x, me) ? daPraca(x, Infinity, (p) => p.audience === 'publico' && !p.veil && !p.repost && !!etiquetas(p).length && foldCurto(d.users.get(p.author)?.city ?? '').trim() === town && seesPost(x, p) && !!visibleCity(x, p.author), x.now - 3 * DAY) : [];
    const local = new Set(here.map((p) => p.author)).size > 2 ? trending(x).filter((k) => !k.word).map(({ tag }) => ({ tag, n: new Set(here.filter((p) => etiquetas(p).includes(tag)).map((p) => p.author)).size })).sort((a, b) => b.n - a.n)[0] : undefined;
    return { ...(said.size && { replied: { ...few(x, [...said]), href: where.size === 1 ? `/p/${[...where][0]}` : '/notificacoes' } }), ...(came.length && { came: few(x, came) }), ...(local && local.n > 2 && { local: { ...local, city: me.city! } }) };
  }),
  /** O que tenho em comum com uma pessoa, para o perfil dela. Cada linha segue a regra de onde vem: nada se mostra aqui que não se visse lá. */
  getCommon: read('people', obj({ who: id }), (x, i): T.Common => {
    const d = x.db, u = d.users.get(i.who); if (!active(x, u) || u.id === x.me || u.memorial || blocked(x, x.me, u.id) || protectedProfile(x, u)) return {};
    const posts = d.posts.by('author', u.id).filter((p) => p.author === u.id && !p.veil && !p.repost && !p.chain && p.status === 'publicado' && seesPost(x, p)), groups = clubs(x, u.id), /* Quem também é amigo dessa pessoa já aparece nos amigos em comum. */ follow = followersIKnow(x, u.id).filter((f) => !friends(x, f, u.id)), pal = friends(x, x.me, u.id), likes = likesOf(x), me = d.users.get(x.me)!;
    // Só assuntos de que a pessoa fala à vista de todos. O que escolheu para si, nas definições, fica com ela.
    const topics = [...new Set(posts.filter((p) => p.audience === 'publico' && !p.group && p.at > x.now - 90 * DAY).flatMap((p) => topicsOf(p.text)))].filter((k) => likes.has(k)).slice(0, 6);
    const met = d.rsvps.by('user', x.me).map((r) => d.events.get(r.event)).filter((e): e is T.EventRow => !!e && !e.cancelled && e.at < x.now && !!e.here?.includes(x.me) && e.here.includes(u.id) && eventAssociationVisible(x, e, u.id)).sort((a, b) => b.at - a.at)[0];
    const both = [x.me, u.id], photos = [...posts, ...d.posts.by('author', x.me), ...d.posts.by('tagged', x.me)].filter((p, k, l) => l.indexOf(p) === k && !p.veil && p.status === 'publicado' && seesPost(x, p) && both.every((k2) => p.author === k2 || canSeePostTag(x, p, k2))).reduce((n, p) => n + p.media.filter((m) => m.kind === 'foto').length, 0);
    const home = (k: T.UserRow) => fold(visibleCity(x, k.id) ?? '').trim(), since = pal ? d.edges.get(`amigo:${x.me}>${u.id}`)?.at : undefined, unseen = posts.filter((p) => p.at > x.now - 30 * DAY && !d.views.has(`${p.id}:${x.me}`)).length;
    return { ...(groups.length && { groups: { n: groups.length, names: groups.slice(0, 2).map((g) => g.name), id: groups[0]!.id } }), ...(!pal && follow.length && { followers: few(x, follow) }), ...(topics.length && { topics }), ...(met && { event: { id: met.id, name: met.name } }), ...some('photos', photos), ...some('unseen', unseen), ...(home(me) && home(me) === home(u) && { city: u.city! }), ...(since && { since }) };
  }),
};
