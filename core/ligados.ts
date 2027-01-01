// Grupos de conversa ligados a uma comunidade: quem é da comunidade descobre-os e entra, sem andar atrás de convites.
import { admit, chatIds, enter, eventBound, isAdmin, seat, system } from './chats';
import { ban, changed, limit, memberOf, need, notify, person, rank, read, write, type Ctx } from './ctx';
import { lead, memberIds } from './groups';
import { bool, Fault, id, obj, opt } from './schema';
import { HOUR } from './text';
import type * as T from './types';

const MOST = 50;
const team = (x: Ctx, gid: string) => x.db.members.by('group', `membro:${gid}`).filter((m) => rank(m) >= 1).map((m) => m.user);
/** Uma conversa de grupo normal: nem canal, nem secreta, nem de um encontro, e ainda dentro do prazo. */
const linkable = (x: Ctx, c: T.ChatRow) => c.kind === 'conversa' && !c.group && !c.secret && (c.expires ?? Infinity) > x.now && !eventBound(x, c);
const linked = (x: Ctx, gid: string) => x.db.chats.by('club', gid).filter((c) => linkable(x, c));
/** O nome de uma comunidade secreta não se diz a quem está no grupo e não é de lá. */
const called = (g: T.GroupRow) => (g.privacy === 'secreto' ? 'a uma comunidade' : `à comunidade ${g.name}`);
const tell = (x: Ctx, c: T.ChatRow, gid: string) => { changed(x, [...new Set([...chatIds(x, c), ...memberIds(x, gid)])], 'chats'); };
function drop(x: Ctx, c: T.ChatRow, says: string) {
  const gid = c.club!.group, was = c.club!.state; x.db.chats.patch(c.id, { club: undefined }); if (was === 'ligado') system(x, c, says); tell(x, c, gid);
}

export interface ClubChat { id: string; name: string; about?: string; photo?: string; tone: number; members: number; /** Amigos que já lá estão. */ friends: T.Person[]; state: 'pedido' | 'ligado'; mine: 'dentro' | 'pedido' | 'fora'; /** Quem entra espera que o aceitem. */ ask: boolean; /** Quem pediu para o ligar. */ by?: T.Person }
export const ligados = {
  /** Os grupos da comunidade. Os que ainda esperam resposta só os vê a equipa. */
  getClubChats: read('chats', obj({ group: id }), (x, i): ClubChat[] => {
    const m = memberOf(x, i.group); if (!m) return [];
    return linked(x, i.group).filter((c) => c.club!.state === 'ligado' || rank(m) >= 1).map((c): ClubChat => {
      const who = chatIds(x, c), mine = seat(x, c)?.state === 'ativa' ? 'dentro' : c.asks?.includes(x.me) ? 'pedido' : 'fora';
      return { id: c.id, name: c.name ?? 'Grupo', tone: c.tone, members: who.length, state: c.club!.state, mine, ask: !!c.ask, ...(c.about && { about: c.about }), ...(c.photo && { photo: c.photo }), friends: who.filter((u) => u !== x.me).map((u) => person(x, u)).filter((p) => p.friendship === 'amigo').slice(0, 4), ...(c.club!.state === 'pedido' && x.db.users.has(c.club!.by) && { by: person(x, c.club!.by) }) };
    }).sort((a, b) => Number(b.state === 'pedido') - Number(a.state === 'pedido') || Number(b.mine === 'dentro') - Number(a.mine === 'dentro') || b.members - a.members);
  }),
  /** Quem administra o grupo liga-o ou desliga-o. Se também cuida da comunidade fica logo ligado; se não, a equipa decide. */
  linkChat: write('chats', obj({ id, group: opt(id) }), (x, i) => {
    const { c, m } = enter(x, i.id); if (!isAdmin(x, c) || m.state !== 'ativa') ban('Só quem administra o grupo o liga a uma comunidade.');
    if (!i.group) { if (c.club) drop(x, c, 'desligou este grupo da comunidade'); return { state: 'nada' as const }; }
    if (!linkable(x, c)) ban('Esta conversa não se pode ligar a uma comunidade.');
    const g = need(x.db.groups.get(i.group), 'Esta comunidade já não existe.'), mine = memberOf(x, g.id); if (!mine) return ban('Só dá para ligar a comunidades de que fazes parte.'); if (g.circle || g.frozen) ban('Esta comunidade não está a receber grupos.');
    if (c.club?.group === g.id) return { state: c.club.state }; if (c.club) throw new Fault('Este grupo já está ligado a outra comunidade. Desliga-o dessa primeiro.', 'conflito');
    if (linked(x, g.id).length >= MOST) throw new Fault(`Uma comunidade leva até ${MOST} grupos ligados.`, 'limite'); limit(x, 'ligar-grupo', 10, HOUR);
    const state = rank(mine) >= 1 ? 'ligado' as const : 'pedido' as const; x.db.chats.patch(c.id, { club: { group: g.id, state, by: x.me, at: x.now } });
    if (state === 'ligado') system(x, c, `ligou este grupo ${called(g)}. Quem é de lá pode encontrá-lo e entrar`); else for (const u of team(x, g.id)) notify(x, u, 'grupoPedido', { href: `/grupos/${g.id}?ver=canais`, key: `ligar:${c.id}`, name: g.name, text: `Quer ligar o grupo ${c.name ?? ''} à comunidade.` });
    tell(x, c, g.id); return { state };
  }),
  /** A equipa aceita, recusa ou tira um grupo. As pessoas que lá estão continuam lá. */
  answerClub: write('chats', obj({ group: id, chat: id, on: bool }), (x, i) => {
    const { g } = lead(x, i.group, 1), c = need(x.db.chats.get(i.chat), 'Este grupo já não existe.'); if (c.club?.group !== g.id) ban('Este grupo já não está ligado à comunidade.');
    if (!i.on) { const was = c.club!; drop(x, c, 'desligou este grupo da comunidade'); if (was.state === 'pedido' && was.by !== x.me) notify(x, was.by, 'grupoMudou', { href: `/grupos/${g.id}`, key: `ligar:${c.id}`, name: g.name, text: `A equipa não ligou o grupo ${c.name ?? ''}.` }); return; }
    if (c.club!.state === 'ligado') return; const still = x.db.chatMembers.get(`${c.id}:${c.club!.by}`); if (!linkable(x, c) || still?.state !== 'ativa' || !memberOf(x, g.id, c.club!.by)) { x.db.chats.patch(c.id, { club: undefined }); tell(x, c, g.id); return ban('Quem pediu já não está no grupo ou na comunidade. O pedido ficou sem efeito.'); }
    x.db.chats.patch(c.id, { club: { ...c.club!, state: 'ligado' } }); system(x, c, `ligou este grupo ${called(g)}. Quem é de lá pode encontrá-lo e entrar`); if (c.club!.by !== x.me) notify(x, c.club!.by, 'grupoMudou', { href: `/grupos/${g.id}?ver=canais`, key: `ligar:${c.id}`, name: g.name, text: `O grupo ${c.name ?? ''} já está ligado à comunidade.` }); tell(x, c, g.id);
  }),
  /** Entrar num grupo da comunidade, com as mesmas regras de quem chega por uma ligação de convite. */
  enterClub: write('chats', obj({ chat: id }), (x, i) => {
    const c = need(x.db.chats.get(i.chat), 'Este grupo já não existe.'), gid = c.club?.state === 'ligado' ? c.club.group : undefined; if (!gid || !memberOf(x, gid) || !linkable(x, c)) return ban('Este grupo já não está ligado à comunidade.');
    if (seat(x, c)?.state === 'ativa') return { id: c.id }; limit(x, 'entrar-grupo', 30, HOUR);
    return admit(x, c, 'entrou pela comunidade');
  }),
};
