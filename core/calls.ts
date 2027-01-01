// À volta das chamadas: marcá-las com hora, abri-las por ligação e ver vídeos em conjunto lá dentro.
import { as, ban, changed, limit, need, notify, person, postRow, read, write, type Ctx } from './ctx';
import { callPlanEligible, canScheduleCall, chatIds, chatView, enter, isAdmin, messageView, say, seat, visible } from './chats';
import { assertPeerAvailable, callLinkAllowed, callPairAllowed, canEnter, crowd, endRoom, live, MAX, roomView } from './rooms';
import { guestsIn } from './convidados';
import { bool, Fault, id, int, none, num, obj, one, opt, text } from './schema';
import { DAY, HOUR, MIN, newId } from './text';
import type * as T from './types';

const planRow = (x: Ctx, mid: string) => { const m = need(x.db.messages.get(mid), 'Esta chamada já acabou.'), { c, m:member } = enter(x, m.chat), p = need(m.plan, 'Esta chamada já acabou.'); if(member.state!=='ativa'||m.deleted||!visible(x,m,member))ban('Esta chamada já não está disponível.'); return { m, c, p }; };
const linkRow = (x: Ctx, code: string) => {const l=x.db.callLinks.get(code); if(!l||!callLinkAllowed(x,l))throw new Fault('Esta ligação já não funciona. Pede outra a quem te convidou.', 'nada');return l; };
const inRoom = (x: Ctx, room?: T.RoomRow) => (room ? x.db.roomMembers.by('room', room.id).filter(m=>canEnter(as(x,m.user),room)).sort((a, b) => a.at - b.at) : []);

export const calls = {
  planCall: write('chats', obj({ chat: id, at: int(0, 9e15), video: bool, title: text(60), every: opt(one('semana')) }), (x, i) => {
    if (i.at < x.now + MIN) throw new Fault('Essa hora já lá vai. Escolhe outra.'); if (i.at > x.now + 365 * DAY) throw new Fault('Só dá para marcar até daqui a um ano.'); const { c } = enter(x, i.chat); if (c.group || c.kind === 'difusao') ban('Com tanta gente, marca antes um encontro.'); if(!canScheduleCall(x,c))ban('Esta chamada não está disponível para os participantes atuais.');
    return say(x, c.id, { kind: 'marcada', plan: { at: i.at, video: i.video, title: i.title || (i.video ? 'Videochamada' : 'Chamada'), going: [x.me], not: [], ...(i.every && { every: i.every }) } });
  }),
  answerPlan: write('chats', obj({ id, on: bool }), (x, i) => { const { m, c, p } = planRow(x, i.id); if (p.cancelled||p.at+3*HOUR<=x.now||!callPlanEligible(x,c,m)) ban('Esta chamada já não está disponível.'); const out = (l: string[]) => l.filter((u) => u !== x.me); x.db.messages.patch(m.id, { plan: { ...p, going: i.on ? [...out(p.going), x.me] : out(p.going), not: i.on ? out(p.not) : [...out(p.not), x.me] } }); changed(x, chatIds(x, c), 'chats'); return messageView(x, c, x.db.messages.get(m.id)!, []); }),
  cancelPlan: write('chats', obj({ id }), (x, i) => { const { m, c, p } = planRow(x, i.id); if (m.from !== x.me && !isAdmin(x, c)) ban('Só quem marcou a chamada é que a pode desmarcar.'); if (p.cancelled) return; x.db.messages.patch(m.id, { plan: { ...p, cancelled: true } }); if (p.at > x.now) for (const u of p.going) if (u !== x.me && callPlanEligible(x,c,m,u)) notify(x, u, 'chamadaMarcada', { href: `/mensagens/${c.id}`, key: `x${m.id}`, name: p.title, text: 'Foi desmarcada.' }); changed(x, chatIds(x, c), 'chats'); }),
  /** As próximas chamadas marcadas, de todas as conversas. */
  getPlans: read('chats', none, (x) => x.db.chatMembers.by('user', x.me).flatMap((s) => { const c = x.db.chats.get(s.chat); return !c || !seat(x, c) ? [] : x.db.messages.by('chat', c.id).filter((m) => m.plan && !m.deleted && !m.plan.cancelled && m.plan.at + HOUR > x.now && !m.plan.not.includes(x.me) && callPlanEligible(x,c,m)).map((m) => ({ id: m.id, chat: chatView(x, c, s), plan: messageView(x, c, m, []).plan! })); }).sort((a, b) => a.plan.at - b.plan.at).slice(0, 10)),

  // ---------- chamada por ligação: entra quem a tiver, enquanto quem a criou não a retirar ----------
  makeCallLink: write('rooms', obj({ title: text(60), video: bool, hours: opt(int(1, 24 * 30)) }), (x, i) => { if(!callPairAllowed(x,x.me,x.me))ban('Não podes criar ligações de chamada.'); limit(x, 'ligacaoChamada', 20, HOUR); if (x.db.callLinks.by('user', x.me).filter((l) => (l.until ?? Infinity) > x.now).length >= 20) throw new Fault('Já tens vinte ligações. Tira uma que já não uses.', 'limite'); const l = x.db.callLinks.put({ id: newId(''), user: x.me, title: i.title || 'Chamada', video: i.video, at: x.now, ...(i.hours && { until: x.now + i.hours * HOUR }) }); changed(x, [x.me], 'rooms'); return { code: l.id }; }),
  getCallLinks: read('rooms', none, (x) => x.db.callLinks.by('user', x.me).filter((l) => (l.until ?? Infinity) > x.now).sort((a, b) => b.at - a.at).map((l) => ({ code: l.id, title: l.title, video: l.video, at: l.at, locked: !!l.locked, ...(l.guest && { door: l.guest }), ...(l.until && { until: l.until }), inside: inRoom(x, x.db.rooms.by('link', l.id)[0]).length }))),
  dropCallLink: write('rooms', obj({ code: id }), (x, i) => { if (x.db.callLinks.get(i.code)?.user !== x.me) ban('Esta ligação não é tua.'); const r=x.db.rooms.by('link',i.code)[0];if(r){const previous=x.db.roomMembers.by('room',r.id).map(m=>m.user);endRoom(x,r);x.env.emit(previous,{t:'parou',room:r.id});changed(x,previous,'rooms');}x.db.callLinks.del(i.code); changed(x, [x.me], 'rooms'); }),
  /** Fecha ou abre a porta: com ela fechada, só entra quem já lá está. */
  lockCallLink: write('rooms', obj({ code: id, on: bool }), (x, i) => { const l = x.db.callLinks.get(i.code); if (l?.user !== x.me) ban('Esta ligação não é tua.'); x.db.callLinks.patch(i.code, { locked: i.on }); const r = x.db.rooms.by('link', i.code)[0]; changed(x, [x.me, ...(r ? crowd(x, r) : [])], 'rooms'); }),
  getCallLink: read('rooms', obj({ code: id }), (x, i) => { const l=linkRow(x,i.code),r=x.db.rooms.by('link',l.id)[0],all=inRoom(x,r),locked=!!l.locked&&l.user!==x.me&&!all.some(m=>m.user===x.me); return {code:l.id,title:l.title,video:l.video,by:person(x,l.user),mine:l.user===x.me,locked,...(l.until&&{until:l.until}),people:locked?[]:all.filter(m=>callPairAllowed(x,x.me,m.user)).map(m=>person(x,m.user)),full:!locked&&all.length+(r?guestsIn(x,r).length:0)>=MAX.chamada,...(l.user===x.me&&l.guest&&{door:l.guest}),open:!!l.guest,max:MAX.chamada}; }),
  enterCallLink: write('rooms', obj({ code: id, peer: id }), (x, i): T.Room => {
    limit(x, 'sala', 20, HOUR); const l = linkRow(x, i.code); 
    const r = x.db.rooms.by('link', l.id)[0] ?? x.db.rooms.put({ id: newId('rm'), kind: 'chamada', host: x.me, title: l.title, video: l.video, audience: 'conversa', at: x.now, peak: 0, hearts: 0, link: l.id }), all = inRoom(x, r), old = all.find((m) => m.user === x.me);
    if (!callPairAllowed(x,x.me,r.host)||all.some((m) => !callPairAllowed(x,x.me,m.user))) ban('Desculpa, não podes entrar nesta chamada.'); if (l.locked && !old && l.user !== x.me) ban('Quem criou esta chamada fechou a porta. Bate-lhe à porta com uma mensagem.'); if (!old && all.length + guestsIn(x, r).length >= MAX.chamada) throw new Fault('Já não cabe mais ninguém nesta chamada.', 'limite');
    assertPeerAvailable(x,r.id,i.peer);x.db.roomMembers.put({ id: `${r.id}:${x.me}`, room: r.id, user: x.me, role: old?.role ?? (all.length ? 'orador' : 'anfitriao'), peer: i.peer, mic: true, cam: r.video, hand: false, at: old?.at ?? x.now }); x.db.rooms.patch(r.id, { peak: Math.max(r.peak, inRoom(x, r).length) }); const now = x.db.rooms.get(r.id)!; changed(x, [...crowd(x, now), l.user], 'rooms'); return roomView(x, now);
  }),

  /** Ver o mesmo vídeo ao mesmo tempo. Guarda-se onde ia e a que horas: cada dispositivo acerta-se por aí. */
  watchTogether: write('rooms', obj({ id, post: opt(id), playing: bool, pos: num(0, 36_000), stop: opt(bool) }), (x, i): T.Room => {
    const r = live(x, i.id), me = need(x.db.roomMembers.get(`${r.id}:${x.me}`), 'Entra primeiro.'); if (r.kind === 'direto' || me.role === 'ouvinte') ban('Nesta chamada não dá para ver vídeos em conjunto.');
    if (i.stop) x.db.rooms.patch(r.id, { watch: undefined }); else { const post = i.post ?? r.watch?.post, p = postRow(x, need(post, 'Escolhe um vídeo.')); if (!p.words && !p.media.some((m) => m.kind === 'video')) throw new Fault('Escolhe uma publicação com vídeo.'); x.db.rooms.patch(r.id, { watch: { post: p.id, playing: i.playing, pos: i.pos, at: x.now, by: x.me, queue: (r.watch?.queue ?? []).filter((k) => k !== p.id) } }); }
    changed(x, crowd(x, r), 'rooms'); return roomView(x, x.db.rooms.get(r.id)!);
  }),
  /** A fila do que vem a seguir. Quem passa ao próximo diz qual acabou: se dois aparelhos o fizerem ao mesmo tempo, só salta um. */
  queueTogether: write('rooms', obj({ id, do: one('juntar', 'tirar', 'seguir'), post: id }), (x, i): T.Room => {
    const r = live(x, i.id), me = need(x.db.roomMembers.get(`${r.id}:${x.me}`), 'Entra primeiro.'), w = need(r.watch, 'Escolhe primeiro um vídeo.'), q = w.queue ?? []; if (r.kind === 'direto' || me.role === 'ouvinte') ban('Nesta chamada não dá para ver vídeos em conjunto.');
    if (i.do === 'juntar') { const p = postRow(x, i.post); if (!p.words && !p.media.some((m) => m.kind === 'video')) throw new Fault('Escolhe uma publicação com vídeo.'); if (q.length >= 20) throw new Fault('Já têm vinte vídeos à espera. Vejam primeiro alguns.', 'limite'); if (!q.includes(p.id) && p.id !== w.post) x.db.rooms.patch(r.id, { watch: { ...w, queue: [...q, p.id] } }); }
    else if (i.do === 'tirar') x.db.rooms.patch(r.id, { watch: { ...w, queue: q.filter((k) => k !== i.post) } }); else if (w.post === i.post && q[0]) x.db.rooms.patch(r.id, { watch: { post: q[0], playing: true, pos: 0, at: x.now, by: w.by, queue: q.slice(1) } });
    changed(x, crowd(x, r), 'rooms'); return roomView(x, x.db.rooms.get(r.id)!);
  }),
};
/** Uma semana depois, à mesma hora do relógio, mesmo que pelo meio mude a hora. */
const nextWeek = (at: number, now: number) => { const d = new Date(at); do d.setDate(d.getDate() + 7); while (+d <= now); return +d; };
/** Dez minutos antes, avisa quem disse que ia. As que se repetem deixam a seguinte na conversa quando acabam. */
export function remindCalls(x:Ctx){for(const m of x.db.messages.by('plan','sim')){
 const p=m.plan!,c=x.db.chats.get(m.chat);
 if(!c||!callPlanEligible(x,c,m,m.from)){x.db.messages.patch(m.id,{plan:{...p,cancelled:true}});continue;}
 const eligible=(u:string)=>callPlanEligible(x,c,m,u),going=[...new Set(p.going)].filter(eligible),not=[...new Set(p.not)].filter(eligible);
 if(p.reminded){if(p.at+HOUR>x.now)continue;x.db.messages.patch(m.id,{plan:{...p,going,not,next:true}});if(p.every!=='semana'||!canScheduleCall(x,c,m.from))continue;try{say(as(x,m.from),m.chat,{kind:'marcada',plan:{at:nextWeek(p.at,x.now),video:p.video,title:p.title,going,not:[],every:'semana'}});}catch{/* A série termina quando a autorização falha. */}continue;}
 if(p.at-10*MIN>x.now)continue;x.db.messages.patch(m.id,{plan:{...p,going,not,reminded:true}});if(p.at+HOUR<x.now)continue;for(const u of going)notify({...x,me:u},u,'chamadaMarcada',{href:`/mensagens/${m.chat}`,key:m.id,name:p.title});
}}
