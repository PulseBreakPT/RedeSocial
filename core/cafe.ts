// «Café?»: um toque, uma hora e as pessoas escolhidas. O primeiro «bora» fecha o combinado. Se ninguém puder, desaparece sem dizer nada a ninguém.
import { ban, canInvitePerson, changed, friends, limit, need, notify, person, read, write, type Ctx } from './ctx';
import { openPrivate } from './chats';
import { eligibleParticipation, validEventInvite } from './events';
import { bool, Fault, id, int, list, none, obj } from './schema';
import { HOUR, MIN, newId } from './text';
import type * as T from './types';

export const isCafe = (e: Pick<T.EventRow, 'id'>) => e.id.startsWith('cafe');
const rows = (x: Ctx, e: T.EventRow) => x.db.rsvps.by('event', e.id);
export const company = (x: Ctx, e: T.EventRow) => rows(x, e).find((r) => r.user !== e.host && r.state === 'vou')?.user;
const unsay = (x: Ctx, e: T.EventRow, who: string) => { for (const n of x.db.notices.by('user', who)) if (n.kind === 'evento' && n.href === `/eventos/${e.id}`) { x.db.notices.del(n.id); changed(x, [who], 'notices'); } };
/** Tira o café de todo o lado, sem avisar. */
export function dropQuietly(x: Ctx, e: T.EventRow) {
  const all = rows(x, e).map((r) => r.user); for (const u of all) unsay(x, e, u);
  rows(x, e).forEach((r) => x.db.rsvps.del(r.id)); x.db.events.del(e.id); changed(x, [...new Set([e.host, ...all])], 'events');
}
/** Passou a hora e ninguém pôde. */
export function sweepCafes(x: Ctx) { for (const e of x.db.events.all()) if (isCafe(e) && (e.until ?? 0) <= x.now && !company(x, e)) dropQuietly(x, e); }
export function answerCafe(x: Ctx, e: T.EventRow, on: boolean): { chat?: string } {
  if (e.host === x.me) return ban('Este café é teu. Espera que alguém diga «bora».');
  const mine = x.db.rsvps.get(`${e.id}:${x.me}`), with_ = company(x, e);
  if (!on) { if (!mine) return {}; if (with_ === x.me) { x.db.rsvps.put({ ...mine, state: 'nao', at: x.now }); x.db.events.patch(e.id, { cancelled: true }); notify(x, e.host, 'eventoMudou', { href: `/eventos/${e.id}`, key: e.id, name: e.name, text: 'Afinal já não dá. Fica para outro dia.' }); changed(x, [e.host], 'events'); } else x.db.rsvps.del(mine.id); unsay(x, e, x.me); changed(x, [x.me], 'events', 'notices'); return {}; }
  if (with_ && with_ !== x.me) throw new Fault('Chegaste um instante depois: este café já tem companhia.', 'conflito');
  if (e.cancelled || (e.until ?? 0) <= x.now || !mine || (mine.state === 'convidado' && !validEventInvite(x, e)) || !eligibleParticipation(x, e, x.me)) return ban('Este café já não está de pé.');
  const chat = openPrivate(x, e.host).id; if (with_ === x.me) return { chat };
  x.db.rsvps.put({ ...mine, state: 'vou', at: x.now }); unsay(x, e, x.me);
  const rest = rows(x, e).filter((r) => r.user !== e.host && r.user !== x.me); for (const r of rest) { unsay(x, e, r.user); x.db.rsvps.del(r.id); }
  x.db.events.patch(e.id, { until: Math.max(e.at, x.now) + 2 * HOUR, reminded: e.at < x.now + HOUR + 5 * MIN });
  notify(x, e.host, 'alinhou', { href: `/mensagens/${chat}`, key: e.id, name: e.name }); changed(x, [x.me, e.host, ...rest.map((r) => r.user)], 'events'); return { chat };
}

export const cafe = {
  askCafe: write('events', obj({ at: int(0, 9e15), who: list(id, 30, 1) }), (x, i) => {
    if (i.at < x.now - 10 * MIN || i.at > x.now + 24 * HOUR) throw new Fault('Escolhe uma hora de hoje.'); limit(x, 'cafe', 6, HOUR);
    const at = Math.max(i.at, x.now), until = at + HOUR, who = [...new Set(i.who)].filter((u) => friends(x, x.me, u) && canInvitePerson(x, u)); if (!who.length) throw new Fault('Escolhe pelo menos um amigo que aceite convites.');
    for (const o of x.db.events.all()) if (isCafe(o) && o.host === x.me && (o.until ?? 0) > x.now && !company(x, o)) dropQuietly(x, o);
    // Fica já marcado como lembrado: quem convida não recebe avisos a dizer que ninguém respondeu.
    const e = x.db.events.put({ id: newId('cafe'), name: 'Café', about: '', at, until, place: '', audience: 'convidados', tone: 0, host: x.me, made: x.now, seats: 2, reminded: true, eve: true, nudged: true, lone: true } as T.EventRow);
    x.db.rsvps.put({ id: `${e.id}:${x.me}`, event: e.id, user: x.me, state: 'vou', at: x.now });
    for (const u of who) { x.db.rsvps.put({ id: `${e.id}:${u}`, event: e.id, user: u, state: 'convidado', at: x.now }); notify(x, u, 'evento', { href: `/eventos/${e.id}`, key: e.id, name: e.name }); }
    changed(x, [x.me, ...who], 'events'); return { id: e.id, n: who.length };
  }),
  answerCafe: write('events', obj({ id, on: bool }), (x, i) => { const e = need(x.db.events.get(i.id), 'Este café já não está de pé.'); if (!isCafe(e) || !x.db.rsvps.has(`${e.id}:${x.me}`)) ban('Este café já não está de pé.'); return answerCafe(x, e, i.on); }),
  dropCafe: write('events', obj({ id }), (x, i) => { const e = x.db.events.get(i.id); if (!e) return; if (!isCafe(e) || e.host !== x.me) ban('Este café não é teu.'); if (company(x, e)) ban('Este café já tem companhia. Fala primeiro com quem disse que ia.'); dropQuietly(x, e); }),
  /** Os cafés de agora: o meu, e os que me perguntaram a mim. */
  getCafes: read('events', none, (x) => {
    const open = x.db.events.all().filter((e) => isCafe(e) && !e.cancelled && (e.until ?? 0) > x.now), view = (e: T.EventRow) => ({ id: e.id, at: e.at, now: e.at - e.made < 15 * MIN });
    const mine = open.filter((e) => e.host === x.me).sort((a, b) => b.made - a.made)[0], w = mine && company(x, mine);
    return {
      ...(mine && { mine: { ...view(mine), ...(w && { with: person(x, w) }) } }),
      asked: open.filter((e) => e.host !== x.me && validEventInvite(x, e) && eligibleParticipation(x, e, x.me)).sort((a, b) => a.at - b.at).map((e) => ({ ...view(e), who: person(x, e.host) })),
      going: open.filter((e) => e.host !== x.me && company(x, e) === x.me).map((e) => ({ ...view(e), who: person(x, e.host) })),
    };
  }),
};
