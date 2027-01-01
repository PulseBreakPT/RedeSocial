// Chamadas, salas de áudio, canais de voz e diretos. O som e a imagem vão de pessoa a pessoa; aqui só se combina a ligação.
import { hushed, age, face, minor, muted, active, as, ban, blocked, canSeeGroup, changed, friendIds, friends, has, limit, memberOf, need, notify, person, rank, sealedFor, read, seesPost, write, type Ctx, quiet } from './ctx';
import { canWrite, chatIds, seat } from './chats';
import { guestFace, guestsIn, fresh, leave } from './convidados';
import { postView } from './posts';
import { bool, Fault, id, none, obj, one, opt, text, type Check } from './schema';
import { mediaIn, useMedia, withoutMediaTags } from './stories';
import { fold, newId } from './text';
import { ROOM_RECORDING_AVAILABLE } from './recordingPolicy';
import type * as T from './types';

export const WAVES = ['👏', '😂', '❤️', '😮', '👍', '🎉'] as const;
export const MAX = { chamada: 8, voz: 12, sala: 60, /** Com 24 pessoas ainda chega a cada uma uma imagem que se vê, numa ligação de casa. */ direto: 24 } as const;
const one0: Check<number> = (v) => { if (![0, 5, 15, 30, 60].includes(v as number)) throw new Fault('Escolhe um dos tempos da lista.'); return v as number; };
const any: Check<unknown> = (v) => { if (JSON.stringify(v ?? null).length > 60_000) throw new Fault('A ligação falhou, desculpa. Tenta outra vez.'); return v; };
export const live = (x: Ctx, rid: string) => { const r = need(x.db.rooms.get(rid), 'Já acabou.'); if (r.ended) throw new Fault('Já acabou.', 'nada'); if(!canEnter(x,r))ban('Já não tens acesso a esta conversa ou comunidade.'); return r; };
export const inside = (x: Ctx, r: string) => x.db.roomMembers.by('room', r);
export function assertPeerAvailable(x:Ctx,room:string,peer:string){if(inside(x,room).some(m=>m.user!==x.me&&m.peer===peer)||x.db.rooms.get(room)?.guests?.some(g=>g.peer===peer))ban('A ligação está ocupada. Volta a entrar.');}
const uniquePeer=(all:T.RoomMemberRow[],peer:string)=>all.filter(m=>m.peer===peer).length===1;
// Uma sala ligada a conversa nunca concede acesso independente do lugar atual.
const chatAudioAllowed=(x:Ctx,c:T.ChatRow,who:string)=>{
 const m=seat(as(x,who),c),u=x.db.users.get(who);
 if(!active(x,u)||u.memorial||m?.state!=='ativa'||!callPairAllowed(x,who,who))return false;
 if(c.kind!=='privada')return true;
 const other=chatIds(x,c).find(id=>id!==who),target=other?seat(as(x,other),c):undefined;
 return !!other&&target?.state==='ativa'&&callPairAllowed(x,who,other)&&canWrite(as(x,who),c,m)&&canWrite(as(x,other),c,target);
};
const chatRoomAccess=(x:Ctx,r:T.RoomRow,who=x.me)=>{
 if(!r.chat)return true;
 const c=x.db.chats.get(r.chat);return !!c&&chatAudioAllowed(x,c,who);
};
// O lugar histórico de sala não substitui a pertença atual à comunidade.
const communityRoomAccess=(x:Ctx,r:T.RoomRow,who=x.me)=>{
 if(!r.group)return true;
 const u=x.db.users.get(who),h=x.db.users.get(r.host);
 return !!x.db.groups.get(r.group)&&active(x,u)&&!u.memorial&&active(x,h)&&!h.memorial&&!!memberOf(x,r.group,who)&&!!memberOf(x,r.group,r.host);
};
// A ligação é uma autorização distinta do identificador interno da sala.
export const callPairAllowed=(x:Ctx,a:string,b:string)=>{
 const u=x.db.users.get(a),v=x.db.users.get(b);
 if(!active(x,u)||!active(x,v)||u.memorial||v.memorial)return false;
 const adults=age(u.birth,x.now)>=18&&age(v.birth,x.now)>=18;
 return (!x.env.requireGuardianVerification||adults)&&(a===b||(!blocked(x,a,b)&&(adults||(friends(x,a,b)&&friends(x,b,a)))));
};
export const callLinkAllowed=(x:Ctx,l:T.CallLinkRow|undefined,who=x.me)=>!!l&&(l.until??Infinity)>x.now&&(!l.guest||age(x.db.users.get(who)?.birth??'',x.now)>=18)&&callPairAllowed(x,l.user,who);
export const liveAudienceAllowed=(x:Ctx,host:string,group:string|undefined,audience:string)=>{
 if(!callPairAllowed(x,x.me,host))return false;
 if(group)return !!x.db.groups.get(group)&&!!memberOf(x,group)&&!!memberOf(x,group,host);
 return x.me===host||audience==='publico'||friends(x,x.me,host);
};
const standalone=(r:T.RoomRow)=>!r.chat&&!r.link;
const linkRoomAccess=(x:Ctx,r:T.RoomRow,who=x.me)=>{
 if(!r.link)return true;
 const l=x.db.callLinks.get(r.link);
 return callLinkAllowed(x,l,who)&&callLinkAllowed(x,l,r.host)&&callPairAllowed(x,who,r.host)&&(l!.user===who||x.db.roomMembers.has(`${r.id}:${who}`));
};
export const canEnter = (x: Ctx, r: T.RoomRow) => { if(!chatRoomAccess(x,r)||!communityRoomAccess(x,r)||!linkRoomAccess(x,r))return false; if(r.link)return true; if(standalone(r))return liveAudienceAllowed(x,r.host,r.group,r.audience); if (r.host === x.me) return true;
  const host = x.db.users.get(r.host);
  if (r.kind === 'direto' && host && minor(x,host) && !friends(x,x.me,r.host)) return false; if (blocked(x, x.me, r.host) || !active(x, x.db.users.get(r.host))) return false; if (r.chat) { const c = x.db.chats.get(r.chat); return !!c && !!seat(x, c); } if (r.group) { const g = x.db.groups.get(r.group); return !!g && canSeeGroup(x, g) && r.at >= sealedFor(x, g) && (r.audience !== 'grupo' || !!memberOf(x, g.id)); } return r.audience === 'publico' || friends(x, x.me, r.host); };
export const canSeeRecording = (x: Ctx, r: T.RoomRow) => canEnter(x, r) && (ROOM_RECORDING_AVAILABLE || r.host === x.me) && (!r.link || r.host === x.me || x.db.roomMembers.has(`${r.id}:${x.me}`));
/** Quem pode tratar da sala: quem a abriu, quem ajuda, ou quem modera a comunidade. */
const roomAccess=(x:Ctx,r:T.RoomRow,who=x.me)=>canEnter(as(x,who),r);
const leads = (x: Ctx, r: T.RoomRow) => roomAccess(x,r)&&(r.host === x.me || !!r.co?.includes(x.me) || (!!r.group && rank(memberOf(x, r.group)) >= 1));
export const crowd = (x: Ctx, r: T.RoomRow) => [...new Set([r.host, ...inside(x, r.id).map((m) => m.user), ...(r.chat && x.db.chats.has(r.chat) ? chatIds(x, x.db.chats.get(r.chat)!) : [])])].filter(u=>roomAccess(x,r,u));
export function roomView(x: Ctx, r: T.RoomRow): T.Room {
  const seats=inside(x,r.id), all = seats.filter(m=>uniquePeer(seats,m.peer)&&roomAccess(x,r,m.user)&&callPairAllowed(x,x.me,m.user)).sort((a, b) => a.at - b.at), mine = all.find((m) => m.user === x.me), pin = x.db.roomLines.get(r.pin), hands = all.filter((m) => m.hand).sort((a, b) => /* Quem ainda não falou passa à frente de quem já teve a palavra. */ Number(!!a.spoke) - Number(!!b.spoke) || (a.handAt ?? 0) - (b.handAt ?? 0)), guests = mine ? guestsIn(x, r) : [], keys = !!mine && !!r.link && (r.host === x.me || x.db.callLinks.get(r.link)?.user === x.me), line = (l: T.RoomLineRow) => ({ id: l.id, who: person(x, l.user), text: l.text, at: l.at, ...(l.ask && { ask: true, done: !!l.done }) });
  return { id: r.id, kind: r.kind, title: r.title, host: person(x, r.host), video: r.video, at: r.at, ended: !!r.ended, members: [...all.map((m) => ({ person: person(x, m.user), role: m.role, peer: m.peer, mic: m.mic, cam: m.cam, hand: m.hand, ...(m.share && { share: m.share }), ...(m.hand && { turn: hands.indexOf(m) + 1 }) })), ...guests.map((g) => ({ person: guestFace(g), role: 'orador' as const, peer: g.peer, mic: g.mic, cam: g.cam, hand: false, guest: true as const }))], ...(r.link && x.db.callLinks.get(r.link)?.guest && { open: true, ...(x.db.callLinks.get(r.link)!.user === x.me && { door: x.db.callLinks.get(r.link)!.guest! }) }), ...(keys && r.guests?.length && { knocking: fresh(x, r).filter((g) => g.state === 'espera').map((g) => ({ id: g.id, name: g.name })) }), ...(pin && callPairAllowed(x,x.me,pin.user) && { pin: { id: pin.id, who: person(x, pin.user), text: pin.text } }), ...(r.link && { locked: !!x.db.callLinks.get(r.link)?.locked }), watching: all.filter((m) => m.role === 'ouvinte').length, hearts: r.hearts, ...(r.slow && { slow: r.slow }), ...(leads(x, r) && { hush: r.hush ?? [], lead: true }), ...(r.co?.length && { co: r.co }), lines: x.db.roomLines.by('room', r.id).filter(l=>callPairAllowed(x,x.me,l.user)).sort((a, b) => a.at - b.at).slice(-80).map(line), ...(mine && { mine: mine.role }), ...(r.chat && { chat: r.chat }), ...(r.group && { group: r.group }), ...(r.taping && !r.ended && { taping: true }), ...(r.record && canSeeRecording(x,r) && { record: withoutMediaTags(r.record) }), ...(r.link && { link: r.link }), ...(r.watch && { watch: watching(x, r.watch) }) };
}
const watching = (x: Ctx, w: NonNullable<T.RoomRow['watch']>): NonNullable<T.Room['watch']> => { const p = x.db.posts.get(w.post); return { post: p && seesPost(x, p) ? postView(x, p, { depth: 0 }) : null, playing: w.playing, pos: w.pos + (w.playing ? Math.max(0, x.now - w.at) / 1000 : 0), at: w.at, by: person(x, w.by), next: (w.queue ?? []).flatMap((k) => { const q = x.db.posts.get(k); return q && seesPost(x, q) ? [postView(x, q, { depth: 0 })] : []; }) }; };
/** Quem me é próximo e volta a ligar em três minutos passa por cima do sossego: pode ser a sério. */
const urgent = (x: Ctx, c: T.ChatRow, to: string) => c.kind === 'privada' && (has(x, 'proximo', to, x.me) || has(x, 'favorito', to, x.me)) && x.db.messages.by('chat', c.id).some((m) => m.kind === 'chamada' && m.from === x.me && m.call?.state === 'perdida' && m.at > x.now - 3 * 6e4);
/** Num direto ou numa sala aberta, quem o via anunciado tem de saber que começou e que acabou, mesmo sem lá ter entrado. */
const around = (x: Ctx, r: T.RoomRow) => (r.chat || r.link || (r.kind !== 'direto' && r.kind !== 'sala') ? [] : [...new Set([...friendIds(x, r.host), ...x.db.edges.by('to', `segue:${r.host}`).map((e) => e.from)])].filter((u) => roomAccess(x, r, u)));
export function endRoom(x: Ctx, r: T.RoomRow, state?: 'perdida' | 'recusada') {
  const to = crowd(x, r), secs = Math.round((x.now - r.at) / 1000), alone = r.peak < 2; inside(x, r.id).forEach((m) => x.db.roomMembers.del(m.id)); x.db.rooms.patch(r.id, { ended: x.now, guests: undefined, barred: undefined }); x.env.emit(to, { t: 'parou', room: r.id });
  if (r.kind === 'chamada' && r.chat && x.db.chats.has(r.chat)) { x.db.messages.put({ id: newId('m'), chat: r.chat, from: r.host, at: x.now, kind: 'chamada', text: '', media: [], opened: [], hiddenFor: [], starred: [], call: { room: r.id, video: r.video, secs: alone ? 0 : secs, state: state ?? (alone ? 'perdida' : 'feita') } }); x.db.chats.patch(r.chat, { last: x.now }); if (alone && !state) for (const u of to) if (u !== r.host) notify({ ...x, me: r.host }, u, 'chamada', { href: `/mensagens/${r.chat}`, key: r.chat }); }
  changed(x, [...to, ...around(x, r)], 'rooms', 'chats');
}
const out = (x: Ctx, r: T.RoomRow, who: string) => {
  const m = x.db.roomMembers.get(`${r.id}:${who}`); if (!m) return; x.db.roomMembers.del(m.id); const left = inside(x, r.id);
  if (!left.length || (r.kind === 'direto' && r.host === who) || (r.kind === 'chamada' && !r.link && left.length === 1)) endRoom(x, r); else { if (r.host === who) { const next = left.find((k) => k.role !== 'ouvinte') ?? left[0]!; x.db.rooms.patch(r.id, { host: next.user }); x.db.roomMembers.patch(next.id, { role: 'anfitriao' }); } changed(x, [who, ...left.map((k) => k.user)], 'rooms', 'chats'); }
};
/** Só se está numa sala de voz de cada vez. Quem recarregou a página a meio, ou entrou por outro aparelho, não fica esquecido na anterior. */
const onlyHere = (x: Ctx, r: T.RoomRow) => { if (r.kind !== 'voz') return; for (const m of x.db.roomMembers.by('user', x.me)) { const o = x.db.rooms.get(m.room); if (!o || o.id === r.id || o.kind !== 'voz' || o.ended) continue; out(x, o, x.me); x.env.emit([x.me], { t: 'parou', room: o.id }); } };

export const rooms = {
  getRooms: read('rooms', none, (x) => x.db.rooms.by('live', 'sim').filter((r) => (r.kind === 'direto' || r.kind === 'sala') && canEnter(x, r)).sort((a, b) => Number(friends(x, x.me, b.host)) - Number(friends(x, x.me, a.host)) || b.peak - a.peak).map((r) => roomView(x, r))),
  /** Quem está em direto, para se ver na cara dessa pessoa, e a sala de voz onde há mais amigos meus. Quem não mostra que está por cá não é anunciado. */
  getNow: read('rooms', none, (x): T.Agora => {
    const open = x.db.rooms.by('live', 'sim').filter((r) => r.kind !== 'chamada'), live = open.filter((r) => r.kind === 'direto' && r.host !== x.me && !muted(x, r.host) && canEnter(x, r)).map((r) => ({ who: r.host, room: r.id }));
    const voice = open.filter((r) => r.kind === 'sala' && !x.db.roomMembers.has(`${r.id}:${x.me}`) && canEnter(x, r)).flatMap((r) => {
      const pals = inside(x, r.id).map((m) => m.user).filter((u) => roomAccess(x, r, u) && callPairAllowed(x, x.me, u) && friends(x, x.me, u) && !muted(x, u) && !!x.db.users.get(u)?.settings.online);
      return pals.length ? [{ n: pals.length, who: pals.slice(0, 3).map((u) => face(x, x.db.users.get(u)!)), room: r.id, name: r.title }] : [];
    }).sort((a, b) => b.n - a.n)[0];
    return { live, ...(voice && { voice }) };
  }),
  getReplays: read('rooms', none, (x) => x.db.rooms.all().filter((r) => r.ended && r.record && canSeeRecording(x, r)).sort((a, b) => b.at - a.at).slice(0, 40).map((r) => roomView(x, r))),
  getRoom: read('rooms', obj({ id }), (x, i) => { const r = need(x.db.rooms.get(i.id), 'Este direto já não existe.'); if (!canEnter(x, r) || (r.ended && r.record && !canSeeRecording(x, r))) ban('Não encontrámos este direto.'); return roomView(x, r); }),
  startRoom: write('rooms', obj({ kind: one('chamada', 'sala', 'direto', 'voz'), chat: opt(id), group: opt(id), title: opt(text(80)), video: bool, audience: opt(one('publico', 'amigos', 'grupo')), peer: id }), (x, i): T.Room => {
    limit(x, 'sala', 20, 36e5); const c = i.chat ? need(x.db.chats.get(i.chat)) : undefined; if ((i.chat || i.kind === 'chamada' || i.kind === 'voz') && (!c || !chatAudioAllowed(x,c,x.me))) ban('Escolhe a conversa a quem queres ligar.'); if(c && i.kind!=='chamada' && i.kind!=='voz')ban('Escolhe o tipo de sala adequado à conversa.'); if (i.group && !memberOf(x, i.group)) ban('Só quem é da comunidade abre salas aqui.');
    if (c?.kind === 'privada') { const o = chatIds(x, c).find((u) => u !== x.me); if (!o || blocked(x, x.me, o) || x.db.chatMembers.get(`${c.id}:${o}`)?.state === 'pedido') ban('Só dá para ligar depois de a pessoa aceitar a conversa.'); }
    // Se já há chamada nesta conversa, entra nessa em vez de abrir outra ao lado.
    const now = c && x.db.rooms.by('chat', c.id)[0]; if (now) return rooms.joinRoom.run(x, { id: now.id, peer: i.peer });
    if(!c&&!callPairAllowed(x,x.me,x.me))ban('Estas salas não estão disponíveis para a tua conta.');
    if (!c && !(age(x.db.users.get(x.me)!.birth,x.now)>=18)) {
      if (c || i.group) ban('Até aos 18 anos só podes fazer diretos para amigos.');
      i.audience = 'amigos';
    }
    const r = x.db.rooms.put({ id: newId('rm'), kind: i.kind, host: x.me, title: i.title || (i.kind === 'direto' ? 'Em direto' : i.kind === 'sala' ? 'Sala de conversa' : c?.name ?? 'Chamada'), video: i.video, audience: c ? 'conversa' : i.group ? 'grupo' : i.audience ?? 'amigos', at: x.now, peak: 1, hearts: 0, ...(i.chat && { chat: i.chat }), ...(i.group && { group: i.group }) });
    onlyHere(x, r); x.db.roomMembers.put({ id: `${r.id}:${x.me}`, room: r.id, user: x.me, role: 'anfitriao', peer: i.peer, mic: true, cam: i.video, hand: false, at: x.now });
    if (r.kind === 'chamada') { const to = chatIds(x, c!).filter((u) => u !== x.me && roomAccess(x,r,u)&&callPairAllowed(x,x.me,u)&& !((x.db.chatMembers.get(`${c!.id}:${u}`)?.muted ?? 0) > x.now)); x.env.emit(to, { t: 'toca', room: r.id }); for (const u of to) if (!quiet(x, x.db.users.get(u)!.settings) || urgent(x, c!, u)) x.env.push(u, { title: `${x.db.users.get(x.me)!.name} está a ligar-te`, text: r.video ? 'Videochamada' : 'Chamada de voz', href: `/mensagens/${c!.id}`, tag: r.id, group: 'mensagens' }); }
    if (r.kind === 'direto' || r.kind === 'sala') for (const u of r.group ? x.db.members.by('group', `membro:${r.group}`).map((m) => m.user).filter(u=>roomAccess(x,r,u)) : friendIds(x, x.me).filter(u=>roomAccess(x,r,u))) { notify(x, u, 'direto', { href: `/direto/${r.id}`, key: r.id, name: r.title }); changed(x, [u], 'rooms'); }
    changed(x, [...crowd(x, r), ...around(x, r)], 'rooms', 'chats'); return roomView(x, r);
  }),
  joinRoom: write('rooms', obj({ id, peer: id }), (x, i): T.Room => {
    const r = live(x, i.id); if (!canEnter(x, r)) ban('Desculpa, não podes entrar aqui.'); const all = inside(x, r.id).filter(m=>roomAccess(x,r,m.user)), old = all.find((m) => m.user === x.me); if(standalone(r)&&all.some(m=>!callPairAllowed(x,x.me,m.user)))ban('Desculpa, não podes entrar nesta sala.'); if (!old && all.length >= MAX[r.kind]) throw new Fault('Já não cabe mais ninguém nesta sala.', 'limite'); const open = r.kind === 'chamada' || r.kind === 'voz';
    assertPeerAvailable(x,r.id,i.peer); onlyHere(x, r); x.db.roomMembers.put({ id: `${r.id}:${x.me}`, room: r.id, user: x.me, role: r.host === x.me ? 'anfitriao' : old?.role ?? (open ? 'orador' : 'ouvinte'), peer: i.peer, mic: open, cam: open && r.video, hand: false, at: old?.at ?? x.now }); const n = inside(x, r.id).length; x.db.rooms.patch(r.id, { peak: Math.max(r.peak, n) }); changed(x, crowd(x, r), 'rooms', 'chats'); return roomView(x, x.db.rooms.get(r.id)!);
  }),
  leaveRoom: write('rooms', obj({ id }), (x, i) => { const r = x.db.rooms.get(i.id); if (r && !r.ended) out(x, r, x.me); }, true),
  declineCall: write('rooms', obj({ id }), (x, i) => { const r = live(x, i.id); if (!canEnter(x, r)) return; const c = r.chat ? x.db.chats.get(r.chat) : undefined; if (c?.kind === 'privada' && inside(x, r.id).length < 2) endRoom(x, r, 'recusada'); else x.env.emit([x.me], { t: 'parou', room: r.id }); }, true),
  signal: write('rooms', obj({ id, to: id, data: any }), (x, i) => { const r=x.db.rooms.get(i.id);if(!r||r.ended||!canEnter(x,r))return; const all = inside(x, i.id), me = all.find((m) => m.user === x.me), to = all.find((m) => m.peer === i.to), guest = me && guestsIn(x, r).find((g) => g.peer === i.to); if (me && guest) return leave(x, r, guest, me.peer, i.data); if (me && to && me.user!==to.user&&uniquePeer(all,me.peer)&&uniquePeer(all,to.peer)&&canEnter(as(x,to.user),r)&&!blocked(x,x.me,to.user)&&callPairAllowed(x,x.me,to.user)) x.env.emit([to.user], { t: 'sinal', room: i.id, from: me.peer, to: to.peer, data: i.data }); }),
  setMyRoom: write('rooms', obj({ id, mic: opt(bool), cam: opt(bool), hand: opt(bool) }), (x, i) => { const r = live(x, i.id), m = need(x.db.roomMembers.get(`${r.id}:${x.me}`)); if (m.role === 'ouvinte' && (i.mic || i.cam)) ban('Pede a palavra primeiro.'); const { id: _i, ...s } = i; x.db.roomMembers.patch(m.id, { ...s, ...(i.hand && !m.hand && { handAt: x.now }) }); changed(x, crowd(x, r), 'rooms'); }),
  /** Mostrar o ecrã a quem está na chamada. Um de cada vez, para se perceber o que se está a ver. */
  shareScreen: write('rooms', obj({ id, stream: opt(text(80, 1)) }), (x, i) => {
    const r = live(x, i.id), m = need(x.db.roomMembers.get(`${r.id}:${x.me}`), 'Entra primeiro.'); if (!i.stream) { if (m.share) { x.db.roomMembers.patch(m.id, { share: undefined }); changed(x, crowd(x, r), 'rooms'); } return; }
    if ((r.kind !== 'chamada' && r.kind !== 'voz') || m.role === 'ouvinte') ban('Só dá para partilhar o ecrã numa chamada.'); const other = inside(x, r.id).find((k) => k.user !== x.me && k.share && roomAccess(x, r, k.user)); if (other) throw new Fault('Já está alguém a partilhar o ecrã. Espera que acabe.', 'conflito');
    x.db.roomMembers.patch(m.id, { share: i.stream }); changed(x, crowd(x, r), 'rooms');
  }),
  setRoomRole: write('rooms', obj({ id, who: id, do: one('orador', 'ouvinte', 'tirar') }), (x, i) => { const r = live(x, i.id), lead = leads(x, r); if (!lead || i.who === r.host) ban('Só quem abriu a sala é que dá a palavra.'); need(x.db.roomMembers.get(`${r.id}:${i.who}`)); if(!roomAccess(x,r,i.who)&&i.do!=='tirar')ban('Esta pessoa já não tem acesso à sala.'); if (i.do === 'tirar') { out(x, r, i.who); x.env.emit([i.who], { t: 'parou', room: r.id }); return; } if (i.do === 'orador' && inside(x, r.id).filter((m) => m.role !== 'ouvinte').length >= 8) throw new Fault('Podem falar até oito pessoas ao mesmo tempo.', 'limite'); x.db.roomMembers.patch(`${r.id}:${i.who}`, { role: i.do, hand: false, mic: i.do === 'orador', cam: false, ...(i.do === 'orador' && { spoke: true }) }); changed(x, crowd(x, r), 'rooms'); }),
  sayInRoom: write('rooms', obj({ id, text: text(300, 1), ask: opt(bool) }), (x, i) => { limit(x, 'chatDireto', 40); const r = live(x, i.id); need(x.db.roomMembers.get(`${r.id}:${x.me}`), 'Entra primeiro.'); if (!leads(x, r)) { if (r.hush?.includes(x.me)) ban('Quem abriu o direto não te deixa comentar.'); if (r.slow) { const last = Math.max(0, ...x.db.roomLines.by('room', r.id).filter((l) => l.user === x.me).map((l) => l.at)), left = Math.ceil((last + r.slow * 1000 - x.now) / 1000); if (left > 0) throw new Fault(`Modo lento: podes voltar a comentar daqui a ${left} s.`, 'limite'); } } if (x.db.roomLines.by('room', r.id).some((l) => l.user === x.me && l.at > x.now - 30_000 && fold(l.text).trim() === fold(i.text).trim())) throw new Fault('Já disseste isso agora mesmo. Toda a gente viu.', 'limite'); x.db.roomLines.put({ id: newId('rl'), room: r.id, user: x.me, text: i.text, at: x.now, ...(i.ask && { ask: true }) }); changed(x, crowd(x, r), 'rooms'); }),
  /** Tratar dos comentários: modo lento, calar alguém e escolher quem ajuda. */
  tuneRoom: write('rooms', obj({ id, slow: opt(one0), hush: opt(id), co: opt(id), on: opt(bool) }), (x, i) => {
    const r = live(x, i.id); if (!leads(x, r)) ban('Só quem trata da sala pode fazer isto.'); const put = (l: string[] | undefined, u: string) => { const rest = (l ?? []).filter((k) => k !== u); return i.on ? [...rest, u] : rest; };
    if (i.slow !== undefined) x.db.rooms.patch(r.id, { slow: i.slow || undefined }); if (i.hush) { if (i.hush === r.host || r.co?.includes(i.hush)) ban('Esta pessoa também trata da sala.'); x.db.rooms.patch(r.id, { hush: put(r.hush, i.hush) }); }
    if (i.co) { if (r.host !== x.me) ban('Só quem abriu a sala escolhe quem ajuda.'); if (i.on && (!x.db.roomMembers.has(`${r.id}:${i.co}`)||!roomAccess(x,r,i.co))) ban('Escolhe alguém que esteja na sala.'); x.db.rooms.patch(r.id, { co: put(r.co, i.co).slice(-4) }); } changed(x, crowd(x, r), 'rooms');
  }),
  /** Tirar um comentário: o próprio, ou quem trata da sala. */
  dropLine: write('rooms', obj({ id, line: id }), (x, i) => { const r = live(x, i.id), l = need(x.db.roomLines.get(i.line), 'Este comentário já saiu.'); if (l.room !== r.id || (l.user !== x.me && !leads(x, r))) ban('Não podes tirar este comentário.'); x.db.roomLines.del(l.id); if (r.pin === l.id) x.db.rooms.patch(r.id, { pin: undefined }); changed(x, crowd(x, r), 'rooms'); }),
  /** Quem abriu deixa uma frase à vista de quem for chegando. Sem `line`, tira-a. */
  pinLine: write('rooms', obj({ id, line: opt(id) }), (x, i) => { const r = live(x, i.id); if (r.host !== x.me) ban('Só quem abriu a sala fixa uma frase.'); if (i.line && x.db.roomLines.get(i.line)?.room !== r.id) ban('Essa frase é de outra sala.'); x.db.rooms.patch(r.id, { pin: i.line }); changed(x, crowd(x, r), 'rooms'); }),
  /** Uma pergunta respondida sai do cimo da lista. */
  answerLine: write('rooms', obj({ id, line: id, on: bool }), (x, i) => { const r = live(x, i.id), l = need(x.db.roomLines.get(i.line)); if (r.host !== x.me || l.room !== r.id || !l.ask) ban('Só quem abriu a sala marca perguntas como respondidas.'); x.db.roomLines.patch(l.id, { done: i.on }); changed(x, crowd(x, r), 'rooms'); }),
  renameRoom: write('rooms', obj({ id, title: text(80, 1) }), (x, i) => { const r = live(x, i.id); if (r.host !== x.me) ban('Só quem abriu a sala muda o assunto.'); x.db.rooms.patch(r.id, { title: i.title }); changed(x, crowd(x, r), 'rooms'); }),
  /** Reação que se vê passar e não fica guardada. */
  reactRoom: write('rooms', obj({ id, emoji: one(...WAVES) }), (x, i) => { limit(x, 'reacaoSala', 120); const r = live(x, i.id); if (!x.db.roomMembers.has(`${r.id}:${x.me}`)) return; x.env.emit(inside(x, r.id).filter(m=>roomAccess(x,r,m.user)&&callPairAllowed(x,x.me,m.user)).map((m) => m.user), { t: 'sala', room: r.id, emoji: { who: x.me, e: i.emoji } }); }),
  /** Um som da mesa, tocado em casa de cada um. Não se grava nem passa pelo microfone. */
  soundRoom: write('rooms', obj({ id, sound: one('sino', 'galo', 'guitarra', 'bombo', 'palmas', 'apito', 'eletrico', 'foguete') }), (x, i) => { const r = live(x, i.id); if ((r.kind !== 'voz' && r.kind !== 'chamada') || !x.db.roomMembers.has(`${r.id}:${x.me}`)) ban('Entra primeiro na chamada.'); if (hushed(x, r.chat && x.db.chats.get(r.chat)?.group)) ban('Estás em pausa nesta comunidade.'); limit(x, 'somSala', 12); x.env.emit(inside(x, r.id).filter((m) => roomAccess(x, r, m.user) && callPairAllowed(x, x.me, m.user)).map((m) => m.user), { t: 'sala', room: r.id, sound: { who: x.me, s: i.sound } }); }),
  heart: write('rooms', obj({ id }), (x, i) => { const r = live(x, i.id); if (!x.db.roomMembers.has(`${r.id}:${x.me}`)) return; x.db.rooms.patch(r.id, { hearts: r.hearts + 1 }); x.env.emit(crowd(x, r), { t: 'sala', room: r.id, heart: r.hearts + 1 }); }),
  closeRoom: write('rooms', obj({ id }), (x, i) => { const r = live(x, i.id); if (r.host !== x.me) ban('Só quem abriu é que pode acabar para todos.'); endRoom(x, r); }, true),
  /** Quem está na sala tem de saber que está a ser gravado, e quem chega também. */
  setTaping: write('rooms', obj({ id, on: bool }), (x, i) => { const r = live(x, i.id); if (r.host !== x.me) ban('Só quem abriu o direto é que o pode gravar.'); if(i.on&&!ROOM_RECORDING_AVAILABLE)ban('A gravação de salas está temporariamente indisponível.'); x.db.rooms.patch(r.id, { taping: i.on }); changed(x, crowd(x, r), 'rooms'); }),
  saveRecord: write('rooms', obj({ id, media: mediaIn }), (x, i) => { const r = need(x.db.rooms.get(i.id)); if (r.host !== x.me||!roomAccess(x,r)) ban('Só quem abriu o direto guarda a repetição.'); if(!ROOM_RECORDING_AVAILABLE)ban('A gravação de salas está temporariamente indisponível.'); x.db.rooms.patch(r.id, { record: useMedia(x, i.media) }); changed(x, [x.me, ...friendIds(x, x.me)], 'rooms'); }),
  deleteRecord: write('rooms', obj({ id }), (x, i) => { const r = need(x.db.rooms.get(i.id)); if (r.host !== x.me || !r.record) ban('Esta repetição não é tua.'); x.db.media.del(r.record!.id); x.env.dropMedia([r.record!.id]); x.db.rooms.patch(r.id, { record: undefined }); changed(x, [x.me], 'rooms'); }),
};
/** Quando alguém perde a ligação de vez, sai das salas onde estava. */
export function dropFromRooms(x: Ctx, who: string) { for (const m of x.db.roomMembers.by('user', who)) { const r = x.db.rooms.get(m.room); if (r && !r.ended) out({ ...x, me: who }, r, who); } }
/** Apagamento: retirar dados e autorizações da pessoa, sem alargar a audiência de uma sala antiga. */
export function forgetRoomUser(x:Ctx,who:string){
 const d=x.db, links=new Set(d.callLinks.by('user',who).map(l=>l.id)), files=new Set(d.media.by('owner',who).map(m=>m.id));
 const lines=new Set<string>(), touched=new Set<string>();
 for(const l of d.roomLines.all())if(l.user===who){lines.add(l.id);touched.add(l.room);d.roomLines.del(l.id);}
 for(const r of d.rooms.all()){
  const seats=inside(x,r.id),mine=seats.filter(m=>m.user===who),owned=r.host===who,created=!!r.link&&links.has(r.link);
  const patch:Partial<T.RoomRow>={};
  if(owned){patch.host='apagado';patch.title='Sala encerrada';}
  if(created)patch.title='Sala encerrada'; // Manter referência revogada, nunca converter a audiência.
  if(r.pin&&lines.has(r.pin))patch.pin=undefined;
  if(r.co?.includes(who))patch.co=r.co.filter(u=>u!==who);
  if(r.hush?.includes(who))patch.hush=r.hush.filter(u=>u!==who);
  if(r.record&&files.has(r.record.id))patch.record=undefined;
  if(r.watch){const ownPost=(id:string)=>d.posts.get(id)?.author===who;
   if(r.watch.by===who||ownPost(r.watch.post))patch.watch=undefined;
   else if(r.watch.queue?.some(ownPost))patch.watch={...r.watch,queue:r.watch.queue.filter(id=>!ownPost(id))};}
  const close=!r.ended&&(owned||created||(mine.length>0&&(seats.length===mine.length||(r.kind==='chamada'&&!r.link&&seats.length-mine.length===1))));
  if(close){patch.ended=x.now;patch.taping=false;seats.forEach(m=>d.roomMembers.del(m.id));x.env.emit([...new Set(seats.map(m=>m.user))],{t:'parou',room:r.id});}
  else {mine.forEach(m=>d.roomMembers.del(m.id));if(mine.length&&!r.ended)x.env.emit([who],{t:'parou',room:r.id});}
  if(Object.keys(patch).length)d.rooms.patch(r.id,patch);
  if(close||mine.length||touched.has(r.id)||Object.keys(patch).length)changed(x,[...new Set(seats.map(m=>m.user).filter(u=>u!==who&&d.users.has(u)))],'rooms','chats');
 }
 for(const m of d.roomMembers.by('user',who))d.roomMembers.del(m.id);
}
/** Tira já da sala de voz quem deixou de poder entrar no canal, sem esperar pela próxima ronda. */
export function evict(x: Ctx, chat: string) { for (let r of x.db.rooms.by('chat', chat)) for (const m of inside(x, r.id)) { if (r.ended || roomAccess(x, r, m.user)) continue; out(as(x, m.user), r, m.user); x.env.emit([m.user], { t: 'parou', room: r.id }); r = x.db.rooms.get(r.id)!; } }
export function sweepRooms(x: Ctx) { for (const l of x.db.callLinks.all()) if ((l.until ?? Infinity) <= x.now && !x.db.rooms.by('link', l.id).length) x.db.callLinks.del(l.id); for (let r of x.db.rooms.by('live', 'sim')) {
  if((standalone(r)&&!callPairAllowed(x,r.host,r.host))||(r.group&&!communityRoomAccess(x,r,r.host))||(r.link&&!callLinkAllowed(x,x.db.callLinks.get(r.link),r.host))){
   const previous=inside(x,r.id).map(m=>m.user);
   endRoom(x,r);x.env.emit(previous,{t:'parou',room:r.id});changed(x,previous,'rooms');continue;
  }
  {
   for(const m of inside(x,r.id))if(!roomAccess(x,r,m.user)){
    out(as(x,m.user),r,m.user);x.env.emit([m.user],{t:'parou',room:r.id});
    r=x.db.rooms.get(r.id)!;if(r.ended)break;
   }
   if(r.ended)continue;
  }
  if (r.link) { if (inside(x, r.id).length + guestsIn(x, r).length < 2 && x.now - Math.max(r.at, ...inside(x, r.id).map((m) => m.at)) > 36e5) endRoom({ ...x, me: r.host }, r); continue; } if (r.kind === 'chamada' && r.peak < 2 && x.now - r.at > 45_000) { endRoom({ ...x, me: r.host }, r); continue; }
  // Um direto ou uma sala meia hora sem ninguém fecha-se: escusa de ficar um microfone aberto para ninguém.
  if (r.kind === 'direto' || r.kind === 'sala') { const alone = inside(x, r.id).length < 2; if (!alone) { if (r.lone) x.db.rooms.patch(r.id, { lone: undefined }); } else if (!r.lone) x.db.rooms.patch(r.id, { lone: x.now }); else if (x.now - r.lone > 30 * 6e4) { endRoom({ ...x, me: r.host }, r); notify({ ...x, me: r.host }, r.host, 'lembrete', { href: `/direto/${r.id}`, key: `${r.id}:so`, name: r.title, text: 'Esteve meia hora sem ninguém a ouvir, por isso fechou-se sozinho.' }); } } } }
