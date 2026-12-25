import { blocked, changed, person, read, write } from './ctx';
import { bool, id, list, none, obj, opt } from './schema';
import type * as T from './types';
export const notices = {
  getNotices: read('notices', none, (x) => x.db.notices.by('user', x.me).filter(n => !['subscricao','gorjeta','compra','encomenda'].includes(n.kind) && !/^\/(carteira|mercado)(?:[/?]|$)/.test(n.href))
    // Quem entretanto ficou bloqueado sai dos avisos antigos; um aviso só dessa pessoa desaparece.
    .map((n) => ({ ...n, by: n.who.filter((w) => w !== 'sistema' && !blocked(x, x.me, w)) })).filter((n) => n.by.length || !n.who.some((w) => w !== 'sistema'))
    .sort((a, b) => b.at - a.at).slice(0, 200).map((n): T.Notice => ({ id: n.id, kind: n.kind, who: n.by.slice(0, 3).map((w) => person(x, w)), more: Math.max(0, n.by.length - 1), at: n.at, read: n.read, href: n.href, ...(n.text && { text: n.text }), ...(n.name && { name: n.name }) }))),
  readNotices: write('notices', obj({ ids: opt(list(id, 200)), /** Voltar a pôr por ver. */ un: opt(bool) }), (x, i) => { for (const n of x.db.notices.by('user', x.me)) if (n.read === !!i.un && (!i.ids || i.ids.includes(n.id))) x.db.notices.patch(n.id, { read: !i.un }); changed(x, [x.me], 'notices'); }, true),
  deleteNotice: write('notices', obj({ id }), (x, i) => { if (x.db.notices.get(i.id)?.user === x.me) x.db.notices.del(i.id); changed(x, [x.me], 'notices'); }, true),
};
