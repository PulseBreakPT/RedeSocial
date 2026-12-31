// O que acontece a uma conta quando a pessoa morre. Quem decide é a própria, em vida; depois, a moderação confirma.
import { active, as, ban, changed, friendIds, friends, isStaff, limit, need, notify, person, read, user, write, type Ctx } from './ctx';
import { second } from './duas';
import { eraseUser } from './people';
import { bool, Fault, id, none, obj, one, opt, text } from './schema';
import { DAY, newId } from './text';
import type * as T from './types';

const staffChanged = (x: Ctx) => { for (const u of x.db.users.all()) if (u.role !== 'pessoa') changed(x, [u.id], 'mod'); };
const open = (x: Ctx, who: string) => x.db.memorials.by('who', who).find((m) => m.state === 'aberto');
const near = (x: Ctx, u: T.UserRow) => u.legacy?.who === x.me || friends(x, x.me, u.id);
const HREF = '/definicoes/confianca';

export const memorial = {
  setLegacy: write('me', obj({ who: opt(id), then: one('memoria', 'apagar'), letter: opt(text(2000)) }), (x, i) => {
    const me = need(x.db.users.get(x.me)); if (!i.who) { x.db.users.patch(x.me, { legacy: undefined }); changed(x, [x.me, ...(me.legacy ? [me.legacy.who] : [])], 'me'); return; }
    const u = user(x, i.who); if (!friends(x, x.me, u.id) || u.memorial) ban('O contacto de confiança tem de ser um amigo.'); 
    // Uma carta escrita a uma pessoa não passa para outra sem se dizer.
    const letter = i.letter ?? (me.legacy?.who === u.id ? me.legacy.letter : undefined); x.db.users.patch(x.me, { legacy: { who: u.id, then: i.then, at: x.now, ...(letter && { letter }) } });
    if (me.legacy?.who !== u.id) notify(x, u.id, 'confianca', { href: HREF, key: x.me, text: 'Não tens de fazer nada agora. Só contamos contigo se um dia for preciso.' }); changed(x, [x.me, u.id, ...(me.legacy ? [me.legacy.who] : [])], 'me');
  }, true),
  getLegacy: read('me', none, (x) => {
    const me = need(x.db.users.get(x.me)), ask = open(x, x.me);
    return {
      ...(me.legacy && x.db.users.has(me.legacy.who) && { mine: { person: person(x, me.legacy.who), then: me.legacy.then, letter: me.legacy.letter ?? '' } }), letters: x.db.memorials.all().filter((m) => m.letter?.to === x.me).sort((a, b) => b.at - a.at).map((m) => ({ id: m.id, name: m.letter!.name, text: m.letter!.text, at: m.at })), trusted: x.db.users.all().filter((u) => (u.legacy?.who === x.me || u.memorial?.keeper === x.me) && (active(x, u))).map((u) => ({ person: person(x, u), memorial: !!u.memorial })),
      /** Alguém pediu para pôr a minha conta em memória e eu estou cá. */
      ...(ask && ask.kind === 'memoria' && { about: { id: ask.id, by: person(x, ask.by), at: ask.at } }), sent: x.db.memorials.by('by', x.me).filter((m) => m.kind === 'memoria').sort((a, b) => b.at - a.at).slice(0, 20).map((m) => ({ id: m.id, person: person(x, m.who), at: m.at, state: m.state, ...(m.answer && { answer: m.answer }) })),
    };
  }),
  askMemorial: write('me', obj({ who: id, note: text(500, 10) }), (x, i) => {
    limit(x, 'memorial', 3, DAY); const u = user(x, i.who); if (u.id === x.me || !near(x, u)) ban('Só amigos e o contacto de confiança podem fazer este pedido.'); if (u.memorial) ban('Esta conta já está em memória.'); if (open(x, u.id)) throw new Fault('Já há um pedido sobre esta conta. Estamos a vê-lo.', 'conflito');
    const m = x.db.memorials.put({ id: newId('me'), kind: 'memoria', who: u.id, by: x.me, note: i.note, at: x.now, state: 'aberto' });
    // A conta é avisada: se a pessoa estiver cá, cancela com um toque.
    notify(as(x, 'sistema'), u.id, 'memorial', { href: HREF, key: m.id, text: 'Pediram-nos para pôr a tua conta em memória. Se és tu que estás a ler, cancela o pedido.' }); changed(x, [x.me, u.id], 'me'); staffChanged(x);
  }),
  cancelMemorial: write('me', obj({ id }), (x, i) => { const m = need(x.db.memorials.get(i.id)); if (m.state !== 'aberto' || (m.who !== x.me && m.by !== x.me)) ban('Este pedido já não pode ser cancelado.'); x.db.memorials.patch(m.id, { state: 'cancelado', closed: x.now }); if (m.who === x.me && m.kind === 'memoria') notify(as(x, 'sistema'), m.by, 'memorial', { href: HREF, key: m.id, text: `${x.db.users.get(x.me)!.name} está cá e cancelou o pedido.` }); changed(x, [x.me, m.who, m.by], 'me'); staffChanged(x); }, true),
  /** A conta foi posta em memória por engano: é a única coisa que se pode fazer a partir dela. */
  contestMemorial: write('me', obj({ note: text(500, 10) }), (x, i) => { const u = need(x.db.users.get(x.me)); if (!u.memorial) ban('A tua conta não está em memória.'); if (open(x, u.id)) throw new Fault('Já recebemos a tua mensagem. Respondemos o mais depressa possível.', 'conflito'); x.db.memorials.put({ id: newId('me'), kind: 'engano', who: x.me, by: x.me, note: i.note, at: x.now, state: 'aberto' }); staffChanged(x); }, true),
  setTribute: write('people', obj({ who: id, text: text(400) }), (x, i) => { const u = user(x, i.who); if (!u.memorial || u.memorial.keeper !== x.me) ban('Só o contacto de confiança escreve esta mensagem.'); x.db.users.patch(u.id, { memorial: { ...u.memorial!, tribute: i.text ? { text: i.text, at: x.now } : undefined } }); changed(x, [x.me, ...friendIds(x, u.id)], 'people'); }),

  getMemorials: read('mod', none, (x) => { if (!isStaff(x)) ban('Só a equipa de moderação vê isto.'); return x.db.memorials.by('state', 'aberto').sort((a, b) => a.at - b.at).map((m) => { const u = x.db.users.get(m.who); return { id: m.id, kind: m.kind, person: person(x, m.who), by: person(x, m.by), trusted: u?.legacy?.who === m.by, then: u?.legacy?.then ?? ('memoria' as const), note: m.note, at: m.at, seen: u?.seen ?? 0, back: m.kind === 'memoria' && (u?.seen ?? 0) > m.at, mine: m.by === x.me }; }); }),
  decideMemorial: write('mod', obj({ id, on: bool, answer: text(500, 5) }), (x, i) => {
    if (!isStaff(x)) ban('Só a equipa de moderação decide isto.'); const m = need(x.db.memorials.get(i.id)), u = need(x.db.users.get(m.who), 'Esta conta já não existe.'); if (m.state !== 'aberto') ban('Este pedido já foi respondido.'); if (m.by === x.me) ban('O pedido é teu: tem de ser outra pessoa da equipa a decidir.');
    if (i.on && m.kind === 'memoria' && u.seen > m.at) ban('A pessoa usou a conta depois do pedido. Não a podes pôr em memória.');
    const decision = () => { x.db.memorials.patch(m.id, { state: i.on ? 'aceite' : 'recusado', mod: x.me, answer: i.answer, closed: x.now }); x.db.audit.put({ id: newId('au'), at: x.now, who: x.me, what: `${m.kind === 'engano' ? 'Engano numa conta em memória' : 'Conta em memória'} ${i.on ? 'aceite' : 'recusado'}: ${i.answer}`, target: u.id }); }; const all = [u.id, ...friendIds(x, u.id)];
    const erase = i.on && m.kind === 'memoria' && u.legacy?.then === 'apagar';
    if (erase) { const wait = second(x, 'decideMemorial', i, `Apagar a conta de ${u.name}, em memória`, u.id, [m.by]); if (wait) return wait; }
    if (!erase) decision();
    if (m.kind === 'engano') { if (i.on) { x.db.users.patch(u.id, { memorial: undefined }); for (const k of x.db.memorials.by('who', u.id)) if (k.letter) x.db.memorials.del(k.id); } notify(as(x, 'sistema'), u.id, 'memorial', { href: '/', key: m.id, text: i.answer }); }
    else {
      const tell = () => notify(as(x, 'sistema'), m.by, 'memorial', { href: i.on && u.legacy?.then !== 'apagar' ? `/perfil/${u.handle}` : HREF, key: m.id, name: u.name, text: i.answer });
      if (!erase) tell();
      if (erase) { eraseUser(x, u.id, () => { decision(); tell(); }); x.env.closeAccount?.(u.id); } else if (i.on) { for (const k of ['pedido', 'aceno'] as const) for (const e of [...x.db.edges.by('from', `${k}:${u.id}`), ...x.db.edges.by('to', `${k}:${u.id}`)]) x.db.edges.del(e.id); x.db.users.patch(u.id, { memorial: { at: x.now, ...(u.legacy && { keeper: u.legacy.who }) }, note: undefined, place: undefined }); }
      const to = u.legacy?.who, letter = u.legacy?.letter; if (i.on && to && letter && x.db.users.has(to)) { x.db.memorials.put({ id: newId('me'), kind: 'memoria', who: x.db.users.has(u.id) ? u.id : '', by: '', note: '', at: x.now, state: 'aceite', letter: { to, name: u.name, text: letter } }); notify(as(x, 'sistema'), to, 'memorial', { href: HREF, key: `carta:${m.id}`, text: `${u.name} deixou-te uma carta.` }); }
    }
    changed(x, [...all, m.by, x.me], 'people', 'posts', 'me', 'mod', 'chats');
  }),
};
