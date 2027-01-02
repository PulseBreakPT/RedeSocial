import { as, quiet, NOTICE_GROUP, ban, blocked, canRequestFriend, changed, need, friends, has, person, read, seesPost, validGroupInvite, write, type Ctx } from './ctx';
import { endOf, seesEvent, validEventInvite } from './events';
import { canEnter } from './rooms';
import { seesLive } from './marcas';
import { callPlanEligible, validChatLinkApplicant } from './chats';
import { bool, Fault, id, int, list, none, obj, opt } from './schema';
import type * as T from './types';
/** Se um aviso ainda espera por mim. Nada, quando deixou de fazer sentido: o pedido foi retirado, o encontro passou, outra pessoa já tratou do assunto. */
function waits(x: Ctx, n: T.NoticeRow, from?: string): boolean | null {
  const target=n.key.startsWith(n.kind+':')?n.key.slice(n.kind.length+1):n.key;
  if(n.kind==='guardado'&&n.href==='/diretos'){const l=x.db.lives.get(target);if(!l||!seesLive(x,l))return null;}
  if(n.kind==='chamadaMarcada'){
    const cancellation=target.startsWith('x'),m=x.db.messages.get(cancellation?target.slice(1):target),c=m&&x.db.chats.get(m.chat);
    if(!m?.plan||!c||!callPlanEligible(x,c,m)||(!cancellation&&m.plan.cancelled))return null;
  }
  if(n.kind==='direto'){
    const room=x.db.rooms.get(target);
    if(!room || room.ended || !canEnter(x,room))return null;
  }
  if(['vespera','lembrete','vaga'].includes(n.kind)){
    const e=x.db.events.get(target);
    if(e && (e.cancelled || endOf(e)<x.now))return null;
  }
  if (n.kind === 'amizade' && from) return has(x, 'pedido', from, x.me) && canRequestFriend(x,from,x.me) ? true : friends(x, x.me, from) ? false : null;
  if (n.kind === 'evento') { const e = x.db.events.get(target), mine = x.db.rsvps.get(`${target}:${x.me}`)?.state; return !e || !mine || !seesEvent(x,e) ? null : mine==='convidado' ? (validEventInvite(x,e)?true:null) : false; }
  if (n.kind === 'grupoConvite') { const m = x.db.members.get(`${target}:${x.me}`); return !m || !x.db.groups.has(target) ? null : m.state==='convidado'?(validGroupInvite(x,x.db.groups.get(target))?true:null):m.state==='membro'?false:null; }
  if (n.kind === 'grupoPedido' && x.db.chats.has(target)) return x.db.chats.get(target)!.asks?.some(u=>validChatLinkApplicant(x,x.db.chats.get(target)!,u)) ? true : null;
  if (n.kind === 'grupoPedido') return x.db.members.count('group', `pedido:${target}`) > 0 ? true : null;
  if (n.kind === 'grupoPendente') return x.db.posts.by('group', target).some((p) => p.status === 'pendente') ? true : null;
  if (n.kind === 'coautor') { const p = x.db.posts.get(n.href.replace('/p/', '').split('?')[0]!); return p ? p.coAsked.includes(x.me) : null; }
  return false;
}
/** A cara de quem reagiu por último e a fotografia da publicação: vê-se do que se trata sem abrir. */
function look(x: Ctx, n: T.NoticeRow, from?: string): Pick<T.Notice, 'face' | 'pic'> {
  const at = n.key.slice(n.kind.length + 1), face = n.kind === 'historia' ? x.db.storyViews.get(`${at}:${from}`)?.reaction : n.kind === 'gosto' || n.kind === 'gostoComentario' ? x.db.reactions.get(`${at}:${from}`)?.kind : undefined;
  const p = n.href.startsWith('/p/') ? x.db.posts.get(n.href.slice(3).split('?')[0]!) : undefined, pic = p && seesPost(x, p) ? p.media.find((m) => m.kind === 'foto')?.id : undefined;
  return { ...(face && { face }), ...(pic && { pic }) };
}
/** Um aviso traz um pedaço do texto: só se mostra enquanto a publicação se puder ver agora, e não quando o aviso nasceu.
 * Não se apaga, para voltar se o autor a abrir outra vez. As decisões da moderação chegam sempre a quem dizem respeito. */
function stillSees(x: Ctx, n: T.NoticeRow) {
  if (n.kind === 'moderacao' || n.kind === 'recurso') return true;
  const id = /^\/p\/([^/?#]+)/.exec(n.href)?.[1]; if (!id) return true;
  const p = x.db.posts.get(id); return !!p && seesPost(x, p);
}
export const notices = {
  getNotices: read('notices', none, (x) => x.db.notices.by('user', x.me).filter(n => !((n.until ?? 0) > x.now) && stillSees(x, n))
    // Quem entretanto ficou bloqueado sai dos avisos antigos; um aviso só dessa pessoa desaparece.
    .map((n) => ({ ...n, by: n.who.filter((w) => w !== 'sistema' && !blocked(x, x.me, w)) })).filter((n) => n.by.length || !n.who.some((w) => w !== 'sistema'))
    // O que já se resolveu noutro sítio sai da lista.
    .flatMap((n) => { const open = waits(x, n, n.by[0]); return open === null ? [] : [{ ...n, open }]; })
    .sort((a, b) => b.at - a.at).slice(0, 200).map((n): T.Notice => ({ id: n.id, kind: n.kind, who: n.by.slice(0, 3).map((w) => person(x, w)), more: Math.max(0, n.by.length - 1), at: n.at, read: n.read, href: n.href, ...look(x, n, n.by[0]), ...(n.open && { open: true }), ...(n.text && { text: n.text }), ...(n.name && { name: n.name }) }))),
  readNotices: write('notices', obj({ ids: opt(list(id, 200)), /** Voltar a pôr por ver. */ un: opt(bool), /** Foi aberto mesmo, com um toque. */ open: opt(bool) }), (x, i) => { for (const n of x.db.notices.by('user', x.me)) if ((n.until??0)<=x.now && n.read === !!i.un && (!i.ids || i.ids.includes(n.id))) x.db.notices.patch(n.id, { read: !i.un, ...(i.open && { opened: true }) }); else if (i.open && i.ids?.includes(n.id)) x.db.notices.patch(n.id, { opened: true }); changed(x, [x.me], 'notices'); }, true),
  deleteNotices: write('notices', obj({ ids: list(id, 200, 1) }), (x, i) => { for (const k of i.ids) if (x.db.notices.get(k)?.user === x.me) x.db.notices.del(k); changed(x, [x.me], 'notices'); }, true),
  /** Um tipo de aviso que recebo muito e nunca abro. Propõe-se calá-lo; quem decide é a pessoa. */
  getNoisy: read('notices', none, (x): { group: T.NoticeGroup; n: number } | null => {
    const all = x.db.notices.by('user', x.me).filter((n) => n.at > x.now - 30 * 864e5), first = Math.min(...all.filter((n) => n.opened).map((n) => n.at)), on = x.db.users.get(x.me)?.settings.avisos; if (!Number.isFinite(first) || !on) return null;
    const sum = new Map<T.NoticeGroup, { n: number; used: boolean }>(); for (const n of all) { const g = NOTICE_GROUP[n.kind]; if (n.at < first || g === 'sistema' || g === 'mensagens' || !on[g]) continue; const s = sum.get(g) ?? { n: 0, used: false }; s.n++; s.used ||= !!n.opened; sum.set(g, s); }
    const [top] = [...sum].filter(([, s]) => !s.used && s.n >= 15).sort((a, b) => b[1].n - a[1].n); return top ? { group: top[0], n: top[1].n } : null;
  }),
  /** Sai da lista e volta a aparecer, por ver, à hora escolhida. */
  snoozeNotice: write('notices', obj({ id, until: int(0, 9e15) }), (x, i) => { const n = need(x.db.notices.get(i.id)); if (n.user !== x.me) ban('Este aviso não é teu.'); if (i.until <= x.now || i.until > x.now + 30 * 864e5) throw new Fault('Escolhe uma hora nos próximos 30 dias.'); x.db.notices.patch(n.id, { until: i.until, at: i.until, read: false }); changed(x, [x.me], 'notices'); }, true),
  deleteNotice: write('notices', obj({ id }), (x, i) => { if (x.db.notices.get(i.id)?.user === x.me) x.db.notices.del(i.id); changed(x, [x.me], 'notices'); }, true),
};
/** Avisos adiados cuja hora chegou. */
export function wakeNotices(x: Ctx) {
  const batches=new Map<string,number>();
  for (const n of x.db.notices.by('later','sim')) if(n.until!<=x.now){
    const {until:_u,digest,...row}=n;
    x.db.notices.put(row);
    if(digest && !n.read && stillSees(as(x,n.user),n)) batches.set(n.user,(batches.get(n.user)??0)+1);
    else changed(x,[n.user],'notices');
  }
  for(const [id,count] of batches){
    changed(x,[id],'notices');
    const u=x.db.users.get(id);
    if(u && !quiet(x,u.settings) && !u.settings.soProximos) x.env.push(id,{title:'Resumo do Lusorae',text:count===1?'1 aviso por ver':count+' avisos por ver',group:'interacoes',tag:'resumo',href:'/avisos'});
  }
}
