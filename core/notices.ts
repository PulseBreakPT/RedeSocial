import { blocked, changed, friends, has, person, read, write, type Ctx } from './ctx';
import { endOf } from './events';
import { bool, id, list, none, obj, opt } from './schema';
import type * as T from './types';
/** Se um aviso ainda espera por mim. Nada, quando deixou de fazer sentido: o pedido foi retirado, o encontro passou, outra pessoa já tratou do assunto. */
function waits(x: Ctx, n: T.NoticeRow, from?: string): boolean | null {
  if (n.kind === 'amizade' && from) return has(x, 'pedido', from, x.me) ? true : friends(x, x.me, from) ? false : null;
  if (n.kind === 'evento') { const e = x.db.events.get(n.key), mine = x.db.rsvps.get(`${n.key}:${x.me}`)?.state; return !e || (mine === 'convidado' && (e.cancelled || endOf(e) < x.now)) ? null : mine === 'convidado'; }
  if (n.kind === 'grupoConvite') { const m = x.db.members.get(`${n.key}:${x.me}`); return !m || !x.db.groups.has(n.key) ? null : m.state === 'convidado'; }
  if (n.kind === 'grupoPedido') return x.db.members.count('group', `pedido:${n.key}`) > 0 ? true : null;
  if (n.kind === 'grupoPendente') return x.db.posts.by('group', n.key).some((p) => p.status === 'pendente') ? true : null;
  if (n.kind === 'coautor') { const p = x.db.posts.get(n.href.replace('/p/', '')); return p ? p.coAsked.includes(x.me) : null; }
  return false;
}
export const notices = {
  getNotices: read('notices', none, (x) => x.db.notices.by('user', x.me).filter(n => !['subscricao','gorjeta','compra','encomenda'].includes(n.kind) && !/^\/(carteira|mercado)(?:[/?]|$)/.test(n.href))
    // Quem entretanto ficou bloqueado sai dos avisos antigos; um aviso só dessa pessoa desaparece.
    .map((n) => ({ ...n, by: n.who.filter((w) => w !== 'sistema' && !blocked(x, x.me, w)) })).filter((n) => n.by.length || !n.who.some((w) => w !== 'sistema'))
    // O que já se resolveu noutro sítio sai da lista.
    .flatMap((n) => { const open = waits(x, n, n.by[0]); return open === null ? [] : [{ ...n, open }]; })
    .sort((a, b) => b.at - a.at).slice(0, 200).map((n): T.Notice => ({ id: n.id, kind: n.kind, who: n.by.slice(0, 3).map((w) => person(x, w)), more: Math.max(0, n.by.length - 1), at: n.at, read: n.read, href: n.href, ...(n.open && { open: true }), ...(n.text && { text: n.text }), ...(n.name && { name: n.name }) }))),
  readNotices: write('notices', obj({ ids: opt(list(id, 200)), /** Voltar a pôr por ver. */ un: opt(bool) }), (x, i) => { for (const n of x.db.notices.by('user', x.me)) if (n.read === !!i.un && (!i.ids || i.ids.includes(n.id))) x.db.notices.patch(n.id, { read: !i.un }); changed(x, [x.me], 'notices'); }, true),
  deleteNotice: write('notices', obj({ id }), (x, i) => { if (x.db.notices.get(i.id)?.user === x.me) x.db.notices.del(i.id); changed(x, [x.me], 'notices'); }, true),
};
