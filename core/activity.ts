// O que cada um fez e viu, as etiquetas que segue e a história entre dois amigos.
import { active, ownerOf, as, ban, blocked, changed, friendIds, friends, groupAssociationVisible, memberOf, need, person, read, seesPost, user, write, type Ctx } from './ctx';
import { endOf, eventAssociationVisible, eventLocationVisible, eventView, seesEvent } from './events';
import { groupView } from './groups';
import { mutuals } from './people';
import { canSeePostTag, cut, fond, listed, postView, showComment } from './posts';
import { seat, visible } from './chats';
import { etiquetas } from './recentes';
import { bool, Fault, id, int, list, none, obj, one, opt, text } from './schema';
import { clip, DAY, fold, hashtags } from './text';
import type * as T from './types';

// History must not expose comments whose parent is hidden or no longer accessible.
function visibleThreadComment(x:Ctx,p:T.PostRow,c:T.CommentRow){
  const seen=new Set<string>();let part:T.CommentRow|undefined=c;
  while(part){if(seen.has(part.id)||part.post!==p.id||!showComment(x,p,part))return false;seen.add(part.id);if(!part.parent)return true;part=x.db.comments.get(part.parent);}
  return false;
}
/** O que a pessoa pediu para não rever: serve para pessoas, publicações e encontros. */
function put(x: Ctx) { const ids = new Set(x.db.users.get(x.me)?.settings.semMemorias ?? []); return { ids, has: (k: string) => ids.has(k), post: (p: T.PostRow) => ids.has(p.id) || [p.author, ...p.co, ...p.tagged.filter(k=>canSeePostTag(x,p,k)&&!p.tagAsked?.includes(k))].some((k) => ids.has(k)), event: (e: T.EventRow) => ids.has(e.id) || ids.has(e.host) }; }
/** Tudo o que se viveu por cá e se pode lembrar, com quem lá estava. Serve a linha do tempo, o resumo do ano e a história de uma amizade. */
function lived(x: Ctx) {
  const d = x.db, away = put(x), all: { id: string; at: number; people: string[]; make: () => { kind: 'publicacao' | 'encontro' | 'amizade'; text: string; href: string; person: T.Person; photo?: string } }[] = [];
  for (const p of [...new Set([...d.posts.by('author', x.me), ...d.posts.by('tagged', x.me).filter(p=>canSeePostTag(x,p,x.me)&&!p.tagAsked?.includes(x.me))])]) if (p.status === 'publicado' && !p.repost && !p.chain && seesPost(x, p) && !away.post(p)) { const photo = p.sensitive || p.warn ? undefined : p.media.find((m) => m.kind === 'foto')?.id; all.push({ id: p.id, at: p.at, people: [p.author, ...p.co, ...p.tagged.filter(k=>canSeePostTag(x,p,k)&&!p.tagAsked?.includes(k))], make: () => ({ kind: 'publicacao', text: clip(p.text || p.words?.lines.join(' ') || '', 160), href: `/p/${p.id}`, person: person(x, p.author), ...(photo && { photo }) }) }); }
  for (const r of d.rsvps.by('user', x.me)) { const e = d.events.get(r.event); if (e && r.state === 'vou' && !e.cancelled && !e.days && e.at < x.now && seesEvent(x, e) && !away.event(e)) all.push({ id: e.id, at: e.at, people: [e.host, ...d.rsvps.by('event', e.id).filter((k) => k.state === 'vou' && eventAssociationVisible(x,e,k.user)).map((k) => k.user)], make: () => ({ kind: 'encontro', text: [e.name, eventLocationVisible(x,e)? e.place : ''].filter(Boolean).join(', '), href: `/eventos/${e.id}`, person: person(x, e.host) }) }); }
  for (const f of friendIds(x, x.me)) { const at = d.edges.get(`amigo:${x.me}>${f}`)?.at; if (at && !away.has(f) && active(x, d.users.get(f))) all.push({ id: f, at, people: [f], make: () => ({ kind: 'amizade', text: '', href: `/nos/${d.users.get(f)?.handle}`, person: person(x, f) }) }); }
  return all;
}
const yearOf = (at: number) => new Date(at).getFullYear();
const PAGE = 24;
const KIND = one('gostos', 'comentarios', 'vistos');
/** Uma publicação só passa a vista se se parou nela, ou se é um vídeo. */
const LOOK = 2500;
const cardOf = (x: Ctx, pid?: string) => { const p = x.db.posts.get(pid); return p && seesPost(x, p) ? postView(x, p, { depth: 0 }) : null; };

export const activity = {
  getActivity: read('posts', obj({ kind: KIND, after: opt(id), /** Procura no texto e no nome de quem publicou. */ q: opt(text(60)), /** Do mais antigo para o mais novo. */ old: opt(bool), /** Só os últimos dias. */ days: opt(int(1, 366)), /** Entre duas datas. */ from: opt(int(0, 9e15)), to: opt(int(0, 9e15)) }), (x, i): T.Page<T.Activity> & { total: number } => {
    let rows: { id: string; at: number; make: () => T.Activity }[] = [];
    if (i.kind === 'gostos') for (const r of x.db.reactions.by('user', x.me)) { const c = x.db.comments.get(r.target), p = c ? c.post : r.target; if (c || x.db.posts.has(p)) rows.push({ id: r.id, at: r.at, make: () => ({ id: r.id, at: r.at, reaction: r.kind, post: cardOf(x, p), ...(c && { comment: { id: c.id, text: clip(c.text || c.gif?.lines.join(' ') || 'Fotografia', 200) } }) }) }); }
    if (i.kind === 'comentarios') for (const c of [...x.db.comments.by('author', x.me), ...x.db.comments.by('veil', x.me)]) rows.push({ id: c.id, at: c.at, make: () => ({ id: c.id, at: c.at, post: cardOf(x, c.post), comment: { id: c.id, text: c.text || c.gif?.lines.join(' ') || 'Fotografia' } }) });
    if (i.kind === 'vistos') for (const v of x.db.views.by('user', x.me)) { const p = x.db.posts.get(v.post); if (p && !v.off && (p.short || v.ms >= LOOK) && seesPost(x, p)) rows.push({ id: v.id, at: v.last ?? v.at, make: () => ({ id: v.id, at: v.last ?? v.at, post: cardOf(x, p.id) }) }); }
    if (i.days) rows = rows.filter((r) => r.at > x.now - i.days! * DAY);
    if (i.from || i.to) rows = rows.filter((r) => r.at >= (i.from ?? 0) && r.at < (i.to ?? Infinity));
    if (i.q) { const q = fold(i.q).split(/\s+/).filter(Boolean); rows = rows.filter((r) => { const k = r.make(), all = fold(`${k.comment?.text ?? ''} ${k.post?.text ?? ''} ${k.post?.author.name ?? ''}`); return q.every((w) => all.includes(w)); }); }
    rows.sort((a, b) => (i.old ? a.at - b.at : b.at - a.at) || (a.id < b.id ? 1 : -1)); const from = i.after ? rows.findIndex((r) => r.id === i.after) + 1 : 0, page = rows.slice(from, from + PAGE);
    return { items: page.map((r) => r.make()), total: rows.length, ...(rows.length > from + PAGE && { next: page.at(-1)!.id }) };
  }),
  /** Retira gostos, apaga comentários ou limpa o que ficou no histórico. Sem `ids`, vai tudo. */
  clearActivity: write('posts', obj({ kind: KIND, ids: opt(list(id, 500)) }), (x, i) => {
    const want = i.ids && new Set(i.ids), ok = (r: { id: string }) => !want || want.has(r.id), touch = new Set([x.me]); let n = 0;
    if (i.kind === 'gostos') for (const r of x.db.reactions.by('user', x.me)) { const p = x.db.posts.get(x.db.comments.get(r.target)?.post ?? r.target); if (!p || !ok(r)) continue; x.db.reactions.del(r.id); touch.add(ownerOf(p)); n++; }
    if (i.kind === 'comentarios') for (const c of [...x.db.comments.by('author', x.me), ...x.db.comments.by('veil', x.me)].filter(ok)) { for (const k of [c, ...x.db.comments.by('post', c.post).filter((r) => r.parent === c.id)]) { x.db.reactions.by('target', k.id).forEach((r) => x.db.reactions.del(r.id)); x.db.comments.del(k.id); } const on = x.db.posts.get(c.post); touch.add(on ? ownerOf(on) : x.me); n++; }
    // Fica a contar como vista, para não somar outra vez nem voltar ao cimo do Início.
    if (i.kind === 'vistos') for (const v of x.db.views.by('user', x.me).filter(ok)) if (!v.off) { x.db.views.patch(v.id, { off: true }); n++; }
    changed(x, [...touch], 'posts'); return { n };
  }),

  /** Neste dia, noutros anos: o que publiquei, onde me marcaram, a que encontros fui e com quem fiz amizade. Sem nada hoje, o que houve por estes dias. */
  getMemories: read('posts', none, (x) => {
    const d = x.db, now = new Date(x.now), away = put(x), gather = (slack: number) => {
      const years = new Map<number, { year: number; posts: T.PostRow[]; events: T.EventRow[]; friends: string[] }>(), of = (at: number) => { const k = new Date(at), same = new Date(k.getFullYear(), now.getMonth(), now.getDate(), 12).getTime(); if (k.getFullYear() >= now.getFullYear() || Math.abs(new Date(k).setHours(12, 0, 0, 0) - same) > slack * DAY + 36e5) return; const y = years.get(k.getFullYear()) ?? { year: k.getFullYear(), posts: [], events: [], friends: [] }; years.set(y.year, y); return y; };
      for (const p of [...d.posts.by('author', x.me), ...d.posts.by('tagged', x.me).filter((k) => k.author !== x.me && canSeePostTag(x,k,x.me)&&!k.tagAsked?.includes(x.me))]) if (p.status === 'publicado' && seesPost(x, p) && !away.post(p) && fond(x, p)) of(p.at)?.posts.push(p);
      for (const r of d.rsvps.by('user', x.me)) { const e = d.events.get(r.event); if (e && r.state === 'vou' && !e.cancelled && !e.days && seesEvent(x, e) && !away.event(e)) of(e.at)?.events.push(e); } for (const f of friendIds(x, x.me)) { const at = d.edges.get(`amigo:${x.me}>${f}`)?.at; if (at && !away.has(f)) of(at)?.friends.push(f); }
      return [...years.values()].sort((a, b) => b.year - a.year);
    };
    const exact = gather(0), list = exact.length ? exact : gather(3);
    return { today: exact.length > 0, years: list.map((y) => ({ year: y.year, posts: y.posts.sort((a, b) => b.at - a.at).slice(0, 12).map((p) => postView(x, p)), events: y.events.map((e) => eventView(x, e)), friends: y.friends.map((f) => person(x, f)) })) };
  }),

  /** O que não quero que me lembrem: uma pessoa, uma publicação ou um encontro. Nada se apaga, só deixa de aparecer aqui. */
  hideMemory: write('posts', obj({ id, on: bool }), (x, i) => {
    const me = need(x.db.users.get(x.me)), now = (me.settings.semMemorias ?? []).filter((k) => k !== i.id); if (i.on && now.length >= 500) throw new Fault('Já tens 500 coisas fora das memórias. Volta a lembrar alguma primeiro.', 'limite');
    x.db.users.patch(x.me, { settings: { ...me.settings, semMemorias: i.on ? [...now, i.id] : now } }); changed(x, [x.me], 'posts', 'me');
  }),
  /** Tudo o que se viveu, ano a ano: publicações, encontros e amizades. Dá para ver só o que se viveu com uma pessoa. */
  getTimeline: read('posts', obj({ who: opt(id), year: opt(int(2000, 3000)), after: opt(id), /** Procura no texto e nos nomes. */ q: opt(text(60)) }), (x, i) => {
    const d = x.db, away = put(x), all = lived(x);
    const met = new Map<string, number>(); for (const k of all) for (const w of new Set(k.people)) if (w !== x.me && friends(x, x.me, w) && active(x, d.users.get(w))) met.set(w, (met.get(w) ?? 0) + 1);
    const year = (at: number) => new Date(at).getFullYear(), rows = all.filter((k) => (!i.who || k.people.includes(i.who)) && (!i.year || year(k.at) === i.year) && (!i.q || ((m) => fold(`${m.text} ${m.person.name}`).includes(fold(i.q!)))(k.make()))).sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1)), { page, next } = cut(rows, i.after, 30);
    return { items: page.map((k) => ({ id: k.id, at: k.at, ...k.make() })), ...(next && { next }), years: [...new Set(all.map((k) => year(k.at)))].sort((a, b) => b - a), people: [...met].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([w]) => person(x, w)), hidden: [...away.ids].flatMap((k) => { const p = d.posts.get(k), e = d.events.get(k); return d.users.has(k) ? [{ id: k, name: person(x, k).name }] : p && seesPost(x, p) ? [{ id: k, name: clip(p.text || p.words?.lines.join(' ') || 'Publicação', 60) }] : e && seesEvent(x, e) ? [{ id: k, name: e.name }] : []; }) };
  }),

  /** Um ano em resumo, só para mim: o que vivi, com quem e quando. As pessoas vêm sem contas, para não parecer uma classificação. */
  getYear: read('posts', obj({ year: int(2000, 3000) }), (x, i) => {
    const d = x.db, all = lived(x).filter((k) => yearOf(k.at) === i.year).sort((a, b) => a.at - b.at), made = all.map((k) => ({ ...k, ...k.make() })), months = Array<number>(12).fill(0), near = new Map<string, number>(), photos: { media: T.MediaUse; by: string; at: number }[] = [];
    for (const k of all) { months[new Date(k.at).getMonth()]!++; for (const w of new Set(k.people)) if (w !== x.me && friends(x, x.me, w) && active(x, d.users.get(w))) near.set(w, (near.get(w) ?? 0) + 1); }
    for (const k of made) if (k.kind === 'publicacao' && k.photo) { const p = d.posts.get(k.id)!; for (const m of p.media) if (m.kind === 'foto' && photos.length < 60) photos.push({ media: { id: m.id, kind: 'foto', ...(m.alt && { alt: m.alt }), ...(m.filter && { filter: m.filter }) }, by: k.person.name, at: p.at }); }
    const short = (k: (typeof made)[number]) => ({ id: k.id, at: k.at, kind: k.kind, text: k.text, href: k.href, person: k.person, ...(k.photo && { photo: k.photo }) }), of = (kind: string) => made.filter((k) => k.kind === kind), groups = d.members.by('user', `membro:${x.me}`).filter((m) => yearOf(m.at) === i.year).map((m) => d.groups.get(m.group)).filter((g): g is T.GroupRow => !!g);
    return { year: i.year, total: all.length, months, posts: of('publicacao').filter((k) => k.person.id === x.me).length, photos, events: of('encontro').map(short).slice(-12), met: of('encontro').length, friends: of('amizade').map((k) => k.person), people: [...near].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([w]) => person(x, w)).sort((a, b) => a.name.localeCompare(b.name, 'pt')), groups: groups.slice(0, 8).map((g) => ({ id: g.id, name: g.name })), ...(made[0] && { first: short(made[0]) }), ...(made.length > 1 && { last: short(made.at(-1)!) }) };
  }),

  /** A história entre dois amigos: só o que os dois já podem ver. */
  getUs: read('people', obj({ who: text(60, 1) }), (x, i) => {
    const u = user(x, i.who); if (u.id === x.me || !friends(x, x.me, u.id) || !friends(x,u.id,x.me) || blocked(x,x.me,u.id)) ban('Esta página é só entre amigos.'); const d = x.db, moments: { id: string; at: number; mine: boolean; kind: 'reacao' | 'comentario' | 'marcacao' | 'mural' | 'resposta'; reaction?: T.Reaction; text: string; href: string }[] = [], label = (p: T.PostRow) => clip(p.text || p.words?.lines.join(' ') || (p.media.length ? 'Fotografia' : 'Publicação'), 110);
    const tally = { mine: { reactions: 0, comments: 0, tags: 0 }, theirs: { reactions: 0, comments: 0, tags: 0 } };
    for (const [a, b, mine] of [[x.me, u.id, true], [u.id, x.me, false]] as const) {
      const t = tally[mine ? 'mine' : 'theirs'];
      for (const r of d.reactions.by('user', a)) { const c = d.comments.get(r.target), p = d.posts.get(c?.post ?? r.target); if (!p || (c ?? p).author !== b || !seesPost(x, p) || (c&&!visibleThreadComment(x,p,c))) continue; t.reactions++; moments.push({ id: r.id, at: r.at, mine, kind: 'reacao', reaction: r.kind, text: c ? clip(c.text || 'Comentário', 110) : label(p), href: `/p/${p.id}` }); }
      for (const c of d.comments.by('author', a)) { const p = d.posts.get(c.post), up = d.comments.get(c.parent); if (!p || c.hidden || !seesPost(x,p) || !visibleThreadComment(x,p,c) || (p.author !== b && up?.author !== b)) continue; t.comments++; moments.push({ id: c.id, at: c.at, mine, kind: up?.author === b && p.author !== b ? 'resposta' : 'comentario', text: clip(c.text || c.gif?.lines.join(' ') || 'Fotografia', 140), href: `/p/${p.id}` }); }
      for (const p of d.posts.by('tagged', b)) if (p.author === a && p.status === 'publicado' && seesPost(x, p) && canSeePostTag(x,p,b)&&!p.tagAsked?.includes(b)) { t.tags++; moments.push({ id: p.id, at: p.at, mine, kind: 'marcacao', text: label(p), href: `/p/${p.id}` }); }
      for (const w of d.wishes.by('to', b)) if (w.from === a) moments.push({ id: w.id, at: w.at, mine, kind: 'mural', text: clip(w.text, 140), href: '/aniversarios' });
    }
    const mine = d.members.by('user', `membro:${x.me}`).filter((m) => memberOf(x, m.group, u.id)).map((m) => d.groups.get(m.group)).filter((g): g is T.GroupRow => !!g&&groupAssociationVisible(x,g,u.id)), events = d.rsvps.by('user', x.me).filter((r) => r.state === 'vou' && d.rsvps.get(`${r.event}:${u.id}`)?.state === 'vou').map((r) => d.events.get(r.event)).filter((e): e is T.EventRow => !!e && !e.cancelled && seesEvent(x, e) && eventAssociationVisible(x,e,u.id)).sort((a, b) => b.at - a.at);
    const chat = d.chatMembers.by('user', x.me).map((m) => d.chats.get(m.chat)).find((c) => c?.kind==='privada'&&!c.secret&&seat(x,c)?.state==='ativa'&&seat(as(x,u.id),c)?.state==='ativa'), ownSeat=chat&&seat(x,chat), common = mutuals(x, u.id);
    const said = chat&&ownSeat ? d.messages.by('chat',chat.id).filter(m=>m.kind!=='sistema'&&!m.deleted&&!m.due&&visible(x,m,ownSeat)) : [], met = events.find((e) => !e.days && endOf(e) < x.now);
    const since = d.edges.get(`amigo:${x.me}>${u.id}`)!.at, both = lived(x).filter((k) => k.people.includes(u.id) && (k.id !== u.id)).sort((a, b) => a.at - b.at), years = [...new Set([yearOf(since), ...both.map((k) => yearOf(k.at)), ...moments.map((m) => yearOf(m.at))])].sort((a, b) => a - b);
    /** Um capítulo por ano, com o que mais o marcou. O primeiro é sempre o de quando ficaram amigos. */
    const chapters = years.map((year) => { const here = both.filter((k) => yearOf(k.at) === year).map((k) => ({ id: k.id, at: k.at, ...k.make() })), said = moments.filter((m) => yearOf(m.at) === year).sort((a, b) => b.at - a.at), met = here.filter((k) => k.kind === 'encontro'), shots = here.flatMap((k) => (k.photo ? [{ id: k.photo, href: k.href }] : [])), talk = said.filter((m) => m.kind !== 'reacao').length;
      const mark = met.length && met.length * 4 >= Math.max(shots.length * 2, talk) ? 'encontros' : shots.length * 2 >= Math.max(2, talk) ? 'fotografias' : talk ? 'conversas' : said.length ? 'reacoes' : 'calmo';
      return { year, mark: mark as 'encontros' | 'fotografias' | 'conversas' | 'reacoes' | 'calmo', began: yearOf(since) === year, events: met.map((k) => ({ id: k.id, at: k.at, text: k.text, href: k.href })).slice(0, 6), met: met.length, photos: shots.slice(0, 4), shots: shots.length, talk, moments: said.slice(0, 30) }; });
    return { person: person(x, u), since, chapters, /** A última vez que falaram e que estiveram juntos num encontro. */ talked: said.reduce((n, m) => Math.max(n, m.at), 0), ...(met && { met: { id: met.id, name: met.name, at: met.at } }), ...tally, messages: said.length, moments: moments.sort((a, b) => b.at - a.at).slice(0, 60), groups: mine.map((g) => groupView(x, g)).slice(0, 12), events: events.slice(0, 12).map((e) => eventView(x, e)), mutual: common.length, common: common.slice(0, 8).map((k) => person(x, k)) };
  }),

  getTag: read('posts', obj({ tag: text(40, 1) }), (x, i) => { const tag = fold(i.tag), all = x.db.posts.all().filter((p) => p.audience === 'publico' && etiquetas(p).includes(tag) && listed(x, p)); return { tag, following: !!x.db.users.get(x.me)?.tags?.includes(tag), posts: all.length, people: new Set(all.map((p) => p.author)).size, friends: friendIds(x, x.me).filter((f) => all.some((p) => p.author === f)).slice(0, 5).map((f) => person(x, f)), /** Publicações por semana, das mais antigas para esta. */ weeks: Array.from({ length: 8 }, (_, k) => all.filter((p) => { const ago = Math.floor((x.now - p.at) / (7 * DAY)); return ago === 7 - k; }).length), /** Quem mais fala disto, sem me contar a mim. */ voices: [...all.reduce((m, p) => (p.author === x.me ? m : m.set(p.author, (m.get(p.author) ?? 0) + 1)), new Map<string, number>())].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k]) => person(x, k)), /** Etiquetas que costumam vir com esta. */ near: [...all.reduce((m, p) => { for (const h of new Set(hashtags(p.text))) if (h !== tag) m.set(h, (m.get(h) ?? 0) + 1); return m; }, new Map<string, number>())].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([h]) => h) }; }),
  followTag: write('posts', obj({ tag: text(40, 2), on: bool }), (x, i) => { const tag = fold(i.tag).replace(/^#/, ''), me = need(x.db.users.get(x.me)), tags = (me.tags ?? []).filter((t) => t !== tag); if (!/^[\p{L}\p{N}_]{2,40}$/u.test(tag)) throw new Fault('Essa etiqueta não serve. Usa só letras e números.'); if (i.on && tags.length >= 60) throw new Fault('Já segues sessenta etiquetas. Deixa alguma para seguires esta.', 'limite'); x.db.users.patch(x.me, { tags: i.on ? [tag, ...tags] : tags }); changed(x, [x.me], 'posts', 'me'); }),
};
