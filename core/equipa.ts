// O dia a dia de quem trata de uma comunidade: receber quem chega, combinar o que sai, tomar notas, fazer uma pausa e andar com uma página ao lado.
import { ANON, active, age, allows, ban, blocked, changed, communityWords, groupLog, limit, memberOf, need, notify, ownerOf, person, postRow, rank, read, write, type Ctx } from './ctx';
import { lead, liveAlerts, memberIds } from './groups';
import { pageOf } from './paginas';
import { canComment, posts } from './posts';
import { screen } from './mod';
import { bool, Fault, id, int, list, obj, one, opt, text } from './schema';
import { clip, DAY, fold, newId } from './text';
import type * as T from './types';

const teamIds = (x: Ctx, gid: string) => x.db.members.by('group', `membro:${gid}`).filter((m) => rank(m) >= 1).map((m) => m.user);
/** Quem chegou desde as últimas boas-vindas. Marcar alguém numa publicação diz a toda a gente que essa pessoa está cá: fica de fora quem tem o perfil fechado, quem é menor e quem não quer ser mencionado. */
function arrivals(x: Ctx, g: T.GroupRow) {
  const since = Math.max(g.greeted ?? 0, x.now - 30 * DAY), all = x.db.members.by('group', `membro:${g.id}`).filter((m) => m.at > since && m.role === 'membro' && m.user !== x.me && active(x, x.db.users.get(m.user)));
  const fits = all.filter((m) => { const u = x.db.users.get(m.user)!; return !u.memorial && !u.settings.privado && age(u.birth, x.now) >= 18 && !blocked(x, x.me, u.id) && allows(x, u.id, u.settings.mencoes); }).sort((a, b) => a.at - b.at).slice(0, 50);
  return { fits, quiet: all.length - fits.length };
}
const NOTES = 20;
const teamPost = (x: Ctx, pid: string) => { const p = x.db.posts.get(pid); if (!p?.group || p.status !== 'agendado' || p.chain || rank(memberOf(x, p.group, p.author)) < 1) throw new Fault('Esta publicação já não está marcada.', 'nada'); lead(x, p.group, 1); return p; };
export interface Plan { id: string; at: number; kind: 'agendada' | 'publicada' | 'encontro'; text: string; who: T.Person; every?: T.Recur; mine: boolean; photo?: string }

export const equipa = {
  // ---------- receber ----------
  getArrivals: read('groups', obj({ id }), (x, i) => { const { g } = lead(x, i.id, 1), a = arrivals(x, g); return { people: a.fits.map((m) => ({ person: person(x, m.user), at: m.at })), quiet: a.quiet, text: g.welcome ?? '' }; }),
  /** Uma publicação que recebe quem chegou, com o nome de cada pessoa. Só se menciona quem está mesmo na lista. */
  greet: write('posts', obj({ id, text: text(1000, 1), who: list(id, 50, 1) }), async (x, i) => {
    const { g } = lead(x, i.id, 1), ok = new Set(arrivals(x, g).fits.map((m) => m.user)), who = [...new Set(i.who)].filter((w) => ok.has(w)); if (!who.length) throw new Fault('Estas pessoas já foram recebidas.');
    const names = who.map((w) => `@${x.db.users.get(w)!.handle}`).join(' '), out = await posts.publish.run(x, { text: `${i.text}\n\n${names}`, audience: 'publico', media: [], group: g.id } as never);
    x.db.groups.patch(g.id, { greeted: x.now }); changed(x, teamIds(x, g.id), 'groups'); return out;
  }),

  // ---------- o que vai sair ----------
  /** O calendário da equipa: o que cada um marcou, os encontros e o que já saiu na última semana. */
  getGroupCalendar: read('groups', obj({ id }), (x, i): Plan[] => {
    const { g } = lead(x, i.id, 1), from = x.now - 7 * DAY, to = x.now + 92 * DAY, team = new Set(teamIds(x, g.id)), words = (p: T.PostRow) => clip(p.text || p.poll?.options.map((o) => o.label).join(', ') || p.words?.lines.join(' ') || 'Fotografia ou vídeo', 160);
    const rows = x.db.posts.by('group', g.id).filter((p) => !p.chain && !p.veil && team.has(p.author) && p.at > from && p.at < to && (p.status === 'agendado' || p.status === 'publicado')).map((p): Plan => ({ id: p.id, at: p.at, kind: p.status === 'agendado' ? 'agendada' : 'publicada', text: words(p), who: person(x, p.author), mine: p.author === x.me, ...(p.every && { every: p.every }), ...(!p.sensitive && p.media[0]?.kind === 'foto' && p.status === 'publicado' && { photo: p.media[0].id }) }));
    const meets = x.db.events.by('group', g.id).filter((e) => !e.cancelled && e.at > from && e.at < to).map((e): Plan => ({ id: e.id, at: e.at, kind: 'encontro', text: e.name, who: person(x, e.host), mine: e.host === x.me }));
    return [...rows, ...meets].sort((a, b) => a.at - b.at).slice(0, 200);
  }),
  /** Mudar a hora do que outra pessoa da equipa marcou, ou tirá-lo do calendário. O texto é só de quem o escreveu. */
  planPost: write('posts', obj({ id, at: opt(int(0, 9e15)), drop: opt(bool) }), (x, i) => {
    const p = teamPost(x, i.id); if (i.drop) x.db.posts.patch(p.id, { status: 'rascunho', every: undefined }); else { if (!i.at || i.at <= x.now || i.at > x.now + 365 * DAY) throw new Fault('Escolhe uma hora no próximo ano.'); x.db.posts.patch(p.id, { at: i.at, ...(p.poll?.until && { poll: { ...p.poll, until: p.poll.until - p.at + i.at } }) }); }
    if (p.author !== x.me) { groupLog(x, p.group!, i.drop ? 'desmarcou' : 'mudouHora', p.author); notify(x, p.author, 'grupoMudou', { href: `/grupos/${p.group}/gestao?ver=calendario`, key: `plano:${p.id}`, name: x.db.groups.get(p.group!)!.name, text: i.drop ? 'Uma publicação tua saiu do calendário da equipa. Está nos teus rascunhos.' : `Uma publicação tua passou para ${new Date(i.at!).toLocaleDateString('pt-PT')}.` }); }
    changed(x, teamIds(x, p.group!), 'posts', 'groups');
  }),

  // ---------- sondagens e comentários ----------
  /** Junta uma opção a uma sondagem que o deixa. Até três por pessoa, e doze ao todo. */
  addOption: write('posts', obj({ id, label: text(60, 1) }), (x, i) => {
    limit(x, 'opcao', 10); const p = postRow(x, i.id), poll = need(p.poll, 'Esta sondagem já não existe.'), mine = ownerOf(p) === x.me; if (p.status !== 'publicado' || (!poll.grow && !mine)) ban('Nesta sondagem só quem a fez escolhe as opções.'); if (poll.until && poll.until <= x.now) ban('Esta sondagem já fechou. Vê como ficou.'); if (!canComment(x, p)) ban('Quem publicou escolheu quem pode participar.');
    communityWords(x, p.group, i.label); if (poll.options.some((o) => fold(o.label) === fold(i.label))) throw new Fault('Essa opção já lá está.'); if (poll.options.length >= 12) throw new Fault('Uma sondagem leva até 12 opções.', 'limite'); if (!mine && poll.options.filter((o) => o.by === x.me).length >= 3) throw new Fault('Já juntaste três opções a esta sondagem.', 'limite');
    const key = String.fromCharCode(Math.max(96, ...poll.options.map((o) => o.id.charCodeAt(0))) + 1); x.db.posts.patch(p.id, { poll: { ...poll, options: [...poll.options, { id: key, label: i.label, by: x.me }] } }); screen(x, p.id, 'publicacao', x.me, i.label);
    changed(x, [x.me, ownerOf(p)], 'posts'); return { id: key };
  }),
  /** Tira uma opção juntada depois: quem fez a sondagem, quem modera, ou quem a juntou enquanto mais ninguém a escolheu. */
  dropOption: write('posts', obj({ id, option: id }), (x, i) => {
    const p = postRow(x, i.id), poll = need(p.poll, 'Esta sondagem já não existe.'), o = need(poll.options.find((k) => k.id === i.option), 'Essa opção já lá não está.'), votes = x.db.votes.by('target', p.id).filter((v) => v.options.includes(o.id)), boss = ownerOf(p) === x.me || (!!p.group && rank(memberOf(x, p.group)) >= 1);
    if (!o.by) ban('As opções com que a sondagem nasceu não se tiram.'); if (!boss && (o.by !== x.me || votes.some((v) => v.user !== x.me))) ban('Já há quem tenha escolhido esta opção.'); if (poll.until && poll.until <= x.now) ban('Esta sondagem já fechou. Vê como ficou.');
    x.db.posts.patch(p.id, { poll: { ...poll, options: poll.options.filter((k) => k.id !== o.id) } }); for (const v of votes) { const rest = v.options.filter((k) => k !== o.id); if (rest.length) x.db.votes.patch(v.id, { options: rest }); else x.db.votes.del(v.id); }
    changed(x, [x.me, ownerOf(p)], 'posts');
  }),
  /** Abranda os comentários: cada pessoa espera estes segundos entre um e outro. Zero volta ao normal. */
  slowPost: write('posts', obj({ id, secs: int(0, 86400) }), (x, i) => {
    const p = postRow(x, i.id), mod = !!p.group && rank(memberOf(x, p.group)) >= 1; if (ownerOf(p) !== x.me && !mod) ban('Só quem publicou, ou quem modera, abranda os comentários.');
    x.db.posts.patch(p.id, { slow: i.secs || undefined }); if (p.group && ownerOf(p) !== x.me) groupLog(x, p.group, i.secs ? 'abrandou' : 'soltouRitmo', ownerOf(p)); changed(x, [x.me, ownerOf(p)], 'posts');
  }),

  // ---------- alertas ----------
  getAlerts: read('groups', obj({ id }), (x, i) => { const { g } = lead(x, i.id, 1); return liveAlerts(x, g).reverse().map((a) => { const p = x.db.posts.get(a.post)!, c = a.comment ? x.db.comments.get(a.comment) : undefined, r = c ?? p; return { id: a.id, at: a.at, why: a.why, href: `/p/${p.id}${c ? `?c=${c.id}` : ''}`, comment: !!c, who: r.veil ? person(x, ANON) : person(x, r.author), text: clip(r.text, 160) }; }); }),
  clearAlerts: write('groups', obj({ id, ids: list(id, 60, 1) }), (x, i) => { const { g } = lead(x, i.id, 1); x.db.groups.patch(g.id, { alerts: (g.alerts ?? []).filter((a) => !i.ids.includes(a.id)) }); changed(x, teamIds(x, g.id), 'groups'); }),

  // ---------- anotações sobre um membro ----------
  getMemberNotes: read('groups', obj({ id, who: id }), (x, i) => { lead(x, i.id, 1); if (i.who === x.me) return ban('As anotações sobre ti pedem-se em Definições, com os teus dados.'); return x.db.memberNotes.by('about', `${i.id}:${i.who}`).sort((a, b) => b.at - a.at).map((n) => ({ id: n.id, at: n.at, text: n.text, by: person(x, n.by), drop: n.by === x.me || rank(memberOf(x, i.id)) >= 2 })); }),
  addMemberNote: write('groups', obj({ id, who: id, text: text(500, 3) }), (x, i) => {
    const { g, m } = lead(x, i.id, 1), on = need(x.db.members.get(`${g.id}:${i.who}`), 'Esta pessoa não está na comunidade.'); if (i.who === x.me) ban('Não dá para anotar sobre ti.'); if (on.state === 'membro' && rank(on) >= rank(m)) ban('Só se anota sobre quem não tem o teu cargo nem acima.');
    if (x.db.memberNotes.count('about', `${g.id}:${i.who}`) >= NOTES) throw new Fault(`Há lugar para ${NOTES} anotações por pessoa. Apaga as que já não servem.`, 'limite'); limit(x, 'anotacao', 30);
    const n = x.db.memberNotes.put({ id: newId('mn'), group: g.id, who: i.who, by: x.me, text: i.text, at: x.now }); changed(x, teamIds(x, g.id).filter((u) => u !== i.who), 'groups'); return { id: n.id };
  }),
  dropMemberNote: write('groups', obj({ note: id }), (x, i) => { const n = need(x.db.memberNotes.get(i.note), 'Esta anotação já não existe.'); lead(x, n.group, n.by === x.me ? 1 : 2); if (n.who === x.me) ban('Não podes mexer nas anotações sobre ti.'); x.db.memberNotes.del(n.id); changed(x, teamIds(x, n.group).filter((u) => u !== n.who), 'groups'); }),

  // ---------- pausa, avisos e página ----------
  /** A própria equipa pára a comunidade: lê-se tudo, mas só a equipa escreve. Uma pausa da moderação do Lusorae não se mexe daqui. */
  pauseGroup: write('groups', obj({ id, on: bool, why: opt(text(200)), days: opt(int(1, 30)) }), (x, i) => {
    const { g } = lead(x, i.id, 2); if (g.frozen && !g.frozen.own) ban('Esta pausa foi posta pela moderação do Lusorae. Só ela a levanta.'); if (i.on === !!g.frozen && !i.on) return; if (i.on && (i.why ?? '').length < 3) throw new Fault('Diz a quem lá está porque é que a comunidade pára.');
    x.db.groups.patch(g.id, { frozen: i.on ? { at: x.now, by: x.me, why: i.why!, own: true, ...(i.days && { until: x.now + i.days * DAY }) } : undefined }); groupLog(x, g.id, i.on ? 'pausou' : 'retomou'); changed(x, memberIds(x, g.id), 'groups', 'posts', 'chats');
  }),
  /** Que avisos quero: tudo o que se publica, só os destaques da equipa, ou nada. */
  setGroupNews: write('groups', obj({ id, news: one('tudo', 'destaques', 'nada') }), (x, i) => {
    if (!memberOf(x, i.id)) ban('Isto é só para quem é da comunidade.'); for (const [kind, on] of [['tudoGrupo', i.news === 'tudo'], ['calaGrupo', i.news === 'nada']] as const) { const key = `${x.me}:${kind}:${i.id}`; if (on) x.db.marks.put({ id: key, user: x.me, kind, target: i.id, at: x.now }); else x.db.marks.del(key); }
    changed(x, [x.me], 'me', 'groups');
  }),
  /** Junta uma página à comunidade. Tem de administrar as duas: ninguém anda ao lado de outra sem ela querer. */
  linkPage: write('groups', obj({ id, page: id, on: bool }), (x, i) => {
    const { g } = lead(x, i.id, 2), has = g.pages ?? []; if (!i.on) { x.db.groups.patch(g.id, { pages: has.filter((k) => k !== i.page) }); changed(x, memberIds(x, g.id), 'groups'); return; }
    if (pageOf(g) || g.circle) ban('Uma página junta-se a uma comunidade, e não a outra página nem a um círculo.'); const p = need(x.db.groups.get(i.page), 'Esta página já não existe.'); if (!pageOf(p)) ban('Isto não é uma página.'); lead(x, p.id, 2);
    if (has.includes(p.id)) return; if (has.length >= 5) throw new Fault('Uma comunidade anda com até cinco páginas.', 'limite'); x.db.groups.patch(g.id, { pages: [...has, p.id] }); groupLog(x, g.id, 'juntouPagina'); changed(x, memberIds(x, g.id), 'groups');
  }),
  /** As páginas que administro e que ainda não andam com esta comunidade. */
  getMyPages: read('groups', obj({ id }), (x, i) => { const { g } = lead(x, i.id, 2); return x.db.members.by('user', `membro:${x.me}`).filter((m) => rank(m) >= 2).map((m) => x.db.groups.get(m.group)).filter((k): k is T.GroupRow => !!k && !!pageOf(k) && !g.pages?.includes(k.id)).map((k) => ({ id: k.id, name: k.name, tone: k.tone, ...(k.photo && { photo: k.photo }) })); }),
};
