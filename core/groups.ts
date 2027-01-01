import { LAST_COVER } from './covers';
import { groupLife } from './pulso';
import { autoTag } from './assistente';
import { byline, hushed, isMine, ownerOf, active, as, ban, blocked, canInvitePerson, canSeeGroup, changed, friendIds, friends, groupAssociationVisible, groupLog, limit, memberOf, need, notify, own, person, rank, read, seesPost, write, idFor, onceKey, validGroupInvite, type Ctx } from './ctx';
import { chatIds, eraseChat } from './chats';
import { evict } from './rooms';
import { eraseAlbum, quitTeams } from './juntos';
import { erasePost, likesOf } from './people';
import { pageOf } from './paginas';
import { mustAgree, showComment, takesNameless, topicsOf } from './posts';
import { bool, Fault, id, int, list, none, obj, one, opt, text } from './schema';
import { DAY, HOUR, fold, newId } from './text';
import { CONDS } from './types';
import type * as T from './types';

export const groupRow = (x: Ctx, gid: string) => { const g = need(x.db.groups.get(gid), 'Esta comunidade já não existe.'), m = x.db.members.get(`${gid}:${x.me}`); if (m?.state === 'banido' || (g.privacy === 'secreto' && !canSeeGroup(x, g) && !validGroupInvite(x,g))) throw new Fault('Não encontrámos esta comunidade.', 'nada'); return g; };
export const lead = (x: Ctx, gid: string, min: number) => { const g = groupRow(x, gid), m = memberOf(x, gid); if (rank(m) < min) ban(min >= 2 ? 'Só quem administra a comunidade é que pode fazer isto.' : 'Só quem modera a comunidade pode fazer isto.'); return { g, m: m! }; };
export const memberIds = (x: Ctx, gid: string) => x.db.members.by('group', `membro:${gid}`).map((m) => m.user);
const staffIds = (x: Ctx, gid: string) => x.db.members.by('group', `membro:${gid}`).filter((m) => rank(m) >= 1).map((m) => m.user);

/** A última publicação que esta pessoa lá pode ler, numa linha. */
function latest(x: Ctx, gid: string) { const p = x.db.posts.by('group', gid).filter((k) => k.status === 'publicado' && !k.chain && k.at <= x.now && !x.db.hides.has(`${x.me}:${k.id}`) && seesPost(x, k)).reduce<T.PostRow | undefined>((a, b) => (a && a.at >= b.at ? a : b), undefined); return p && { latest: { id: p.id, who: byline(x, p), text: (p.text || p.words?.lines[0] || p.poll?.options.map((o) => o.label).join(', ') || '').slice(0, 200), at: p.at } }; }
/** As perguntas a quem quer entrar. As comunidades antigas só tinham uma. */
export const asks = (g: Pick<T.GroupRow, 'question' | 'questions'>) => g.questions ?? (g.question ? [g.question] : []);
/** Regras a zero ou desligadas não se guardam: sem nenhuma, a comunidade fica como sempre foi. */
const tidyAuto = (a: T.GroupAuto | undefined): T.GroupAuto | undefined => { const on = Object.entries(a ?? {}).filter(([, v]) => !!v); return on.length ? Object.fromEntries(on) as T.GroupAuto : undefined; };
/** Ainda em pausa, mesmo para quem da equipa pode continuar a escrever. */
const paused = (x: Ctx, g: T.GroupRow) => !!g.frozen && (g.frozen.until ?? Infinity) > x.now;
const card = (x: Ctx, g: T.GroupRow): T.GroupLink => ({ id: g.id, name: g.name, tone: g.tone, topic: g.topic, members: g.crowd + x.db.members.count('group', `membro:${g.id}`), ...(g.photo && { photo: g.photo }), ...(g.floor !== undefined && { floor: g.floor }) });
/** As páginas desta comunidade ou, numa página, as comunidades dela. As secretas só se mostram a quem já lá está. */
function linksOf(x: Ctx, g: T.GroupRow) { const all = (pageOf(g) ? x.db.groups.all().filter((k) => k.pages?.includes(g.id)) : (g.pages ?? []).map((k) => x.db.groups.get(k)).filter((k): k is T.GroupRow => !!k && !!pageOf(k))).filter((k) => x.db.members.get(`${k.id}:${x.me}`)?.state !== 'banido' && (k.privacy !== 'secreto' || canSeeGroup(x, k))); return all.length ? { pages: all.slice(0, 12).map((k) => card(x, k)) } : {}; }
/** O que a equipa ainda não viu, sem o que entretanto desapareceu. */
export const liveAlerts = (x: Ctx, g: T.GroupRow) => (g.alerts ?? []).filter((a) => { const p = x.db.posts.get(a.post); return !!p && seesPost(x, p) && (!a.comment || x.db.comments.has(a.comment)); });
export function groupView(x: Ctx, g: T.GroupRow): T.Group {
  const m = x.db.members.get(`${g.id}:${x.me}`), inside = m?.state === 'membro', mod = inside && rank(m) >= 1;
  return {
    id: g.id, name: g.name, about: g.about, ...(g.opens === 'conversa' && !pageOf(g) && { opens: 'conversa' as const }), question:g.question, ...(asks(g).length && { questions: asks(g) }), ...(takesNameless(g) && { nameless: true }), ...(inside && g.auto && { auto: g.auto }), ...(canSeeGroup(x, g) && g.guides?.length && { guides: g.guides.length }), ...(g.mentoring && { mentoring: true }), ...(hushed(x, g.id) && { hush: hushed(x, g.id) }), ...(inside && { news: x.db.marks.has(`${x.me}:calaGrupo:${g.id}`) ? 'nada' as const : x.db.marks.has(`${x.me}:tudoGrupo:${g.id}`) ? 'tudo' as const : 'destaques' as const }), ...(canSeeGroup(x, g) && linksOf(x, g)), ...(inside && g.opening && { opening: g.opening }), ...(inside && g.sealed && { sealed: g.sealed }), ...(mod && { watch: g.watch, combos: g.combos ?? [], alerts: liveAlerts(x, g).length }), ...(g.frozen?.own && { pause: g.frozen.until ? { until: g.frozen.until } : {} }), ...(mod && {excluded:g.excluded,helpers:staffIds(x,g.id).length}), ...(inside && latest(x, g.id)), rules: g.rules, topic: g.topic, tone: g.tone, privacy: g.privacy, ...(g.circle && { circle: true }), members: g.crowd + x.db.members.count('group', `membro:${g.id}`), joined: inside, state: m?.state==='convidado'&&!validGroupInvite(x,g)?'fora':m?.state ?? 'fora', askJoin: g.askJoin, askPost: g.askPost, roles: g.roles, canSee: canSeeGroup(x, g), ...(paused(x, g) && { frozen: g.frozen!.why }), ...(inside && mustAgree(x, g, m) && { agree: true }), ...(inside && { since: m.at, fresh: x.db.posts.by('group', g.id).filter((p) => p.status === 'publicado' && !p.chain && !isMine(x, p) && p.at > (m.seen ?? m.at) && seesPost(x, p)).length }), ...(g.welcome && (inside || validGroupInvite(x,g)) && { welcome: g.welcome }), ...(g.floor !== undefined && { floor: g.floor }), ...(g.photo && { photo: g.photo }), ...(g.cover && { cover: g.cover }),
    ...(inside && { role: m.role, ...(m.badge && { badge: m.badge }) }), friends: friendIds(x, x.me).filter((f) => groupAssociationVisible(x,g,f)).slice(0, 5).map((f) => person(x, f)), pending: mod ? x.db.members.count('group', `pedido:${g.id}`) + x.db.posts.by('group', g.id).filter((p) => p.status === 'pendente' && (!p.chain || x.db.posts.get(p.chain.id)?.status === 'publicado')).length : 0,
  };
}
/** Porque é que uma comunidade me pode interessar: amigos que lá estão, assuntos de que gosto ou a minha terra. */
function fit(x: Ctx, g: T.GroupRow): { fit: number; why?: T.Why } {
  if (memberOf(x, g.id)) return { fit: 0 }; const me = x.db.users.get(x.me), pals = friendIds(x, x.me).filter((f) => groupAssociationVisible(x,g,f)).length, about = `${g.name} ${g.topic} ${g.about}`, words = fold(about), like = [...likesOf(x)], topic = like.some((k) => topicsOf(about).includes(k) || (k.length > 3 && words.includes(fold(k)))), town = !!me?.city && words.includes(fold(me.city));
  const all: [number, T.Why][] = [[Math.min(3, pals) * 2, 'amigos'], [topic ? 3 : 0, 'interesses'], [town ? 2.5 : 0, 'cidade']], best = all.sort((a, b) => b[0] - a[0])[0]!; return { fit: all.reduce((t, [n]) => t + n, 0), ...(best[0] > 0 && { why: best[1] }) };
}
function enter(x: Ctx, g: T.GroupRow, who: string, role: T.GroupRole = 'membro') { x.db.members.put({ id: `${g.id}:${who}`, group: g.id, user: who, state: 'membro', role, at: x.now });
  if(role==='membro') {
    const team=staffIds(x,g.id).filter(u=>u!==who && !blocked(x,u,who));
    const host=team[memberIds(x,g.id).length % team.length];
    if(host) notify(as(x,who),host,'acolher',{key:g.id+':'+who,href:'/grupos/'+g.id,name:g.name,text:'Recebe esta pessoa e apresenta-lhe a comunidade.'});
  }
}

// O orçamento é por novo destinatário elegível, antes de qualquer gravação ou aviso.
function inviteTargets(x:Ctx,who:string[],g?:T.GroupRow){
 return [...new Set(who)].filter(w=>{
  const prior=g&&x.db.members.get(`${g.id}:${w}`);
  // Um convite novo não substitui nem aprova um pedido de entrada.
  return (!prior||(prior.state==='convidado'&&!validGroupInvite(x,g,w)))&&canInvitePerson(x,w);
 });
}
function putGroupInvites(x:Ctx,g:T.GroupRow,who:string[]){
 for(const w of who){
  x.db.members.put({ id: `${g.id}:${w}`, group:g.id,user:w,state:'convidado',role:'membro',at:x.now,by:x.me });
  notify(x,w,'grupoConvite',{href:`/grupos/${g.id}`,key:g.id,name:g.name});changed(x,[w],'groups');
 }
}

// As ações de gestão são autorizadas pelo estado atual, não pelo botão mostrado no cliente.
const MEMBER_STATES={
  calar:['membro'],soltar:['membro'],aceitar:['pedido'],recusar:['pedido'],remover:['membro','convidado'],
  banir:['membro','banido'],perdoar:['banido'],membro:['membro'],
  moderador:['membro'],admin:['membro'],dono:['membro'],cargo:['membro'],
} satisfies Record<string,T.MemberRow['state'][]>;
const GROUP = { opens: opt(one('publicacoes', 'conversa')), question:opt(text(160)), questions: opt(list(text(160, 1), 3)), nameless: opt(bool), auto: opt(obj({ friends: opt(bool), fresh: opt(int(0, 90)), cap: opt(int(0, 50)), links: opt(bool), first: opt(bool), badges: opt(bool) })), watch: opt(text(300)), combos: opt(list(obj({ id: opt(id), on: one('publicacao', 'comentario', 'tudo'), when: list(obj({ k: one(...CONDS), n: opt(int(1, 365)), t: opt(text(200)) }), 5, 1), then: one('espera', 'recusa', 'avisa'), say: opt(text(160)) }), 10)), excluded:opt(text(300)), name: text(60, 3), about: text(500), topic: text(30), privacy: one('publico', 'privado', 'secreto'), rules: list(text(200, 1), 12), askJoin: bool, askPost: bool, tone: int(0, 5), floor: opt(int(0, LAST_COVER)), photo: opt(text(200)), cover: opt(text(200)), welcome: opt(text(300)) };

/** Uma regra de palavras precisa de palavras, e um comentário não fica à espera: ou sai, ou não sai. */
const tidyCombos = (all: (Omit<T.ComboRow, 'id'> & { id?: string })[]): T.ComboRow[] => all.map((r) => {
  if (r.when.some((c) => c.k === 'palavra' && !c.t)) throw new Fault('Falta dizer a que expressões a regra está atenta.'); if (new Set(r.when.map((c) => c.k)).size !== r.when.length) throw new Fault('A mesma regra tem uma condição repetida.');
  if (r.when.some((c) => c.k === 'imagem') && r.when.some((c) => c.k === 'semImagem')) throw new Fault('Uma regra não pode pedir com e sem imagem ao mesmo tempo.');
  return { ...r, id: r.id ?? newId('rg'), on: r.then === 'espera' ? 'publicacao' : r.on };
});
/** As perguntas e as regras, arrumadas para guardar. A primeira pergunta fica também no campo antigo, para quem ainda não atualizou a app. */
const wanted = (i: { question?: string | undefined; questions?: string[] | undefined; auto?: unknown; combos?: unknown }): Partial<T.GroupRow> => { const q = i.questions ?? (i.question !== undefined ? [i.question].filter(Boolean) : undefined); return { ...(q && { questions: q, question: q[0] }), ...(i.auto !== undefined && { auto: tidyAuto(i.auto as T.GroupAuto) }), ...(i.combos !== undefined && { combos: tidyCombos(i.combos as T.ComboRow[]) }) } as Partial<T.GroupRow>; };

/** Quem sai da comunidade sai também das listas dos canais reservados: se voltar, a equipa torna a escolher. */
export function outOfChannels(x: Ctx, who: string, gid: string) { quitTeams(x, who, gid); for (const c of x.db.chats.by('group', gid)) if (c.only?.includes(who) || c.shut?.who.includes(who)) x.db.chats.patch(c.id, { ...(c.only && { only: c.only.filter((u) => u !== who) }), ...(c.shut && { shut: { ...c.shut, who: c.shut.who.filter((u) => u !== who) } }) }); }
/** Reservar um canal corta logo o acesso a quem fica de fora. Voltar a abri-lo não mostra a toda a gente o que lá se disse em privado. */
function doors(x: Ctx, old: T.ChatRow | undefined, gid: string, on: boolean | undefined, who: string[] | undefined): Partial<T.ChatRow> {
  const now = on ?? !!old?.only; if (now) return on === undefined && !who ? {} : { only: [...new Set(who ?? old?.only ?? [])].filter((u) => !!memberOf(x, gid, u)) };
  return old?.only ? { only: undefined, shut: { at: x.now, who: chatIds(x, old).filter((u) => !old.shut || old.shut.who.includes(u)) } } : {};
}

export const groups = {
  getGroups: read('groups', none, (x) => x.db.groups.all().filter((g) => { const m = x.db.members.get(`${g.id}:${x.me}`); return m?.state !== 'banido' && (g.privacy !== 'secreto' || m?.state==='membro' || validGroupInvite(x,g)); }).map((g) => ({ ...groupView(x, g), ...fit(x, g) })).sort((a, b) => Number(b.joined) - Number(a.joined) || b.fit - a.fit || b.members - a.members).slice(0, 300).map(({ fit: _f, ...g }): T.Group => g)),
  getGroupLog: read('groups', obj({ id }), (x, i) => { const { g } = lead(x, i.id, 1); return [...(g.log ?? [])].reverse().map((l) => ({ at: l.at, do: l.do, by: person(x, l.by), ...(l.who && { who: person(x, l.who) }) })); }),
  getGroup: read('groups', obj({ id }), (x, i) => { const g = groupRow(x, i.id); return { ...groupView(x, g), ...groupLife(x, g) }; }),
  /** Um espaço só de alguns amigos: ninguém o encontra e só quem o criou convida. */
  createCircle: write('groups', obj({ name: text(60, 3), people: list(id, 40) }), (x, i): { id: string } => { const who=inviteTargets(x,i.people.filter(k=>friends(x,x.me,k)));limit(x,'convite',60,HOUR,who.length); const { id: gid }: { id: string } = groups.createGroup.run(x, { opens: undefined, question: undefined, questions: undefined, nameless: undefined, auto: undefined, watch: undefined, combos: undefined, excluded: undefined, name: i.name, about: '', topic: '', privacy: 'secreto', rules: [], askJoin: true, askPost: false, tone: 4, key: undefined, floor: undefined, photo: undefined, cover: undefined, welcome: undefined }); x.db.groups.patch(gid, { circle: true }); putGroupInvites(x,need(x.db.groups.get(gid)),who); return { id: gid }; }),
  createGroup: write('groups', obj({ ...GROUP, key: opt(onceKey) }), (x, { key, ...i }) => { const gid = idFor(x, 'g', key); if (key && x.db.groups.has(gid)) return { id: gid }; limit(x, 'grupo', 5, DAY); own(x, [i.photo, i.cover].filter((m): m is string => !!m)); const g = x.db.groups.put({ id: gid, ...i, ...wanted(i), at: x.now, roles: [], crowd: 0 } as T.GroupRow); enter(x, g, x.me, 'dono'); x.db.chats.put({ id: newId('ch'), kind: 'canal', name: 'geral', tone: g.tone, group: g.id, owner: x.me, admins: [], at: x.now, last: x.now, pinned: [], vanish: 0 }); changed(x, [x.me], 'groups', 'chats'); return { id: g.id }; }),
  updateGroup: write('groups', obj({ id, ...Object.fromEntries(Object.entries(GROUP).map(([k, v]) => [k, opt(v as never)])) as { [K in keyof typeof GROUP]: ReturnType<typeof opt<ReturnType<(typeof GROUP)[K]>>> }, roles: opt(list(obj({ id: opt(id), name: text(24, 1), tone: int(0, 5), open: opt(bool) }), 12)) }), (x, i) => {
    const { g } = lead(x, i.id, 2), { id: _i, roles, ...rest } = i; own(x, [i.photo, i.cover].filter((m): m is string => !!m && m !== g.photo && m !== g.cover)); const change: Partial<T.GroupRow> = { ...rest, ...(g.circle && { privacy: 'secreto' }) } as Partial<T.GroupRow>; for (const k of ['photo', 'cover'] as const) if (change[k] === '') change[k] = undefined;
    // Abrir a porta não pode mostrar o que se disse com ela fechada, nem apanhar ninguém de surpresa: avisa-se, e só abre três dias depois.
    const widen = g.privacy !== 'publico' && change.privacy === 'publico'; if (i.privacy && !widen) { if (g.opening) change.opening = undefined; }
    if (widen) { delete change.privacy; if (memberIds(x, g.id).length < 2) Object.assign(change, { privacy: 'publico', ...(x.db.posts.by('group', g.id).length && { sealed: x.now }) }); else if (!g.opening) { change.opening = x.now + 3 * DAY; groupLog(x, g.id, 'vaiAbrir'); for (const u of memberIds(x, g.id)) if (u !== x.me) notify(as(x, 'sistema'), u, 'grupoMudou', { href: `/grupos/${g.id}`, key: `abre:${g.id}`, name: g.name, text: `Vai passar a pública a ${new Date(change.opening).toLocaleDateString('pt-PT')}. O que já lá está continua só para quem lá está agora.` }); } }
    x.db.groups.patch(g.id, { ...change, ...wanted(i), ...(roles && { roles: roles.map((r) => ({ id: r.id ?? newId('r'), name: r.name, tone: r.tone, ...(r.open && { open: true }) })) }) }); changed(x, memberIds(x, g.id), 'groups', 'posts');
  }),
  deleteGroup: write('groups', obj({ id }), (x, i) => { const { g } = lead(x, i.id, 3), all = memberIds(x, g.id); x.db.posts.by('group', g.id).forEach((p) => erasePost(x, p.id)); x.db.asks.by('scope', `g:${g.id}`).forEach((q) => x.db.asks.del(q.id)); x.db.albums.by('group', g.id).forEach((a) => eraseAlbum(x, a.id)); x.db.challenges.by('group', g.id).forEach((c) => x.db.challenges.del(c.id)); x.db.chats.by('group', g.id).forEach((c) => eraseChat(x, c.id)); x.db.mentorships.by('group', g.id).forEach((m) => x.db.mentorships.del(m.id)); x.db.chats.by('club', g.id).forEach((c) => x.db.chats.patch(c.id, { club: undefined })); for (const s of ['membro', 'pedido', 'convidado', 'banido']) x.db.members.by('group', `${s}:${g.id}`).forEach((m) => x.db.members.del(m.id)); x.db.memberNotes.by('group', g.id).forEach((n) => x.db.memberNotes.del(n.id)); for (const k of x.db.groups.all()) if (k.pages?.includes(g.id)) x.db.groups.patch(k.id, { pages: k.pages.filter((v) => v !== g.id) }); x.db.events.by('group', g.id).forEach((e) => x.db.events.patch(e.id, { cancelled: true })); x.db.groups.del(g.id); changed(x, all, 'groups', 'posts', 'chats', 'events'); }),
  /** Abri a comunidade: o que cá está deixa de ser novidade. */
  seeGroup: write('groups', obj({ id }), (x, i) => { const m = memberOf(x, i.id); if (m) x.db.members.patch(m.id, { seen: x.now }); }, true),
  /** Uma etiqueta que cada um pode pôr a si próprio. Vazia, tira a que lá está. */
  pickBadge: write('groups', obj({ id, badge: opt(text(30)) }), (x, i) => { const g = groupRow(x, i.id), m = memberOf(x, g.id); if (!m) return ban('Isto é só para quem é da comunidade.'); const now = g.roles.find((r) => r.id === m.badge), next = g.roles.find((r) => r.id === i.badge); if ((i.badge && !next?.open) || (now && !now.open)) ban('Essa etiqueta é dada por quem administra.'); x.db.members.patch(m.id, { badge: next?.id }); changed(x, memberIds(x, g.id), 'groups'); }),
  joinGroup: write('groups', obj({ id, answer:opt(text(400,1)), answers: opt(list(text(400, 1), 3)) }), (x, i) => {
    const g = groupRow(x, i.id), m = x.db.members.get(`${g.id}:${x.me}`); if (m?.state === 'membro') return { state: 'membro' as const };
    const invited=validGroupInvite(x,g), qs = asks(g), said = i.answers ?? (i.answer ? [i.answer] : []); if (!invited && said.length < qs.length) throw new Fault(qs.length > 1 ? 'Responde às perguntas para entrar.' : 'Responde à pergunta para entrar.');
    // Conta nova espera sempre; quem já tem cá dentro um amigo que se vê entra logo, se a comunidade o quiser.
    const young = !!g.auto?.fresh && (x.db.users.get(x.me)?.at ?? 0) > x.now - g.auto.fresh * DAY, known = !!g.auto?.friends && !young && friendIds(x, x.me).some((f) => groupAssociationVisible(x, g, f));
    const rush = x.db.members.by('group','membro:'+g.id).filter(k=>k.at>x.now-600000).length>=15;
    if (!invited && (rush || young || (!known && (qs.length > 0 || g.askJoin || g.privacy !== 'publico')))) { x.db.members.put({ id: `${g.id}:${x.me}`, group: g.id, user: x.me, ...(said.length && { answer: said[0]!, answers: qs.map((q, k) => ({ q, a: said[k]! })) }), state: 'pedido', role: 'membro', at: x.now }); for (const s of staffIds(x, g.id)) notify(x, s, 'grupoPedido', { href: `/grupos/${g.id}/gestao`, key: g.id, name: g.name }); changed(x, [x.me, ...staffIds(x, g.id)], 'groups'); return { state: 'pedido' as const }; }
    enter(x, g, x.me); changed(x, [x.me], 'groups', 'posts', 'chats'); return { state: 'membro' as const };
  }),
  /** Li as regras e alinho nelas. Só se pergunta uma vez, antes da primeira publicação. */
  agreeRules: write('groups', obj({ id }), (x, i) => { const m = memberOf(x, i.id); if (!m) return ban('Só quem é da comunidade publica aqui.'); x.db.members.patch(m.id, { agreed: x.now }); changed(x, [x.me], 'groups'); }),
  leaveGroup: write('groups', obj({ id }), (x, i) => {
    const m = x.db.members.get(`${i.id}:${x.me}`); if (!m || m.state === 'banido') return; if (m.role === 'dono') { const next = x.db.members.by('group', `membro:${i.id}`).filter((k) => k.user !== x.me).sort((a, b) => rank(b) - rank(a) || a.at - b.at)[0]; if (next) { x.db.members.patch(next.id, { role: 'dono' }); notify(x, next.user, 'grupoAceite', { href: `/grupos/${i.id}`, name: 'agora és tu quem administra a comunidade' }); } else { groups.deleteGroup.run(x, i); return; } }
    // Sair e voltar não apaga a pausa: até ao fim do prazo, a porta fica fechada.
    if (m.hush && m.hush > x.now) x.db.members.patch(m.id, { state: 'banido', role: 'membro', until: m.hush }); else x.db.members.del(m.id); outOfChannels(x, x.me, i.id); changed(x, [x.me, ...staffIds(x, i.id)], 'groups', 'posts', 'chats');
  }),
  inviteToGroup: write('groups', obj({ id, who: list(id, 50, 1) }), (x, i) => { const g = groupRow(x, i.id); if (!memberOf(x, g.id)) ban('Só quem é da comunidade pode convidar.'); if (g.circle && rank(memberOf(x, g.id)) < 2) ban('Num círculo, só convida quem o criou.'); const who=inviteTargets(x,i.who,g);limit(x,'convite',60,HOUR,who.length);putGroupInvites(x,g,who); }),
  getMembers: read('groups', obj({ id }), (x, i) => { const g = groupRow(x, i.id); if (g.privacy!=='publico'&&!memberOf(x,g.id)) ban('Só quem é da comunidade vê quem cá está.'); const mod = rank(memberOf(x, g.id)) >= 1; return ['membro', ...(mod ? ['pedido', 'convidado', 'banido'] : [])].flatMap((s) => x.db.members.by('group', `${s}:${g.id}`)).filter((m) => mod || groupAssociationVisible(x,g,m.user)).sort((a, b) => rank(b) - rank(a) || Number(friends(x, x.me, b.user)) - Number(friends(x, x.me, a.user)) || a.at - b.at).slice(0, 1000).map((m): T.GroupMember => ({ person: person(x, m.user), ...(mod && m.state==='pedido' && {answer:m.answer, ...(m.answers && { answers: m.answers })}), ...((mod || m.user === x.me) && m.hush && m.hush > x.now && { hush: m.hush }), role: m.role, state: m.state, at: m.at, ...(autoTag(x, g, m.user) && { tag: autoTag(x, g, m.user)! }), ...(mod && m.user !== x.me && x.db.memberNotes.count('about', `${g.id}:${m.user}`) && { notes: x.db.memberNotes.count('about', `${g.id}:${m.user}`) }), ...(m.badge && { badge: m.badge }), ...(m.until && { until: m.until }) })); }),
  setMember: write('groups', obj({ id, reason:opt(text(300,4)), who: id, do: one('aceitar', 'recusar', 'remover', 'banir', 'perdoar', 'membro', 'moderador', 'admin', 'dono', 'cargo', 'calar', 'soltar'), badge: opt(text(30)), /** Afastar ou calar por estes dias. */ days: opt(int(1, 365)) }), (x, i) => {
    const { g, m: mine } = lead(x, i.id, 1), m = need(x.db.members.get(`${g.id}:${i.who}`), 'Esta pessoa não está na comunidade.'), role = ['membro', 'moderador', 'admin', 'dono'].includes(i.do); if (m.state === 'membro' && rank(m) >= rank(mine)) ban('Não podes mudar quem tem o mesmo cargo que tu ou acima.'); if (role && rank(mine) < (i.do === 'admin' || i.do === 'dono' ? 3 : 2)) ban('Para isto é preciso administrar a comunidade.');
    if (!(MEMBER_STATES[i.do] as T.MemberRow['state'][]).includes(m.state)) ban('Esta ação não está disponível no estado atual da adesão.');
    // Sem origem de banimento verificável nos registos antigos, só administradores podem levantar ou alterar um afastamento existente.
    if (m.state==='banido' && rank(mine)<2) ban('Só quem administra pode alterar ou levantar um afastamento existente.');
    if (i.do==='aceitar'||role||i.do==='cargo') { const u=x.db.users.get(m.user);if(!active(x,u)||u.memorial)ban('Esta conta não está ativa.'); }
    if (i.do === 'calar' || i.do === 'soltar') {
      const days = i.days ?? 1; if (i.do === 'calar' && rank(mine) < 2 && days > 7) ban('Quem modera pode pôr alguém em pausa até 7 dias. Mais do que isso, só quem administra.');
      const until = i.do === 'calar' ? x.now + days * DAY : undefined; x.db.members.patch(m.id, { hush: until }); groupLog(x, g.id, i.do, i.who);
      notify(x, i.who, 'moderacao', { from: 'sistema', href: `/grupos/${g.id}`, name: g.name, text: until ? `Estás em pausa em ${g.name} até ${new Date(until).toLocaleDateString('pt-PT')}: podes ler, mas não escrever. ${i.reason ?? 'Consulta as regras da comunidade.'}` : `Já podes voltar a escrever em ${g.name}.` });
      changed(x, [x.me, i.who, ...staffIds(x, g.id)], 'groups', 'posts', 'chats'); return;
    }
    if (i.do === 'aceitar') { enter(x, g, i.who); notify(x, i.who, 'grupoAceite', { href: `/grupos/${g.id}`, name: g.name }); } else if (i.do === 'banir' && rank(mine) < 2 && (i.days ?? Infinity) > 7) ban('Quem modera pode afastar alguém até 7 dias. Mais do que isso, ou para sempre, só quem administra.'); else if (i.do === 'banir') x.db.members.patch(m.id, { state: 'banido', role: 'membro', until: i.days ? x.now + i.days * DAY : undefined }); else if (i.do === 'cargo') x.db.members.patch(m.id, { badge: g.roles.some((r) => r.id === i.badge) ? i.badge : undefined }); else if (role) { x.db.members.patch(m.id, { role: i.do as T.GroupRole }); if (i.do === 'dono') x.db.members.patch(mine.id, { role: 'admin' }); } else x.db.members.del(m.id); if (i.do === 'banir' || i.do === 'remover') outOfChannels(x, i.who, g.id); groupLog(x, g.id, i.do, i.who);
    if (i.do==='banir' || (i.do==='remover' && m.state==='membro')) {
      const term=i.do==='remover'?'Podes voltar a pedir entrada.':i.days?'Até '+new Date(x.now+i.days*DAY).toLocaleDateString('pt-PT')+'.':'Sem prazo.';
      notify(x,i.who,'moderacao',{from:'sistema',href:'/grupos',name:g.name,text:'Afastamento de '+g.name+'. '+(i.reason ?? 'Consulta as regras da comunidade.')+' '+term});
    }
    if(i.do==='perdoar')notify(as(x,'sistema'),i.who,'moderacao',{href:'/grupos',name:g.name,text:'O afastamento de '+g.name+' foi levantado. Podes voltar a pedir entrada.'});
    changed(x, [x.me, i.who, ...staffIds(x, g.id)], 'groups', 'posts', 'chats');
  }),
  /** O mesmo para várias pessoas. Quem já não estiver à espera fica como está. */
  setMembers: write('groups', obj({ id, who: list(id, 200, 1), do: one('aceitar', 'recusar', 'cargo'), badge: opt(text(30)) }), (x, i) => { lead(x, i.id, 1); let n = 0; for (const who of new Set(i.who)) { const m = x.db.members.get(`${i.id}:${who}`); if (!m || (i.do === 'cargo' ? m.state !== 'membro' : m.state !== 'pedido')) continue; try { groups.setMember.run(x, { id: i.id, who, do: i.do, badge: i.badge, days: undefined }); n++; } catch { /* quem tem cargo igual ou acima fica de fora */ } } return { n }; }),
  /** O que se denunciou dentro desta comunidade e em que pé está. Nunca quem denunciou. */
  // Local community staff are not platform case handlers: expose only a minimal
  // actionable spam signal about content they can still see, never case evidence.
  getGroupReports: read('groups', obj({ id }), (x, i) => {
    lead(x, i.id, 1);
    const visible = new Map<string, { id: string; what: 'publicacao' | 'comentario'; href: string }>();
    for (const r of x.db.reports.by('state', 'aberta')) {
      if (r.reason !== 'spam' || r.auto || r.outside || r.by === 'fora' || r.by === 'sistema' || r.owner === x.me || r.by === x.me) continue;
      const c = r.what === 'comentario' ? x.db.comments.get(r.target) : undefined;
      const p = r.what === 'publicacao' ? x.db.posts.get(r.target) : c ? x.db.posts.get(c.post) : undefined;
      if (!p || p.group !== i.id || p.status !== 'publicado' || p.at > x.now || p.sensitive || isMine(x, p) || x.db.hides.has(`${x.me}:${p.id}`) || !seesPost(x, p)) continue;
      if (c && (c.hidden || !showComment(x,p,c) || !active(x,x.db.users.get(ownerOf(c))) || (c.parent && (!x.db.comments.get(c.parent) || x.db.comments.get(c.parent)!.hidden || !showComment(x,p,x.db.comments.get(c.parent)!))))) continue;
      const what = c ? 'comentario' : 'publicacao', key = `${what}:${r.target}`;
      visible.set(key, { id: key, what, href: `/p/${p.id}${c ? '?c='+c.id : ''}` });
    }
    return [...visible.values()].sort((a,b)=>a.id.localeCompare(b.id)).slice(0,100);
  }),
  saveChannel: write('chats', obj({ group: id, id: opt(id), name: text(30, 1), kind: one('canal', 'voz', 'difusao'), about: opt(text(120)), section: opt(text(24)), /** Só para quem a equipa escolher. */ reserved: opt(bool), who: opt(list(id, 500)) }), (x, i) => { const { g } = lead(x, i.group, 2), old = i.id ? need(x.db.chats.get(i.id)) : undefined; if (old && old.group !== g.id) ban('Esse canal é de outra comunidade.'); if (!old && x.db.chats.by('group', g.id).length >= 50) throw new Fault('Uma comunidade leva até 50 canais, e esta já os tem.', 'limite'); const name = fold(i.name).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, ''); const c = x.db.chats.put({ ...(old ?? { id: newId('ch'), tone: g.tone, group: g.id, owner: x.me, admins: [], at: x.now, last: x.now, pinned: [], vanish: 0 }), name: name || 'canal', kind: i.kind, ...(i.about !== undefined && { about: i.about || undefined }), ...(i.section !== undefined && { section: i.section || undefined }), ...doors(x, old, g.id, i.reserved, i.who) } as T.ChatRow); if (c.only) evict(x, c.id); changed(x, memberIds(x, g.id), 'chats', 'groups', 'rooms'); return { id: c.id }; }),
  /** Muda o nome a uma categoria inteira. Sem `to`, desfaz-se e os canais ficam soltos. */
  nameSection: write('chats', obj({ group: id, from: text(24, 1), to: opt(text(24)) }), (x, i) => { const { g } = lead(x, i.group, 2); for (const c of x.db.chats.by('group', g.id)) if (c.section === i.from) x.db.chats.patch(c.id, { section: i.to || undefined }); changed(x, memberIds(x, g.id), 'chats'); }),
  orderChannels: write('chats', obj({ group: id, ids: list(id, 50, 1) }), (x, i) => { const { g } = lead(x, i.group, 2); i.ids.forEach((k, n) => { if (x.db.chats.get(k)?.group === g.id) x.db.chats.patch(k, { order: n }); }); changed(x, memberIds(x, g.id), 'chats'); }),
  deleteChannel: write('chats', obj({ id }), (x, i) => { const c = need(x.db.chats.get(i.id)), { g } = lead(x, need(c.group), 2); eraseChat(x, c.id); changed(x, memberIds(x, g.id), 'chats', 'groups'); }),
};
/** As pausas com prazo acabam sozinhas, e as comunidades que avisaram que iam abrir abrem à hora que disseram. */
export function groupClock(x: Ctx) {
  for (const g of x.db.groups.all()) {
    if (g.frozen?.own && g.frozen.until && g.frozen.until <= x.now) { x.db.groups.patch(g.id, { frozen: undefined }); changed(x, memberIds(x, g.id), 'groups', 'posts', 'chats'); }
    if (g.opening && g.opening <= x.now) { x.db.groups.patch(g.id, { opening: undefined, privacy: 'publico', sealed: x.now }); changed(x, memberIds(x, g.id), 'groups', 'posts', 'chats'); }
  }
}
/** Quem foi banido por uns dias pode voltar a aderir quando o prazo passa. */
export function endBans(x: Ctx) { for (const m of x.db.members.all()) if (m.state === 'banido' && m.until && m.until <= x.now) { x.db.members.del(m.id); changed(x, [m.user, ...staffIds(x, m.group)], 'groups'); } }
/** Pedidos para entrar e convites que ninguém viu num mês deixam de estar pendurados. */
export function endWaits(x: Ctx) { for (const m of x.db.members.all()) if ((m.state === 'pedido' || m.state === 'convidado') && m.at < x.now - 30 * DAY) { x.db.members.del(m.id); changed(x, [m.user, ...staffIds(x, m.group)], 'groups'); } }
/** Uma comunidade não pode ficar sem ninguém ao leme: três meses de ausência e passa para quem já ajudava a tratar dela. */
export function handOver(x: Ctx) {
  for (const g of x.db.groups.all()) {
    if (g.circle) continue; const team = x.db.members.by('group', `membro:${g.id}`).filter((m) => rank(m) >= 1), boss = team.find((m) => m.role === 'dono'), who = boss && x.db.users.get(boss.user); if (!boss || !who || who.demo || who.seen > x.now - 90 * DAY) continue;
    const next = team.filter((m) => m !== boss && (x.db.users.get(m.user)?.seen ?? 0) > x.now - 30 * DAY).sort((a, b) => rank(b) - rank(a) || a.at - b.at)[0]; if (!next) continue;
    x.db.members.patch(next.id, { role: 'dono' }); x.db.members.patch(boss.id, { role: 'admin' }); const s = as(x, 'sistema'); groupLog(as(x, next.user), g.id, 'herdou', boss.user);
    notify(s, next.user, 'grupoAceite', { href: `/grupos/${g.id}`, key: `leme:${g.id}`, name: g.name, text: 'Quem a administrava não aparece há três meses. Agora és tu quem administra.' }); notify(s, boss.user, 'grupoAceite', { href: `/grupos/${g.id}`, key: `leme:${g.id}`, name: g.name, text: 'Estiveste fora três meses, e outra pessoa da equipa passou a administrar. Continuas na equipa.' }); changed(x, [boss.user, next.user], 'groups');
  }
}
