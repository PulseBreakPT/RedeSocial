// Ajuda cada pessoa a fazer as primeiras ligações e a retomar as que já tem. Sugere uma coisa de cada vez, diz porquê
// e cala-se quando lho pedem: aqui não há sequências de dias, pontos nem prémios.
import { blocked, changed, friendIds, friends, groupAssociationVisible, memberOf, minor, muted, need, person, read, seesPost, shows, write, type Ctx } from './ctx';
import { showsBirthday } from './birthdays';
import { endOf, seesEvent } from './events';
import { pageOf } from './paginas';
import { likesOf, people, tellsNews } from './people';
import { shownFriends } from './lacos';
import { canComment, listed, rate, showComment, topicsOf } from './posts';
import { candidatas } from './recentes';
import { bool, id, int, list, none, obj, one, opt } from './schema';
import { clip, DAY, fold, HOUR } from './text';
import type * as T from './types';

export const INTERESTS = ['comida', 'musica', 'livros', 'viagens', 'desporto', 'natureza', 'fotografia', 'cinema', 'jogos', 'casa', 'tecnologia', 'familia', 'animais', 'festas', 'artes', 'historia', 'estudos', 'motores', 'danca', 'moda', 'campo'] as const;
const STEPS = ['interesses', 'terra', 'pessoas', 'comunidade', 'conversa'] as const;
/** Até quando se ajuda quem chegou, e quanto tempo fora já merece um resumo. */
const NEW = 30 * DAY, AWAY = 8 * HOUR, FRESH = 14 * DAY;
const line = (p: T.PostRow) => clip(p.text || p.words?.lines[0] || p.poll?.options.map((o) => o.label).join(', ') || 'Fotografia', 140), asks = (p: { text: string; question?: boolean }) => !!p.question || p.text.trim().endsWith('?');

/** Conversas onde faz sentido entrar: perguntas e publicações sem resposta, de gente com quem há alguma coisa em comum. */
function openTalks(x: Ctx, n: number) {
  const me = need(x.db.users.get(x.me)), likes = likesOf(x), rows: { p: T.PostRow; score: number; why: T.Why }[] = [];
  for (const p of candidatas(x)) {
    if (p.author === x.me || p.short || p.repost || p.chain || p.at < x.now - FRESH || !listed(x, p) || !canComment(x, p) || (p.group ? !memberOf(x, p.group) : p.audience !== 'publico' && !friends(x, x.me, p.author))) continue;
    const a = x.db.users.get(p.author)!, pal = friends(x, x.me, a.id), said = x.db.comments.by('post', p.id); if (a.memorial || (!pal && minor(x, a)) || said.some((c) => c.author === x.me)) continue;
    const topic = topicsOf(p.text).some((k) => likes.has(k)), town = !!me.city && !!a.city && shows(x,a,'cidade') && fold(me.city) === fold(a.city), score = Number(topic) * 3 + Number(town) * 2.5 + Number(pal) * 2 + Number(!!p.group) * 1.5 + Number(asks(p)) * 3 + Number(!said.length) * 2 - (x.now - p.at) / (4 * DAY);
    if (asks(p) || !said.length) rows.push({ p, score, why: topic ? 'interesses' : town ? 'cidade' : pal ? 'amigos' : p.group ? 'grupos' : 'novo' });
  }
  const met = new Set<string>(); return rows.sort((a, b) => b.score - a.score).filter(({ p }) => !met.has(p.author) && met.add(p.author)).slice(0, n).map(({ p, why }) => ({ id: p.id, person: person(x, p.author), text: line(p), why, first: !x.db.comments.count('post', p.id) }));
}

/** O que se perdeu e continua a interessar. Cada linha é de uma pessoa ou de um sítio concreto, nunca só um número. */
export function missed(x: Ctx, from: number): T.Missed[] {
  const d = x.db, out: T.Missed[] = [], pals = friendIds(x, x.me);
  for (const p of d.posts.by('author', x.me)) { const news = p.status === 'publicado' ? d.comments.by('post', p.id).filter((c) => c.at > from && c.author !== x.me && showComment(x, p, c)) : [], who = [...new Set(news.map((c) => c.author))]; if (who.length) out.push({ kind: 'respostas', id: p.id, who: who.slice(0, 3).map((u) => person(x, u)), n: who.length, text: line(p), href: `/p/${p.id}`, at: Math.max(...news.map((c) => c.at)) }); }
  out.sort((a, b) => b.at - a.at).splice(2);
  for (const f of pals) { const u = d.users.get(f); if (!u || !showsBirthday(x, u)) continue; for (let t = from; t < x.now - DAY; t += DAY) { const k = new Date(t).toISOString().slice(5, 10); if (k === u.birth.slice(5, 10) && !d.wishes.by('to', f).some((w) => w.from === x.me && w.at > from)) out.push({ kind: 'anos', id: `anos:${f}`, who: [person(x, u)], n: 1, text: '', href: '/aniversarios', at: t }); } }
  const posts = pals.flatMap((f) => d.posts.by('author', f).filter((p) => p.author === f && p.at > from && !p.repost && !p.chain && !p.short && listed(x, p) && !d.views.has(`${p.id}:${x.me}`))), had = new Set<string>();
  for (const { p } of posts.map((p) => ({ p, s: rate(x, p).score })).sort((a, b) => b.s - a.s)) { if (had.size > 2) break; if (had.has(p.author)) continue; had.add(p.author); out.push({ kind: 'publicou', id: p.id, who: [person(x, p.author)], n: 1, text: line(p), href: `/p/${p.id}`, at: p.at }); }
  const next = d.events.all().filter((e) => e.made > from && e.host !== x.me && !e.cancelled && !e.days && endOf(e) > x.now && d.rsvps.get(`${e.id}:${x.me}`)?.state !== 'nao' && seesEvent(x, e) && (friends(x, x.me, e.host) || (!!e.group && !!memberOf(x, e.group)))).sort((a, b) => a.at - b.at)[0];
  if (next) out.push({ kind: 'encontro', id: next.id, who: [person(x, next.host)], n: 1, text: next.name, href: `/eventos/${next.id}`, at: next.at });
  const club = d.members.by('user', `membro:${x.me}`).map((m) => { const n = d.posts.by('group', m.group).filter((p) => p.at > from && p.author !== x.me && !p.chain && !pals.includes(p.author) && listed(x, p)); return { g: d.groups.get(m.group), n }; }).filter((k) => k.g && k.n.length).sort((a, b) => b.n.length - a.n.length)[0];
  if (club) out.push({ kind: 'grupo', id: club.g!.id, who: [...new Set(club.n.map((p) => p.author))].slice(0, 3).map((u) => person(x, u)), n: club.n.length, text: club.g!.name, href: `/grupos/${club.g!.id}`, at: Math.max(...club.n.map((p) => p.at)) });
  return out;
}

/** Conversas que ficaram a meio do meu lado: responderam-me ou perguntaram-me alguma coisa e eu não voltei. */
function pending(x: Ctx) {
  const d = x.db, rows: { id: string; person: T.Person; text: string; about?: string; href: string; at: number; ask: boolean }[] = [], hid = (k: string) => d.hides.has(`${x.me}:fio:${k}`);
  for (const c of d.comments.by('author', x.me)) if (c.at > x.now - 2 * FRESH) for (const r of d.comments.by('post', c.post)) if (r.parent && r.at > c.at && (r.parent === c.id || r.parent === c.parent)) look(r);
  for (const p of d.posts.by('author', x.me)) if (p.at > x.now - 2 * FRESH && p.status === 'publicado') for (const c of d.comments.by('post', p.id)) if (!c.parent) look(c);
  function look(c: T.CommentRow) {
    const p = d.posts.get(c.post); if (!p || c.author === x.me || c.at < x.now - FRESH || hid(c.id) || rows.some((k) => k.id === c.id) || !seesPost(x, p) || !showComment(x, p, c) || !canComment(x, p)) return;
    // Um gosto também é resposta, e quem voltou a escrever no mesmo fio já respondeu.
    const root = c.parent ?? c.id; if (d.reactions.has(`${c.id}:${x.me}`) || d.comments.by('post', p.id).some((k) => k.author === x.me && k.at > c.at && (k.parent === root || k.id === root))) return;
    rows.push({ id: c.id, person: person(x, c.author), text: clip(c.text || 'Fotografia', 140), about: line(p), href: `/p/${p.id}`, at: c.at, ask: asks(c) });
  }
  for (const s of d.chatMembers.by('user', x.me)) {
    const c = d.chats.get(s.chat); if (c?.kind !== 'privada' || c.secret || s.archived || (s.muted ?? 0) > x.now) continue; const m = d.messages.by('chat', c.id).filter((k) => k.kind !== 'sistema' && !k.due && !k.deleted && !k.hiddenFor.includes(x.me) && k.at > (s.cleared ?? 0)).reduce<T.MessageRow | undefined>((a, b) => (a && a.at >= b.at ? a : b), undefined);
    if (!m || m.from === x.me || m.from === 'sistema' || m.kind !== 'texto' || m.once || !asks(m) || m.at > s.read || m.at > x.now - 2 * HOUR || m.at < x.now - FRESH || hid(m.id) || blocked(x, x.me, m.from) || d.reactions.has(`${m.id}:${x.me}`)) continue;
    rows.push({ id: m.id, person: person(x, m.from), text: clip(m.text, 140), href: `/mensagens/${c.id}`, at: m.at, ask: true });
  }
  const met = new Set<string>(); return rows.sort((a, b) => Number(b.ask) - Number(a.ask) || Number(b.person.friendship === 'amigo') - Number(a.person.friendship === 'amigo') || b.at - a.at).filter((k) => !met.has(k.person.id) && met.add(k.person.id)).slice(0, 3);
}

export const ligar = {
  /** Os primeiros passos de quem chegou: o que já fez, o que vem a seguir e com quem. Nada, quando já não faz falta ou a pessoa o dispensou. */
  getStart: read('people', obj({ skip: opt(list(one(...STEPS), STEPS.length)) }), (x, i) => {
    const me = need(x.db.users.get(x.me)), pals = friendIds(x, x.me), temas = Object.keys(me.settings.temas).filter((k) => me.settings.temas[k]! > 0), clubs = x.db.members.by('user', `membro:${x.me}`).filter((m) => !x.db.groups.get(m.group)?.circle);
    const done = { interesses: temas.length + (me.tags?.length ?? 0) > 2, terra: !!me.city, pessoas: pals.length + x.db.edges.count('from', `pedido:${x.me}`) > 2, comunidade: clubs.length > 0, conversa: x.db.comments.by('author', x.me).some((c) => x.db.posts.get(c.post)?.author !== x.me) }, steps = [...STEPS], next = steps.find((k) => !done[k] && !i.skip?.includes(k));
    if (me.settled || !next || (x.now - me.at > NEW && pals.length > 0)) return null;
    return { done, next, steps, temas, city: me.city ?? '', people: next === 'pessoas' ? people.suggestPeople.run(x).slice(0, 4) : [], talks: next === 'conversa' ? openTalks(x, 3) : [] };
  }),
  setInterests: write('posts', obj({ topics: list(one(...INTERESTS), INTERESTS.length) }), (x, i) => { const u = need(x.db.users.get(x.me)), temas = { ...u.settings.temas }; for (const k of INTERESTS) if (i.topics.includes(k)) temas[k] = 1; else if (temas[k] === 1) delete temas[k]; x.db.users.patch(x.me, { settings: { ...u.settings, temas } }); changed(x, [x.me], 'posts', 'me', 'people', 'groups'); }),
  /** Dispensar a ajuda. Não volta a aparecer. */
  settle: write('people', none, (x) => { x.db.users.patch(x.me, { settled: true }); changed(x, [x.me], 'people'); }, true),
  /** O que se perdeu desde a última visita e as conversas a meio. */
  getReturn: read('posts', none, (x) => {
    const me = need(x.db.users.get(x.me)), away = x.now - me.seen > AWAY ? me.seen : me.away && me.away.back > x.now - 3 * HOUR ? me.away.from : 0, from = Math.max(away, x.now - FRESH);
    return { ...(away && { from }), missed: away ? missed(x, from).slice(0, 6) : [], open: pending(x) };
  }),
  leaveTalk: write('posts', obj({ id }), (x, i) => { x.db.hides.put({ id: `${x.me}:fio:${i.id}`, user: x.me, target: i.id, at: x.now }); }, true),
  /** O que os meus amigos andaram a fazer esta semana. Sai do que já está guardado e só diz o que eu podia ver por mim: a lista de amigos dos dois, o perfil e comunidades que também vejo. */
  getHappenings: read('people', none, (x) => {
    const d = x.db, from = x.now - 7 * DAY, tells = (u: T.UserRow | undefined): u is T.UserRow => tellsNews(x, u) && !blocked(x, x.me, u.id) && !muted(x, u.id), out: T.Happening[] = [];
    for (const u of friendIds(x, x.me).map((f) => d.users.get(f)).filter(tells)) {
      const shown = new Set(shownFriends(x, u.id));
      // Uma amizade é dos dois: só se conta quando nenhum deles a esconde, e uma vez, mesmo que ambos sejam meus amigos.
      for (const e of d.edges.by('from', `amigo:${u.id}`)) { const id = [u.id, e.to].sort().join('+'); if (e.at > from && e.to !== x.me && shown.has(e.to) && friends(x, e.to, u.id) && tells(d.users.get(e.to)) && !out.some((k) => k.id === id)) out.push({ kind: 'amizade', id, who: person(x, u), other: person(x, e.to), at: e.at }); }
      const pic = u.changes?.findLast((c) => c.what === 'photo'); if (pic && pic.at > from && u.photo) out.push({ kind: 'fotografia', id: `foto+${u.id}`, who: person(x, u), at: pic.at });
      for (const m of d.members.by('user', `membro:${u.id}`)) { const g = d.groups.get(m.group); if (m.at > from && m.role === 'membro' && g && !g.circle && !pageOf(g) && groupAssociationVisible(x, g, u.id)) out.push({ kind: 'comunidade', id: m.id, who: person(x, u), group: { id: g.id, name: g.name, tone: g.tone, ...(g.photo && { photo: g.photo }) }, at: m.at }); }
    }
    // No máximo duas por pessoa, para quem andou muito ativo não encher o cartão.
    const had = new Map<string, number>(); return out.sort((a, b) => b.at - a.at).filter((k) => { const n = had.get(k.who.id) ?? 0; had.set(k.who.id, n + 1); return n < 2; }).slice(0, 8);
  }),
  /** Quem faz anos de amizade comigo, a partir do primeiro ano. */
  getBonds: read('people', obj({ days: int(0, 60), /** Também um, três e seis meses, no próprio dia. */ months: opt(bool) }), (x, i) => friendIds(x, x.me).flatMap((f): { person: T.Person; days: number; years: number; months?: number }[] => {
    const at = x.db.edges.get(`amigo:${x.me}>${f}`)?.at, u = x.db.users.get(f); if (!at || !u || u.memorial || (i.months && muted(x, f))) return []; const now = new Date(x.now), a = new Date(at), today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).getTime(); let next = new Date(now.getFullYear(), a.getMonth(), a.getDate(), 12).getTime(); if (next < today) next = new Date(now.getFullYear() + 1, a.getMonth(), a.getDate(), 12).getTime();
    const days = Math.round((next - today) / DAY), years = new Date(next).getFullYear() - a.getFullYear(), old = (now.getFullYear() - a.getFullYear()) * 12 + now.getMonth() - a.getMonth(); return days <= i.days && years > 0 ? [{ person: person(x, u), days, years }] : i.months && old && a.getDate() === now.getDate() && [1, 3, 6].includes(old) ? [{ person: person(x, u), days: 0, years: 0, months: old }] : [];
  }).sort((a: { days: number; years: number }, b: { days: number; years: number }) => a.days - b.days || b.years - a.years)),
};
