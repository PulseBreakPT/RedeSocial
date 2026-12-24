import { changed, person, read, write } from './ctx';
import { id, list, none, obj, opt } from './schema';
import type * as T from './types';
export const notices = {
  getNotices: read('notices', none, (x) => x.db.notices.by('user', x.me).filter(n => !['subscricao','gorjeta','compra','encomenda'].includes(n.kind) && !/^\/(carteira|mercado)(?:[/?]|$)/.test(n.href)).sort((a, b) => b.at - a.at).slice(0, 200).map((n): T.Notice => ({ id: n.id, kind: n.kind, who: n.who.filter((w) => w !== 'sistema').slice(0, 3).map((w) => person(x, w)), more: Math.max(0, n.who.length - 1), at: n.at, read: n.read, href: n.href, ...(n.text && { text: n.text }), ...(n.name && { name: n.name }) }))),
  readNotices: write('notices', obj({ ids: opt(list(id, 200)) }), (x, i) => { for (const n of x.db.notices.by('user', x.me)) if (!n.read && (!i.ids || i.ids.includes(n.id))) x.db.notices.patch(n.id, { read: true }); changed(x, [x.me], 'notices'); }, true),
  deleteNotice: write('notices', obj({ id }), (x, i) => { if (x.db.notices.get(i.id)?.user === x.me) x.db.notices.del(i.id); changed(x, [x.me], 'notices'); }, true),
};
