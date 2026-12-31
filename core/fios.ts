// Fios dentro das conversas de grupo: as respostas a uma mensagem juntam-se num fio, para um assunto não atropelar os outros.
import { ban, blocked, face, read, type Ctx } from './ctx';
import { chatIds, enter, list0, messageView, seat } from './chats';
import { Fault, id, obj } from './schema';
import type * as T from './types';

export interface Fio { /** Na mensagem que abriu o fio: quantas respostas tem e de quem são as últimas. */ fio?: { n: number; last: number; who: T.Face[] }; /** Numa resposta: a mensagem que abriu o fio. */ em?: string }
/** A partir de quantas respostas deixa de ser uma resposta solta e passa a ser um assunto. */
export const THREAD = 3;
/** A raiz de cada resposta. Se a primeira mensagem já não se vê, conta a mais antiga que ainda lá está. */
function roots(list: T.MessageRow[]) {
  const by = new Map(list.map((m) => [m.id, m])), root = new Map<string, string>();
  for (const m of list) { const up = m.reply && !m.deleted ? by.get(m.reply) : undefined; if (up && up.kind !== 'sistema') root.set(m.id, root.get(up.id) ?? up.id); }
  const kids = new Map<string, T.MessageRow[]>(); for (const m of list) { const r = root.get(m.id); if (r) kids.set(r, [...kids.get(r) ?? [], m]); }
  return { root, kids };
}
/** O que cada mensagem precisa de saber sobre fios. Só em conversas de grupo, e nunca nas secretas. */
export function threads(x: Ctx, c: T.ChatRow, list: T.MessageRow[]): (m: T.MessageRow) => Fio {
  if (c.kind === 'privada' || c.secret) return () => ({}); const { root, kids } = roots(list);
  return (m) => { const own = kids.get(m.id), r = root.get(m.id); return own && own.length >= THREAD ? { fio: { n: own.length, last: own.at(-1)!.at, who: [...new Set(own.map((k) => k.from))].slice(-3).flatMap((u) => { const p = x.db.users.get(u); return p && !blocked(x, x.me, u) ? [face(x, p)] : []; }) } } : r && kids.get(r)!.length >= THREAD ? { em: r } : {}; };
}
export const fios = {
  /** Um fio inteiro: a mensagem que o abriu e tudo o que lhe responderam. */
  getTalkThread: read('chats', obj({ chat: id, id }), (x, i) => {
    const { c, m } = enter(x, i.chat); if (c.kind === 'privada' || c.secret) ban('Os fios são só para conversas de grupo.');
    const all = list0(x, c, m).filter((k) => !k.due), { root, kids } = roots(all), top = root.get(i.id) ?? i.id, first = all.find((k) => k.id === top); if (!first) throw new Fault('Esta mensagem já não está cá.', 'nada');
    const seats = c.group ? chatIds(x, c).map((u) => seat(x, c, u)!) : x.db.chatMembers.by('chat', c.id);
    return { root: messageView(x, c, first, seats), items: (kids.get(top) ?? []).slice(-300).map((k) => messageView(x, c, k, seats)) };
  }),
};
