// Chamadas, salas de áudio, canais de voz e diretos. O som e a imagem vão de pessoa a pessoa; aqui só se combina a ligação.
import { active, ban, blocked, canSeeGroup, changed, friendIds, friends, limit, memberOf, need, notify, person, rank, read, seesPost, write, type Ctx } from './ctx';
import { chatIds, seat } from './chats';
import { postView } from './posts';
import { pay, euros } from './money';
import { bool, Fault, id, int, none, obj, one, opt, text, type Check } from './schema';
import { mediaIn, useMedia } from './stories';
import { newId } from './text';
import type * as T from './types';

export const MAX = { chamada: 8, voz: 12, sala: 60, direto: 40 } as const;
const any: Check<unknown> = (v) => { if (JSON.stringify(v ?? null).length > 60_000) throw new Fault('Sinal demasiado grande.'); return v; };
export const live = (x: Ctx, rid: string) => { const r = need(x.db.rooms.get(rid), 'Esta chamada ou direto já terminou.'); if (r.ended) throw new Fault('Esta chamada ou direto já terminou.', 'nada'); return r; };
const inside = (x: Ctx, r: string) => x.db.roomMembers.by('room', r);
const canEnter = (x: Ctx, r: T.RoomRow) => { if (r.host === x.me) return true; if (blocked(x, x.me, r.host) || !active(x, x.db.users.get(r.host))) return false; if (r.link) return true; if (r.chat) { const c = x.db.chats.get(r.chat); return !!c && !!seat(x, c); } if (r.group) { const g = x.db.groups.get(r.group); return !!g && canSeeGroup(x, g) && (r.audience !== 'grupo' || !!memberOf(x, g.id)); } return r.audience === 'publico' || friends(x, x.me, r.host); };
export const crowd = (x: Ctx, r: T.RoomRow) => [...new Set([r.host, ...inside(x, r.id).map((m) => m.user), ...(r.chat ? chatIds(x, x.db.chats.get(r.chat)!) : [])])];
export function roomView(x: Ctx, r: T.RoomRow): T.Room {
  const all = inside(x, r.id).sort((a, b) => a.at - b.at), mine = all.find((m) => m.user === x.me), line = (l: T.RoomLineRow) => ({ id: l.id, who: person(x, l.user), text: l.text, at: l.at, ...(l.gift && { gift: l.gift }) });
  return { id: r.id, kind: r.kind, title: r.title, host: person(x, r.host), video: r.video, at: r.at, ended: !!r.ended, members: all.map((m) => ({ person: person(x, m.user), role: m.role, peer: m.peer, mic: m.mic, cam: m.cam, screen: m.screen, hand: m.hand })), watching: all.filter((m) => m.role === 'ouvinte').length, hearts: r.hearts, gifts: r.gifts, lines: x.db.roomLines.by('room', r.id).sort((a, b) => a.at - b.at).slice(-80).map(line), ...(mine && { mine: mine.role }), ...(r.chat && { chat: r.chat }), ...(r.group && { group: r.group }), ...(r.record && { record: r.record }), ...(r.link && { link: r.link }), ...(r.watch && { watch: watching(x, r.watch) }) };
}
const watching = (x: Ctx, w: NonNullable<T.RoomRow['watch']>): NonNullable<T.Room['watch']> => { const p = x.db.posts.get(w.post); return { post: p && seesPost(x, p) ? postView(x, p, { depth: 0 }) : null, playing: w.playing, pos: w.pos + (w.playing ? Math.max(0, x.now - w.at) / 1000 : 0), at: w.at, by: person(x, w.by) }; };
export function endRoom(x: Ctx, r: T.RoomRow, state?: 'perdida' | 'recusada') {
  const to = crowd(x, r), secs = Math.round((x.now - r.at) / 1000), alone = r.peak < 2; inside(x, r.id).forEach((m) => x.db.roomMembers.del(m.id)); x.db.rooms.patch(r.id, { ended: x.now }); x.env.emit(to, { t: 'parou', room: r.id });
  if (r.kind === 'chamada' && r.chat && x.db.chats.has(r.chat)) { x.db.messages.put({ id: newId('m'), chat: r.chat, from: r.host, at: x.now, kind: 'chamada', text: '', media: [], opened: [], hiddenFor: [], starred: [], call: { room: r.id, video: r.video, secs: alone ? 0 : secs, state: state ?? (alone ? 'perdida' : 'feita') } }); x.db.chats.patch(r.chat, { last: x.now }); if (alone && !state) for (const u of to) if (u !== r.host) notify({ ...x, me: r.host }, u, 'chamada', { href: `/mensagens/${r.chat}`, key: r.chat }); }
  changed(x, to, 'rooms', 'chats');
}
const out = (x: Ctx, r: T.RoomRow, who: string) => {
  const m = x.db.roomMembers.get(`${r.id}:${who}`); if (!m) return; x.db.roomMembers.del(m.id); const left = inside(x, r.id);
  if (!left.length || (r.kind === 'direto' && r.host === who) || (r.kind === 'chamada' && !r.link && left.length === 1)) endRoom(x, r); else { if (r.host === who) { const next = left.find((k) => k.role !== 'ouvinte') ?? left[0]!; x.db.rooms.patch(r.id, { host: next.user }); x.db.roomMembers.patch(next.id, { role: 'anfitriao' }); } changed(x, [who, ...left.map((k) => k.user)], 'rooms', 'chats'); }
};

export const rooms = {
  getRooms: read('rooms', none, (x) => x.db.rooms.by('live', 'sim').filter((r) => (r.kind === 'direto' || r.kind === 'sala') && canEnter(x, r)).sort((a, b) => Number(friends(x, x.me, b.host)) - Number(friends(x, x.me, a.host)) || b.peak - a.peak).map((r) => roomView(x, r))),
  getReplays: read('rooms', none, (x) => x.db.rooms.all().filter((r) => r.ended && r.record && canEnter(x, r)).sort((a, b) => b.at - a.at).slice(0, 40).map((r) => roomView(x, r))),
  getRoom: read('rooms', obj({ id }), (x, i) => { const r = need(x.db.rooms.get(i.id), 'Este direto já não existe.'); if (!canEnter(x, r)) ban('Este direto não está disponível para ti.'); return roomView(x, r); }),
  startRoom: write('rooms', obj({ kind: one('chamada', 'sala', 'direto', 'voz'), chat: opt(id), group: opt(id), title: opt(text(80)), video: bool, audience: opt(one('publico', 'amigos', 'grupo')), peer: id }), (x, i): T.Room => {
    limit(x, 'sala', 20, 36e5); const c = i.chat ? need(x.db.chats.get(i.chat)) : undefined; if ((i.kind === 'chamada' || i.kind === 'voz') && (!c || !seat(x, c))) ban('Escolhe a conversa a quem queres ligar.'); if (i.group && !memberOf(x, i.group)) ban('Só membros abrem salas no grupo.');
    if (c?.kind === 'privada') { const o = chatIds(x, c).find((u) => u !== x.me); if (!o || blocked(x, x.me, o) || x.db.chatMembers.get(`${c.id}:${o}`)?.state === 'pedido') ban('Só dá para ligar depois de a pessoa aceitar a conversa.'); }
    // Se já há chamada nesta conversa, entra nessa em vez de abrir outra ao lado.
    const now = c && x.db.rooms.by('chat', c.id)[0]; if (now) return rooms.joinRoom.run(x, { id: now.id, peer: i.peer });
    const r = x.db.rooms.put({ id: newId('rm'), kind: i.kind, host: x.me, title: i.title || (i.kind === 'direto' ? 'Em direto' : i.kind === 'sala' ? 'Sala de conversa' : c?.name ?? 'Chamada'), video: i.video, audience: c ? 'conversa' : i.group ? 'grupo' : i.audience ?? 'amigos', at: x.now, peak: 1, hearts: 0, gifts: 0, ...(i.chat && { chat: i.chat }), ...(i.group && { group: i.group }) });
    x.db.roomMembers.put({ id: `${r.id}:${x.me}`, room: r.id, user: x.me, role: 'anfitriao', peer: i.peer, mic: true, cam: i.video, screen: false, hand: false, at: x.now });
    if (r.kind === 'chamada') { const to = chatIds(x, c!).filter((u) => u !== x.me && !((x.db.chatMembers.get(`${c!.id}:${u}`)?.muted ?? 0) > x.now)); x.env.emit(to, { t: 'toca', room: r.id }); for (const u of to) x.env.push(u, { title: `${x.db.users.get(x.me)!.name} está a ligar-te`, text: r.video ? 'Videochamada' : 'Chamada de voz', href: `/mensagens/${c!.id}`, tag: r.id, group: 'mensagens' }); }
    if (r.kind === 'direto' || r.kind === 'sala') for (const u of r.group ? x.db.members.by('group', `membro:${r.group}`).map((m) => m.user) : friendIds(x, x.me)) { notify(x, u, 'direto', { href: `/direto/${r.id}`, key: r.id, name: r.title }); changed(x, [u], 'rooms'); }
    changed(x, crowd(x, r), 'rooms', 'chats'); return roomView(x, r);
  }),
  joinRoom: write('rooms', obj({ id, peer: id }), (x, i): T.Room => {
    const r = live(x, i.id); if (!canEnter(x, r)) ban('Não podes entrar aqui.'); const all = inside(x, r.id), old = all.find((m) => m.user === x.me); if (!old && all.length >= MAX[r.kind]) throw new Fault('Esta sala está cheia.', 'limite'); const open = r.kind === 'chamada' || r.kind === 'voz';
    x.db.roomMembers.put({ id: `${r.id}:${x.me}`, room: r.id, user: x.me, role: r.host === x.me ? 'anfitriao' : old?.role ?? (open ? 'orador' : 'ouvinte'), peer: i.peer, mic: open, cam: open && r.video, screen: false, hand: false, at: old?.at ?? x.now }); const n = inside(x, r.id).length; x.db.rooms.patch(r.id, { peak: Math.max(r.peak, n) }); changed(x, crowd(x, r), 'rooms', 'chats'); return roomView(x, x.db.rooms.get(r.id)!);
  }),
  leaveRoom: write('rooms', obj({ id }), (x, i) => { const r = x.db.rooms.get(i.id); if (r && !r.ended) out(x, r, x.me); }, true),
  declineCall: write('rooms', obj({ id }), (x, i) => { const r = live(x, i.id); if (!canEnter(x, r)) return; const c = r.chat ? x.db.chats.get(r.chat) : undefined; if (c?.kind === 'privada' && inside(x, r.id).length < 2) endRoom(x, r, 'recusada'); else x.env.emit([x.me], { t: 'parou', room: r.id }); }, true),
  signal: write('rooms', obj({ id, to: id, data: any }), (x, i) => { const all = inside(x, i.id), me = all.find((m) => m.user === x.me), to = all.find((m) => m.peer === i.to); if (me && to) x.env.emit([to.user], { t: 'sinal', room: i.id, from: me.peer, to: to.peer, data: i.data }); }),
  setMyRoom: write('rooms', obj({ id, mic: opt(bool), cam: opt(bool), screen: opt(bool), hand: opt(bool) }), (x, i) => { const r = live(x, i.id), m = need(x.db.roomMembers.get(`${r.id}:${x.me}`)); if (m.role === 'ouvinte' && (i.mic || i.cam || i.screen)) ban('Pede a palavra primeiro.'); const { id: _i, ...s } = i; x.db.roomMembers.patch(m.id, s); changed(x, crowd(x, r), 'rooms'); }),
  setRoomRole: write('rooms', obj({ id, who: id, do: one('orador', 'ouvinte', 'tirar') }), (x, i) => { const r = live(x, i.id), lead = r.host === x.me || (!!r.group && rank(memberOf(x, r.group)) >= 1); if (!lead || i.who === r.host) ban('Só quem abriu a sala decide quem fala.'); if (i.do === 'tirar') { out(x, r, i.who); x.env.emit([i.who], { t: 'parou', room: r.id }); return; } if (i.do === 'orador' && inside(x, r.id).filter((m) => m.role !== 'ouvinte').length >= 8) throw new Fault('Podem falar até oito pessoas ao mesmo tempo.', 'limite'); x.db.roomMembers.patch(`${r.id}:${i.who}`, { role: i.do, hand: false, mic: i.do === 'orador', cam: false, screen: false }); changed(x, crowd(x, r), 'rooms'); }),
  sayInRoom: write('rooms', obj({ id, text: text(300, 1) }), (x, i) => { limit(x, 'chatDireto', 40); const r = live(x, i.id); need(x.db.roomMembers.get(`${r.id}:${x.me}`), 'Entra primeiro.'); x.db.roomLines.put({ id: newId('rl'), room: r.id, user: x.me, text: i.text, at: x.now }); changed(x, crowd(x, r), 'rooms'); }),
  heart: write('rooms', obj({ id }), (x, i) => { const r = live(x, i.id); if (!x.db.roomMembers.has(`${r.id}:${x.me}`)) return; x.db.rooms.patch(r.id, { hearts: r.hearts + 1 }); x.env.emit(crowd(x, r), { t: 'sala', room: r.id, heart: r.hearts + 1 }); }),
  gift: write('rooms', obj({ id, cents: int(50, 20000) }), (x, i) => { const r = live(x, i.id); if (r.host === x.me) ban('Não podes oferecer a ti.'); need(x.db.roomMembers.get(`${r.id}:${x.me}`), 'Entra primeiro.'); pay(x, r.host, i.cents, 'presente', r.id); x.db.rooms.patch(r.id, { gifts: r.gifts + i.cents }); x.db.roomLines.put({ id: newId('rl'), room: r.id, user: x.me, text: `ofereceu ${euros(i.cents)}`, at: x.now, gift: i.cents }); x.env.emit(crowd(x, r), { t: 'sala', room: r.id, line: { name: x.db.users.get(x.me)!.name, text: euros(i.cents), gift: i.cents } }); changed(x, crowd(x, r), 'rooms'); changed(x, [x.me, r.host], 'wallet', 'me'); }),
  closeRoom: write('rooms', obj({ id }), (x, i) => { const r = live(x, i.id); if (r.host !== x.me) ban('Só quem abriu pode terminar para todos.'); endRoom(x, r); }, true),
  saveRecord: write('rooms', obj({ id, media: mediaIn }), (x, i) => { const r = need(x.db.rooms.get(i.id)); if (r.host !== x.me) ban('Só quem abriu o direto guarda a repetição.'); x.db.rooms.patch(r.id, { record: useMedia(x, i.media) }); changed(x, [x.me, ...friendIds(x, x.me)], 'rooms'); }),
  deleteRecord: write('rooms', obj({ id }), (x, i) => { const r = need(x.db.rooms.get(i.id)); if (r.host !== x.me || !r.record) ban('Esta repetição não é tua.'); x.db.media.del(r.record!.id); x.env.dropMedia([r.record!.id]); x.db.rooms.patch(r.id, { record: undefined }); changed(x, [x.me], 'rooms'); }),
};
/** Quando alguém perde a ligação de vez, sai das salas onde estava. */
export function dropFromRooms(x: Ctx, who: string) { for (const m of x.db.roomMembers.by('user', who)) { const r = x.db.rooms.get(m.room); if (r && !r.ended) out({ ...x, me: who }, r, who); } }
export function sweepRooms(x: Ctx) { for (const r of x.db.rooms.by('live', 'sim')) { if (r.link) { if (inside(x, r.id).length < 2 && x.now - Math.max(r.at, ...inside(x, r.id).map((m) => m.at)) > 36e5) endRoom({ ...x, me: r.host }, r); continue; } if (r.kind === 'chamada' && r.peak < 2 && x.now - r.at > 45_000) endRoom({ ...x, me: r.host }, r); } }
