// O que se faz a várias mãos: álbuns, cápsulas do tempo e desafios de comunidade.
import { as, ban, blocked, changed, friends, limit, memberOf, need, notify, own, person, rank, sealedFor, read, write, canSeeGroup, type Ctx } from './ctx';
import { Fault, id, int, list, none, obj, one, opt, text } from './schema';
import { mediaIn, useMedia, withoutMediaTags } from './stories';
import { DAY, HOUR, newId } from './text';
import type * as T from './types';

const MAX = 300, drop = (x: Ctx, ids: string[]) => { if (!ids.length) return; ids.forEach((k) => x.db.media.del(k)); x.env.dropMedia(ids); };
/** Só se convidam amigos que não me bloquearam. */
const mates = (x: Ctx, ids: string[]) => [...new Set(ids)].filter((k) => k !== x.me && friends(x, x.me, k) && !blocked(x, x.me, k));
const looks = (media: { kind: string }[]) => { if (media.some((m) => m.kind !== 'foto' && m.kind !== 'video')) throw new Fault('No álbum entram fotografias e vídeos.'); };

// ---------- álbuns ----------
const crew = (a: T.AlbumRow) => [a.user, ...a.with];
const inAlbum = (x: Ctx, a: T.AlbumRow) => crew(a).includes(x.me) || (!!a.group && !!memberOf(x, a.group) && a.at >= sealedFor(x, x.db.groups.get(a.group)));
const albumRow = (x: Ctx, aid: string) => { const a = x.db.albums.get(aid); if (!a || !inAlbum(x, a) || blocked(x, x.me, a.user)) throw new Fault('Este álbum já não existe ou não é para ti.', 'nada'); return a; };
const runs = (x: Ctx, a: T.AlbumRow) => a.user === x.me || (!!a.group && rank(memberOf(x, a.group)) >= 1);
const shots = (x: Ctx, a: T.AlbumRow) => a.photos.filter((p) => !blocked(x, x.me, p.by));
const albumView = (x: Ctx, a: T.AlbumRow) => { const all = shots(x, a), g = x.db.groups.get(a.group); return { id: a.id, name: a.name, about: a.about ?? '', owner: person(x, a.user), with: a.with.map((k) => person(x, k)), count: all.length, last: a.last, cover: all.filter((p) => p.media.kind === 'foto').slice(-4).reverse().sort((p, q) => Number(q.media.id === a.cover) - Number(p.media.id === a.cover)).map((p) => p.media.id).concat(a.cover && all.some((p) => p.media.id === a.cover) && !all.filter((p) => p.media.kind === 'foto').slice(-4).some((p) => p.media.id === a.cover) ? [a.cover] : []).sort((p, q) => Number(q === a.cover) - Number(p === a.cover)).slice(0, 4), canEdit: runs(x, a), ...(g && { group: { id: g.id, name: g.name } }) }; };
const tellAlbum = (x: Ctx, a: T.AlbumRow) => changed(x, a.group ? x.db.members.by('group', `membro:${a.group}`).map((m) => m.user) : crew(a), 'albums');
export function eraseAlbum(x: Ctx, aid: string) { const a = x.db.albums.get(aid); if (!a) return; drop(x, a.photos.map((p) => p.media.id)); x.db.albums.del(aid); }
/** Sair leva as próprias fotografias. O álbum passa a outra pessoa, ou acaba se não ficar ninguém. */
export function quitAlbum(x: Ctx, a: T.AlbumRow, who: string) {
  drop(x, a.photos.filter((p) => p.by === who).map((p) => p.media.id)); const rest = crew(a).filter((k) => k !== who), photos = a.photos.filter((p) => p.by !== who), next = a.user === who ? rest[0] ?? (a.group ? x.db.members.by('group', `membro:${a.group}`).find((m) => m.user !== who)?.user : undefined) : a.user;
  if (next) x.db.albums.patch(a.id, { user: next, with: rest.filter((k) => k !== next), photos }); else eraseAlbum(x, a.id);
}

// ---------- cápsulas ----------
const holders = (c: T.CapsuleRow) => [c.user, ...c.with];
const capsuleRow = (x: Ctx, cid: string) => { const c = x.db.capsules.get(cid); if (!c || !holders(c).includes(x.me)) throw new Fault('Esta cápsula já não existe ou não é para ti.', 'nada'); return c; };
/** Fechada, diz só quem lá pôs alguma coisa e quando abre. Nem quem a fez volta a ler antes do dia. */
const capsuleView = (x: Ctx, c: T.CapsuleRow) => { const open = c.open <= x.now, parts = c.parts.filter((p) => !blocked(x, x.me, p.by)); return { id: c.id, title: c.title, at: c.at, open: c.open, opened: open, mine: c.user === x.me, owner: person(x, c.user), with: c.with.map((k) => person(x, k)), from: [...new Set(parts.map((p) => p.by))].map((k) => person(x, k)), added: c.parts.some((p) => p.by === x.me), parts: open ? parts.map((p) => ({ id: p.id, person: person(x, p.by), text: p.text, media: p.media.map(withoutMediaTags), at: p.at })) : [] }; };
const PART = { text: text(3000), media: list(mediaIn, 10) };
function putIn(x: Ctx, i: { text: string; media: { id: string }[] }): T.CapsuleRow['parts'][number] { if (!i.text && !i.media.length) throw new Fault('Escreve qualquer coisa ou junta fotografias para guardar.'); const media = i.media.map((m) => useMedia(x, m as never)); looks(media); return { id: newId('cp'), by: x.me, text: i.text, media, at: x.now }; }
export function quitCapsule(x: Ctx, c: T.CapsuleRow, who: string) {
  drop(x, c.parts.filter((p) => p.by === who).flatMap((p) => p.media.map((m) => m.id))); const rest = holders(c).filter((k) => k !== who), parts = c.parts.filter((p) => p.by !== who);
  if (rest.length && parts.length) x.db.capsules.patch(c.id, { user: c.user === who ? rest[0]! : c.user, with: rest.filter((k) => k !== (c.user === who ? rest[0] : c.user)), parts }); else { drop(x, parts.flatMap((p) => p.media.map((m) => m.id))); x.db.capsules.del(c.id); }
}
/** Chegou o dia: avisa uma vez quem lá está. */
export function openCapsules(x: Ctx) { for (const c of x.db.capsules.by('closed', 'sim')) if (c.open <= x.now) { x.db.capsules.patch(c.id, { told: true }); for (const u of holders(c)) notify(as(x, 'sistema'), u, 'capsula', { href: `/memorias?ver=capsulas&id=${c.id}`, key: c.id, name: c.title }); changed(x, holders(c), 'albums'); } }

// ---------- desafios ----------
export const CHALLENGES = ['fotografia', 'criatividade', 'desporto', 'conhecimento'] as const;
/** Falta uma semana para abrir e ainda há quem não pôs lá nada: um toque, uma vez. */
export function nudgeCapsules(x: Ctx) {
  for (const c of x.db.capsules.by('closed', 'sim')) if (c.open > x.now && c.open <= x.now + 7 * DAY && c.at < x.now - DAY) for (const u of holders(c)) if (!c.parts.some((p) => p.by === u) && !x.db.notices.by('key', `${u}:capsulaFalta:${c.id}`).length) notify(as(x, 'sistema'), u, 'capsulaFalta', { href: `/memorias?ver=capsulas&id=${c.id}`, key: c.id, name: c.title });
}
/** Quando um desafio acaba, quem participou fica a saber quantos foram. Sem vencedores: a graça é ter estado. */
export function closeChallenges(x: Ctx) {
  for (const c of x.db.challenges.all()) { const end = c.ended ?? c.until; if (c.told || end > x.now) continue; x.db.challenges.patch(c.id, { told: true }); if (end < x.now - 2 * DAY) continue;
    const posts = x.db.posts.by('group', c.group).filter((p) => p.challenge === c.id && p.status === 'publicado'), who = [...new Set(posts.map((p) => p.author))]; if (who.length < 2) continue;
    for (const u of who) notify(as(x, 'sistema'), u, 'desafioFim', { href: `/grupos/${c.group}?ver=desafios`, key: c.id, name: c.title, text: `Participaram ${who.length} pessoas, com ${posts.length} publicações. Vai ver o que fizeram.` }); }
}
export const challengeOver = (x: Ctx, c: T.ChallengeRow) => !!c.ended || c.until <= x.now;
function challengeView(x: Ctx, c: T.ChallengeRow) {
  const g = need(x.db.groups.get(c.group)), posts = x.db.posts.by('group', g.id).filter((p) => p.challenge === c.id && p.status === 'publicado' && !blocked(x, x.me, p.author)), who = [...new Set(posts.map((p) => p.author))].filter((u) => u !== x.me).sort((a, b) => Number(friends(x, x.me, b)) - Number(friends(x, x.me, a)));
  return { id: c.id, title: c.title, about: c.about, kind: c.kind, at: c.at, until: c.ended ?? c.until, over: challengeOver(x, c), group: { id: g.id, name: g.name }, by: person(x, c.by), n: who.length, who: who.slice(0, 3).map((u) => person(x, u)), mine: posts.some((p) => p.author === x.me), joined: !!memberOf(x, g.id), canEnd: c.by === x.me || rank(memberOf(x, g.id)) >= 1 };
}

export const juntos = {
  getAlbums: read('albums', obj({ group: opt(id) }), (x, i) => (i.group ? (memberOf(x, i.group) ? x.db.albums.by('group', i.group).filter((a) => inAlbum(x, a)) : []) : [...new Map([...x.db.albums.by('user', x.me), ...x.db.members.by('user', `membro:${x.me}`).flatMap((m) => x.db.albums.by('group', m.group)).filter((a) => inAlbum(x, a))].map((a) => [a.id, a])).values()]).filter((a) => !blocked(x, x.me, a.user)).sort((a, b) => b.last - a.last).map((a) => albumView(x, a))),
  getAlbum: read('albums', obj({ id }), (x, i) => { const a = albumRow(x, i.id); return { ...albumView(x, a), canAdd: a.photos.length < MAX, member: crew(a).includes(x.me), photos: shots(x, a).map((p) => ({ media: withoutMediaTags(p.media), by: person(x, p.by), at: p.at, canDrop: p.by === x.me || runs(x, a) })).reverse() }; }),
  saveAlbum: write('albums', obj({ id: opt(id), name: text(60, 1), about: opt(text(200)), with: opt(list(id, 50)), group: opt(id), cover: opt(id) }), (x, i) => {
    const old = i.id ? albumRow(x, i.id) : undefined; if (old && !runs(x, old)) ban('Só quem criou o álbum o pode mudar.'); if (!old) limit(x, 'novoalbum', 10, DAY); const group = old ? old.group : i.group; if (group && !memberOf(x, group)) ban('Só quem é da comunidade junta álbuns.');
    // Quem já lá está fica, mesmo que entretanto a amizade tenha acabado; de novo só entram amigos.
    const others = group ? [] : i.with ? [...new Set([...(old?.with ?? []).filter((k) => i.with!.includes(k)), ...mates(x, i.with)])].filter((k) => k !== old?.user) : old?.with ?? [], fresh = others.filter((k) => !old?.with.includes(k));
    for (const k of old?.with ?? []) if (!others.includes(k)) changed(x, [k], 'albums'); const a = x.db.albums.put({ id: old?.id ?? newId('al'), user: old?.user ?? x.me, name: i.name, with: others, photos: old?.photos ?? [], at: old?.at ?? x.now, last: old?.last ?? x.now, ...((i.about ?? old?.about) && { about: i.about ?? old?.about }), ...(group && { group }), ...((i.cover ?? old?.cover) && { cover: i.cover ?? old?.cover }) } as T.AlbumRow);
    for (const k of fresh) notify(x, k, 'album', { href: `/memorias?ver=albuns&id=${a.id}`, key: a.id, name: a.name }); tellAlbum(x, a); return { id: a.id };
  }),
  addToAlbum: write('albums', obj({ id, media: list(mediaIn, 20, 1) }), (x, i) => {
    const a = albumRow(x, i.id); limit(x, 'album', 40, HOUR); own(x, i.media.map((m) => m.id)); const media = i.media.filter((m) => !a.photos.some((p) => p.media.id === m.id)).map((m) => useMedia(x, m)); looks(media); if (a.photos.length + media.length > MAX) throw new Fault('O álbum já tem 300 fotografias.', 'limite');
    const next = x.db.albums.patch(a.id, { photos: [...a.photos, ...media.map((m) => ({ media: m, by: x.me, at: x.now }))], last: x.now }); if (!a.group) for (const k of crew(a)) if (k !== x.me) notify(x, k, 'albumFotos', { href: `/memorias?ver=albuns&id=${a.id}`, key: a.id, name: a.name }); tellAlbum(x, next);
  }),
  dropFromAlbum: write('albums', obj({ id, media: id }), (x, i) => { const a = albumRow(x, i.id), p = need(a.photos.find((k) => k.media.id === i.media), 'Essa fotografia já não está no álbum.'); if (p.by !== x.me && !runs(x, a)) ban('Esta fotografia não é tua.'); x.db.albums.patch(a.id, { photos: a.photos.filter((k) => k !== p) }); drop(x, [p.media.id]); tellAlbum(x, a); }, true),
  leaveAlbum: write('albums', obj({ id }), (x, i) => { const a = albumRow(x, i.id); if (!a.with.includes(x.me)) ban('Este álbum é teu: podes apagá-lo.'); quitAlbum(x, a, x.me); tellAlbum(x, a); }, true),
  deleteAlbum: write('albums', obj({ id }), (x, i) => { const a = albumRow(x, i.id); if (!runs(x, a)) ban('Só quem criou o álbum o pode apagar.'); eraseAlbum(x, a.id); tellAlbum(x, a); }, true),

  getCapsules: read('albums', none, (x) => x.db.capsules.by('user', x.me).map((c) => capsuleView(x, c)).sort((a, b) => Number(a.opened) - Number(b.opened) || (a.opened ? b.open - a.open : a.open - b.open))),
  saveCapsule: write('albums', obj({ title: text(60, 1), open: int(0, 9e15), with: list(id, 30), ...PART }), (x, i) => {
    if (i.open < x.now + HOUR) throw new Fault('Escolhe um dia que ainda esteja para vir.'); if (i.open > x.now + 25 * 366 * DAY) throw new Fault('25 anos já é muito tempo. Escolhe um dia mais perto.'); limit(x, 'capsula', 10, DAY);
    const c = x.db.capsules.put({ id: newId('cs'), user: x.me, title: i.title, with: mates(x, i.with), open: i.open, at: x.now, parts: [putIn(x, i)] }); for (const k of c.with) notify(x, k, 'capsulaCom', { href: `/memorias?ver=capsulas&id=${c.id}`, key: c.id, name: c.title }); changed(x, holders(c), 'albums'); return { id: c.id };
  }),
  addToCapsule: write('albums', obj({ id, ...PART }), (x, i) => { const c = capsuleRow(x, i.id); if (c.open <= x.now) ban('Esta cápsula já abriu.'); if (c.parts.filter((p) => p.by === x.me).length >= 5) throw new Fault('Já puseste cinco coisas nesta cápsula.', 'limite'); x.db.capsules.patch(c.id, { parts: [...c.parts, putIn(x, i)] }); changed(x, holders(c), 'albums'); }),
  /** Sair leva o que a pessoa lá pôs. Se não sobrar nada, a cápsula acaba. */
  leaveCapsule: write('albums', obj({ id }), (x, i) => { const c = capsuleRow(x, i.id); quitCapsule(x, c, x.me); changed(x, holders(c), 'albums'); }, true),

  getChallenges: read('groups', obj({ group: opt(id) }), (x, i) => x.db.challenges.all().filter((c) => { const g = x.db.groups.get(c.group); return !!g && (i.group ? c.group === i.group && canSeeGroup(x, g) : g.privacy === 'publico' || !!memberOf(x, g.id)) && x.db.members.get(`${g.id}:${x.me}`)?.state !== 'banido' && !blocked(x, x.me, c.by) && (c.ended ?? c.until) > x.now - 30 * DAY; }).map((c) => challengeView(x, c)).filter((c) => i.group || !c.over).sort((a, b) => Number(a.over) - Number(b.over) || Number(b.joined) - Number(a.joined) || (a.over ? b.until - a.until : a.until - b.until)).slice(0, 30)),
  saveChallenge: write('groups', obj({ group: id, title: text(80, 3), about: text(500), kind: one(...CHALLENGES), days: int(1, 60) }), (x, i) => {
    const g = need(x.db.groups.get(i.group), 'Esta comunidade já não existe.'), m = memberOf(x, g.id); if (!m) ban('Só quem é da comunidade lança desafios.'); if (g.askPost && rank(m) < 1) ban('Nesta comunidade, só quem a modera lança desafios.'); if (x.db.challenges.by('group', g.id).filter((c) => !challengeOver(x, c)).length >= 3) throw new Fault('Já há três desafios a decorrer. Espera que acabe um.', 'limite'); limit(x, 'desafio', 5, DAY);
    const c = x.db.challenges.put({ id: newId('dz'), group: g.id, by: x.me, title: i.title, about: i.about, kind: i.kind, at: x.now, until: x.now + i.days * DAY }); changed(x, x.db.members.by('group', `membro:${g.id}`).map((k) => k.user), 'groups'); return { id: c.id };
  }),
  endChallenge: write('groups', obj({ id }), (x, i) => { const c = need(x.db.challenges.get(i.id)); if (c.by !== x.me && rank(memberOf(x, c.group)) < 1) ban('Só quem lançou o desafio é que o pode acabar.'); if (!challengeOver(x, c)) x.db.challenges.patch(c.id, { ended: x.now }); changed(x, x.db.members.by('group', `membro:${c.group}`).map((k) => k.user), 'groups'); }),
};
