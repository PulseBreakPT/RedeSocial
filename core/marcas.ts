// Marcas pessoais: o que cada um guarda, põe à frente, cala ou pede para lhe lembrarem. Só o próprio as vê.
import { seat } from './chats';
import { byline, age, active, as, ban, blocked, canSeeGroup, changed, limit, need, notify, person, rank, memberOf, read, seesPost, seesStory, postRow, write, type Ctx } from './ctx';
import { seesEvent } from './events';
import { callPairAllowed, liveAudienceAllowed } from './rooms';
import { postView, topicsOf, allowsPostPlace, safePostPlace } from './posts';
import { candidatas, deles } from './recentes';
import { bool, Fault, id, int, list, none, obj, one, opt, text } from './schema';
import { clip, DAY, hashtags, newId } from './text';
import { LIVE_TOPICS, MARKS } from './types';
import type * as T from './types';

export const marked = (x: Ctx, kind: T.MarkKind, target: string, who = x.me) => x.db.marks.has(`${who}:${kind}:${target}`);
export const marksOf = (x: Ctx, kind: T.MarkKind, who = x.me) => x.db.marks.by('user', `${who}:${kind}`);
/** O que está por trás da marca: nome e caminho. Nada, se já não existir ou se eu tiver deixado de o poder ver. */
function behind(x: Ctx, kind: T.MarkKind, target: string): { name: string; href: string } | undefined {
  const d = x.db;
  if (kind === 'evento' || kind === 'lembraEvento') { const e = d.events.get(target); return e && seesEvent(x, e) ? { name: e.name, href: `/eventos/${e.id}` } : undefined; }
  if (kind === 'grupo' || kind === 'verGrupo' || kind === 'semGrupo' || kind === 'calaGrupo' || kind === 'tudoGrupo') { const g = d.groups.get(target); return g && (g.privacy !== 'secreto' || canSeeGroup(x, g)) ? { name: g.name, href: `/grupos/${g.id}` } : undefined; }
  if (kind === 'canal') { const c = d.chats.get(target); return c?.group && seat(x, c) ? { name: c.name ?? 'canal', href: `/grupos/${c.group}/canais/${c.id}` } : undefined; }
  if (kind === 'pessoa' || kind === 'lembraAnos') { const u = d.users.get(target); return active(x, u) && !blocked(x, x.me, u.id) ? { name: u.name, href: `/perfil/${u.handle}` } : undefined; }
  if (kind === 'som') { const p = d.posts.get(target); return p?.short && seesPost(x, p) ? { name: d.users.get(p.author)?.name ?? '', href: `/som/${p.id}` } : undefined; }
  if (kind === 'semTendencia') return { name: `#${target}`, href: `/etiqueta/${encodeURIComponent(target)}` };
  if (kind === 'momento') { const p = d.posts.get(target), s = d.stories.get(target); return p && seesPost(x, p) ? { name: clip(p.text || 'Fotografia ou vídeo', 60), href: `/p/${p.id}` } : s && seesStory(x, s) ? { name: clip(s.text || 'História', 60), href: '/memorias' } : undefined; }
  if (kind === 'responder') { const m = d.messages.get(target), c = m && d.chats.get(m.chat); return m && c && !m.deleted && !m.hiddenFor.includes(x.me) && seat(x, c) ? { name: d.users.get(m.from)?.name ?? '', href: `${c.group ? `/grupos/${c.group}/canais/${c.id}` : `/mensagens/${c.id}`}?em=${m.id}` } : undefined; }
  const l = d.lives.get(target); return l && seesLive(x, l) ? { name: l.title, href: '/diretos' } : undefined;
}
export const seesLive = (x:Ctx,l:T.LiveRow)=>liveAudienceAllowed(x,l.host,l.group,l.audience);
const liveView = (x: Ctx, l: T.LiveRow) => ({ id: l.id, title: l.title, at: l.at, host: person(x, l.host), audience: l.audience, mine: l.host === x.me, remind: marked(x, 'direto', l.id), waiting: x.db.marks.by('target', `direto:${l.id}`).length, ...(l.topic && { topic: l.topic }), ...(l.group && x.db.groups.has(l.group) && { group: { id: l.group, name: x.db.groups.get(l.group)!.name } }) });
const WHEN = new Set<T.MarkKind>(['lembraEvento', 'lembraAnos', 'responder', 'direto']);
const TOPICS: Partial<Record<T.MarkKind, T.Topic[]>> = { evento: ['events'], lembraEvento: ['events'], lembraAnos: ['people'], pessoa: ['people'], semTendencia: ['posts'], direto: ['rooms'], som: ['posts'], responder: ['chats'], canal: ['chats'] };

export const marcas = {
  mark: write('me', obj({ kind: one(...MARKS), target: id, on: bool, /** Hora a que se quer o lembrete. */ when: opt(int(0, 9e15)) }), (x, i) => {
    const key = `${x.me}:${i.kind}:${i.target}`; if (!i.on) { x.db.marks.del(key); changed(x, [x.me], 'me', ...(TOPICS[i.kind] ?? ['groups'])); return; } limit(x, 'marca', 120); need(behind(x, i.kind, i.target));
    const when = i.kind === 'direto' ? need(x.db.lives.get(i.target)).at : i.when; if (WHEN.has(i.kind) && (!when || when <= x.now || when > x.now + 366 * DAY)) throw new Fault('Escolhe uma hora no próximo ano.');
    if (marksOf(x, i.kind).length >= 500) throw new Fault('Já tens muitas marcas destas. Tira algumas primeiro.', 'limite');
    x.db.marks.put({ id: key, user: x.me, kind: i.kind, target: i.target, at: x.now, ...(WHEN.has(i.kind) && { when: when! }) }); changed(x, [x.me], 'me', ...(TOPICS[i.kind] ?? ['groups']));
  }),
  getMarks: read('me', obj({ kind: one(...MARKS) }), (x, i) => marksOf(x, i.kind).sort((a, b) => b.at - a.at).flatMap((m) => { const b = behind(x, i.kind, m.target); return b ? [{ target: m.target, at: m.at, ...b, ...(m.when && { when: m.when }) }] : []; })),
  getKeptPeople: read('people', none, (x) => marksOf(x, 'pessoa').sort((a, b) => b.at - a.at).flatMap((m) => (behind(x, 'pessoa', m.target) ? [person(x, m.target)] : []))),

  /** O que mandei esconder: publicações e sugestões de pessoas, para poder voltar atrás. */
  getHidden: read('posts', none, (x) => {
    const all = x.db.hides.by('user', x.me).sort((a, b) => b.at - a.at); return {
      posts: all.flatMap((h) => { const p = h.id === `${x.me}:${h.target}` ? x.db.posts.get(h.target) : undefined; return p && seesPost(x, p) ? [{ at: h.at, id: p.id, who: byline(x, p), text: clip(p.text || p.words?.lines.join(' ') || 'Fotografia ou vídeo', 120) }] : []; }).slice(0, 100),
      people: all.flatMap((h) => { const u = h.id === `${x.me}:${h.target}` ? x.db.users.get(h.target) : undefined; return active(x, u) && !blocked(x, x.me, u.id) ? [{ at: h.at, who: person(x, u) }] : []; }).slice(0, 100),
    };
  }),
  unhidePerson: write('people', obj({ who: id }), (x, i) => { x.db.hides.del(`${x.me}:${i.who}`); changed(x, [x.me], 'people', 'posts'); }),
  /** Outras publicações sobre o mesmo: pelas etiquetas, pelos assuntos, pela comunidade e por quem publicou. */
  getRelated: read('posts', obj({ id }), (x, i) => {
    const p = postRow(x, i.id), tags = new Set(hashtags(p.text)), about = new Set(topicsOf(p.text)), root = p.chain?.id ?? p.id;
    return [...new Set([...candidatas(x), ...deles(x, [p.author]), ...(p.group ? x.db.posts.by('group', p.group) : [])])].filter((k) => k.id !== p.id && k.chain?.id !== root && k.id !== root && !k.repost && !k.chain && k.status === 'publicado' && k.audience !== 'eu' && k.at <= x.now && seesPost(x, k) && !x.db.hides.has(`${x.me}:${k.id}`) && !x.db.edges.has(`silencia:${x.me}>${k.author}`))
      .map((k) => ({ k, n: hashtags(k.text).filter((t) => tags.has(t)).length * 4 + topicsOf(k.text).filter((t) => about.has(t)).length * 2 + Number(!!p.group && k.group === p.group) * 1.5 + Number(k.author === p.author) })).filter((r) => r.n >= 2).sort((a, b) => b.n - a.n || b.k.at - a.k.at).slice(0, 6).map((r) => postView(x, r.k));
  }),
  /** Uma cópia para eu mexer: o texto, a sondagem e quem vê. Os ficheiros ficam só na original. */
  copyPost: write('posts', obj({ id }), (x, i) => {
    limit(x, 'publicar', 12); const p = postRow(x, i.id); if (p.author !== x.me) ban('Só dá para duplicar o que é teu.'); if (!p.text && !p.poll && !p.words) throw new Fault('Esta publicação só tem ficheiros: não há texto para duplicar.');
    const n = x.db.posts.put({ id: newId('p'), author: x.me, at: x.now, created: x.now, text: p.text, audience: p.audience, status: 'rascunho', media: [], tagged: [], co: [], coAsked: [], edits: [], comments: p.comments, views: 0, ...(p.poll && { poll: { options: p.poll.options, ...(p.poll.multi && { multi: true }), ...(p.poll.open && { open: true }) } }), ...(p.words && { words: p.words, short: true }), ...(p.music && { music: p.music }), ...((p.pendingPlace || p.place) && allowsPostPlace(x,p) && { pendingPlace: safePostPlace(p.pendingPlace || p.place) }), ...(p.group && memberOf(x, p.group) && { group: p.group }), ...(p.question && { question: true }), ...(p.warn && { warn: p.warn, sensitive: true }), ...(p.but && { but: p.but }) });
    changed(x, [x.me], 'posts'); return postView(x, n);
  }),
  /** Se uma pessoa em concreto vê uma publicação minha, e porquê. */
  checkSight: read('posts', obj({ id, who: id }), (x, i) => {
    const p = postRow(x, i.id); if (p.author !== x.me) ban('Só dá para fazer isto com o que é teu.'); const y = as(x, need(x.db.users.get(i.who)).id), sees = seesPost(y, p);
    return { sees, person: person(x, i.who), comment: sees && postView(y, p, { depth: 0 }).canComment, why: sees ? undefined : blocked(x, x.me, i.who) ? 'bloqueio' as const : p.but?.includes(i.who) ? 'escondida' as const : p.group ? 'grupo' as const : p.status !== 'publicado' ? 'fora' as const : 'audiencia' as const };
  }),

  // ---------- diretos marcados ----------
  getLives: read('rooms', none, (x) => x.db.lives.all().filter((l) => l.at > x.now - 3 * 36e5 && seesLive(x, l)).sort((a, b) => a.at - b.at).slice(0, 60).map((l) => liveView(x, l))),
  planLive: write('rooms', obj({ title: text(80, 3), at: int(0, 9e15), audience: one('publico', 'amigos'), group: opt(id), topic: opt(one(...LIVE_TOPICS)) }), (x, i) => {
    limit(x, 'evento', 10, 36e5); if (i.at <= x.now || i.at > x.now + 90 * DAY) throw new Fault('Escolhe uma hora nos próximos 90 dias.'); if (i.group && !memberOf(x, i.group)) ban('Só quem é da comunidade marca diretos aqui.'); if (x.db.lives.all().filter((l) => l.host === x.me && l.at > x.now).length >= 10) throw new Fault('Já tens dez diretos marcados. Faz primeiro algum.', 'limite');
    if(!callPairAllowed(x,x.me,x.me))ban('Os diretos não estão disponíveis para a tua conta.');
    if(!(age(x.db.users.get(x.me)!.birth,x.now)>=18)){
      if(i.group)ban('Até aos 18 anos só podes marcar diretos para amigos.');
      i.audience='amigos';
    }
    const l = x.db.lives.put({ id: newId('lv'), host: x.me, title: i.title, at: i.at, audience: i.audience, ...(i.group && { group: i.group }), ...(i.topic && { topic: i.topic }) }); x.db.marks.put({ id: `${x.me}:direto:${l.id}`, user: x.me, kind: 'direto', target: l.id, at: x.now, when: l.at }); changed(x, [x.me], 'rooms'); return { id: l.id };
  }),
  dropLive: write('rooms', obj({ id }), (x, i) => { const l = need(x.db.lives.get(i.id), 'Este direto já não está marcado.'); if (l.host !== x.me && !(l.group && rank(memberOf(x, l.group)) >= 1)) ban('Este direto não é teu.'); const who = x.db.marks.by('target', `direto:${l.id}`); who.forEach((m) => x.db.marks.del(m.id)); x.db.lives.del(l.id); for (const m of who) if (m.user!==x.me&&seesLive(as(x,m.user),l)) notify(x, m.user, 'eventoMudou', { href: '/diretos', key: l.id, name: l.title, text: 'O direto foi desmarcado.' }); changed(x, [x.me, ...who.map((m) => m.user)], 'rooms'); }),
  /** Os lembretes que pedi e ainda não chegaram. */
  getReminders: read('me', none, (x) => (['lembraEvento', 'lembraAnos', 'responder', 'direto'] as const).flatMap((kind) => marksOf(x, kind).flatMap((m) => { const b = behind(x, kind, m.target); return b && m.when ? [{ kind, target: m.target, when: m.when, ...b }] : []; })).sort((a, b) => a.when - b.when)),
  unhideAll: write('posts', obj({ ids: list(id, 100, 1) }), (x, i) => { for (const k of i.ids) x.db.hides.del(`${x.me}:${k}`); changed(x, [x.me], 'posts', 'people'); }),
};

/** Lembretes cuja hora chegou: avisa uma vez e desfaz a marca. */
export function remindMarks(x: Ctx) {
  for (const m of x.db.marks.by('due', 'sim')) { if (m.when! > x.now) continue; const y = as(x, m.user), b = behind(y, m.kind, m.target); x.db.marks.del(m.id); if (b) notify(y, m.user, 'guardado', { href: b.href, key: m.target, name: b.name, text: m.kind === 'lembraAnos' ? 'Está quase a fazer anos.' : m.kind === 'responder' ? 'Querias responder a esta mensagem.' : m.kind === 'direto' ? 'O direto está marcado para agora.' : 'O encontro que quiseste lembrar.' }); changed(x, [m.user], 'me'); }
  for (const l of x.db.lives.all()) if (l.at < x.now - DAY) x.db.lives.del(l.id);
}
/** Quando alguém sai, saem as marcas que fez e as que apontavam para a pessoa. */
export function forgetMarks(x: Ctx, who: string) { for (const m of x.db.marks.all()) if (m.user === who || m.target === who) x.db.marks.del(m.id); for (const l of x.db.lives.all()) if (l.host === who) x.db.lives.del(l.id); }
