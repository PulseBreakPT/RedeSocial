// Perguntas das pessoas: uma por dia aos amigos, as de cada comunidade e as que se propõem para a pergunta do dia de toda a gente.
import { askFor } from './ask';
import { active, audit, ban, blocked, changed, friendIds, friends, isStaff, limit, memberOf, need, notify, person, rank, read, seesPost, write, type Ctx } from './ctx';
import { memberIds } from './groups';
import { bool, Fault, id, none, obj, one, opt, text } from './schema';
import { DAY, day, fold, newId } from './text';
import type * as T from './types';

const LINE = 40, live = (x: Ctx, q: T.AskRow) => q.scope === 'amigos' ? q.at > x.now - DAY : q.day === day(x.now);
const answers = (x: Ctx, k: string) => x.db.posts.by('asked', k).filter((p) => p.status === 'publicado' && p.at <= x.now && seesPost(x, p));
const view = (x: Ctx, q: T.AskRow) => { const l = answers(x, q.id), who = [...new Set(l.map((p) => p.author))], u = x.db.users.get(q.user); return { id: q.id, text: q.text, at: q.at, ...(u && active(x, u) && !blocked(x, x.me, u.id) && { by: person(x, u.id) }), own: q.user === x.me, mine: who.includes(x.me), n: who.length, who: who.filter((k) => k !== x.me).slice(0, 3).map((k) => person(x, k)), open: live(x, q) }; };
const short = (x: Ctx, q: T.AskRow) => ({ id: q.id, text: q.text, state: q.state, ...(x.db.users.has(q.user) && { by: person(x, q.user) }) });
const groupOf = (q: T.AskRow) => (q.scope.startsWith('g:') ? q.scope.slice(2) : undefined);
const inside = (x: Ctx, gid: string) => memberOf(x, gid) ?? ban('Isto é só para quem é da comunidade.');
/** Lê-se como pergunta mesmo que falte o ponto. */
const tidy = (s: string) => { const k = s.trim().replace(/\s+/g, ' ').replace(/[.!…\s]+$/, ''); return k.endsWith('?') ? k : `${k}?`; };
const tell = (x: Ctx, q: T.AskRow) => changed(x, q.scope === 'amigos' ? [q.user, ...friendIds(x, q.user)] : groupOf(q) ? memberIds(x, groupOf(q)!) : [q.user], 'posts');

export const perguntas = {
  /** As perguntas dos meus amigos nas últimas 24 horas, ou a de uma comunidade. */
  getAsks: read('posts', obj({ group: opt(id) }), (x, i) => {
    if (i.group) { const m = inside(x, i.group), rows = x.db.asks.by('scope', `g:${i.group}`), team = rank(m) >= 1, now = rows.find((q) => q.day === day(x.now)); return { team, list: now ? [view(x, now)] : [], line: team ? rows.filter((q) => q.state === 'fila').sort((a, b) => a.at - b.at).map((q) => short(x, q)) : [], waiting: team ? rows.filter((q) => q.state === 'espera').sort((a, b) => a.at - b.at).map((q) => short(x, q)) : [], sent: team ? [] : rows.filter((q) => q.user === x.me && (q.state === 'espera' || q.state === 'fila')).map((q) => short(x, q)) }; }
    const list = [x.me, ...friendIds(x, x.me)].flatMap((u) => x.db.asks.by('user', u)).filter((q) => q.scope === 'amigos' && live(x, q) && (q.user === x.me || !blocked(x, x.me, q.user))).sort((a, b) => Number(a.user === x.me) - Number(b.user === x.me) || b.at - a.at).slice(0, 12).map((q) => view(x, q));
    return { team: false, list, line: [], waiting: [], sent: x.db.asks.by('user', x.me).filter((q) => q.scope === 'rede' && (q.state === 'espera' || q.state === 'fila')).map((q) => short(x, q)) };
  }),
  /** Uma pergunta só, com o que se pode ver dela. */
  getAsk: read('posts', obj({ id }), (x, i) => { const q = need(x.db.asks.get(i.id), 'Esta pergunta já não está cá.'), g = groupOf(q); if (g) inside(x, g); else if (q.scope !== 'amigos' || (q.user !== x.me && !friends(x, x.me, q.user))) return ban('Esta pergunta é para outras pessoas.'); return { ...view(x, q), ...(g && { group: { id: g, name: x.db.groups.get(g)!.name } }) }; }),
  askPeople: write('posts', obj({ text: text(140, 8), to: one('amigos', 'todos', 'grupo'), group: opt(id) }), (x, i) => {
    const said = tidy(i.text), mine = x.db.asks.by('user', x.me); limit(x, 'perguntar-a-pessoas', 12, DAY);
    if (i.to === 'amigos') { if (mine.some((q) => q.scope === 'amigos' && live(x, q))) throw new Fault('Já fizeste a tua pergunta de hoje. Amanhã há outra.', 'limite'); if (!friendIds(x, x.me).length) throw new Fault('Ainda não tens cá amigos a quem perguntar.'); }
    const g = i.to === 'grupo' ? need(x.db.groups.get(i.group ?? ''), 'Esta comunidade já não existe.') : undefined, team = !!g && rank(inside(x, g.id)) >= 1, scope = g ? `g:${g.id}` : i.to === 'amigos' ? 'amigos' : 'rede';
    if (scope !== 'amigos') { const rows = x.db.asks.by('scope', scope), key = fold(said); if (rows.some((q) => fold(q.text) === key)) throw new Fault('Essa pergunta já cá está.', 'conflito'); if (!team && mine.filter((q) => q.scope === scope && q.state === 'espera').length >= 3) throw new Fault('Já tens três perguntas à espera de resposta.', 'limite'); if (rows.filter((q) => q.state === 'fila' || q.state === 'espera').length >= LINE * (g ? 1 : 25)) throw new Fault('A lista de perguntas está cheia. Tenta daqui a uns dias.', 'limite'); }
    const q = x.db.asks.put({ id: newId('pg'), scope, user: x.me, text: said, at: x.now, state: i.to === 'amigos' ? 'saiu' : team ? 'fila' : 'espera' }); tell(x, q);
    if (g && !team) for (const m of x.db.members.by('group', `membro:${g.id}`)) if (rank(m) >= 1) notify(x, m.user, 'perguntaProposta', { href: `/grupos/${g.id}?perguntas=1`, key: g.id, name: g.name, text: said }); return { id: q.id };
  }),
  /** Quem a fez tira-a quando quiser; numa comunidade, a equipa também. */
  dropAsk: write('posts', obj({ id }), (x, i) => { const q = x.db.asks.get(i.id); if (!q) return; const g = groupOf(q); if (q.user !== x.me && !(g && rank(memberOf(x, g)) >= 1)) ban('Esta pergunta não é tua.'); tell(x, q); x.db.asks.del(q.id); }, true),
  /** Aceitar uma proposta põe-na na fila: sai sozinha, uma por dia. */
  pickAsk: write('posts', obj({ id, on: bool }), (x, i) => { const q = need(x.db.asks.get(i.id), 'Esta pergunta já não está cá.'), g = groupOf(q); if (!g || rank(memberOf(x, g)) < 1) ban('Só quem cuida da comunidade escolhe as perguntas.'); if (q.state !== 'espera') return; if (i.on) x.db.asks.patch(q.id, { state: 'fila' }); else x.db.asks.del(q.id); tell(x, q); }),
};
/** As propostas para a pergunta de toda a gente. Quem decide é a equipa do site. */
export const perguntasEquipa = {
  getAskIdeas: read('mod', none, (x) => { if (!isStaff(x)) ban('Só a equipa vê isto.'); const rows = x.db.asks.by('scope', 'rede').sort((a, b) => a.at - b.at); return { today: askFor(x, x.now).text, waiting: rows.filter((q) => q.state === 'espera').slice(0, 100).map((q) => short(x, q)), line: rows.filter((q) => q.state === 'fila' || (q.day ?? '') > day(x.now)).map((q) => short(x, q)) }; }),
  pickAskIdea: write('mod', obj({ id, on: bool }), (x, i) => { if (!isStaff(x)) ban('Só a equipa faz isto.'); const q = need(x.db.asks.get(i.id), 'Esta proposta já não está cá.'); if (q.scope !== 'rede') ban('Essa pergunta não é para toda a gente.'); if (i.on && q.state === 'espera') x.db.asks.patch(q.id, { state: 'fila' }); else if (!i.on) x.db.asks.del(q.id); audit(x, `Pergunta ${i.on ? 'aceite' : 'recusada'}: ${q.text}`, q.id); changed(x, [x.me], 'mod'); }),
};
