// Uma conta acabada de criar tem menos força: é assim que se espalham burlas e publicidade. A conversa com amigos não muda.
import { friends, limit, type Ctx } from './ctx';
import { Fault } from './schema';
import { DAY, links, mentions } from './text';

export const NEW = 7 * DAY, LINKS = 5, MENTIONS = 10;
const TEXTS: Record<string, string> = { publish: 'text', editPost: 'text', comment: 'text', editComment: 'text', sendMessage: 'text', editMessage: 'text', addStory: 'text', updateProfile: 'bio' };
/** A conversa é só com um amigo: aí não se conta nada. */
const amongFriends = (x: Ctx, chat: unknown) => { const c = typeof chat === 'string' ? x.db.chats.get(chat) : undefined; return c?.kind === 'privada' && x.db.chatMembers.by('chat', c.id).every((m) => m.user === x.me || friends(x, x.me, m.user)); };
export function newcomer(x: Ctx, name: string, i: Record<string, unknown>) {
  const key = TEXTS[name], me = x.db.users.get(x.me); if (!x.env.limits || !key || !me || me.verified || me.role !== 'pessoa' || me.at <= x.now - NEW || i.draft === true) return;
  const text = i[key]; if (typeof text !== 'string' || amongFriends(x, i.chat)) return;
  const out = links(text).length, called = mentions(text).filter((h) => { const u = x.db.users.by('handle', h)[0]; return u && u.id !== x.me && !friends(x, x.me, u.id); }).length;
  const count = (what: string, max: number, n: number, why: string) => { try { limit(x, what, max, DAY, n); } catch { throw new Fault(why, 'limite'); } };
  count('novato-ligacoes', LINKS, out, `Na primeira semana de conta dá para partilhar ${LINKS} ligações por dia. Tira a ligação ou volta amanhã.`);
  count('novato-mencoes', MENTIONS, called, `Na primeira semana de conta dá para chamar ${MENTIONS} pessoas por dia que ainda não são tuas amigas. Volta amanhã.`);
}
