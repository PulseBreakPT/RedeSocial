// Entrar sem conta: responder a um encontro ou participar numa chamada, só com a ligação que alguém abriu de propósito.
import { limpa } from './pudim';
import { boxOf, closeBox, fresh, guestFace, guestsIn, leave } from './convidados';
import { active, age, as, ban, canSeeGroup, changed, need, notify, write, type Ctx } from './ctx';
import { endOf, eventRow, fillSeats, isHost, occupied, plusOf, say, seesEvent } from './events';
import { isCafe } from './cafe';
import { callLinkAllowed, crowd, inside, live, MAX } from './rooms';
import { bool, Fault, id, int, list, obj, one, opt, raw, text, type Check } from './schema';
import { DAY, token } from './text';
import type * as T from './types';

const KEY = /^[A-Za-z0-9_-]{32}$/, MOST = 100, QUEUE = 10, KEPT = 7 * DAY;
const secret: Check<string> = (v, at) => { const s = raw(40)(v, at); if (!KEY.test(s)) throw new Fault('Esta ligação já não está aberta.', 'nada'); return s; };
const closed = (): never => { throw new Fault('Esta ligação já não está aberta.', 'nada'); };
/** Um nome que se lê. Sem ligações nem sinais que só servem para enganar quem o vê. */
export function visitName(v: string) { const s = limpa(v.normalize('NFC')).replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim(); if (s.length < 2 || s.length > 40 || !/\p{L}/u.test(s) || /[@#<>/\\]|https?:|www\.|\.[a-z]{2,}(\b|$)/i.test(s)) throw new Fault('Escreve o teu nome, entre 2 e 40 letras, sem ligações.'); return s; }
const names = (t: string) => t.replace(/@[\p{L}\p{N}_.]+/gu, '@…');

// ---------- encontros ----------
const openable = (x: Ctx, e: T.EventRow) => { const h = x.db.users.get(e.host), g = e.group ? x.db.groups.get(e.group) : undefined; return active(x, h) && !h.memorial && age(h.birth, x.now) >= 18 && !e.days && !isCafe(e) && (!e.group || (!!g && g.privacy === 'publico' && !g.frozen && canSeeGroup(as(x, ''), g))); };
export interface VisitEvent { /** Onde abre com a conta que já tem sessão. */ to?: string; kind: 'encontro'; id: string; name: string; about: string; at: number; end: number; by: string; tone: number; going: number; free?: number; plus: number; cancelled: boolean; over: boolean; /** Só depois de dizer que vai. */ place?: string; url?: string; access?: string; mine?: { name: string; state: 'vou' | 'talvez'; n: number } }
function showEvent(x: Ctx, e: T.EventRow, me?: string): VisitEvent {
  const mine = e.outs?.find((o) => o.id === me), sure = mine?.state === 'vou' && !e.cancelled, n = occupied(x, e);
  return { kind: 'encontro', id: e.id, name: names(e.name), about: names(e.about), at: e.at, end: endOf(e), by: x.db.users.get(e.host)!.name, tone: e.tone, going: n, plus: plusOf(e), cancelled: !!e.cancelled, over: endOf(e) < x.now, ...(e.seats && { free: Math.max(0, e.seats - n) }), ...(sure && { place: e.place, ...(e.url && { url: e.url }), ...(e.access && { access: e.access }) }), ...(mine && { mine: { name: mine.name, state: mine.state, n: mine.n } }) };
}
/** Os lugares de quem respondeu sem conta contam como os outros, e o nome sai uma semana depois. */
export function sweepOuts(x: Ctx) { for (const e of x.db.events.all()) if ((e.outs?.length || e.open) && endOf(e) < x.now - KEPT) x.db.events.patch(e.id, { outs: undefined, open: undefined }); }

// ---------- chamadas ----------
const CLOSED = { kind: 'chamada' as const };
export interface VisitCall { to?: string; kind: 'chamada'; title: string; video: boolean; by: string; /** Quantas pessoas lá estão. */ n: number; locked: boolean }
const callOf = (x: Ctx, key: string) => { const l = x.db.callLinks.by('guest', key)[0]; return l && callLinkAllowed(x, l, l.user) ? l : undefined; };
const roomOf = (x: Ctx, l: T.CallLinkRow) => x.db.rooms.by('link', l.id)[0];
const showCall = (x: Ctx, l: T.CallLinkRow): VisitCall => { const r = roomOf(x, l); return { ...CLOSED, title: names(l.title), video: l.video, by: x.db.users.get(l.user)!.name, n: r ? inside(x, r.id).length + guestsIn(x, r).length : 0, locked: !!l.locked }; };
const seen = (x: Ctx, r: T.RoomRow) => changed(x, [...new Set([...crowd(x, r), x.db.callLinks.get(r.link ?? '')?.user ?? r.host])], 'rooms');
export function dropGuests(x: Ctx, r: T.RoomRow, gone: (g: T.GuestRow) => boolean, bar = false) {
  const out = (r.guests ?? []).filter(gone); if (!out.length) return; out.forEach((g) => closeBox(x, r.id, g.id)); const left = r.guests!.filter((g) => !out.includes(g));
  x.db.rooms.patch(r.id, { guests: left.length ? left : undefined, ...(bar && { barred: [...r.barred ?? [], ...out.map((g) => g.id)].slice(-50) }) }); seen(x, r);
}
export function sweepGuests(x: Ctx) { for (const r of x.db.rooms.by('live', 'sim')) if (r.guests?.length) { const here = new Set(fresh(x, r).map((g) => g.id)); dropGuests(x, r, (g) => !here.has(g.id)); } }

export interface Pulse { state: 'ninguem' | 'espera' | 'dentro' | 'recusada' | 'fechada' | 'cheia'; title: string; members?: { peer: string; name: string; tone: number; mic: boolean; cam: boolean; share?: string; guest?: true }[]; /** Recados para a ligação, por ordem. */ got?: { n: number; from: string; data: unknown }[]; /** Até onde já recebemos os dele. */ ack?: number }
interface PulseIn { token: string; key: string; name: string; adult: boolean; peer: string; mic: boolean; cam: boolean; ack: number; send: { n: number; to: string; data?: unknown }[] }
/** Um pedido curto que se repete: diz que ainda cá estou, entrega recados e traz os que chegaram. Repeti-lo não estraga nada. */
export function pulse(x: Ctx, i: PulseIn, me: string, knock: () => void): Pulse {
  const l = callOf(x, i.token) ?? closed(), r = roomOf(x, l), base = { title: names(l.title) }; if (!i.adult) throw new Fault('Para entrares sem conta tens de ter 18 anos ou mais.', 'proibido'); const name = visitName(i.name);
  if (!r) return { ...base, state: 'ninguem' }; if (r.barred?.includes(me)) return { ...base, state: 'recusada' }; const g = r.guests?.find((k) => k.id === me);
  if (!g) {
    if (l.locked) return { ...base, state: 'fechada' }; if (fresh(x, r).filter((k) => k.state === 'espera').length >= QUEUE) return { ...base, state: 'cheia' }; knock();
    boxOf(x, r.id, me).seen = x.now; x.db.rooms.patch(r.id, { guests: [...r.guests ?? [], { id: me, name, at: x.now, state: 'espera', peer: i.peer, mic: i.mic, cam: i.cam }] }); seen(x, r); return { ...base, state: 'espera' };
  }
  const b = boxOf(x, r.id, me); b.seen = x.now; if (g.state === 'espera') return { ...base, state: 'espera' };
  const team = inside(x, r.id).filter((m) => crowd(x, r).includes(m.user)), others = guestsIn(x, r).filter((k) => k.id !== me); if ([...team, ...others].some((k) => k.peer === i.peer)) ban('A ligação está ocupada. Volta a entrar.');
  if (g.peer !== i.peer || g.mic !== i.mic || g.cam !== i.cam) { if (g.peer !== i.peer) { b.items = []; b.got = 0; } x.db.rooms.patch(r.id, { guests: r.guests!.map((k) => (k.id === me ? { ...k, peer: i.peer, mic: i.mic, cam: i.cam } : k)) }); seen(x, r); }
  for (const s of i.send) { if (s.n <= b.got) continue; b.got = s.n; const to = team.find((m) => m.peer === s.to), mate = others.find((k) => k.peer === s.to); if (to) x.env.emit([to.user], { t: 'sinal', room: r.id, from: i.peer, to: s.to, data: s.data }); else if (mate) leave(x, r, mate, i.peer, s.data); }
  b.items = b.items.filter((k) => k.n > i.ack);
  return { ...base, state: 'dentro', ack: b.got, got: b.items.slice(0, 40), members: [...team.map((m) => { const u = x.db.users.get(m.user)!; return { peer: m.peer, name: u.name, tone: u.tone, mic: m.mic, cam: m.cam, ...(m.share && { share: m.share }) }; }), ...others.map((k) => ({ peer: k.peer, name: k.name, tone: guestFace(k).tone, mic: k.mic, cam: k.cam, guest: true as const }))] };
}
export function quitCall(x: Ctx, key: string, me: string) { const l = callOf(x, key), r = l && roomOf(x, l); if (r) dropGuests(x, r, (g) => g.id === me); }

// ---------- o que se pede sem sessão ----------
const signalData: Check<unknown> = (v) => { if (JSON.stringify(v ?? null).length > 60_000) throw new Fault('A ligação falhou, desculpa. Tenta outra vez.'); return v; };
export const visitIn = {
  look: obj({ token: secret, key: opt(secret) }),
  answer: obj({ token: secret, key: secret, name: text(60, 1), state: one('vou', 'talvez', 'nao'), n: int(0, 5), adult: bool }),
  pulse: obj({ token: secret, key: secret, name: text(60, 1), adult: bool, peer: id, mic: bool, cam: bool, ack: int(0, 1e9), send: list(obj({ n: int(1, 1e9), to: id, data: signalData }), 60) }),
  leave: obj({ token: secret, key: secret }),
};
/** O que está do outro lado, encontro ou chamada. Fechada, caducada e inventada respondem o mesmo. */
export function visitAt(x: Ctx, key: string, me?: string, viewer?: string): VisitEvent | VisitCall {
  const y = viewer && active(x, x.db.users.get(viewer)) ? as(x, viewer) : undefined;
  const e = x.db.events.by('open', key)[0]; if (e) return openable(x, e) ? { ...showEvent(x, e, me), ...(y && seesEvent(y, e) && { to: `/eventos/${e.id}` }) } : closed();
  const l = callOf(x, key) ?? closed(); return { ...showCall(x, l), ...(y && callLinkAllowed(y, l) && { to: `/chamada/${l.id}` }) };
}
export function visitAnswer(x: Ctx, i: { token: string; name: string; state: 'vou' | 'talvez' | 'nao'; n: number; adult: boolean }, me: string): VisitEvent {
  const e = x.db.events.by('open', i.token)[0]; if (!e || !openable(x, e)) return closed(); if (e.cancelled) ban('Este encontro foi cancelado.'); if (endOf(e) < x.now) ban('Este encontro já lá vai.');
  const all = e.outs ?? [], had = all.find((o) => o.id === me), rest = all.filter((o) => o.id !== me);
  if (i.state === 'nao') { if (had) { x.db.events.patch(e.id, { outs: rest }); refill(x, e.id); } return showEvent(x, need(x.db.events.get(e.id))); }
  if (!i.adult) throw new Fault('Para responderes sem conta tens de ter 18 anos ou mais.', 'proibido'); const name = visitName(i.name), n = i.state === 'vou' ? i.n : 0;
  if (n > plusOf(e)) ban(plusOf(e) ? `Neste encontro cada pessoa leva até ${plusOf(e)}.` : 'Neste encontro não se levam acompanhantes.'); if (!had && rest.length >= MOST) throw new Fault('Já não cabem mais respostas sem conta.', 'limite');
  const before = had?.state === 'vou' ? 1 + had.n : 0, now = i.state === 'vou' ? 1 + n : 0; if (e.seats && now > before && occupied(x, e) - before + now > e.seats) throw new Fault(n ? 'Já não há lugar para tanta gente.' : 'Já não há lugares. Podes responder «talvez».', 'limite');
  x.db.events.patch(e.id, { outs: [...rest, { id: me, name, state: i.state, n, at: had?.at ?? x.now }] }); if (now < before) refill(x, e.id);
  if (had?.state !== i.state) notify(as(x, 'sistema'), e.host, 'lembrete', { href: `/eventos/${e.id}`, key: `${e.id}:fora`, name: e.name, text: `${name} ${i.state === 'vou' ? 'vai' : 'talvez vá'}${n ? `, com mais ${n}` : ''}. Respondeu sem conta.` });
  const t = need(x.db.events.get(e.id)); say(as(x, e.host), t, 'posts'); return showEvent(x, t, me);
}
/** Saiu alguém: quem está à espera passa à frente. */
const refill = (x: Ctx, eid: string) => { const e = need(x.db.events.get(eid)), h = as(x, e.host); fillSeats(h, e); say(h, need(x.db.events.get(eid)), 'posts'); };

export const visita = {
  /** Deixar responder quem não tem conta. Fechar a porta guarda quem já respondeu. */
  openEvent: write('events', obj({ id, on: bool }), (x, i) => {
    const e = eventRow(x, i.id); if (!isHost(x, e)) ban('Só quem organiza pode fazer isto.'); if (!i.on) { x.db.events.patch(e.id, { open: undefined }); say(x, e); return {}; }
    if (e.cancelled || endOf(e) < x.now) ban('Este encontro já não recebe respostas.'); if (!openable(x, e)) ban(e.days ? 'Escolhe primeiro o dia do encontro.' : e.group ? 'Só dá em encontros de comunidades públicas.' : 'Este encontro não se pode abrir a quem não tem conta.');
    const open = e.open ?? token(24); if (!e.open) { x.db.events.patch(e.id, { open }); say(x, e); } return { token: open };
  }),
  dropOut: write('events', obj({ id, who: id }), (x, i) => { const e = eventRow(x, i.id); if (!isHost(x, e)) ban('Só quem organiza pode fazer isto.'); x.db.events.patch(e.id, { outs: (e.outs ?? []).filter((o) => o.id !== i.who) }); refill(x, e.id); }),
  /** A chamada também abre no navegador de quem não tem conta. Cada pessoa bate à porta. */
  openCallLink: write('rooms', obj({ code: id, on: bool }), (x, i) => {
    const l = x.db.callLinks.get(i.code), me = x.db.users.get(x.me)!; if (l?.user !== x.me) return ban('Esta ligação não é tua.'); const r = roomOf(x, l);
    if (!i.on) { x.db.callLinks.patch(l.id, { guest: undefined }); if (r) dropGuests(x, r, () => true); changed(x, [x.me, ...(r ? crowd(x, r) : [])], 'rooms'); return {}; }
    if (!(age(me.birth, x.now) >= 18)) ban('Só contas de adultos podem receber pessoas sem conta.'); if (r && inside(x, r.id).some((m) => !(age(x.db.users.get(m.user)?.birth ?? '', x.now) >= 18))) ban('Está na chamada alguém com menos de 18 anos. Assim não dá para a abrir a quem não tem conta.');
    const guest = l.guest ?? token(24); x.db.callLinks.patch(l.id, { guest }); changed(x, [x.me, ...(r ? crowd(x, r) : [])], 'rooms'); return { token: guest };
  }),
  /** Abrir a porta a quem bateu, dizer que não, ou pedir que saia. */
  roomGuest: write('rooms', obj({ id, guest: id, do: one('entrar', 'recusar') }), (x, i) => {
    const r = live(x, i.id), l = r.link ? x.db.callLinks.get(r.link) : undefined; if (!l || !inside(x, r.id).some((m) => m.user === x.me) || (r.host !== x.me && l.user !== x.me)) ban('Só quem abriu a chamada trata de quem chega.');
    if (!r.guests?.some((g) => g.id === i.guest)) throw new Fault('Esta pessoa já não está à espera.', 'nada'); if (i.do === 'recusar') return dropGuests(x, r, (g) => g.id === i.guest, true);
    if (!l!.guest) ban('Esta chamada já não recebe pessoas sem conta.'); if (inside(x, r.id).length + guestsIn(x, r).length >= MAX.chamada) throw new Fault('Já não cabe mais ninguém nesta chamada.', 'limite');
    x.db.rooms.patch(r.id, { guests: r.guests.map((g) => (g.id === i.guest ? { ...g, state: 'dentro', at: x.now } : g)) }); seen(x, r);
  }),
};
