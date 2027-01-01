// O que se faz a várias mãos: álbuns, cápsulas do tempo e desafios de comunidade.
import { as, ban, blocked, changed, friends, limit, memberOf, minor, need, notify, own, person, rank, sealedFor, read, write, type Ctx } from './ctx';
import { Fault, id, int, list, none, num, obj, one, opt, text } from './schema';
import { mediaIn, useMedia, withoutMediaTags } from './stories';
import { DAY, HOUR, newId } from './text';
import { eventAssociationVisible, seesEvent } from './events';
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
/** As legendas que alguém escreveu nas fotografias dos outros também saem com essa pessoa. */
export const unsaid = (photos: T.AlbumRow['photos'], who: string) => photos.map((p) => { if (p.sayBy !== who) return p; const { say: _s, sayBy: _b, ...rest } = p; return rest; });
/** O sítio de um momento só se marca e só se vê a partir dos 18, como no mapa de amigos. */
const grown = (x: Ctx) => !minor(x, x.db.users.get(x.me)!);
/** Sair leva as próprias fotografias. O álbum passa a outra pessoa, ou acaba se não ficar ninguém. */
export function quitAlbum(x: Ctx, a: T.AlbumRow, who: string) {
  drop(x, a.photos.filter((p) => p.by === who).map((p) => p.media.id)); const rest = crew(a).filter((k) => k !== who), photos = unsaid(a.photos.filter((p) => p.by !== who), who), next = a.user === who ? rest[0] ?? (a.group ? x.db.members.by('group', `membro:${a.group}`).find((m) => m.user !== who)?.user : undefined) : a.user;
  if (next) x.db.albums.patch(a.id, { user: next, with: rest.filter((k) => k !== next), photos }); else eraseAlbum(x, a.id);
}

// ---------- cápsulas ----------
const holders = (c: T.CapsuleRow) => [c.user, ...c.with];
const capsuleRow = (x: Ctx, cid: string) => { const c = x.db.capsules.get(cid); if (!c || !holders(c).includes(x.me)) throw new Fault('Esta cápsula já não existe ou não é para ti.', 'nada'); return c; };
/** O encontro só se diz a quem o pode ver. */
const eventOf = (x: Ctx, c: T.CapsuleRow) => { const e = x.db.events.get(c.event); return e && !e.cancelled && seesEvent(x, e) ? { event: { id: e.id, name: e.name } } : {}; };
/** Já toda a gente pôs a sua parte. */
const full = (c: T.CapsuleRow) => c.how === 'todos' && c.with.length > 0 && holders(c).every((k) => c.parts.some((p) => p.by === k));
/** Fechada, diz só quem lá pôs alguma coisa e quando abre. Nem quem a fez volta a ler antes do dia. */
const capsuleView = (x: Ctx, c: T.CapsuleRow) => { const open = c.open <= x.now, parts = c.parts.filter((p) => !blocked(x, x.me, p.by)); return { id: c.id, title: c.title, at: c.at, open: c.open, opened: open, ...(c.how && { how: c.how }), ...eventOf(x, c), mine: c.user === x.me, owner: person(x, c.user), with: c.with.map((k) => person(x, k)), from: [...new Set(parts.map((p) => p.by))].map((k) => person(x, k)), added: c.parts.some((p) => p.by === x.me), parts: open ? parts.map((p) => ({ id: p.id, person: person(x, p.by), text: p.text, media: p.media.map(withoutMediaTags), at: p.at })) : [] }; };
const PART = { text: text(3000), media: list(mediaIn, 10) };
function putIn(x: Ctx, i: { text: string; media: { id: string }[] }): T.CapsuleRow['parts'][number] { if (!i.text && !i.media.length) throw new Fault('Escreve qualquer coisa ou junta fotografias para guardar.'); const media = i.media.map((m) => useMedia(x, m as never)); looks(media); return { id: newId('cp'), by: x.me, text: i.text, media, at: x.now }; }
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

export const juntos = {
  getAlbums: read('albums', obj({ group: opt(id) }), (x, i) => (i.group ? (memberOf(x, i.group) ? x.db.albums.by('group', i.group).filter((a) => inAlbum(x, a)) : []) : [...new Map([...x.db.albums.by('user', x.me), ...x.db.members.by('user', `membro:${x.me}`).flatMap((m) => x.db.albums.by('group', m.group)).filter((a) => inAlbum(x, a))].map((a) => [a.id, a])).values()]).filter((a) => !blocked(x, x.me, a.user)).sort((a, b) => b.last - a.last).map((a) => albumView(x, a))),
  getAlbum: read('albums', obj({ id }), (x, i) => { const a = albumRow(x, i.id); return { ...albumView(x, a), canAdd: a.photos.length < MAX, member: crew(a).includes(x.me), photos: shots(x, a).map((p) => ({ media: withoutMediaTags(p.media), by: person(x, p.by), at: p.at, canDrop: p.by === x.me || runs(x, a), ...(p.moment && { moment: p.moment }), ...(p.say && !(p.sayBy && blocked(x, x.me, p.sayBy)) && { say: p.say, ...(p.sayBy && { sayBy: person(x, p.sayBy) }) }) })).reverse(),
    moments: (a.moments ?? []).map((m) => ({ id: m.id, name: m.name, canEdit: m.by === x.me || runs(x, a), ...(m.day && { day: m.day }), ...(grown(x) && { ...(m.place && { place: m.place }), ...(m.lat !== undefined && m.lng !== undefined && { lat: m.lat, lng: m.lng }) }) })).sort((p, q) => (p.day ?? '9').localeCompare(q.day ?? '9')) }; }),
  saveAlbum: write('albums', obj({ id: opt(id), name: text(60, 1), about: opt(text(200)), with: opt(list(id, 50)), group: opt(id), cover: opt(id) }), (x, i) => {
    const old = i.id ? albumRow(x, i.id) : undefined; if (old && !runs(x, old)) ban('Só quem criou o álbum o pode mudar.'); if (!old) limit(x, 'novoalbum', 10, DAY); const group = old ? old.group : i.group; if (group && !memberOf(x, group)) ban('Só quem é da comunidade junta álbuns.');
    // Quem já lá está fica, mesmo que entretanto a amizade tenha acabado; de novo só entram amigos.
    const others = group ? [] : i.with ? [...new Set([...(old?.with ?? []).filter((k) => i.with!.includes(k)), ...mates(x, i.with)])].filter((k) => k !== old?.user) : old?.with ?? [], fresh = others.filter((k) => !old?.with.includes(k));
    for (const k of old?.with ?? []) if (!others.includes(k)) changed(x, [k], 'albums'); const a = x.db.albums.put({ id: old?.id ?? newId('al'), user: old?.user ?? x.me, name: i.name, with: others, photos: old?.photos ?? [], at: old?.at ?? x.now, last: old?.last ?? x.now, ...((i.about ?? old?.about) && { about: i.about ?? old?.about }), ...(group && { group }), ...((i.cover ?? old?.cover) && { cover: i.cover ?? old?.cover }), ...(old?.moments && { moments: old.moments }) } as T.AlbumRow);
    for (const k of fresh) notify(x, k, 'album', { href: `/memorias?ver=albuns&id=${a.id}`, key: a.id, name: a.name }); tellAlbum(x, a); return { id: a.id };
  }),
  addToAlbum: write('albums', obj({ id, media: list(mediaIn, 20, 1), moment: opt(id) }), (x, i) => {
    const a = albumRow(x, i.id), moment = i.moment && a.moments?.some((m) => m.id === i.moment) ? i.moment : undefined; limit(x, 'album', 40, HOUR); own(x, i.media.map((m) => m.id)); const media = i.media.filter((m) => !a.photos.some((p) => p.media.id === m.id)).map((m) => useMedia(x, m)); looks(media); if (a.photos.length + media.length > MAX) throw new Fault('O álbum já tem 300 fotografias.', 'limite');
    const next = x.db.albums.patch(a.id, { photos: [...a.photos, ...media.map((m) => ({ media: m, by: x.me, at: x.now, ...(moment && { moment }) }))], last: x.now }); if (!a.group) for (const k of crew(a)) if (k !== x.me) notify(x, k, 'albumFotos', { href: `/memorias?ver=albuns&id=${a.id}`, key: a.id, name: a.name }); tellAlbum(x, next);
  }),
  dropFromAlbum: write('albums', obj({ id, media: id }), (x, i) => { const a = albumRow(x, i.id), p = need(a.photos.find((k) => k.media.id === i.media), 'Essa fotografia já não está no álbum.'); if (p.by !== x.me && !runs(x, a)) ban('Esta fotografia não é tua.'); x.db.albums.patch(a.id, { photos: a.photos.filter((k) => k !== p) }); drop(x, [p.media.id]); tellAlbum(x, a); }, true),
  /** Um momento junta as fotografias de uma parte: a viagem de ida, a praia, o jantar. Qualquer um do álbum os faz; só quem o fez, ou quem trata do álbum, os muda. */
  saveMoment: write('albums', obj({ album: id, id: opt(id), name: text(60, 1), day: opt(text(10)), place: opt(text(60)), spot: opt(obj({ lat: num(-90, 90), lng: num(-180, 180) })), photos: opt(list(id, MAX)) }), (x, i) => {
    const a = albumRow(x, i.album), all = a.moments ?? [], old = i.id ? need(all.find((m) => m.id === i.id), 'Esse momento já não existe.') : undefined; if (old && old.by !== x.me && !runs(x, a)) ban('Só quem fez este momento o pode mudar.'); if (!old && all.length >= 40) throw new Fault('Este álbum já tem 40 momentos.', 'limite'); limit(x, 'album', 40, HOUR);
    if (i.day && (!/^\d{4}-\d\d-\d\d$/.test(i.day) || Number.isNaN(Date.parse(i.day)))) throw new Fault('Escolhe um dia que exista.'); if ((i.place || i.spot) && !grown(x)) ban('Os sítios dos momentos são só a partir dos 18 anos.');
    // Uns duzentos metros chegam para se ver a zona, e não dizem a porta de ninguém.
    const near = (n: number) => Math.round(n * 500) / 500, row = { id: old?.id ?? newId('mo'), name: i.name, by: old?.by ?? x.me, ...(i.day && { day: i.day }), ...(grown(x) ? { ...(i.place && { place: i.place }), ...(i.spot && { lat: near(i.spot.lat), lng: near(i.spot.lng) }) } : { ...(old?.place && { place: old.place }), ...(old?.lat !== undefined && { lat: old.lat, lng: old.lng! }) }) }, take = new Set(i.photos);
    tellAlbum(x, x.db.albums.patch(a.id, { moments: old ? all.map((m) => (m === old ? row : m)) : [...all, row], ...(i.photos && { photos: a.photos.map((p) => { if (take.has(p.media.id)) return { ...p, moment: row.id }; return p; }) }) })); return { id: row.id };
  }),
  /** As fotografias ficam no álbum, só deixam de estar juntas. */
  dropMoment: write('albums', obj({ album: id, id }), (x, i) => { const a = albumRow(x, i.album), m = need(a.moments?.find((k) => k.id === i.id), 'Esse momento já não existe.'); if (m.by !== x.me && !runs(x, a)) ban('Só quem fez este momento o pode desfazer.'); tellAlbum(x, x.db.albums.patch(a.id, { moments: a.moments!.filter((k) => k !== m), photos: a.photos.map((p) => { if (p.moment !== m.id) return p; const { moment: _m, ...rest } = p; return rest; }) })); }, true),
  /** As legendas são de todos: quem sabe o nome da praia escreve-o. Vê-se quem a escreveu por último. */
  captionPhoto: write('albums', obj({ id, media: id, text: text(200) }), (x, i) => { const a = albumRow(x, i.id), p = need(a.photos.find((k) => k.media.id === i.media && !blocked(x, x.me, k.by)), 'Essa fotografia já não está no álbum.'); limit(x, 'legenda', 120, HOUR); tellAlbum(x, x.db.albums.patch(a.id, { photos: a.photos.map((k) => { if (k !== p) return k; const { say: _s, sayBy: _b, ...rest } = k; return i.text ? { ...rest, say: i.text, sayBy: x.me } : rest; }) })); }),
  leaveAlbum: write('albums', obj({ id }), (x, i) => { const a = albumRow(x, i.id); if (!a.with.includes(x.me)) ban('Este álbum é teu: podes apagá-lo.'); quitAlbum(x, a, x.me); tellAlbum(x, a); }, true),
  deleteAlbum: write('albums', obj({ id }), (x, i) => { const a = albumRow(x, i.id); if (!runs(x, a)) ban('Só quem criou o álbum o pode apagar.'); eraseAlbum(x, a.id); tellAlbum(x, a); }, true),

  getCapsules: read('albums', none, (x) => x.db.capsules.by('user', x.me).map((c) => capsuleView(x, c)).sort((a, b) => Number(a.opened) - Number(b.opened) || (a.opened ? b.open - a.open : a.open - b.open))),
  saveCapsule: write('albums', obj({ title: text(60, 1), open: int(0, 9e15), with: list(id, 30), how: opt(one('dia', 'encontro', 'todos')), event: opt(id), ...PART }), (x, i) => {
    const e = i.how === 'encontro' ? need(x.db.events.get(i.event), 'Escolhe o encontro em que se abre.') : undefined; if (e && (e.cancelled || e.days?.length || !seesEvent(x, e) || (e.host !== x.me && x.db.rsvps.get(`${e.id}:${x.me}`)?.state !== 'vou'))) throw new Fault('Escolhe um encontro a que vais e que já tenha dia.'); if (e) i = { ...i, open: e.at };
    if (i.how === 'todos' && !mates(x, i.with).length) throw new Fault('Para abrir quando todos puserem a sua parte, escolhe com quem a fazes.');
    if (i.open < x.now + HOUR) throw new Fault('Escolhe um dia que ainda esteja para vir.'); if (i.open > x.now + 25 * 366 * DAY) throw new Fault('25 anos já é muito tempo. Escolhe um dia mais perto.'); limit(x, 'capsula', 10, DAY);
    const c = x.db.capsules.put({ id: newId('cs'), user: x.me, title: i.title, with: mates(x, i.with), open: i.open, at: x.now, parts: [putIn(x, i)], ...(i.how && i.how !== 'dia' && { how: i.how }), ...(e && { event: e.id }) }); for (const k of c.with) notify(x, k, 'capsulaCom', { href: `/memorias?ver=capsulas&id=${c.id}`, key: c.id, name: c.title }); changed(x, holders(c), 'albums'); return { id: c.id };
  }),
  addToCapsule: write('albums', obj({ id, ...PART }), (x, i) => { const c = capsuleRow(x, i.id); if (c.open <= x.now) ban('Esta cápsula já abriu.'); if (c.parts.filter((p) => p.by === x.me).length >= 5) throw new Fault('Já puseste cinco coisas nesta cápsula.', 'limite'); x.db.capsules.patch(c.id, { parts: [...c.parts, putIn(x, i)] }); changed(x, holders(c), 'albums'); openCapsules(x); }),
  /** Os encontros a que vou e em que se pode abrir uma cápsula, com os amigos que também vão. */
  getCapsuleEvents: read('albums', none, (x) => x.db.rsvps.by('user', x.me).filter((r) => r.state === 'vou').map((r) => x.db.events.get(r.event)).filter((e): e is T.EventRow => !!e && !e.cancelled && !e.days?.length && e.at > x.now + HOUR && seesEvent(x, e)).sort((a, b) => a.at - b.at).slice(0, 20).map((e) => ({ id: e.id, name: e.name, at: e.at, friends: x.db.rsvps.by('event', e.id).filter((r) => r.state === 'vou' && friends(x, x.me, r.user) && !blocked(x, x.me, r.user) && eventAssociationVisible(x, e, r.user)).slice(0, 30).map((r) => person(x, r.user)) }))),
  /** Sair leva o que a pessoa lá pôs. Se não sobrar nada, a cápsula acaba. */
  leaveCapsule: write('albums', obj({ id }), (x, i) => { const c = capsuleRow(x, i.id); quitCapsule(x, c, x.me); changed(x, holders(c), 'albums'); }, true),

};
