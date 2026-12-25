import { allows, ban, blocked, canSeeGroup, changed, friendIds, limit, memberOf, need, notify, own, person, rank, read, seesPost, write, type Ctx } from './ctx';
import { eraseChat } from './chats';
import { erasePost } from './people';
import { levelOf } from './points';
import { bool, Fault, id, int, list, none, obj, one, opt, text } from './schema';
import { DAY, fold, newId } from './text';
import type * as T from './types';

const groupRow = (x: Ctx, gid: string) => { const g = need(x.db.groups.get(gid), 'Este grupo já não existe.'), m = x.db.members.get(`${gid}:${x.me}`); if (m?.state === 'banido' || (g.privacy === 'secreto' && !canSeeGroup(x, g) && m?.state !== 'convidado')) throw new Fault('Este grupo não está disponível.', 'nada'); return g; };
const lead = (x: Ctx, gid: string, min: number) => { const g = groupRow(x, gid), m = memberOf(x, gid); if (rank(m) < min) ban(min >= 2 ? 'Só quem administra o grupo pode fazer isto.' : 'Só quem modera o grupo pode fazer isto.'); return { g, m: m! }; };
export const memberIds = (x: Ctx, gid: string) => x.db.members.by('group', `membro:${gid}`).map((m) => m.user);
const staffIds = (x: Ctx, gid: string) => x.db.members.by('group', `membro:${gid}`).filter((m) => rank(m) >= 1).map((m) => m.user);

/** A última publicação que esta pessoa lá pode ler, numa linha. */
function latest(x: Ctx, gid: string) { const p = x.db.posts.by('group', gid).filter((k) => k.status === 'publicado' && !k.chain && k.at <= x.now && !x.db.hides.has(`${x.me}:${k.id}`) && seesPost(x, k)).reduce<T.PostRow | undefined>((a, b) => (a && a.at >= b.at ? a : b), undefined); return p && { latest: { id: p.id, who: person(x, p.author), text: (p.text || p.words?.lines[0] || p.poll?.options.map((o) => o.label).join(' · ') || '').slice(0, 200), at: p.at } }; }
export function groupView(x: Ctx, g: T.GroupRow): T.Group {
  const m = x.db.members.get(`${g.id}:${x.me}`), inside = m?.state === 'membro', mod = inside && rank(m) >= 1;
  return {
    id: g.id, name: g.name, about: g.about, ...(inside && latest(x, g.id)), rules: g.rules, topic: g.topic, tone: g.tone, privacy: g.privacy, members: g.crowd + x.db.members.count('group', `membro:${g.id}`), joined: inside, state: m?.state ?? 'fora', askJoin: g.askJoin, askPost: g.askPost, roles: g.roles, canSee: canSeeGroup(x, g), ...(inside && { since: m.at, fresh: x.db.posts.by('group', g.id).filter((p) => p.status === 'publicado' && !p.chain && p.author !== x.me && p.at > (m.seen ?? m.at) && seesPost(x, p)).length }), ...(g.welcome && (inside || m?.state === 'convidado') && { welcome: g.welcome }), ...(g.floor !== undefined && { floor: g.floor }), ...(g.photo && { photo: g.photo }), ...(g.cover && { cover: g.cover }),
    ...(inside && { role: m.role, level: levelOf(m.points), points: m.points, ...(m.badge && { badge: m.badge }) }), friends: friendIds(x, x.me).filter((f) => memberOf(x, g.id, f)).slice(0, 5).map((f) => person(x, f)), pending: mod ? x.db.members.count('group', `pedido:${g.id}`) + x.db.posts.by('group', g.id).filter((p) => p.status === 'pendente' && (!p.chain || x.db.posts.get(p.chain.id)?.status === 'publicado')).length : 0,
  };
}
function enter(x: Ctx, g: T.GroupRow, who: string, role: T.GroupRole = 'membro') { const old = x.db.members.get(`${g.id}:${who}`); x.db.members.put({ id: `${g.id}:${who}`, group: g.id, user: who, state: 'membro', role, points: old?.points ?? 0, at: x.now }); }

const GROUP = { name: text(60, 3), about: text(500), topic: text(30), privacy: one('publico', 'privado', 'secreto'), rules: list(text(200, 1), 12), askJoin: bool, askPost: bool, tone: int(0, 5), floor: opt(int(0, 5)), photo: opt(text(200)), cover: opt(text(200)), welcome: opt(text(300)) };

export const groups = {
  getGroups: read('groups', none, (x) => x.db.groups.all().filter((g) => { const m = x.db.members.get(`${g.id}:${x.me}`); return m?.state !== 'banido' && (g.privacy !== 'secreto' || !!m); }).map((g) => groupView(x, g)).sort((a, b) => Number(b.joined) - Number(a.joined) || b.friends.length - a.friends.length || b.members - a.members).slice(0, 300)),
  getGroup: read('groups', obj({ id }), (x, i) => groupView(x, groupRow(x, i.id))),
  createGroup: write('groups', obj(GROUP), (x, i) => { limit(x, 'grupo', 5, DAY); own(x, [i.photo, i.cover].filter((m): m is string => !!m)); const g = x.db.groups.put({ id: newId('g'), ...i, at: x.now, roles: [], crowd: 0 } as T.GroupRow); enter(x, g, x.me, 'dono'); x.db.chats.put({ id: newId('ch'), kind: 'canal', name: 'geral', tone: g.tone, group: g.id, owner: x.me, admins: [], at: x.now, last: x.now, pinned: [], vanish: 0 }); changed(x, [x.me], 'groups', 'chats'); return { id: g.id }; }),
  updateGroup: write('groups', obj({ id, ...Object.fromEntries(Object.entries(GROUP).map(([k, v]) => [k, opt(v as never)])) as { [K in keyof typeof GROUP]: ReturnType<typeof opt<ReturnType<(typeof GROUP)[K]>>> }, roles: opt(list(obj({ id: opt(id), name: text(24, 1), tone: int(0, 5), open: opt(bool) }), 12)) }), (x, i) => {
    const { g } = lead(x, i.id, 2), { id: _i, roles, ...rest } = i; own(x, [i.photo, i.cover].filter((m): m is string => !!m && m !== g.photo && m !== g.cover)); const change: Partial<T.GroupRow> = { ...rest } as Partial<T.GroupRow>; for (const k of ['photo', 'cover'] as const) if (change[k] === '') change[k] = undefined;
    x.db.groups.patch(g.id, { ...change, ...(roles && { roles: roles.map((r) => ({ id: r.id ?? newId('r'), name: r.name, tone: r.tone, ...(r.open && { open: true }) })) }) }); changed(x, memberIds(x, g.id), 'groups', 'posts');
  }),
  deleteGroup: write('groups', obj({ id }), (x, i) => { const { g } = lead(x, i.id, 3), all = memberIds(x, g.id); x.db.posts.by('group', g.id).forEach((p) => erasePost(x, p.id)); x.db.chats.by('group', g.id).forEach((c) => eraseChat(x, c.id)); for (const s of ['membro', 'pedido', 'convidado', 'banido']) x.db.members.by('group', `${s}:${g.id}`).forEach((m) => x.db.members.del(m.id)); x.db.events.by('group', g.id).forEach((e) => x.db.events.patch(e.id, { cancelled: true })); x.db.groups.del(g.id); changed(x, all, 'groups', 'posts', 'chats', 'events'); }),
  /** Abri a comunidade: o que cá está deixa de ser novidade. */
  seeGroup: write('groups', obj({ id }), (x, i) => { const m = memberOf(x, i.id); if (m) x.db.members.patch(m.id, { seen: x.now }); }, true),
  /** Uma etiqueta que cada um pode pôr a si próprio. Vazia, tira a que lá está. */
  pickBadge: write('groups', obj({ id, badge: opt(text(30)) }), (x, i) => { const g = groupRow(x, i.id), m = memberOf(x, g.id); if (!m) return ban('Só para membros.'); const now = g.roles.find((r) => r.id === m.badge), next = g.roles.find((r) => r.id === i.badge); if ((i.badge && !next?.open) || (now && !now.open)) ban('Essa etiqueta é dada por quem administra.'); x.db.members.patch(m.id, { badge: next?.id }); changed(x, memberIds(x, g.id), 'groups'); }),
  joinGroup: write('groups', obj({ id }), (x, i) => {
    const g = groupRow(x, i.id), m = x.db.members.get(`${g.id}:${x.me}`); if (m?.state === 'membro') return { state: 'membro' as const };
    if (m?.state !== 'convidado' && (g.askJoin || g.privacy !== 'publico')) { x.db.members.put({ id: `${g.id}:${x.me}`, group: g.id, user: x.me, state: 'pedido', role: 'membro', points: 0, at: x.now }); for (const s of staffIds(x, g.id)) notify(x, s, 'grupoPedido', { href: `/grupos/${g.id}/gestao`, key: g.id, name: g.name }); changed(x, [x.me, ...staffIds(x, g.id)], 'groups'); return { state: 'pedido' as const }; }
    enter(x, g, x.me); changed(x, [x.me], 'groups', 'posts', 'chats'); return { state: 'membro' as const };
  }),
  leaveGroup: write('groups', obj({ id }), (x, i) => {
    const m = x.db.members.get(`${i.id}:${x.me}`); if (!m || m.state === 'banido') return; if (m.role === 'dono') { const next = x.db.members.by('group', `membro:${i.id}`).filter((k) => k.user !== x.me).sort((a, b) => rank(b) - rank(a) || a.at - b.at)[0]; if (next) { x.db.members.patch(next.id, { role: 'dono' }); notify(x, next.user, 'grupoAceite', { href: `/grupos/${i.id}`, name: 'agora és tu quem administra o grupo' }); } else { groups.deleteGroup.run(x, i); return; } }
    x.db.members.del(m.id); changed(x, [x.me, ...staffIds(x, i.id)], 'groups', 'posts', 'chats');
  }),
  inviteToGroup: write('groups', obj({ id, who: list(id, 50, 1) }), (x, i) => { const g = groupRow(x, i.id); if (!memberOf(x, g.id)) ban('Só membros convidam.'); limit(x, 'convite', 60, 36e5); for (const w of i.who) { const u = x.db.users.get(w), m = x.db.members.get(`${g.id}:${w}`); if (!u || (m && m.state !== 'pedido') || blocked(x, x.me, w) || !allows(x, w, u.settings.convites)) continue; if (m?.state === 'pedido' && rank(memberOf(x, g.id)) >= 1) enter(x, g, w); else x.db.members.put({ id: `${g.id}:${w}`, group: g.id, user: w, state: 'convidado', role: 'membro', points: 0, at: x.now, by: x.me }); notify(x, w, 'grupoConvite', { href: `/grupos/${g.id}`, key: g.id, name: g.name }); changed(x, [w], 'groups'); } }),
  getMembers: read('groups', obj({ id }), (x, i) => { const g = groupRow(x, i.id); if (!canSeeGroup(x, g)) ban('Só membros veem quem faz parte.'); const mod = rank(memberOf(x, g.id)) >= 1; return ['membro', ...(mod ? ['pedido', 'convidado', 'banido'] : [])].flatMap((s) => x.db.members.by('group', `${s}:${g.id}`)).filter((m) => mod || !blocked(x, x.me, m.user)).sort((a, b) => rank(b) - rank(a) || b.points - a.points).slice(0, 1000).map((m): T.GroupMember => ({ person: person(x, m.user), role: m.role, level: levelOf(m.points), points: m.points, state: m.state, at: m.at, ...(m.badge && { badge: m.badge }) })); }),
  setMember: write('groups', obj({ id, who: id, do: one('aceitar', 'recusar', 'remover', 'banir', 'perdoar', 'membro', 'moderador', 'admin', 'dono', 'cargo'), badge: opt(text(30)) }), (x, i) => {
    const { g, m: mine } = lead(x, i.id, 1), m = need(x.db.members.get(`${g.id}:${i.who}`), 'Esta pessoa não está no grupo.'), role = ['membro', 'moderador', 'admin', 'dono'].includes(i.do); if (m.state === 'membro' && rank(m) >= rank(mine)) ban('Não podes mudar quem tem o mesmo cargo que tu ou acima.'); if (role && rank(mine) < (i.do === 'admin' || i.do === 'dono' ? 3 : 2)) ban('O teu cargo não chega para isto.');
    if (i.do === 'aceitar') { enter(x, g, i.who); notify(x, i.who, 'grupoAceite', { href: `/grupos/${g.id}`, name: g.name }); } else if (i.do === 'banir') x.db.members.patch(m.id, { state: 'banido', role: 'membro' }); else if (i.do === 'cargo') x.db.members.patch(m.id, { badge: g.roles.some((r) => r.id === i.badge) ? i.badge : undefined }); else if (role) { x.db.members.patch(m.id, { role: i.do as T.GroupRole }); if (i.do === 'dono') x.db.members.patch(mine.id, { role: 'admin' }); } else x.db.members.del(m.id);
    changed(x, [x.me, i.who, ...staffIds(x, g.id)], 'groups', 'posts', 'chats');
  }),
  saveChannel: write('chats', obj({ group: id, id: opt(id), name: text(30, 1), kind: one('canal', 'voz', 'difusao'), about: opt(text(120)) }), (x, i) => { const { g } = lead(x, i.group, 2), old = i.id ? need(x.db.chats.get(i.id)) : undefined; if (old && old.group !== g.id) ban('Esse canal é de outro grupo.'); if (!old && x.db.chats.by('group', g.id).length >= 50) throw new Fault('Um grupo tem até 50 canais.', 'limite'); const name = fold(i.name).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, ''); const c = x.db.chats.put({ ...(old ?? { id: newId('ch'), tone: g.tone, group: g.id, owner: x.me, admins: [], at: x.now, last: x.now, pinned: [], vanish: 0 }), name: name || 'canal', kind: i.kind, ...(i.about && { about: i.about }) }); changed(x, memberIds(x, g.id), 'chats', 'groups'); return { id: c.id }; }),
  orderChannels: write('chats', obj({ group: id, ids: list(id, 50, 1) }), (x, i) => { const { g } = lead(x, i.group, 2); i.ids.forEach((k, n) => { if (x.db.chats.get(k)?.group === g.id) x.db.chats.patch(k, { order: n }); }); changed(x, memberIds(x, g.id), 'chats'); }),
  deleteChannel: write('chats', obj({ id }), (x, i) => { const c = need(x.db.chats.get(i.id)), { g } = lead(x, need(c.group), 2); eraseChat(x, c.id); changed(x, memberIds(x, g.id), 'chats', 'groups'); }),

  // ---------- eventos ----------
};
