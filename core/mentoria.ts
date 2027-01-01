// Mentoria entre membros de uma comunidade: quem sabe oferece-se, quem quer aprender pede, e combinam tudo numa conversa privada.
import { openPrivate } from './chats';
import { active, age, as, ban, blocked, changed, limit, memberOf, need, notify, person, rank, read, write, type Ctx } from './ctx';
import { groupRow, lead, memberIds } from './groups';
import { bool, Fault, id, int, obj, opt, text } from './schema';
import { DAY, HOUR, MIN, newId } from './text';
import type * as T from './types';

/** «quinta-feira, 8 de janeiro, 18:00», na hora de cá. */
const whenSaid = (at: number) => new Date(at).toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const WAIT = 30 * DAY, ASKS = 5, mid = (g: string, mentor: string, learner: string) => `${g}:${mentor}:${learner}`;
/** Só adultos, com conta ativa e dentro da comunidade. */
const fit = (x: Ctx, g: T.GroupRow, who: string) => { const u = x.db.users.get(who); return active(x, u) && !u.memorial && age(u.birth, x.now) >= 18 && !!memberOf(x, g.id, who); };
const pair = (x: Ctx, g: T.GroupRow, a: string, b: string) => a !== b && fit(x, g, a) && fit(x, g, b) && !blocked(x, a, b);
/** Oferecer-se é dizer a toda a comunidade: aqui não conta a preferência de esconder as comunidades a quem não é amigo. Os bloqueios contam sempre. */
const all = (x: Ctx, g: string) => x.db.mentorships.by('group', g);
const busy = (x: Ctx, g: string, who: string) => all(x, g).filter((m) => m.mentor === who && m.state === 'ativa').length;
/** Uma sessão conta como passada uma hora depois de começar. */
const sessions = (x: Ctx, r: T.MentorshipRow) => (r.sessions ?? []).map((k) => ({ id: k.id, at: k.at, about: k.about ?? '', past: k.at + HOUR <= x.now })).sort((a, b) => Number(a.past) - Number(b.past) || (a.past ? b.at - a.at : a.at - b.at)).slice(0, 12);
/** Uma mentoria minha que esteja mesmo a decorrer. */
const mineNow = (x: Ctx, k: string) => { const r = need(x.db.mentorships.get(k), 'Esta mentoria já acabou.'); if (r.mentor !== x.me && r.learner !== x.me) ban('Esta mentoria não é tua.'); if (r.state !== 'ativa') ban('Esta mentoria ainda não começou.'); return r; };
const other = (x: Ctx, r: T.MentorshipRow) => (r.mentor === x.me ? r.learner : r.mentor), page = (r: T.MentorshipRow) => `/grupos/${r.group}?ver=mentoria`;
const ready = (x: Ctx, gid: string) => { const g = groupRow(x, gid), m = memberOf(x, gid); if (!m) return ban('Isto é só para quem é da comunidade.'); return { g, m }; };
export interface Mentors {
  on: boolean; /** Posso oferecer-me e pedir. */ can: boolean; mine?: { about: string; seats: number };
  offers: { person: T.Person; about: string; free: number; asked?: 'pedido' | 'ativa' }[];
  /** Os meus pedidos e mentorias, de um lado e do outro. */ pairs: { id: string; person: T.Person; role: 'mentor' | 'aprende'; state: 'pedido' | 'ativa'; note: string; at: number; goals: { id: string; text: string; done: boolean }[]; /** As que estão para vir e, depois, as últimas que houve. */ sessions: { id: string; at: number; about: string; past: boolean }[] }[];
  /** Só para a equipa: quantas mentorias andam a decorrer. */ running?: number;
}
export const mentoria = {
  getMentors: read('groups', obj({ id }), (x, i): Mentors => {
    const g = groupRow(x, i.id), me = memberOf(x, g.id); if (!me) return { on: !!g.mentoring, can: false, offers: [], pairs: [] };
    const rows = all(x, g.id), offers = g.mentoring ? x.db.members.by('group', `membro:${g.id}`).filter((m) => m.mentor && m.user !== x.me && fit(x, g, m.user) && !blocked(x, x.me, m.user)).map((m) => { const mine = rows.find((r) => r.mentor === m.user && r.learner === x.me); return { person: person(x, m.user), about: m.mentor!.about, free: Math.max(0, m.mentor!.seats - busy(x, g.id, m.user)), ...(mine && { asked: mine.state }) }; }) : [];
    return {
      on: !!g.mentoring, can: fit(x, g, x.me), ...(me.mentor && { mine: me.mentor }), offers: offers.sort((a, b) => Number(!!b.asked) - Number(!!a.asked) || Number(b.free > 0) - Number(a.free > 0) || a.person.name.localeCompare(b.person.name)).slice(0, 200),
      pairs: rows.filter((r) => r.mentor === x.me || r.learner === x.me).filter((r) => pair(x, g, r.mentor, r.learner)).sort((a, b) => Number(a.state === 'ativa') - Number(b.state === 'ativa') || b.at - a.at).map((r) => ({ id: r.id, person: person(x, r.mentor === x.me ? r.learner : r.mentor), role: r.mentor === x.me ? 'mentor' as const : 'aprende' as const, state: r.state, note: r.note, at: r.at, goals: (r.goals ?? []).map((k) => ({ id: k.id, text: k.text, done: !!k.done })), sessions: sessions(x, r) })),
      ...(rank(me) >= 1 && { running: rows.filter((r) => r.state === 'ativa').length }),
    };
  }),
  setMentoring: write('groups', obj({ id, on: bool }), (x, i) => { const { g } = lead(x, i.id, 2); x.db.groups.patch(g.id, { mentoring: i.on || undefined }); changed(x, memberIds(x, g.id), 'groups'); }),
  /** Oferecer-me, mudar a oferta ou, sem texto, deixar de me oferecer. */
  offerMentor: write('groups', obj({ id, about: opt(text(200)), seats: opt(int(1, 5)) }), (x, i) => {
    const { g, m } = ready(x, i.id); if (!i.about) { x.db.members.patch(m.id, { mentor: undefined }); for (const r of all(x, g.id)) if (r.mentor === x.me && r.state === 'pedido') { x.db.mentorships.del(r.id); changed(x, [r.learner], 'groups'); } changed(x, memberIds(x, g.id), 'groups'); return; }
    if (!g.mentoring) ban('A mentoria está desligada nesta comunidade.'); if (!fit(x, g, x.me)) ban('A mentoria é só para adultos.'); if (i.about.length < 5) throw new Fault('Diz em poucas palavras no que podes ajudar.'); limit(x, 'oferta-mentoria', 20, HOUR);
    x.db.members.patch(m.id, { mentor: { about: i.about, seats: i.seats ?? 1 } }); changed(x, memberIds(x, g.id), 'groups');
  }),
  askMentor: write('groups', obj({ id, who: id, note: text(300, 5) }), (x, i) => {
    const { g } = ready(x, i.id), m = memberOf(x, g.id, i.who); if (!g.mentoring || !m?.mentor || !pair(x, g, i.who, x.me)) return ban('Esta pessoa não está disponível para mentoria.');
    if (x.db.mentorships.has(mid(g.id, i.who, x.me))) throw new Fault('Já lhe fizeste este pedido.', 'conflito'); if (busy(x, g.id, i.who) >= m.mentor.seats) throw new Fault('Esta pessoa já não tem lugares livres.', 'limite');
    if (all(x, g.id).filter((r) => r.learner === x.me && r.state === 'pedido').length >= ASKS) throw new Fault(`Já tens ${ASKS} pedidos à espera de resposta.`, 'limite'); limit(x, 'pedir-mentoria', 10, DAY);
    x.db.mentorships.put({ id: mid(g.id, i.who, x.me), group: g.id, mentor: i.who, learner: x.me, note: i.note, state: 'pedido', at: x.now }); notify(x, i.who, 'grupoPedido', { href: `/grupos/${g.id}?ver=mentoria`, key: `mentoria:${g.id}`, name: g.name, text: 'Pediu-te mentoria.' }); changed(x, [x.me, i.who], 'groups');
  }),
  /** Aceitar abre a conversa entre os dois. Recusar não avisa ninguém: o pedido simplesmente sai da lista. */
  answerMentor: write('groups', obj({ ask: id, on: bool }), (x, i): { chat?: string } => {
    const r = need(x.db.mentorships.get(i.ask), 'Este pedido já não existe.'); if (r.mentor !== x.me || r.state !== 'pedido') ban('Este pedido não é para ti.'); const g = need(x.db.groups.get(r.group), 'Esta comunidade já não existe.');
    if (!i.on || !pair(x, g, r.mentor, r.learner)) { x.db.mentorships.del(r.id); changed(x, [x.me, r.learner], 'groups'); if (i.on) ban('Esta pessoa já não está disponível.'); return {}; }
    const mine = memberOf(x, g.id)?.mentor; if (!mine) return ban('Volta a oferecer-te para aceitares pedidos.'); if (busy(x, g.id, x.me) >= mine.seats) throw new Fault('Já tens os lugares todos ocupados. Aumenta-os ou termina uma mentoria.', 'limite');
    x.db.mentorships.patch(r.id, { state: 'ativa', at: x.now }); let chat: string | undefined; try { chat = openPrivate(x, r.learner).id; } catch { /* As mensagens de quem pediu estão fechadas: combinam de outra forma. */ }
    notify(x, r.learner, 'grupoAceite', { href: chat ? `/mensagens/${chat}` : `/grupos/${g.id}?ver=mentoria`, key: r.id, name: `a mentoria em ${g.name}` }); changed(x, [x.me, r.learner], 'groups', 'chats'); return chat ? { chat } : {};
  }),
  /** O que querem conseguir. Os dois juntam, marcam como feito e tiram. */
  goalMentor: write('groups', obj({ ask: id, goal: opt(id), text: opt(text(120, 2)), done: opt(bool), drop: opt(bool) }), (x, i) => {
    const r = mineNow(x, i.ask), old = r.goals ?? []; let goals = old;
    if (i.goal) { if (!old.some((k) => k.id === i.goal)) throw new Fault('Esse objetivo já não está na lista.', 'nada'); goals = i.drop ? old.filter((k) => k.id !== i.goal) : old.map((k) => { if (k.id !== i.goal) return k; const { done: _d, ...rest } = k; return { ...rest, ...(i.text && { text: i.text }), ...((i.done ?? !!k.done) && { done: k.done ?? x.now }) }; }); }
    else { if (!i.text) throw new Fault('Escreve o objetivo.'); if (old.length >= 10) throw new Fault('Já têm dez objetivos. Tira um para pores outro.', 'limite'); goals = [...old, { id: newId('ob'), text: i.text }]; }
    x.db.mentorships.patch(r.id, { goals }); changed(x, [r.mentor, r.learner], 'groups');
  }),
  /** Marcar uma sessão avisa a outra pessoa; uma hora antes, lembra as duas. */
  planMentor: write('groups', obj({ ask: id, at: int(0, 9e15), about: opt(text(100)) }), (x, i) => {
    const r = mineNow(x, i.ask), old = r.sessions ?? []; if (i.at < x.now + 10 * MIN) throw new Fault('Escolhe uma hora que ainda esteja para vir.'); if (i.at > x.now + 180 * DAY) throw new Fault('Marca para os próximos seis meses.'); if (old.some((k) => Math.abs(k.at - i.at) < 30 * MIN)) throw new Fault('Já têm uma sessão a essa hora.', 'conflito');
    if (old.filter((k) => k.at > x.now).length >= 8) throw new Fault('Já têm oito sessões marcadas.', 'limite'); limit(x, 'sessao-mentoria', 20, DAY);
    x.db.mentorships.patch(r.id, { sessions: [...old.sort((a, b) => a.at - b.at).slice(-20), { id: newId('sm'), at: i.at, by: x.me, ...(i.about && { about: i.about }), ...(i.at < x.now + HOUR && { told: true }) }] }); notify(x, other(x, r), 'mentoriaSessao', { href: page(r), key: r.id, name: need(x.db.groups.get(r.group)).name, text: whenSaid(i.at) }); changed(x, [r.mentor, r.learner], 'groups');
  }),
  unplanMentor: write('groups', obj({ ask: id, session: id }), (x, i) => { const r = mineNow(x, i.ask), k = r.sessions?.find((s) => s.id === i.session); if (!k) return; x.db.mentorships.patch(r.id, { sessions: r.sessions!.filter((s) => s !== k) }); if (k.at > x.now) notify(x, other(x, r), 'mentoriaSessao', { href: page(r), key: r.id, name: need(x.db.groups.get(r.group)).name, text: `Afinal já não há sessão: ${whenSaid(k.at)}` }); changed(x, [r.mentor, r.learner], 'groups'); }),
  /** Qualquer um dos dois acaba quando quiser, sem ter de explicar. Pode deixar um obrigado, que segue no aviso. Não fica registo. */
  endMentor: write('groups', obj({ ask: id, thanks: opt(text(300)) }), (x, i) => { const r = need(x.db.mentorships.get(i.ask), 'Esta mentoria já acabou.'); if (r.mentor !== x.me && r.learner !== x.me) ban('Esta mentoria não é tua.'); x.db.mentorships.del(r.id); const g = x.db.groups.get(r.group); if (r.state === 'ativa' && i.thanks && g) notify(x, other(x, r), 'mentoriaFim', { href: page(r), key: r.id, name: g.name, text: i.thanks }); changed(x, [r.mentor, r.learner], 'groups'); }),
};
/** Saem os pedidos com mais de um mês e as mentorias de quem já não está na comunidade. */
export function sweepMentors(x: Ctx) { for (const r of x.db.mentorships.all()) { const g = x.db.groups.get(r.group), s = as(x, 'sistema'); if (g && (r.state === 'ativa' || r.at > x.now - WAIT) && memberOf(s, g.id, r.mentor) && memberOf(s, g.id, r.learner)) continue; x.db.mentorships.del(r.id); changed(s, [r.mentor, r.learner], 'groups'); } }
/** Falta uma hora: lembra os dois, uma vez. */
export function remindMentors(x: Ctx) {
  for (const r of x.db.mentorships.all()) { if (r.state !== 'ativa' || !r.sessions?.some((k) => !k.told && k.at <= x.now + HOUR)) continue; const now = r.sessions.filter((k) => !k.told && k.at <= x.now + HOUR && k.at > x.now - 10 * MIN), g = x.db.groups.get(r.group), s = as(x, 'sistema');
    x.db.mentorships.patch(r.id, { sessions: r.sessions.map((k) => (k.at <= x.now + HOUR ? { ...k, told: true } : k)) }); if (!g) continue;
    for (const k of now) for (const u of [r.mentor, r.learner]) notify(s, u, 'lembrete', { href: page(r), key: k.id, name: `A tua mentoria em ${g.name}`, ...(k.about && { text: k.about }) }); }
}
