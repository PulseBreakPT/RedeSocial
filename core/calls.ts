// À volta das chamadas: marcá-las com hora, abri-las por ligação e ver vídeos em conjunto lá dentro.
import { active, ban, blocked, changed, friends, limit, minor, need, notify, person, postRow, read, write, type Ctx } from './ctx';
import { chatIds, chatView, enter, isAdmin, messageView, say, seat } from './chats';
import { crowd, live, MAX, roomView } from './rooms';
import { bool, Fault, id, int, none, num, obj, opt, text } from './schema';
import { DAY, HOUR, MIN, newId } from './text';
import type * as T from './types';

const planRow = (x: Ctx, mid: string) => { const m = need(x.db.messages.get(mid), 'Esta chamada já não existe.'), { c } = enter(x, m.chat), p = need(m.plan, 'Esta chamada já não existe.'); return { m, c, p }; };
const linkRow = (x: Ctx, code: string) => { const l = need(x.db.callLinks.get(code), 'Esta ligação já não funciona. Pede outra a quem te convidou.'); if (l.user !== x.me && (blocked(x, x.me, l.user) || !active(x, x.db.users.get(l.user)))) throw new Fault('Esta ligação já não funciona. Pede outra a quem te convidou.', 'nada'); return l; };
const inRoom = (x: Ctx, room?: T.RoomRow) => (room ? x.db.roomMembers.by('room', room.id).sort((a, b) => a.at - b.at) : []);

export const calls = {
  planCall: write('chats', obj({ chat: id, at: int(0, 9e15), video: bool, title: text(60) }), (x, i) => {
    if (i.at < x.now + MIN) throw new Fault('Escolhe uma hora que ainda não passou.'); if (i.at > x.now + 365 * DAY) throw new Fault('Só dá para marcar até um ano.'); const { c } = enter(x, i.chat); if (c.group || c.kind === 'difusao') ban('Num grupo, cria um evento.');
    return say(x, c.id, { kind: 'marcada', plan: { at: i.at, video: i.video, title: i.title || (i.video ? 'Videochamada' : 'Chamada'), going: [x.me], not: [] } });
  }),
  answerPlan: write('chats', obj({ id, on: bool }), (x, i) => { const { m, c, p } = planRow(x, i.id); if (p.cancelled) ban('Esta chamada foi desmarcada.'); const out = (l: string[]) => l.filter((u) => u !== x.me); x.db.messages.patch(m.id, { plan: { ...p, going: i.on ? [...out(p.going), x.me] : out(p.going), not: i.on ? out(p.not) : [...out(p.not), x.me] } }); changed(x, chatIds(x, c), 'chats'); return messageView(x, c, x.db.messages.get(m.id)!, []); }),
  cancelPlan: write('chats', obj({ id }), (x, i) => { const { m, c, p } = planRow(x, i.id); if (m.from !== x.me && !isAdmin(x, c)) ban('Só quem marcou a chamada a pode desmarcar.'); if (p.cancelled) return; x.db.messages.patch(m.id, { plan: { ...p, cancelled: true } }); if (p.at > x.now) for (const u of p.going) if (u !== x.me) notify(x, u, 'chamadaMarcada', { href: `/mensagens/${c.id}`, key: `x${m.id}`, name: p.title, text: 'Foi desmarcada.' }); changed(x, chatIds(x, c), 'chats'); }),
  /** As próximas chamadas marcadas, de todas as conversas. */
  getPlans: read('chats', none, (x) => x.db.chatMembers.by('user', x.me).flatMap((s) => { const c = x.db.chats.get(s.chat); return !c || !seat(x, c) ? [] : x.db.messages.by('chat', c.id).filter((m) => m.plan && !m.deleted && !m.plan.cancelled && m.plan.at + HOUR > x.now && !m.plan.not.includes(x.me) && !m.hiddenFor.includes(x.me)).map((m) => ({ id: m.id, chat: chatView(x, c, s), plan: messageView(x, c, m, []).plan! })); }).sort((a, b) => a.plan.at - b.plan.at).slice(0, 10)),

  // ---------- chamada por ligação: entra quem a tiver, enquanto quem a criou não a retirar ----------
  makeCallLink: write('rooms', obj({ title: text(60), video: bool }), (x, i) => { limit(x, 'ligacaoChamada', 20, HOUR); if (x.db.callLinks.by('user', x.me).length >= 20) throw new Fault('Já tens vinte ligações. Retira uma que não uses.', 'limite'); const l = x.db.callLinks.put({ id: newId(''), user: x.me, title: i.title || 'Chamada', video: i.video, at: x.now }); changed(x, [x.me], 'rooms'); return { code: l.id }; }),
  getCallLinks: read('rooms', none, (x) => x.db.callLinks.by('user', x.me).sort((a, b) => b.at - a.at).map((l) => ({ code: l.id, title: l.title, video: l.video, at: l.at, inside: inRoom(x, x.db.rooms.by('link', l.id)[0]).length }))),
  dropCallLink: write('rooms', obj({ code: id }), (x, i) => { if (x.db.callLinks.get(i.code)?.user !== x.me) ban('Esta ligação não é tua.'); x.db.callLinks.del(i.code); changed(x, [x.me], 'rooms'); }),
  getCallLink: read('rooms', obj({ code: id }), (x, i) => { const l = linkRow(x, i.code), r = x.db.rooms.by('link', l.id)[0]; return { code: l.id, title: l.title, video: l.video, by: person(x, l.user), mine: l.user === x.me, people: inRoom(x, r).map((m) => person(x, m.user)), full: inRoom(x, r).length >= MAX.chamada, max: MAX.chamada }; }),
  enterCallLink: write('rooms', obj({ code: id, peer: id }), (x, i): T.Room => {
    limit(x, 'sala', 20, HOUR); const l = linkRow(x, i.code); if (minor(x, x.db.users.get(x.me)!) && l.user !== x.me && !friends(x, x.me, l.user)) ban('Até aos 16 anos só podes entrar em chamadas de amigos.');
    const r = x.db.rooms.by('link', l.id)[0] ?? x.db.rooms.put({ id: newId('rm'), kind: 'chamada', host: x.me, title: l.title, video: l.video, audience: 'conversa', at: x.now, peak: 0, hearts: 0, gifts: 0, link: l.id }), all = inRoom(x, r), old = all.find((m) => m.user === x.me);
    if (all.some((m) => m.user !== x.me && blocked(x, x.me, m.user))) ban('Não podes entrar nesta chamada.'); if (!old && all.length >= MAX.chamada) throw new Fault('Esta chamada está cheia.', 'limite');
    x.db.roomMembers.put({ id: `${r.id}:${x.me}`, room: r.id, user: x.me, role: old?.role ?? (all.length ? 'orador' : 'anfitriao'), peer: i.peer, mic: true, cam: r.video, screen: false, hand: false, at: old?.at ?? x.now }); x.db.rooms.patch(r.id, { peak: Math.max(r.peak, inRoom(x, r).length) }); const now = x.db.rooms.get(r.id)!; changed(x, [...crowd(x, now), l.user], 'rooms'); return roomView(x, now);
  }),

  /** Ver o mesmo vídeo ao mesmo tempo. Guarda-se onde ia e a que horas: cada dispositivo acerta-se por aí. */
  watchTogether: write('rooms', obj({ id, post: opt(id), playing: bool, pos: num(0, 36_000), stop: opt(bool) }), (x, i): T.Room => {
    const r = live(x, i.id), me = need(x.db.roomMembers.get(`${r.id}:${x.me}`), 'Entra primeiro.'); if (r.kind === 'direto' || me.role === 'ouvinte') ban('Aqui não dá para ver vídeos em conjunto.');
    if (i.stop) x.db.rooms.patch(r.id, { watch: undefined }); else { const post = i.post ?? r.watch?.post, p = postRow(x, need(post, 'Escolhe um vídeo.')); if (!p.words && !p.media.some((m) => m.kind === 'video')) throw new Fault('Escolhe uma publicação com vídeo.'); x.db.rooms.patch(r.id, { watch: { post: p.id, playing: i.playing, pos: i.pos, at: x.now, by: x.me } }); }
    changed(x, crowd(x, r), 'rooms'); return roomView(x, x.db.rooms.get(r.id)!);
  }),
};
/** Dez minutos antes, avisa quem disse que ia. */
export function remindCalls(x: Ctx) { for (const m of x.db.messages.by('plan', 'sim')) { const p = m.plan!; if (p.at - 10 * MIN > x.now) continue; x.db.messages.patch(m.id, { plan: { ...p, reminded: true } }); if (p.at + HOUR < x.now) continue; for (const u of p.going) if (x.db.chatMembers.get(`${m.chat}:${u}`)?.state !== 'saiu') notify({ ...x, me: u }, u, 'chamadaMarcada', { href: `/mensagens/${m.chat}`, key: m.id, name: p.title }); } }
