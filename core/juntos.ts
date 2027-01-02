// O que se faz a várias mãos: álbuns, cápsulas do tempo e desafios de comunidade.
import { as, blocked, changed, friends, memberOf, minor, notify, person, rank, sealedFor, type Ctx } from './ctx';
import { Fault, list, text } from './schema';
import { mediaIn, useMedia, withoutMediaTags } from './stories';
import { DAY, newId } from './text';
import { seesEvent } from './events';
import type * as T from './types';

export const MAX = 300, drop = (x: Ctx, ids: string[]) => { if (!ids.length) return; ids.forEach((k) => x.db.media.del(k)); x.env.dropMedia(ids); };
/** Só se convidam amigos que não me bloquearam. */
export const mates = (x: Ctx, ids: string[]) => [...new Set(ids)].filter((k) => k !== x.me && friends(x, x.me, k) && !blocked(x, x.me, k));
export const looks = (media: { kind: string }[]) => { if (media.some((m) => m.kind !== 'foto' && m.kind !== 'video')) throw new Fault('No álbum entram fotografias e vídeos.'); };

// ---------- álbuns ----------
export const crew = (a: T.AlbumRow) => [a.user, ...a.with];
export const inAlbum = (x: Ctx, a: T.AlbumRow) => crew(a).includes(x.me) || (!!a.group && !!memberOf(x, a.group) && a.at >= sealedFor(x, x.db.groups.get(a.group)));
export const albumRow = (x: Ctx, aid: string) => { const a = x.db.albums.get(aid); if (!a || !inAlbum(x, a) || blocked(x, x.me, a.user)) throw new Fault('Este álbum já não existe ou não é para ti.', 'nada'); return a; };
export const runs = (x: Ctx, a: T.AlbumRow) => a.user === x.me || (!!a.group && rank(memberOf(x, a.group)) >= 1);
export const shots = (x: Ctx, a: T.AlbumRow) => a.photos.filter((p) => !blocked(x, x.me, p.by));
export const albumView = (x: Ctx, a: T.AlbumRow) => { const all = shots(x, a), g = x.db.groups.get(a.group); return { id: a.id, name: a.name, about: a.about ?? '', owner: person(x, a.user), with: a.with.map((k) => person(x, k)), count: all.length, last: a.last, cover: all.filter((p) => p.media.kind === 'foto').slice(-4).reverse().sort((p, q) => Number(q.media.id === a.cover) - Number(p.media.id === a.cover)).map((p) => p.media.id).concat(a.cover && all.some((p) => p.media.id === a.cover) && !all.filter((p) => p.media.kind === 'foto').slice(-4).some((p) => p.media.id === a.cover) ? [a.cover] : []).sort((p, q) => Number(q === a.cover) - Number(p === a.cover)).slice(0, 4), canEdit: runs(x, a), ...(g && { group: { id: g.id, name: g.name } }) }; };
export const tellAlbum = (x: Ctx, a: T.AlbumRow) => changed(x, a.group ? x.db.members.by('group', `membro:${a.group}`).map((m) => m.user) : crew(a), 'albums');
export function eraseAlbum(x: Ctx, aid: string) { const a = x.db.albums.get(aid); if (!a) return; drop(x, a.photos.map((p) => p.media.id)); x.db.albums.del(aid); }
/** As legendas que alguém escreveu nas fotografias dos outros também saem com essa pessoa. */
export const unsaid = (photos: T.AlbumRow['photos'], who: string) => photos.map((p) => { if (p.sayBy !== who) return p; const { say: _s, sayBy: _b, ...rest } = p; return rest; });
/** O sítio de um momento só se marca e só se vê a partir dos 18, como no mapa de amigos. */
export const grown = (x: Ctx) => !minor(x, x.db.users.get(x.me)!);
/** Sair leva as próprias fotografias. O álbum passa a outra pessoa, ou acaba se não ficar ninguém. */
export function quitAlbum(x: Ctx, a: T.AlbumRow, who: string) {
  drop(x, a.photos.filter((p) => p.by === who).map((p) => p.media.id)); const rest = crew(a).filter((k) => k !== who), photos = unsaid(a.photos.filter((p) => p.by !== who), who), next = a.user === who ? rest[0] ?? (a.group ? x.db.members.by('group', `membro:${a.group}`).find((m) => m.user !== who)?.user : undefined) : a.user;
  if (next) x.db.albums.patch(a.id, { user: next, with: rest.filter((k) => k !== next), photos }); else eraseAlbum(x, a.id);
}

// ---------- cápsulas ----------
export const holders = (c: T.CapsuleRow) => [c.user, ...c.with];
export const capsuleRow = (x: Ctx, cid: string) => { const c = x.db.capsules.get(cid); if (!c || !holders(c).includes(x.me)) throw new Fault('Esta cápsula já não existe ou não é para ti.', 'nada'); return c; };
/** O encontro só se diz a quem o pode ver. */
const eventOf = (x: Ctx, c: T.CapsuleRow) => { const e = x.db.events.get(c.event); return e && !e.cancelled && seesEvent(x, e) ? { event: { id: e.id, name: e.name } } : {}; };
/** Já toda a gente pôs a sua parte. */
const full = (c: T.CapsuleRow) => c.how === 'todos' && c.with.length > 0 && holders(c).every((k) => c.parts.some((p) => p.by === k));
/** Fechada, diz só quem lá pôs alguma coisa e quando abre. Nem quem a fez volta a ler antes do dia. */
export const capsuleView = (x: Ctx, c: T.CapsuleRow) => { const open = c.open <= x.now, parts = c.parts.filter((p) => !blocked(x, x.me, p.by)); return { id: c.id, title: c.title, at: c.at, open: c.open, opened: open, ...(c.how && { how: c.how }), ...eventOf(x, c), mine: c.user === x.me, owner: person(x, c.user), with: c.with.map((k) => person(x, k)), from: [...new Set(parts.map((p) => p.by))].map((k) => person(x, k)), added: c.parts.some((p) => p.by === x.me), parts: open ? parts.map((p) => ({ id: p.id, person: person(x, p.by), text: p.text, media: p.media.map(withoutMediaTags), at: p.at })) : [] }; };
export const PART = { text: text(3000), media: list(mediaIn, 10) };
export function putIn(x: Ctx, i: { text: string; media: { id: string }[] }): T.CapsuleRow['parts'][number] { if (!i.text && !i.media.length) throw new Fault('Escreve qualquer coisa ou junta fotografias para guardar.'); const media = i.media.map((m) => useMedia(x, m as never)); looks(media); return { id: newId('cp'), by: x.me, text: i.text, media, at: x.now }; }
export function quitCapsule(x: Ctx, c: T.CapsuleRow, who: string) {
  drop(x, c.parts.filter((p) => p.by === who).flatMap((p) => p.media.map((m) => m.id))); const rest = holders(c).filter((k) => k !== who), parts = c.parts.filter((p) => p.by !== who);
  if (rest.length && parts.length) x.db.capsules.patch(c.id, { user: c.user === who ? rest[0]! : c.user, with: rest.filter((k) => k !== (c.user === who ? rest[0] : c.user)), parts }); else { drop(x, parts.flatMap((p) => p.media.map((m) => m.id))); x.db.capsules.del(c.id); }
}
/** Abre o que já chegou à hora e avisa uma vez quem lá está. Se o encontro mudou de dia, a cápsula vai atrás; se foi desmarcado, fica o dia que tinha. */
export function openCapsules(x: Ctx) {
  for (const k of x.db.capsules.by('closed', 'sim')) {
    let c = k; const e = c.how === 'encontro' ? x.db.events.get(c.event) : undefined;
    if (e && !e.cancelled && e.at !== c.open && c.open > x.now) { c = x.db.capsules.patch(c.id, { open: e.at }); changed(x, holders(c), 'albums'); }
    if (c.open > x.now && full(c)) c = x.db.capsules.patch(c.id, { open: x.now });
    if (c.open > x.now) continue; x.db.capsules.patch(c.id, { told: true }); for (const u of holders(c)) notify(as(x, 'sistema'), u, 'capsula', { href: `/memorias?ver=capsulas&id=${c.id}`, key: c.id, name: c.title }); changed(x, holders(c), 'albums');
  }
}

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
    for (const u of who) notify(as(x, 'sistema'), u, 'desafioFim', { href: `/grupos/${c.group}?ver=desafios&desafio=${c.id}`, key: c.id, name: c.title, text: `Participaram ${who.length} pessoas, com ${posts.length} publicações. ${posts.some((p) => p.media.some((m) => m.kind === 'foto' || m.kind === 'video')) ? 'O álbum com as fotografias de todos já está pronto.' : 'Vai ver o que fizeram.'}` }); }
}
export const challengeOver = (x: Ctx, c: T.ChallengeRow) => !!c.ended || c.until <= x.now;
/** Quem sai da comunidade sai também das equipas dos desafios. Uma equipa sem ninguém desaparece. */
export function quitTeams(x: Ctx, who: string, gid: string) { for (const c of x.db.challenges.by('group', gid)) if (c.teams?.some((k) => k.people.includes(who) || k.asked.includes(who))) x.db.challenges.patch(c.id, { teams: c.teams.map((k) => ({ ...k, people: k.people.filter((u) => u !== who), asked: k.asked.filter((u) => u !== who) })).filter((k) => k.people.length) }); }
