// Desafios de comunidade: um tema, as etapas que tiver, e cada um por si, a dois ou em equipa. Sem pontos nem vencedores.
import { ban, blocked, canInvitePerson, canSeeGroup, changed, friends, limit, memberOf, need, notify, person, rank, read, write, type Ctx } from './ctx';
import { CHALLENGES, challengeOver } from './juntos';
import { listed } from './posts';
import { bool, Fault, id, int, list, obj, one, opt, text } from './schema';
import { withoutMediaTags } from './stories';
import { DAY, HOUR, newId } from './text';
import type * as T from './types';

/** Quantos cabem em cada equipa. */
const ROOM = { dois: 2, equipa: 5 } as const;
type Team = NonNullable<T.ChallengeRow['teams']>[number];
const everyone = (x: Ctx, g: string) => x.db.members.by('group', `membro:${g}`).map((k) => k.user);
const crewOf = (c: T.ChallengeRow, who: string) => c.teams?.find((k) => k.people.includes(who));
const answers = (x: Ctx, c: T.ChallengeRow) => x.db.posts.by('group', c.group).filter((p) => p.challenge === c.id && p.status === 'publicado' && !blocked(x, x.me, p.author));
const seen = (x: Ctx, l: string[]) => l.filter((u) => u === x.me || !blocked(x, x.me, u)).map((u) => person(x, u));
function view(x: Ctx, c: T.ChallengeRow) {
  const g = need(x.db.groups.get(c.group)), posts = answers(x, c), who = [...new Set(posts.map((p) => p.author))].filter((u) => u !== x.me).sort((a, b) => Number(friends(x, x.me, b)) - Number(friends(x, x.me, a))), team = crewOf(c, x.me), us = new Set(team?.people ?? [x.me]), over = challengeOver(x, c);
  // Numa equipa, a etapa que um faz fica feita para todos.
  const steps = c.steps?.map((name, n) => { const at = posts.filter((p) => p.step === n); return { text: name, n: new Set(at.map((p) => p.author)).size, done: at.some((p) => us.has(p.author)) }; });
  return {
    id: c.id, title: c.title, about: c.about, kind: c.kind, at: c.at, until: c.ended ?? c.until, over, group: { id: g.id, name: g.name }, by: person(x, c.by), n: who.length, who: who.slice(0, 3).map((u) => person(x, u)), mine: posts.some((p) => p.author === x.me), joined: !!memberOf(x, g.id), canEnd: c.by === x.me || rank(memberOf(x, g.id)) >= 1,
    shots: posts.reduce((n, p) => n + p.media.filter((m) => m.kind === 'foto' || m.kind === 'video').length, 0), ...(steps?.length && { steps }),
    ...(c.mode && { mode: c.mode, teams: c.teams?.filter((k) => k.people.length > 1).length ?? 0, ...(team && { team: { id: team.id, people: seen(x, team.people), asked: seen(x, team.asked), room: ROOM[c.mode] - team.people.length - team.asked.length } }), calls: team?.people.length || over ? [] : (c.teams ?? []).filter((k) => k.asked.includes(x.me) && !blocked(x, x.me, k.people[0]!)).map((k) => ({ id: k.id, people: seen(x, k.people) })) }),
  };
}
const open = (x: Ctx, cid: string) => { const c = need(x.db.challenges.get(cid), 'Este desafio já não existe.'); if (!memberOf(x, c.group)) ban('Isto é só para quem é da comunidade.'); if (challengeOver(x, c)) ban('Este desafio já acabou.'); if (!c.mode) ban('Neste desafio cada um participa por si.'); return c as T.ChallengeRow & { mode: 'dois' | 'equipa' }; };
const keep = (x: Ctx, c: T.ChallengeRow, teams: Team[], tell: string[]) => { x.db.challenges.patch(c.id, { teams: teams.filter((k) => k.people.length) }); changed(x, [...new Set([x.me, ...tell])], 'groups'); };

export const desafios = {
  getChallenges: read('groups', obj({ group: opt(id) }), (x, i) => x.db.challenges.all().filter((c) => { const g = x.db.groups.get(c.group); return !!g && (i.group ? c.group === i.group && canSeeGroup(x, g) : g.privacy === 'publico' || !!memberOf(x, g.id)) && x.db.members.get(`${g.id}:${x.me}`)?.state !== 'banido' && !blocked(x, x.me, c.by) && (c.ended ?? c.until) > x.now - 30 * DAY; }).map((c) => view(x, c)).filter((c) => i.group || !c.over).sort((a, b) => Number(a.over) - Number(b.over) || Number(b.joined) - Number(a.joined) || (a.over ? b.until - a.until : a.until - b.until)).slice(0, 30)),
  saveChallenge: write('groups', obj({ group: id, title: text(80, 3), about: text(500), kind: one(...CHALLENGES), days: int(1, 60), steps: opt(list(text(60, 1), 10)), mode: opt(one('dois', 'equipa')) }), (x, i) => {
    const g = need(x.db.groups.get(i.group), 'Esta comunidade já não existe.'), m = memberOf(x, g.id); if (!m) ban('Só quem é da comunidade lança desafios.'); if (g.askPost && rank(m) < 1) ban('Nesta comunidade, só quem a modera lança desafios.'); if (i.steps?.length === 1) throw new Fault('Um desafio por etapas tem pelo menos duas.');
    if (x.db.challenges.by('group', g.id).filter((c) => !challengeOver(x, c)).length >= 3) throw new Fault('Já há três desafios a decorrer. Espera que acabe um.', 'limite'); limit(x, 'desafio', 5, DAY);
    const c = x.db.challenges.put({ id: newId('dz'), group: g.id, by: x.me, title: i.title, about: i.about, kind: i.kind, at: x.now, until: x.now + i.days * DAY, ...(i.steps?.length && { steps: i.steps }), ...(i.mode && { mode: i.mode }) }); changed(x, everyone(x, g.id), 'groups'); return { id: c.id };
  }),
  endChallenge: write('groups', obj({ id }), (x, i) => { const c = need(x.db.challenges.get(i.id)); if (c.by !== x.me && rank(memberOf(x, c.group)) < 1) ban('Só quem lançou o desafio é que o pode acabar.'); if (!challengeOver(x, c)) x.db.challenges.patch(c.id, { ended: x.now }); changed(x, everyone(x, c.group), 'groups'); }),
  /** Chamar alguém da comunidade para fazer o desafio comigo. */
  callTeam: write('groups', obj({ id, who: list(id, 4, 1) }), (x, i) => {
    const c = open(x, i.id), mine = crewOf(c, x.me) ?? { id: newId('eq'), people: [x.me], asked: [] }, who = [...new Set(i.who)].filter((u) => !mine.people.includes(u) && !mine.asked.includes(u) && memberOf(x, c.group, u) && canInvitePerson(x, u));
    if (!who.length) throw new Fault('Escolhe alguém da comunidade que aceite convites.'); const taken = who.find((u) => (crewOf(c, u)?.people.length ?? 0) > 1); if (taken) throw new Fault(`${person(x, taken).name} já está noutra equipa.`, 'conflito');
    if (mine.people.length + mine.asked.length + who.length > ROOM[c.mode]) throw new Fault(c.mode === 'dois' ? 'Este desafio é só a dois.' : 'Uma equipa tem até cinco pessoas.', 'limite'); limit(x, 'equipa-desafio', 20, HOUR, who.length);
    keep(x, c, [...(c.teams ?? []).filter((k) => k.id !== mine.id), { ...mine, asked: [...mine.asked, ...who] }], [...mine.people, ...who]); for (const u of who) notify(x, u, 'desafioEquipa', { href: `/grupos/${c.group}?ver=desafios&desafio=${c.id}`, key: c.id, name: c.title });
  }),
  /** Aceitar leva-me para essa equipa e fecha os outros convites. Recusar não avisa ninguém. */
  answerTeam: write('groups', obj({ id, team: id, on: bool }), (x, i) => {
    const c = open(x, i.id), team = c.teams?.find((k) => k.id === i.team && k.asked.includes(x.me)); if (!team || blocked(x, x.me, team.people[0]!)) return ban('Este convite já não está de pé.'); const without = (l: string[]) => l.filter((u) => u !== x.me);
    if (!i.on) return keep(x, c, c.teams!.map((k) => (k.id === team.id ? { ...k, asked: without(k.asked) } : k)), team.people); if ((crewOf(c, x.me)?.people.length ?? 0) > 1) ban('Já estás numa equipa. Sai dessa primeiro.');
    keep(x, c, c.teams!.map((k) => (k.id === team.id ? { ...k, people: [...k.people, x.me], asked: without(k.asked) } : { ...k, people: without(k.people), asked: without(k.asked) })), [...team.people, ...team.asked]);
  }),
  leaveTeam: write('groups', obj({ id }), (x, i) => { const c = open(x, i.id), team = crewOf(c, x.me); if (!team) return; keep(x, c, c.teams!.map((k) => (k.id === team.id ? { ...k, people: k.people.filter((u) => u !== x.me) } : k)), [...team.people, ...team.asked]); }),
  /** O álbum do desafio: as fotografias de todos, pela ordem das etapas. Nasce das publicações, por isso o que se apaga lá sai daqui também. */
  getChallengeAlbum: read('posts', obj({ id }), (x, i) => {
    const c = need(x.db.challenges.get(i.id), 'Este desafio já não existe.'), g = x.db.groups.get(c.group); if (!g || !canSeeGroup(x, g)) ban('Este desafio é de uma comunidade fechada.');
    const shots = answers(x, c).filter((p) => listed(x, p) && !p.sensitive).sort((a, b) => a.at - b.at).flatMap((p) => p.media.filter((m) => m.kind === 'foto' || m.kind === 'video').map((m) => ({ post: p.id, by: person(x, p.author), step: p.step, media: withoutMediaTags(m) }))).slice(0, 300), part = (n?: number) => shots.filter((s) => (c.steps?.[s.step ?? -1] ? s.step : undefined) === n).map(({ step: _s, ...s }) => s);
    return [...(c.steps ?? []).map((name, n) => ({ name, shots: part(n) })), { name: '', shots: part() }].filter((k) => k.shots.length);
  }),
};
