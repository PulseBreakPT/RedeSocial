import { termsPending } from './termsGate';
import { HELD_TERMS_DUE } from './terms';
import { hushed, communityWords, active, age, allows, as, ban, blocked, canInvitePerson, canSeeGroup, changed, edgeId, face, friends, groupAssociationVisible, has, limit, link, memberOf, minor, need, noteOf, notify, own, part, person, rank, read, seesPost, sealedFor, frozenFor, seesStory, user, write, type Ctx, quiet } from './ctx';
import { eligibleParticipation, seesEvent } from './events';
import { threads } from './fios';
import { tombstone } from './messagePrivacy';
import { gameView, scoreOf } from './games';
import { mutuals, paused, twinOf } from './people';
import { gifIn } from './moldes';
import { newPoll, pollView, postView } from './posts';
import { callPairAllowed } from './rooms';
import { waiting } from './sinais';
import { bool, Fault, id, int, list, none, num, obj, one, opt, raw, text, type Check } from './schema';
import { mediaIn, useMedia, withoutMediaTags } from './stories';
import { clip, DAY, fold, HOUR, links, mentions, newId } from './text';
import { REACTIONS, RECENT, THEMES } from './types';
import type * as T from './types';

// Existing event chats are ordinary conversation rows linked from the event.
// Recheck that relation at access time; never use a stale cached allow decision.
const eventChatRefs=(x:Ctx,c:T.ChatRow)=>c.kind==='conversa'&&!c.group?x.db.events.by('chat',c.id):[];
const eventSeatAllowed=(x:Ctx,refs:T.EventRow[],who:string)=>{
 if(!refs.length)return true;
 const y=as(x,who),u=x.db.users.get(who);
 return active(x,u)&&!u.memorial&&refs.every(e=>!e.group||seesEvent(y,e))&&refs.some(e=>eligibleParticipation(x,e,who)&&(e.host===who||['vou','talvez','espera'].includes(x.db.rsvps.get(e.id+':'+who)?.state??'')));
};
const mid = (chat: string, who: string) => `${chat}:${who}`;
/** Um canal reservado é só de quem a equipa escolheu e de quem administra. Tudo o resto (mensagens, ficheiros, voz, avisos) passa por aqui. */
const inChannel = (x: Ctx, c: T.ChatRow, who: string) => { const m = memberOf(x, c.group!, who); return !!m && (!c.only || c.only.includes(who) || rank(m) >= 2); };
/** Num grupo a pertença vem do próprio grupo; a linha da conversa só guarda o que já foi lido. */
export function seat(x: Ctx, c: T.ChatRow, who = x.me): T.ChatMemberRow | undefined {
  if (c.expires && c.expires <= x.now) return;
  const m = x.db.chatMembers.get(mid(c.id, who)); if (!c.group) return !m || m.state === 'saiu' || !eventSeatAllowed(x,eventChatRefs(x,c),who) ? undefined : m;
  if (!inChannel(x, c, who)) return; const s: T.ChatMemberRow = m ?? { id: mid(c.id, who), chat: c.id, user: who, state: 'ativa', at: c.at, read: 0, got: 0 }, sealed = Math.max(sealedFor(x, x.db.groups.get(c.group), who), c.shut && !c.shut.who.includes(who) ? c.shut.at : 0);
  return sealed > (s.cleared ?? 0) ? { ...s, cleared: sealed } : s;
}
export const chatIds = (x: Ctx, c: T.ChatRow) => {
 if(c.group)return x.db.members.by('group', `membro:${c.group}`).map(m=>m.user).filter(u=>!c.only||inChannel(x,c,u));
 const refs=eventChatRefs(x,c);
 return x.db.chatMembers.by('chat',c.id).filter(m=>m.state!=='saiu'&&eventSeatAllowed(x,refs,m.user)).map(m=>m.user);
};
// Os convites antigos não guardam a origem individual. A conta que gere a conversa
// tem de continuar autorizada; não inferimos a origem a partir de outros membros.
function chatAdmission(x:Ctx,c:T.ChatRow,who:string){
 const u=x.db.users.get(who),owner=x.db.users.get(c.owner);
 return (c.kind==='conversa'||c.kind==='difusao')&&!c.group&&!eventChatRefs(x,c).length&&!c.closed&&(c.expires??Infinity)>x.now
  &&active(x,u)&&active(x,owner)&&!u.memorial&&!owner.memorial&&!!seat(x,c,c.owner)&&!blocked(x,who,c.owner)
  &&((age(u.birth,x.now)>=18&&age(owner.birth,x.now)>=18)||(!x.env.requireGuardianVerification&&friends(x,who,c.owner)&&friends(x,c.owner,who)));
}
/** Entra, ou fica à espera quando quem administra quer aprovar. */
export function admit(x: Ctx, c: T.ChatRow, says: string): { id: string; waiting?: boolean } {
  if (!chatAdmission(x, c, x.me)) ban('Não podes entrar nesta conversa.'); if (seat(x, c)) return { id: c.id }; if (spare(x, c) < 1) throw new Fault(FULL, 'limite');
  if (c.ask) { if (!c.asks?.includes(x.me)) { x.db.chats.patch(c.id, { asks: [...c.asks ?? [], x.me].slice(-200) }); for (const u of [c.owner, ...c.admins]) notify(x, u, 'grupoPedido', { href: `/mensagens/${c.id}`, key: c.id, name: c.name ?? '' }); changed(x, [c.owner, ...c.admins], 'chats'); } return { id: c.id, waiting: true }; }
  sit(x, c.id, x.me); system(x, c, says); changed(x, chatIds(x, c), 'chats'); return { id: c.id };
}
/** A conversa pertence a um encontro: a entrada depende dele. */
export const eventBound=(x:Ctx,c:T.ChatRow)=>eventChatRefs(x,c).length>0;
/** A que comunidade está ligado o grupo, para quem a pode ver. */
const clubOf=(x:Ctx,c:T.ChatRow)=>{const g=c.club&&x.db.groups.get(c.club.group);return g&&canSeeGroup(x,g)?{id:g.id,name:g.name,state:c.club!.state}:undefined;};
const pendingChatInvite=(x:Ctx,c:T.ChatRow,who:string)=>chatAdmission(x,c,who)&&canInvitePerson(as(x,c.owner),who);
export const validChatLinkApplicant=(x:Ctx,c:T.ChatRow,who:string)=>((!!c.invite&&(c.inviteUntil??Infinity)>x.now)||(c.club?.state==='ligado'&&!!memberOf(x,c.club.group,who)))&&chatAdmission(x,c,who);
export const enter = (x: Ctx, cid: string) => { const c = need(x.db.chats.get(cid), 'Esta conversa já não existe.'), m = seat(x, c); if (!m) throw new Fault('Já não estás nesta conversa.', 'proibido'); return { c, m }; };
/** @todos avisa quem está na conversa, mesmo quem a silenciou. */
export const ALL = /(^|[^\w@.])@todos(?![\w.]*\w)/i;
/** Quantas pessoas cabem numa conversa de grupo. */
export const ROOM = 1024;
/** Lugares livres, contando com quem já foi convidado. */
const spare=(x:Ctx,c:T.ChatRow)=>ROOM-chatIds(x,c).length;
const FULL=`Esta conversa já tem ${ROOM} pessoas. Não cabe mais ninguém.`;
/** Quem guarda ou reencaminha leva para fora o que foi dito aqui dentro. */
export const guarded=(c:T.ChatRow)=>!!c.guard?.length;
/** Os ficheiros que já nada usa: nem outra mensagem, nem uma publicação ou história, nem os autocolantes de quem os fez. */
export function freeMedia(x:Ctx,ids:string[]){
 const gone=[...new Set(ids)].filter(f=>{const own=x.db.media.get(f)?.owner;return !x.db.messages.by('media',f).some(m=>!m.deleted)&&!x.db.posts.by('media',f).length&&!x.db.stories.by('media',f).length&&!(own&&x.db.users.get(own)?.stickers?.some(k=>k.id===f));});
 gone.forEach(f=>x.db.media.del(f));if(gone.length)x.env.dropMedia(gone);
}
/** As fixadas que ainda estão dentro do prazo. */
const pinsOf=(x:Ctx,c:T.ChatRow)=>c.pinned.filter(p=>(c.pinUntil?.[p]??Infinity)>x.now);
const withPins=(c:T.ChatRow,pinned:string[],more:Record<string,number>={}):Partial<T.ChatRow>=>{const left=Object.entries({...c.pinUntil,...more}).filter(([k])=>pinned.includes(k));return {pinned,pinUntil:left.length?Object.fromEntries(left):undefined};};
/** Um emoji só, com a cor de pele e as junções que tiver. O `text` não serve: tira as junções. */
export const EMOJI = /^(?:\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?){0,3})$/u;
const reaction: Check<string> = (v, n) => { if (typeof v === 'string' && ((REACTIONS as readonly string[]).includes(v) || (v.length <= 24 && EMOJI.test(v)))) return v; throw new Fault(`Campo «${n}» inválido.`); };
/** Em conversas grandes só quem administra pode chamar toda a gente. */
const CROWD = 32;
const canAll = (x: Ctx, c: T.ChatRow) => c.kind !== 'privada' && !c.secret && (isAdmin(x, c) || chatIds(x, c).length <= CROWD);
export const isAdmin = (x: Ctx, c: T.ChatRow) => (c.group ? rank(memberOf(x, c.group)) >= 1 : c.owner === x.me || c.admins.includes(x.me));
export const canWrite = (x: Ctx, c: T.ChatRow, m: T.ChatMemberRow) => { if (c.closed || c.kind === 'voz' || hushed(x, c.group)) return false; if (c.can?.soEquipa) return isAdmin(x, c); if (c.kind === 'difusao') return isAdmin(x, c); if (c.kind !== 'privada') return true; const o = other(x, c), u = o && x.db.users.get(o), me = x.db.users.get(x.me), recipient=o&&x.db.chatMembers.get(mid(c.id,o)); return !!o && !!u && !!me && !!recipient && recipient.state!=='saiu' && active(x,u) && !u.memorial && !blocked(x, x.me, o) && m.state !== 'saiu' && allows(x,o,u.settings.mensagens) && (!(minor(x,u) || minor(x,me)) || friends(x,x.me,o)); };
const visibleChannelAssociation=(x:Ctx,c:T.ChatRow,who:string)=>!blocked(x,x.me,who)&&(c.group?groupAssociationVisible(x,x.db.groups.get(c.group),who):eventSeatAllowed(x,eventChatRefs(x,c),who));
const other = (x: Ctx, c: T.ChatRow) => x.db.chatMembers.by('chat', c.id).find((m) => m.user !== x.me)?.user;
// O orçamento existente de três mensagens por pedido é partilhado pelo envio e reenvio.
// As mensagens agendadas também ocupam espaço neste orçamento.
function requestFull(x:Ctx,c:T.ChatRow){
 if(c.kind!=='privada')return false;
 const o=other(x,c),recipient=o&&x.db.chatMembers.get(mid(c.id,o));
 return !!recipient&&recipient.state==='pedido'&&x.db.messages.by('chat',c.id).filter(k=>k.from===x.me).length>=3;
}
/** Localização de dispositivo só entre dois adultos que mantêm amizade recíproca. */
export function canChatPlace(x:Ctx,c:T.ChatRow,owner:string) {
  if(c.kind!=='privada'||c.secret||c.closed||(c.expires&&c.expires<=x.now))return false;
  const members=x.db.chatMembers.by('chat',c.id);
  if(members.length!==2||members.some(m=>m.state!=='ativa')||!members.some(m=>m.user===owner))return false;
  const other=members.find(m=>m.user!==owner)?.user;if(!other)return false;
  return [owner,other].every(id=>{const u=x.db.users.get(id);return !!u&&u.status==='ativa'&&!u.memorial&&age(u.birth,x.now)>=18;})&&friends(x,owner,other)&&friends(x,other,owner)&&!blocked(x,owner,other)&&canWrite(as(x,owner),c,members.find(m=>m.user===owner)!);
}
export function currentChatPlace(x:Ctx,c:T.ChatRow|undefined,m:T.MessageRow) {
  const p=m.place;if(!p||!c||m.deleted||m.due||m.forwarded||!canChatPlace(x,c,m.from)||m.at>x.now+1000||m.at<=x.now-DAY||!Number.isFinite(p.lat)||Math.abs(p.lat)>90||!Number.isFinite(p.lng)||Math.abs(p.lng)>180||(p.live!==undefined&&(!Number.isFinite(p.live)||p.live<=x.now)))return undefined;
  return {...p};
}
/** Bloquear não apaga provas nem conversas privadas antigas. Nas conversas
 * partilhadas, as mensagens de um par bloqueado ficam fora da leitura normal. */
export const visible = (x:Ctx,m:T.MessageRow,s:T.ChatMemberRow) => {
 const c=x.db.chats.get(m.chat);
 return !!c && (c.kind==='privada'||!blocked(x,x.me,m.from)) && m.at>(s.cleared??0) && !m.hiddenFor.includes(x.me) && !(m.until&&!m.due&&m.until<=x.now) && (!m.due||m.from===x.me)
  // O que é para ver uma vez foi enviado a quem lá estava, não a quem chegou depois.
  && !(m.once&&m.from!==x.me&&!c.group&&m.at<s.at);
};
/** Momento do bloqueio atual, incluindo as ligações verificadas de contas. */
export function chatBlockSince(x:Ctx,a:string,b:string) {
 const times:number[]=[];
 for(const [from,to] of [[a,b],[b,a]] as const)for(const id of new Set([to,...(x.env.linkedAccounts?.(to)??[])])){
  const when=x.db.edges.get(edgeId('bloqueia',from,id))?.at;if(when!==undefined)times.push(when);
 }
 return times.length?Math.min(...times):undefined;
}
export function canInteractMessage(x:Ctx,c:T.ChatRow,m:T.MessageRow,s:T.ChatMemberRow) {
 return s.state==='ativa'&&!m.deleted&&!m.due&&visible(x,m,s)&&!blocked(x,x.me,m.from)&&(c.kind!=='privada'||canWrite(x,c,s));
}
/** O envio ao grupo continua, sem colocar o par bloqueado no canal de entrega. */
export function messageAudience(x:Ctx,c:T.ChatRow,from:string) {
 return chatIds(x,c).filter(u=>u===from||!blocked(x,from,u)&&active(x,x.db.users.get(u))&&!x.db.users.get(u)?.memorial);
}
export const list0 = (x: Ctx, c: T.ChatRow, s: T.ChatMemberRow) => x.db.messages.by('chat', c.id).filter((m) => visible(x, m, s)).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));

const PREVIEW: Record<T.MessageKind, string> = { texto: '', voz: 'Mensagem de voz', sistema: '', chamada: 'Chamada', local: 'Localização', autocolante: 'Autocolante', sondagem: 'Sondagem', publicacao: 'Publicação', cifrada: 'Mensagem cifrada', gif: 'GIF', jogo: 'Jogo', marcada: 'Chamada marcada', recado: 'Recado em vídeo' };
const GAME: Record<T.GameKind, string> = { galo: 'Jogo do galo', quatro: 'Quatro em linha', ppt: 'Pedra, papel ou tesoura', forca: 'Jogo da forca', sueca: 'Sueca', domino: 'Dominó', palavra: 'A palavra', quem: 'Quem sabe?' }, ONCE: Record<T.MediaKind, string> = { foto: 'Fotografia para ver uma vez', video: 'Vídeo para ver uma vez', audio: 'Voz para ouvir uma vez', ficheiro: 'Ficheiro para ver uma vez' };
export const gist = (m: T.MessageRow) => (m.deleted ? 'Mensagem apagada' : m.once ? ONCE[m.media[0]?.kind ?? 'foto'] : m.kind === 'cifrada' ? PREVIEW.cifrada : m.gif ? clip(`GIF: ${m.gif.lines.join(' ')}`, 120) : m.game ? GAME[m.game.kind] : m.plan ? `Chamada marcada: ${m.plan.title}` : m.text ? clip(m.text, 120) : m.media.length && m.kind !== 'autocolante' && m.kind !== 'recado' ? { foto: 'Fotografia', video: 'Vídeo', audio: 'Áudio', ficheiro: 'Ficheiro' }[m.media[0]!.kind] : PREVIEW[m.kind]);

/** Ao fim de tantas conversas seguidas, uma mensagem já não é entre pessoas: é uma corrente. */
export const FAR = 5;
// A marcação é uma autorização atual, distinta do direito de ler mensagens antigas.
const callPlanSeat=(x:Ctx,c:T.ChatRow,who:string)=>{
 const u=x.db.users.get(who),s=seat(as(x,who),c);
 return !c.closed&&!c.secret&&!c.group&&(c.kind==='privada'||c.kind==='conversa')&&active(x,u)&&!u.memorial&&s?.state==='ativa'?s:undefined;
};
const planPair=(x:Ctx,a:string,b:string)=>{
 const u=x.db.users.get(a),v=x.db.users.get(b);if(!active(x,u)||!active(x,v)||u.memorial||v.memorial)return false;
 const adults=age(u.birth,x.now)>=18&&age(v.birth,x.now)>=18;
 return (adults||(!x.env.requireGuardianVerification&&(a===b||friends(x,a,b)&&friends(x,b,a))))&&(a===b||!blocked(x,a,b));
};
export const canScheduleCall=(x:Ctx,c:T.ChatRow,host=x.me)=>{
 const s=callPlanSeat(x,c,host);return !!s&&canWrite(as(x,host),c,s)&&chatIds(x,c).every(who=>{const target=callPlanSeat(x,c,who);return !!target&&planPair(x,host,who)&&(c.kind!=='privada'||canWrite(as(x,who),c,target));});
};
export const callPlanEligible=(x:Ctx,c:T.ChatRow,m:T.MessageRow,who=x.me)=>{
 const target=callPlanSeat(x,c,who),host=callPlanSeat(x,c,m.from);
 return !!m.plan&&!m.deleted&&!m.due&&!!target&&!!host&&visible(as(x,who),m,target)&&visible(as(x,m.from),m,host)&&canWrite(as(x,m.from),c,host)&&planPair(x,m.from,who)&&(c.kind!=='privada'||canWrite(as(x,who),c,target));
};
const planView = (x: Ctx, c: T.ChatRow, m: T.MessageRow, p: T.CallPlan): T.PlanView => {
 const eligible=callPlanEligible(x,c,m),people=(ids:string[])=>eligible?[...new Set(ids)].filter(u=>callPlanEligible(x,c,m,u)&&planPair(x,x.me,u)).map(u=>person(x,u)):[];
 return { at:p.at,video:p.video,title:p.title,going:people(p.going),cant:people(p.not),...(p.every&&{every:p.every}),...(eligible&&(p.going.includes(x.me)?{mine:'vou' as const}:p.not.includes(x.me)&&{mine:'nao' as const})),cancelled:!!p.cancelled||!eligible,canCancel:!!callPlanSeat(x,c,x.me)&&!p.cancelled&&p.at+3*HOUR>x.now&&(m.from===x.me||isAdmin(x,c)),soon:p.at-10*6e4<=x.now,over:p.at+3*HOUR<=x.now };
};
/** Quem recebe as mensagens de cada pessoa, e se mostra que leu. Numa página são as mesmas contas para todas as mensagens, e num grupo cheio pesam. */
type Reader = { user: string; read: number; got: number; shows: boolean };
const readers = new WeakMap<Ctx, WeakMap<T.ChatMemberRow[], Map<string, Reader[]>>>();
function readersOf(x: Ctx, seats: T.ChatMemberRow[], from: string): Reader[] {
  let all = readers.get(x); if (!all) readers.set(x, all = new WeakMap()); let by = all.get(seats); if (!by) all.set(seats, by = new Map());
  const had = by.get(from); if (had) return had; const me = x.db.users.get(x.me)!, open = !minor(x, me) && me.settings.lidas !== false;
  const list = seats.filter((s) => s.user !== from && s.state !== 'saiu' && !blocked(x, from, s.user) && !blocked(x, x.me, s.user)).map((s): Reader => { const u = x.db.users.get(s.user); return { user: s.user, read: s.read, got: s.got, shows: open && !!u && !minor(x, u) && u.settings.lidas !== false }; }); by.set(from, list); return list;
}
/** A mensagem a que se responde. Numa conversa a dois pode ter vindo de um grupo: só a vê quem ainda lá está. */
function replyView(x: Ctx, c: T.ChatRow, m: T.MessageRow): T.Message['reply'] {
  const re = m.reply ? x.db.messages.get(m.reply) : undefined, home = re && x.db.chats.get(re.chat), s = home && seat(x, home); if (!re || !home || !s || re.due || !visible(x, re, s)) return;
  const base = { id: re.id, name: x.db.users.get(re.from)?.name ?? 'Conta apagada', text: gist(re) }; if (home.id === c.id) return base;
  return c.kind === 'privada' && home.kind !== 'privada' && !home.secret && s.state === 'ativa' && !re.deleted ? { ...base, from: { id: home.id, name: chatName(x, home, s), ...(home.group && { group: home.group }) } } : undefined;
}
export function messageView(x: Ctx, c: T.ChatRow, m: T.MessageRow, seats: T.ChatMemberRow[]): T.Message {
  const mine = m.from === x.me, /* Quem leu as mensagens dos outros não interessa a ninguém, e num grupo cheio custa caro. */ others = mine || c.kind === 'privada' ? readersOf(x, seats, m.from) : [], read = others.filter((s) => s.shows && s.read >= m.at).map((s) => s.user), reply = replyView(x, c, m), post = m.post ? x.db.posts.get(m.post) : undefined, st = m.story ? x.db.stories.get(m.story) : undefined, opened = m.once && (m.opened.some(u=>!blocked(x,x.me,u)) && mine ? true : m.opened.includes(x.me));
  // Registos apagados legados podem ainda conter histórias, notas, chamadas
  // ou respostas. O marcador da conversa não inclui nenhum desses campos.
  if(m.deleted)return {id:m.id,from:person(x,m.from),mine,at:m.at,kind:'texto',text:'',media:[],status:'enviada',readBy:[],edited:false,deleted:true,forwarded:false,starred:false,pinned:false,reactions:[],...(m.until&&{until:m.until})};
  const kinds = new Map<T.Reaction, { kind: T.Reaction; n: number; mine: boolean }>(); for (const r of x.db.reactions.by('target', m.id)) { if(blocked(x,x.me,r.user)||blocked(x,m.from,r.user))continue;const k = kinds.get(r.kind) ?? { kind: r.kind, n: 0, mine: false }; k.n++; k.mine ||= r.user === x.me; kinds.set(r.kind, k); }
  return {
    id: m.id, from: person(x, m.from), mine, at: m.at, kind: m.kind, text: m.deleted ? '' : m.text, media: m.deleted || m.once || m.kind==='cifrada' ? [] : m.media.map(withoutMediaTags), ...(m.kind==='cifrada'&&mine&&{encryptedAttachmentLinked:!!m.media.length}), ...(mine&&m.due&&m.termsHold&&{termsHold:true}), status: m.due ? 'agendada' : !others.length ? 'enviada' : (c.kind === 'privada' ? read.length > 0 : read.length === others.length) ? 'lida' : others.some((s) => s.got >= m.at || s.read >= m.at) ? 'entregue' : 'enviada', readBy: mine && c.kind !== 'privada' ? read.filter(u=>visibleChannelAssociation(x,c,u)).map((u) => x.db.users.get(u)?.name ?? '').slice(0, 50) : [],
    edited: !!m.edited, deleted: !!m.deleted, forwarded: !!m.forwarded, ...((m.hops ?? 0) >= FAR && { far: true }), starred: m.starred.includes(x.me), pinned: pinsOf(x, c).includes(m.id), reactions: [...kinds.values()], ...(reply && { reply }), ...(m.poll && { poll: pollView(x,m.id,m.poll,m.from,u=>!blocked(x,x.me,u)&&!blocked(x,m.from,u)) }), ...(seat(x,c)?.state==='ativa' && currentChatPlace(x,c,m) && { place: currentChatPlace(x,c,m) }), ...(m.post && { post: post && seesPost(x, post) ? postView(x, post, { depth: 0 }) : null }), ...(m.story && { story: st && st.until > x.now && seesStory(x, st) ? { id: st.id, text: st.text || st.stickers.find((k) => k.text && k.kind !== 'emoji')?.text || 'História', sent: st.author === m.from, tone: st.tone, ...(st.media && !st.once && { media: withoutMediaTags(st.media) }) } : null }), ...(m.note && !m.deleted && { note: m.note }), ...(m.until && { until: m.until }), ...(m.once && { once: opened ? 'aberta' : 'fechada', onceKind: m.media[0]?.kind ?? 'foto', ...(mine && { openedBy: m.opened.filter(u=>!blocked(x,x.me,u)).map((u) => ({ who: person(x, u), ...(m.openedAt?.[u] && { at: m.openedAt[u]! }) })) }) }), ...(m.was && !m.deleted && { was: m.was }), ...(m.call && { call: m.call }), ...(m.gif && !m.deleted && { gif: m.gif }), ...(m.game && !m.deleted && !m.game.players.some(u=>blocked(x,x.me,u)) && { game: gameView(x, m.game, canWrite(x, c, seat(x, c) ?? { state: 'saiu' } as T.ChatMemberRow), scoreOf(x, m), c) }), ...(m.plan && !m.deleted && { plan: planView(x, c, m, m.plan) }),
  };
}
const THEME: Record<T.ChatTheme, string> = { azulejo: 'Azulejo', calcada: 'Calçada', mar: 'Mar', vinha: 'Vinha', renda: 'Renda', cortica: 'Cortiça', serra: 'Serra', noite: 'Noite', ria: 'Ria Formosa', varandas: 'Varandas', esplanada: 'Esplanada' };
/** Para decidir sobre um pedido: amigos e comunidades em comum, e há quanto tempo a conta existe. */
const meet = (x: Ctx, who: string): NonNullable<T.Chat['meet']> => { const both = mutuals(x,who), mine = new Set(x.db.members.by('user', `membro:${x.me}`).map((m) => m.group)); return { friends: both.slice(0, 3).map((f) => person(x, f)), mutual: both.length, groups: x.db.members.by('user', `membro:${who}`).filter((m) => mine.has(m.group)&&groupAssociationVisible(x,x.db.groups.get(m.group),who)).map((m) => x.db.groups.get(m.group)?.name ?? '').filter(Boolean).slice(0, 3), since: x.db.users.get(who)!.at, ...(twinOf(x, x.db.users.get(who)!) && { twin: twinOf(x, x.db.users.get(who)!)! }) }; };
const typing = new WeakMap<object, Map<string, { who: string; at: number }>>();
/** O sossego que um amigo ligou à mão. As horas de silêncio de todos os dias são só dele e não se mostram, nem isto a quem ele esconde se está ligado. */
const resting = (x: Ctx, o: string) => { const u = x.db.users.get(o); return !!u && !u.memorial && u.settings.online && (u.settings.sossego ?? 0) > x.now && friends(x, x.me, o); };
/** O nome com que a conversa aparece a quem a vê, sem montar o resto. */
export const chatName = (x: Ctx, c: T.ChatRow, s: T.ChatMemberRow) => { const o = c.kind === 'privada' ? other(x, c) : undefined; if (o) return s.nick ?? x.db.users.get(o)?.name ?? 'Conta apagada'; return c.name ?? chatIds(x, c).filter((u) => u !== x.me && visibleChannelAssociation(x, c, u)).slice(0, 3).map((u) => x.db.users.get(u)?.name.split(' ')[0]).join(', '); };
/** As histórias no ar que foram partilhadas com este grupo, e se já as vi todas. */
const groupStories = (x: Ctx, c: T.ChatRow) => { const list = c.kind === 'conversa' ? x.db.stories.by('chat', c.id).filter((s) => s.until > x.now && !s.removed && seesStory(x, s)) : []; return list.length ? { n: list.length, seen: list.every((s) => s.author === x.me || x.db.storyViews.has(`${s.id}:${x.me}`)) } : undefined; };
/** Quem está a falar num canal de voz, sem mostrar quem eu também não veria lá dentro. */
const whoTalks = (x: Ctx, c: T.ChatRow, r: T.RoomRow) => x.db.roomMembers.by('room', r.id).sort((a, b) => a.at - b.at).map((m) => m.user).filter((u) => u === x.me || (!!seat(x, c, u) && callPairAllowed(x, x.me, u) && visibleChannelAssociation(x, c, u))).map((u) => person(x, u));
export function chatView(x: Ctx, c: T.ChatRow, s: T.ChatMemberRow): T.Chat {
  const eventLinked = eventChatRefs(x,c).length>0, ids = chatIds(x, c), seats = x.db.chatMembers.by('chat', c.id), msgs = list0(x, c, s), last = msgs.filter((m) => !m.due).at(-1), o = c.kind === 'privada' ? other(x, c) : undefined, ty = typing.get(x.db)?.get(c.id), fresh = msgs.filter((m) => m.from !== x.me && m.at > s.read && m.kind !== 'sistema' && !m.due), my = x.db.users.get(x.me)!.handle, room = x.db.rooms.by('chat', c.id)[0], told = s.state === 'ativa' ? groupStories(x, c) : undefined, people = (c.kind === 'privada' ? (o ? [o] : []) : ids.filter((u) => u !== x.me && (!c.group || isAdmin(x,c) || visibleChannelAssociation(x,c,u)))).slice(0, 60);
  const calls = (me: string) => fresh.filter((m) => mentions(m.text).includes(me) || (c.kind !== 'privada' && ALL.test(m.text)));
  // Numa conversa secreta, trancada ou ainda por aceitar não se adianta o que lá está.
  const news = () => {
    if (c.secret || s.locked || s.state !== 'ativa') return {}; const files: Partial<Record<T.MediaKind, number>> = {}; for (const m of fresh) if (!m.deleted && !m.once) for (const k of m.media) files[k.kind] = (files[k.kind] ?? 0) + 1;
    const named = calls(my).length, missed = fresh.filter((m) => m.kind === 'chamada' && m.call?.state === 'perdida').length, reacted = msgs.filter((m) => m.from === x.me && !m.deleted && !m.due).slice(-200).reduce((n, m) => n + x.db.reactions.by('target', m.id).filter((r) => r.user !== x.me && r.at > Math.max(s.looked ?? 0, s.read, x.now - 7 * DAY) && !blocked(x, x.me, r.user)).length, 0);
    return { ...(named > 0 && { mentions: named }), ...(missed > 0 && { missed }), ...(reacted > 0 && { reacted }), ...(Object.keys(files).length > 0 && { files }) };
  };
  return {
    expires:c.expires, slow:c.slow, history:c.history, ...(c.recent && { recent: c.recent }), ...(guarded(c) && { guard: true, guardMine: c.guard!.includes(x.me) }), ...(told && { stories: told }), ...(c.kind === 'conversa' && !c.group && !c.secret && !eventLinked && s.state === 'ativa' && canWrite(x, c, s) && { tellable: true }), ...(clubOf(x, c) && { club: clubOf(x, c)! }), id: c.id, kind: c.kind, name: o ? s.nick ?? x.db.users.get(o)?.name ?? 'Conta apagada' : c.name ?? people.slice(0, 3).map((u) => x.db.users.get(u)?.name.split(' ')[0]).join(', '), people: people.map((u) => person(x, u)), isGroup: c.kind !== 'privada', tone: c.tone, members: ids.length, unread: s.state === 'pedido' ? 0 : fresh.length, mentioned: calls(my).length > 0, ...news(), canAll: canAll(x, c), ...(o && s.state === 'ativa' && last && last.from === o && last.kind === 'texto' && !last.deleted && !c.secret && waiting(last.text, last.at, x.now) && { owed: last.at }), ...(o && resting(x, o) && { calm: true }), ...(c.theme && { theme: c.theme }), ...(c.quick && { quick: c.quick }), lists: s.lists ?? [], own: c.kind !== 'privada' && !c.group && c.owner === x.me, can: c.can ?? {}, ask: !!c.ask, ...(!eventLinked && c.asks?.length && isAdmin(x, c) && { asks: c.asks.filter((u) => validChatLinkApplicant(x,c,u)).map((u) => person(x, u)) }), ...(!eventLinked && c.inviteUntil && isAdmin(x, c) && { inviteUntil: c.inviteUntil }), ...(s.state === 'pedido' && o && x.db.users.has(o) && { meet: meet(x, o) }), muted: (s.muted ?? 0) > x.now, pinned: !!s.pinned, archived: !!s.archived, locked: !!s.locked, request: s.state === 'pedido', vanish: c.vanish, secret: !!c.secret, admin: isAdmin(x, c), canWrite: canWrite(x, c, s), closed: !!c.closed,
    pins: pinsOf(x, c).map((p) => x.db.messages.get(p)).filter((m): m is T.MessageRow => !!m && m.chat === c.id && !m.deleted && !m.due && visible(x, m, s)).map((m) => ({ id: m.id, text: gist(m), ...(c.pinUntil?.[m.id] && { until: c.pinUntil[m.id]! }) })), ...(c.kind !== 'privada' && !c.group && seats.some((k) => k.tag) && { tags: Object.fromEntries(seats.filter((k) => k.tag && k.state === 'ativa' && !blocked(x, x.me, k.user)).map((k) => [k.user, k.tag!])) }), nicks: Object.fromEntries(seats.filter((k) => k.nick && k.user === x.me).map((k) => [k.user, k.nick!])), ...(c.about && { about: c.about }), ...(c.group && { group: c.group }), ...(c.section && { section: c.section }), ...(c.only && { reserved: rank(memberOf(x, c.group!)) >= 2 ? { who: c.only } : {} }), ...(c.kind === 'voz' && room && { inRoom: whoTalks(x, c, room) }), ...(c.photo && { photo: c.photo }), ...(last && { last: messageView(x, c, last, seats) }), ...(ty && ty.who !== x.me && ty.at > x.now - 6000 && !blocked(x,x.me,ty.who) && visibleChannelAssociation(x,c,ty.who) && { typing: person(x, ty.who) }), ...(!eventLinked && c.invite && isAdmin(x, c) && { invite: c.invite }), ...(room && { room: room.id }), ...(c.secret && { keys: Object.fromEntries(seats.filter((k) => k.keys).map((k) => [k.user, k.keys!])) }),
  };
}
/** A partir de onde lê quem acabou de entrar: tudo, só as últimas, ou nada do que ficou para trás. */
function since(x: Ctx, c: T.ChatRow | undefined): { cleared?: number } {
  if (!c || c.history || !['conversa', 'difusao'].includes(c.kind)) return {}; if (!c.recent) return { cleared: c.last };
  const said = x.db.messages.by('chat', c.id).filter((m) => m.kind !== 'sistema' && !m.deleted && !m.due && !(m.until && m.until <= x.now)).sort((a, b) => b.at - a.at); return said.length ? { cleared: said[Math.min(c.recent, said.length) - 1]!.at - 1 } : { cleared: c.last };
}
export const sit = (x: Ctx, chat: string, who: string, state: T.ChatMemberRow['state'] = 'ativa') => x.db.chatMembers.put({ id: mid(chat, who), chat, user: who, state, at: x.now, ...since(x, x.db.chats.get(chat)), read: who === x.me ? x.now : 0, got: 0 });
export const system = (x: Ctx, c: T.ChatRow, t: string, until?: number) => { const at = Math.max(x.now, (x.db.chats.get(c.id)?.last ?? 0) + 1); x.db.messages.put({ id: newId('m'), chat: c.id, from: x.me, at, kind: 'sistema', text: t, media: [], opened: [], hiddenFor: [], starred: [], ...(until && { until }) }); x.db.chats.patch(c.id, { last: at }); };

/** Quem quiser pode começar todas as conversas com mensagens temporárias. */
const fade = (x: Ctx) => x.db.users.get(x.me)?.settings.temporarias ?? 0;
const lasts = (h: number) => (h < 24 ? `${h} h` : h === 24 ? '1 dia' : `${h / 24} dias`);
export function openPrivate(x: Ctx, who: string, secret = false): T.ChatRow {
  const old = x.db.chatMembers.by('user', x.me).map((m) => x.db.chats.get(m.chat)).find((c) => c?.kind === 'privada' && !!c.secret === secret && other(x, c) === who);
  // Quem recusou um pedido pode mudar de ideias: volta à mesma conversa.
  if (old) { const m = x.db.chatMembers.get(mid(old.id, x.me))!; if (m.state === 'saiu' && blocked(x, x.me, who)) ban('Desculpa, não podes conversar com esta pessoa.'); if (m.archived || m.state === 'saiu') { x.db.chatMembers.patch(m.id, { archived: false, ...(m.state === 'saiu' && { state: 'ativa' }) }); changed(x, [x.me], 'chats'); } return old; }
  const u = user(x, who), friend = friends(x, x.me, u.id); if (u.id === x.me) ban('Essa pessoa és tu. Escolhe outra.'); if (blocked(x, x.me, u.id)) ban('Desculpa, não podes conversar com esta pessoa.'); if (u.memorial) ban('Esta conta está em memória.');
  if (u.settings.mensagens === 'ninguem') ban('Esta pessoa não recebe novas mensagens.'); if (!friend && (u.settings.mensagens === 'amigos' || minor(x, u) || minor(x, x.db.users.get(x.me)!))) ban('Esta pessoa só recebe mensagens de amigos.'); if (!friend) limit(x, 'desconhecidos', 10, HOUR);
  const c = x.db.chats.put({ id: newId('ch'), kind: 'privada', tone: u.tone, owner: x.me, admins: [], at: x.now, last: x.now, pinned: [], vanish: fade(x), ...(secret && { secret: true }) }); sit(x, c.id, x.me);
  // Quem não é amigo vai para os pedidos: a outra pessoa decide antes de haver conversa.
  sit(x, c.id, u.id, friend || (u.settings.mensagens === 'todos' && has(x, 'segue', u.id, x.me)) ? 'ativa' : 'pedido'); changed(x, [x.me, u.id], 'chats'); return c;
}
export function eraseChat(x: Ctx, cid: string) { const files: string[] = [];
  // Uma chamada não sobrevive à conversa onde está.
  for (const r of x.db.rooms.by('chat', cid)) { const all = x.db.roomMembers.by('room', r.id); all.forEach((m) => x.db.roomMembers.del(m.id)); x.db.rooms.patch(r.id, { ended: x.now }); x.env.emit([...new Set([r.host, ...all.map((m) => m.user)])], { t: 'parou', room: r.id }); }
  for (const m of x.db.messages.by('chat', cid)) { files.push(...m.media.map((k) => k.id)); x.db.reactions.by('target', m.id).forEach((r) => x.db.reactions.del(r.id)); x.db.messages.del(m.id); } x.db.chatMembers.by('chat', cid).forEach((m) => x.db.chatMembers.del(m.id)); freeMedia(x, files); x.db.chats.del(cid); }

/** Quanto pode durar um recado em vídeo. */
export const NOTE_SECS = 60;
const SEND = { chat: id, text: text(8000), kind: opt(one('texto', 'voz', 'local', 'autocolante', 'sondagem', 'publicacao', 'cifrada', 'gif', 'recado')), gif: opt(gifIn), media: opt(list(mediaIn, 10)), reply: opt(id), poll: opt(obj({ options: list(text(60, 1), 6, 2), multi: opt(bool), /** Fecha sozinha ao fim destas horas. */ hours: opt(int(1, 720)) })), place: opt(obj({ lat: num(-90, 90), lng: num(-180, 180), label: opt(text(80)), live: opt(int(0, 480)) })), post: opt(id), story: opt(id), note: opt(bool), once: opt(bool), at: opt(int(0, 9e15)), cipher: opt(raw(40000)), forwarded: opt(bool), key: opt(id), actor: opt(id) };
function deliver(x: Ctx, c: T.ChatRow, m: T.MessageRow) {
  x.db.chats.patch(c.id, { last: m.at }); typing.get(x.db)?.delete(c.id); const from = x.db.users.get(m.from)!, all = messageAudience(x,c,m.from), shout = c.kind !== 'privada' && ALL.test(m.text), still = (u: string) => { const v = x.db.users.get(u); return !!v && quiet(x, v.settings); };
  for (const u of all) { if (u === m.from || x.db.users.get(u)?.memorial) continue; const s = seat(x, c, u)!, v = as(x, u); if (s.archived && !s.muted) x.db.chatMembers.put({ ...s, archived: false }); const called = (shout && x.db.users.get(u)?.settings.todos !== false) || (c.kind !== 'privada' && allows(as(x,m.from),u,x.db.users.get(u)?.settings.mencoes ?? 'ninguem') && mentions(m.text).includes(x.db.users.get(u)?.handle ?? '')), hush = (!!x.db.users.get(u)?.settings.soProximos && !has(x,'proximo',u,m.from)) || (!called && (s.muted ?? 0) > x.now) || s.state === 'pedido' || has(x, 'silencia', u, m.from) || has(x, 'restringe', u, m.from) || (!called && c.kind !== 'privada' && c.group !== undefined && !mentions(m.text).includes(x.db.users.get(u)?.handle ?? '')); if (x.env.online(u) && !s.got) x.db.chatMembers.put({ ...x.db.chatMembers.get(s.id) ?? s, got: m.at }); else if (x.env.online(u)) x.db.chatMembers.patch(s.id, { got: m.at });
    x.env.emit([u], { t: 'mensagem', chat: c.id, from: m.from, name: from.name, face: face(v,from), text: s.locked || c.secret ? 'Nova mensagem' : gist(m), quiet: hush || still(u) }); if (!hush && !still(u) && x.db.users.get(u)?.settings.avisos.mensagens) x.env.push(u, { title: c.kind === 'privada' ? from.name : called && shout ? `${from.name} chamou toda a gente em ${chatName(v, c, s)}` : `${from.name} em ${chatName(v, c, s)}`, text: s.locked || c.secret ? 'Nova mensagem' : gist(m), href: `/mensagens/${c.id}`, tag: c.id, group: 'mensagens' }); }
  changed(x, all, 'chats');
}
/** Põe uma mensagem na conversa e entrega-a, com as mesmas regras de quem escreve à mão. */
export function say(x: Ctx, chat: string, m: Pick<T.MessageRow, 'kind'> & Partial<T.MessageRow>) {
  limit(x, 'mensagem', 60); const { c, m: s } = enter(x, chat); communityWords(x,c.group,m.text??'');
    if (c.slow && x.db.messages.by('chat',c.id).some(k=>k.from===x.me && k.kind!=='sistema' && k.at>x.now-30000)) throw new Fault('Modo lento. Espera 30 segundos entre mensagens.','limite');
    if (!canWrite(x, c, s)) ban('Não podes escrever nesta conversa.'); if (c.secret) ban('Numa conversa secreta só entram mensagens cifradas.'); if(m.place||m.kind==='local')ban('Usa a operação de partilha da localização.'); if (c.kind === 'privada' && x.db.chatMembers.get(mid(c.id, other(x, c)!))?.state !== 'ativa') ban('Falta a outra pessoa aceitar a conversa.');
  const at = Math.max(x.now, c.last + 1), row = x.db.messages.put({ id: newId('m'), chat: c.id, from: x.me, at, text: '', media: [], opened: [], hiddenFor: [], starred: [], ...(c.vanish && { until: at + c.vanish * HOUR }), ...m }); x.db.chatMembers.put({ ...x.db.chatMembers.get(s.id) ?? s, read: at, got: at, state: 'ativa' }); deliver(x, c, row); return messageView(x, c, row, x.db.chatMembers.by('chat', c.id));
}

/** Quantos autocolantes recortados cabem numa conta. */
const STICKERS_MAX = 60;
export const chats = {
  getChats: read('chats', none, (x) => {
    const mine = x.db.chatMembers.by('user', x.me).filter((m) => m.state !== 'saiu').map((m) => ({ c: x.db.chats.get(m.chat), m })).filter(({ c }) => c && !c.group && !!seat(x,c) && (c.expires ?? Infinity)>x.now);
    // Ver a lista já conta como mensagem entregue neste dispositivo.
    for (const { c, m } of mine) {const last=list0(x,c!,m).at(-1)?.at??0;if(last>m.got)x.db.chatMembers.patch(m.id,{got:last});}
    return mine.map(({ c, m }) => chatView(x, c!, m)).filter((c) => c.isGroup || c.last || c.secret).sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.last?.at ?? 0) - (a.last?.at ?? 0));
  }),
  getChannels: read('chats', obj({ group: id }), (x, i) => (memberOf(x, i.group) ? x.db.chats.by('group', i.group).sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || ['difusao', 'canal', 'voz'].indexOf(a.kind) - ['difusao', 'canal', 'voz'].indexOf(b.kind) || a.at - b.at).flatMap((c) => { const s = seat(x, c); return s ? [chatView(x, c, s)] : []; }) : [])),
  getChat: read('chats', obj({ id }), (x, i) => { const { c, m } = enter(x, i.id); return chatView(x, c, m); }),
  getMessages: read('chats', obj({ chat: id, before: opt(id), take: opt(int(20, 1500)) }), (x, i) => { const { c, m } = enter(x, i.chat), all = list0(x, c, m), end = i.before ? all.findIndex((k) => k.id === i.before) : all.length, from = Math.max(0, end - (i.take ?? 60)), seats = c.group ? chatIds(x, c).map((u) => seat(x, c, u)!) : x.db.chatMembers.by('chat', c.id), items = end<0?[]:all.slice(from, end); const fio = threads(x, c, all); return { items: items.map((k) => ({ ...messageView(x, c, k, seats), ...fio(k) })), ...(from > 0 && items[0] && { next: items[0].id }) }; }),
  /** Quem pediu para entrar pela ligação: aceitar ou recusar. */
  answerJoin: write('chats', obj({ id, who: list(id, 200, 1), on: bool }), (x, i) => {
    const { c } = enter(x, i.id); if (eventChatRefs(x,c).length || !isAdmin(x, c)) ban('A entrada nesta conversa depende do encontro ou da administração.'); const who = i.who.filter((u) => c.asks?.includes(u)), ok = i.on ? who.filter((u) => validChatLinkApplicant(x,c,u) && !seat(x,c,u)) : []; if (ok.length > spare(x, c)) throw new Fault(FULL, 'limite');
    x.db.chats.patch(c.id, { asks: c.asks?.filter((u) => !who.includes(u)) }); if (!i.on) { changed(x, chatIds(x, c), 'chats', 'notices'); return; }
    for (const u of ok) { sit(x, c.id, u); notify(x, u, 'grupoAceite', { href: `/mensagens/${c.id}`, name: c.name ?? '' }); } if (ok.length) system(x, c, `aceitou ${ok.slice(0, 10).map((u) => x.db.users.get(u)!.name).join(', ')}${ok.length > 10 ? ` e mais ${ok.length - 10}` : ''}`); changed(x, chatIds(x, c), 'chats', 'notices');
  }),
  /** Várias conversas de uma vez, só do meu lado. */
  manyChats: write('chats', obj({ ids: list(id, 200, 1), do: one('arquivar', 'desarquivar', 'silenciar', 'ouvir', 'ler') }), (x, i) => { let n = 0; for (const k of i.ids) { const c = x.db.chats.get(k), m = c && seat(x, c); if (!c || !m || m.state === 'pedido') continue; n++; x.db.chatMembers.put({ ...m, ...(i.do === 'ler' ? { read: c.last, got: c.last } : i.do === 'silenciar' ? { muted: 9e15 } : i.do === 'ouvir' ? { muted: 0 } : { archived: i.do === 'arquivar' }) }); if (i.do === 'ler' && !c.group) changed(x, chatIds(x, c), 'chats'); } changed(x, [x.me], 'chats'); return { n }; }),
  /** Mudar o nome a uma lista de conversas, ou apagá-la. As conversas ficam onde estão. */
  setChatList: write('chats', obj({ name: text(24, 1), to: opt(text(24, 1)) }), (x, i) => { for (const m of x.db.chatMembers.by('user', x.me)) if (m.lists?.includes(i.name)) x.db.chatMembers.patch(m.id, { lists: [...new Set(m.lists.flatMap((l) => (l !== i.name ? [l] : i.to ? [i.to] : [])))] }); changed(x, [x.me], 'chats'); }),
  /** A primeira mensagem, a primeira por ler, ou a primeira a partir de um dia. */
  findMessage: read('chats', obj({ chat: id, where: one('inicio', 'porLer', 'dia'), at: opt(int(0, 9e15)) }), (x, i) => { const { c, m } = enter(x, i.chat), all = list0(x, c, m).filter((k) => !k.due && k.kind !== 'sistema'), hit = i.where === 'inicio' ? all[0] : i.where === 'porLer' ? all.find((k) => k.at > m.read && k.from !== x.me) : all.find((k) => k.at >= (i.at ?? 0)); return { id: hit?.id ?? null }; }),
  /** As chamadas de todas as conversas, da mais nova para a mais antiga. */
  getCalls: read('chats', none, (x) => x.db.chatMembers.by('user', x.me).flatMap((s) => { const c = x.db.chats.get(s.chat); return !c || s.locked || !seat(x, c) ? [] : list0(x, c, s).filter((m) => m.kind === 'chamada' && m.call).map((m) => ({ id: m.id, at: m.at, chat: chatView(x, c, s), mine: m.from === x.me, ...m.call! })); }).sort((a, b) => b.at - a.at).slice(0, 100)),
  openChat: write('chats', obj({ who: id, secret: opt(bool) }), (x, i) => ({ id: openPrivate(x, i.who, i.secret).id })),
  chatInvites: read('chats',none,x=>x.db.chats.all().filter(c=>c.invited?.includes(x.me) && pendingChatInvite(x,c,x.me)).map(c=>({id:c.id,name:c.name,owner:person(x,c.owner)}))),
  answerGroupChat: write('chats',obj({id,on:bool}),(x,i)=>{
    const c=need(x.db.chats.get(i.id));
    if (!c.invited?.includes(x.me) || (i.on && !pendingChatInvite(x,c,x.me))) ban('O convite já não está disponível.');
    if (i.on && !seat(x,c) && spare(x,c)<1) throw new Fault(FULL,'limite');
    x.db.chats.patch(c.id,{invited:c.invited?.filter(u=>u!==x.me)});
    if (i.on && !seat(x,c)) sit(x,c.id,x.me);
    changed(x,[x.me,...chatIds(x,c)],'chats');
  }),
  createChat: write('chats', obj({ name: text(60, 1), people: list(id, ROOM - 1, 1), photo: opt(id), kind: opt(one('conversa', 'difusao')), /** Começa com os ajustes desta conversa minha. */ like: opt(id) }), (x, i) => { const twin = i.like ? enter(x, i.like).c : undefined; if (twin && (twin.kind === 'privada' || twin.group || twin.secret)) ban('Só dá para copiar os ajustes de um grupo teu.'); limit(x, 'conversa', 10, HOUR); if (i.photo) own(x, [i.photo]); const who = [...new Set(i.people)].filter((u) => friends(x, x.me, u) && canInvitePerson(x,u)&&(!x.env.requireGuardianVerification||age(x.db.users.get(u)!.birth,x.now)>=18)); if (!who.length) throw new Fault('Escolhe pelo menos um amigo que aceite convites.'); limit(x,'conversa-pessoas',255,HOUR,who.length); const c = x.db.chats.put({ id: newId('ch'), kind: i.kind ?? 'conversa', name: i.name, tone: Math.floor(x.now / 1000) % 6, owner: x.me, admins: [], at: x.now, last: x.now, pinned: [], vanish: fade(x), ...(twin && { tone: twin.tone, vanish: twin.vanish, ...(twin.theme && { theme: twin.theme }), ...(twin.quick && { quick: twin.quick }), ...(twin.about && { about: twin.about }), ...(twin.can && { can: twin.can }), ...(twin.ask && { ask: true }), ...(twin.slow && { slow: true }), ...(twin.history && { history: true }), ...(twin.recent && { recent: twin.recent }), ...(twin.guard?.length && { guard: [x.me] }) }), ...(i.photo && { photo: i.photo }) }); sit(x,c.id,x.me); x.db.chats.patch(c.id,{invited:who}); changed(x,who,'chats'); system(x, c, 'criou a conversa'); changed(x, chatIds(x, c), 'chats'); return { id: c.id }; }),
  updateChat: write('chats', obj({ id, /** Zero volta a não mostrar nada a quem entra. */ recent: opt(one('0', ...RECENT.map(String))), guard: opt(bool), history:opt(bool), slow:opt(bool), expires:opt(int(0,9e15)), name: opt(text(60, 1)), about: opt(text(200)), photo: opt(text(200)), tone: opt(int(0, 5)), vanish: opt(int(0, 90 * 24)), closed: opt(bool), theme: opt(one('', ...THEMES)), quick: opt(one('', ...REACTIONS)), ask: opt(bool), can: opt(obj({ juntar: opt(bool), fixar: opt(bool), mudar: opt(bool), soEquipa: opt(bool) })) }), (x, i) => { const { c } = enter(x, i.id); if ((i.history !== undefined || i.recent !== undefined || i.slow !== undefined || i.expires !== undefined) && (!isAdmin(x,c) || c.kind==='privada' || c.group)) ban('Só a administração do grupo pode mudar isto.');
    if (i.expires && i.expires<=x.now) ban('Escolhe uma data futura.');
    if ((i.ask !== undefined || i.can) && (c.group || c.kind === 'privada')) ban('Isto só existe nas conversas de grupo.'); if (c.kind !== 'privada' && !isAdmin(x, c) && !(c.can?.mudar && i.guard === undefined && i.ask === undefined && !i.can && i.closed === undefined && i.vanish === undefined)) ban('Só quem administra a conversa pode mudar isto.'); if (i.photo) own(x, [i.photo]); const { id: _i, theme, quick, recent, guard, ...ch } = i, was = guarded(c), held = guard === undefined ? c.guard : c.kind !== 'privada' ? (guard ? [x.me] : []) : [...(c.guard ?? []).filter((u) => u !== x.me), ...(guard ? [x.me] : [])]; if (guard !== undefined && c.secret) ban('Uma conversa secreta já não deixa exportar nem reencaminhar.'); x.db.chats.patch(c.id, { ...ch, ...(i.history && { recent: undefined }), ...(recent !== undefined && { recent: Number(recent) || undefined, history: undefined }), ...(guard !== undefined && { guard: held?.length ? held : undefined }), ...(i.photo === '' && { photo: undefined }), ...(theme !== undefined && { theme: theme || undefined }), ...(quick !== undefined && { quick: quick || undefined }) }); if (theme !== undefined && theme !== (c.theme ?? '')) system(x, c, theme ? `mudou o tema da conversa para «${THEME[theme]}»` : 'tirou o tema da conversa'); if (i.vanish !== undefined && i.vanish !== c.vanish) system(x, c, i.vanish ? `ligou as mensagens temporárias (${lasts(i.vanish)})` : 'desligou as mensagens temporárias'); if (!!held?.length !== was) system(x, c, was ? 'desligou a proteção da conversa' : 'ligou a proteção da conversa: aqui não se exporta a conversa, não se reencaminha e não se guardam fotografias nem vídeos'); if ((i.history !== undefined && i.history !== !!c.history) || (recent !== undefined && (Number(recent) !== (c.recent ?? 0) || c.history))) system(x, c, i.history ? 'passou a mostrar todas as mensagens anteriores a quem entrar' : Number(recent) ? `passou a mostrar as últimas ${recent} mensagens a quem entrar` : 'deixou de mostrar mensagens anteriores a quem entrar'); if (i.name && i.name !== c.name) system(x, c, `mudou o nome para «${i.name}»`); changed(x, chatIds(x, c), 'chats'); }),
  addToChat: write('chats', obj({ id, people: list(id, ROOM - 1, 1) }), (x, i) => { const { c } = enter(x, i.id); if (eventChatRefs(x,c).length || c.group || c.kind === 'privada' || (!isAdmin(x, c) && !c.can?.juntar)) ban('Só quem administra a conversa junta pessoas.'); const who = [...new Set(i.people)].filter((u) => friends(x, x.me, u) && !seat(x, c, u) && !c.invited?.includes(u) && canInvitePerson(x,u) && pendingChatInvite(x,c,u)); if(!who.length)return;if(who.length+(c.invited?.length??0)>spare(x,c))throw new Fault(`Não cabem tantas pessoas. Uma conversa leva até ${ROOM}, contando com os convites por responder.`,'limite');limit(x,'conversa-pessoas',255,HOUR,who.length);x.db.chats.patch(c.id,{invited:[...(c.invited??[]),...who]}); changed(x,who,'chats'); changed(x, chatIds(x, c), 'chats'); }),
  setChatPerson: write('chats', obj({ id, who: id, do: one('remover', 'admin', 'tirarAdmin', 'dono') }), (x, i) => { const { c } = enter(x, i.id); if (c.group || !isAdmin(x, c) || i.who === c.owner) ban('Não podes fazer isto a esta pessoa.'); need(seat(x, c, i.who)); if (i.do === 'dono') { if (c.owner !== x.me) ban('Só quem é dono da conversa a pode passar a outra pessoa.'); x.db.chats.patch(c.id, { owner: i.who, admins: [...new Set([...c.admins.filter((a) => a !== i.who), x.me])] }); system(x, c, `passou a conversa a ${x.db.users.get(i.who)?.name ?? ''}`); changed(x, chatIds(x, c), 'chats'); return; } if (i.do === 'remover') { system(x, c, `retirou ${x.db.users.get(i.who)?.name ?? 'Conta apagada'}`); x.db.chatMembers.patch(mid(c.id, i.who), { state: 'saiu' }); } x.db.chats.patch(c.id, { admins: i.do === 'admin' ? [...new Set([...c.admins, i.who])] : c.admins.filter((a) => a !== i.who) }); changed(x, [...chatIds(x, c), i.who], 'chats'); }),
  leaveChat: write('chats', obj({ id }), (x, i) => { const { c, m } = enter(x, i.id); if (c.group || c.kind === 'privada') ban('Desta conversa não se sai: podes arquivá-la ou limpá-la.'); x.db.chatMembers.patch(m.id, { state: 'saiu' }); const left = chatIds(x, c); if (!left.length) eraseChat(x, c.id); else if (c.owner === x.me) x.db.chats.patch(c.id, { owner: c.admins.find((a) => left.includes(a)) ?? left[0]!, admins: c.admins.filter((a) => a !== x.me) }); changed(x, [x.me, ...left], 'chats'); }),
  setChat: write('chats', obj({ id, muted: opt(int(-1, 24 * 365)), pinned: opt(bool), archived: opt(bool), locked: opt(bool), nick: opt(text(40)), clear: opt(bool), unread: opt(bool), lists: opt(list(text(24, 1), 10)) }), (x, i) => { const { c, m } = enter(x, i.id); if (i.pinned && x.db.chatMembers.by('user', x.me).filter((k) => k.pinned && k.chat !== c.id).length >= 5) throw new Fault('Já tens cinco conversas no topo. Tira uma primeiro.', 'limite'); x.db.chatMembers.put({ ...m, ...(i.muted !== undefined && { muted: i.muted < 0 ? 0 : i.muted === 0 ? 9e15 : x.now + i.muted * HOUR }), ...(i.pinned !== undefined && { pinned: i.pinned }), ...(i.archived !== undefined && { archived: i.archived }), ...(i.locked !== undefined && { locked: i.locked }), ...(i.nick !== undefined && { nick: i.nick || undefined }), ...(i.clear && { cleared: Math.max(x.now, c.last), read: Math.max(x.now, c.last) }), ...(i.unread && { read: Math.max(0, c.last - 1) }), ...(i.lists && { lists: [...new Set(i.lists)] }) } as T.ChatMemberRow); changed(x, [x.me], 'chats'); }),
  /** Marca tudo como lido. Os pedidos ficam de fora: quem pediu não deve saber que li. */
  /** Os canais de uma comunidade ficam todos lidos. */
  readChannels: write('chats', obj({ group: id }), (x, i) => { if (!memberOf(x, i.group)) return; for (const c of x.db.chats.by('group', i.group)) { const m = seat(x, c); if (m && m.read < c.last) x.db.chatMembers.put({ ...m, read: c.last, got: c.last }); } changed(x, [x.me], 'chats'); }),
  readAll: write('chats', none, (x) => { for (const m of x.db.chatMembers.by('user', x.me)) { const c = x.db.chats.get(m.chat); if (!c || m.state !== 'ativa' || m.read >= c.last || !seat(x, c)) continue; x.db.chatMembers.patch(m.id, { read: c.last, got: c.last }); changed(x, c.group ? [x.me] : chatIds(x, c), 'chats'); } }),
  answerRequest: write('chats', obj({ id, on: bool, block: opt(bool) }), (x, i) => { const { c, m } = enter(x, i.id), o = other(x, c); if (m.state !== 'pedido') return; if (i.on) x.db.chatMembers.patch(m.id, { state: 'ativa', read: Math.max(x.now, c.last) }); else x.db.chatMembers.patch(m.id, { state: 'saiu', cleared: Math.max(x.now, c.last) }); if (i.block && o) { part(x, x.me, o); if(!has(x,'bloqueia',x.me,o))link(x, 'bloqueia', x.me, o); } changed(x, [x.me, ...(o ? [o] : [])], 'chats', 'people', ...(i.block ? ['posts', 'reels'] as const : [])); }),

  sendMessage: write('chats', obj(SEND), (x, i) => {
    if(i.actor&&i.actor!==x.me)ban('A sessão mudou. Esta mensagem pertence a outra conta.');
    const { c, m: s } = enter(x, i.chat);
    // Uma mensagem reenviada depois de a rede falhar traz a mesma chave: se já chegou, não se repete.
    const mid0 = i.key ? `m-${x.me}-${i.key}` : newId('m'), twin = i.key ? x.db.messages.get(mid0) : undefined; if(twin){
      if(twin.from!==x.me||twin.chat!==c.id)throw new Fault('A chave de envio já pertence a outra conversa.','conflito');
      // A chave confirma a repetição, mas não permite voltar a receber conteúdo ocultado, limpo ou expirado.
      if(!visible(x,twin,s))throw new Fault('Esta mensagem já não está disponível.','nada');
      return messageView(x,c,twin,x.db.chatMembers.by('chat',c.id));
    } limit(x, 'mensagem', 60);
    communityWords(x,c.group,i.text);
    if (c.slow && i.at && i.at>x.now) ban('Não dá para agendar mensagens em modo lento.');
    if (c.slow && x.db.messages.by('chat',c.id).some(k=>k.from===x.me && k.kind!=='sistema' && k.at>x.now-30000)) throw new Fault('Modo lento. Espera 30 segundos entre mensagens.','limite');
    if (!canWrite(x, c, s)) ban(c.kind === 'difusao' ? 'Só quem administra escreve neste canal.' : 'Não podes escrever nesta conversa.'); if (c.secret && !i.cipher) ban('Numa conversa secreta só entram mensagens cifradas.'); if(i.cipher){if(!c.secret||i.text||i.poll||i.place||i.post||i.story||i.gif||i.note||i.once)ban('Uma mensagem cifrada não transporta conteúdo em claro.');if((i.media?.length??0)>1)ban('Só é permitido um anexo cifrado por mensagem.');for(const ref of i.media??[]){const f=need(x.db.media.get(ref.id));if(f.owner!==x.me||f.kind!=='ficheiro'||f.mime!=='application/octet-stream')ban('Anexo cifrado inválido ou não autorizado.');if(Object.keys(ref).some(k=>!['id','kind'].includes(k)))ban('Os metadados do anexo cifrado ficam dentro da cifra.');}}
    if(i.place&&(!canChatPlace(x,c,x.me)||i.forwarded||i.at&&i.at>x.now))ban('A localização só pode ser partilhada imediatamente numa conversa privada entre dois amigos adultos.');
    if(requestFull(x,c))ban('A tua mensagem já lá está. Quando a pessoa aceitar, podes escrever mais.');
    if (s.state === 'pedido') x.db.chatMembers.patch(s.id, { state: 'ativa' }); const o = c.kind === 'privada' ? other(x, c) : undefined;
    // A recusa não é reaberta pelo remetente: a própria pessoa pode retomar pelo perfil.
    // A mesma mensagem a muitos desconhecidos é spam, venha de uma pessoa ou de um programa.
    if (o && !i.cipher && i.text.length > 15 && !friends(x, x.me, o)) { const f = fold(i.text), to = new Set(x.db.chatMembers.by('user', x.me).filter((k) => k.chat !== c.id && x.db.chats.get(k.chat)?.kind === 'privada' && !friends(x, x.me, other(x, x.db.chats.get(k.chat)!) ?? '') && x.db.messages.by('chat', k.chat).some((n) => n.from === x.me && n.at > x.now - DAY && fold(n.text) === f)).map((k) => k.chat)); if (to.size >= 4) throw new Fault('Já enviaste esta mensagem a várias pessoas que não conheces. Escreve a cada uma o que lhe queres dizer.', 'limite'); }
    if (c.kind !== 'privada' && ALL.test(i.text) && !canAll(x, c)) ban(`Em conversas com mais de ${CROWD} pessoas, só quem administra pode chamar @todos.`);
    if (!i.text && !i.media?.length && !i.poll && !i.place && !i.post && !i.cipher && !i.gif) throw new Fault('Escreve uma mensagem.'); if (i.poll && !i.text) throw new Fault('Escreve a pergunta da sondagem.'); if (i.post && !seesPost(x, need(x.db.posts.get(i.post)))) ban('Esta publicação já não está cá, ou não a podes ver.'); if(i.reply){const r=x.db.messages.get(i.reply),home=r&&x.db.chats.get(r.chat),at=home&&seat(x,home);if(!r||!home||!at||!canInteractMessage(x,home,r,at))return ban('Essa mensagem não está disponível.');
      // Responder em privado: só a quem escreveu a mensagem, e só a partir de um grupo que não seja secreto.
      if(r.chat!==c.id&&(o===undefined||o!==r.from||c.secret||home.kind==='privada'||home.secret||r.kind==='sistema'))ban('Essa mensagem não está disponível.');} if (i.at && i.at > x.now + 365 * DAY) throw new Fault('Só dá para agendar até um ano.');
    const media = (i.media ?? []).map((k) => useMedia(x, k)), later = i.at && i.at > x.now ? i.at : undefined, kind: T.MessageKind = i.cipher ? 'cifrada' : i.gif ? 'gif' : i.kind === 'voz' && media[0]?.kind === 'audio' ? 'voz' : i.poll ? 'sondagem' : i.place ? 'local' : i.post ? 'publicacao' : i.kind === 'autocolante' ? 'autocolante' : i.kind === 'recado' ? 'recado' : 'texto';
    if (kind === 'recado' && (media.length !== 1 || media[0]!.kind !== 'video' || i.text || i.once)) throw new Fault('Um recado em vídeo leva só o vídeo.'); if (kind === 'recado' && (media[0]!.dur ?? 0) > NOTE_SECS + 2) throw new Fault(`Um recado em vídeo leva até ${NOTE_SECS} segundos.`); if (kind === 'autocolante' && media.length && (media.length > 1 || media[0]!.kind !== 'foto' || i.text)) throw new Fault('Um autocolante leva só uma imagem.');
    // O texto da nota vem da própria nota, nunca de quem responde.
    const about = i.note && o ? x.db.users.get(o) : undefined, said = about && noteOf(x, about);
    // O relógio da conversa nunca anda para trás, mesmo com duas mensagens no mesmo milésimo.
    const at = later ?? Math.max(x.now, c.last + 1), m = x.db.messages.put({ id: mid0, chat: c.id, from: x.me, at, kind, text: i.cipher ?? (i.gif || (i.once && kind === 'voz') ? '' : i.text), media, ...(i.gif && { gif: i.gif as T.Words }), opened: [], hiddenFor: [], starred: [], ...(i.reply && { reply: i.reply }), ...(i.forwarded && { forwarded: true }), ...(i.poll && { poll: newPoll(i.poll, later ?? x.now) }), ...(i.place && { place: {lat:i.place.lat,lng:i.place.lng,...(i.place.label&&{label:i.place.label}), ...(i.place.live && { live: x.now + i.place.live * 6e4 }) } as T.MessageRow['place'] }), ...(i.post && { post: i.post }), ...(i.story && { story: i.story }), ...(said && { note: said.text }), ...(i.once && media.length === 1 && { once: true }), ...(c.vanish && { until: at + c.vanish * HOUR }), ...(later && { due: later }) });
    if (!later) { x.db.chatMembers.put({ ...x.db.chatMembers.get(s.id) ?? s, read: at, got: at, state: 'ativa' }); deliver(x, c, m); if (c.group) for (const h of mentions(m.text)) { const u = x.db.users.by('handle', h)[0]; if (u && seat(x, c, u.id) && allows(x,u.id,u.settings.mencoes)) notify(x, u.id, 'mencao', { href: `/grupos/${c.group}/canais/${c.id}`, key: c.id, text: m.text.slice(0, 120) }); } } else changed(x, [x.me], 'chats');
    return messageView(x, c, m, x.db.chatMembers.by('chat', c.id));
  }),
  /** O remetente pode restabelecer o envelope de um anexo E2E antigo, sem revelar a chave. */
  bindSecretAttachment:write('chats',obj({message:id,file:id}),(x,i)=>{const m=need(x.db.messages.get(i.message)),{c,m:seat0}=enter(x,m.chat);if(!c.secret||m.kind!=='cifrada'||m.from!==x.me||m.deleted||!visible(x,m,seat0)||seat0.state!=='ativa')ban('Não podes alterar o envelope desta mensagem.');const f=need(x.db.media.get(i.file));if(f.owner!==x.me||f.kind!=='ficheiro'||f.mime!=='application/octet-stream')ban('Anexo cifrado inválido ou não autorizado.');if(m.media.length){if(m.media[0]?.id===f.id)return;throw new Fault('Esta mensagem já tem um anexo associado.','conflito');}x.db.messages.patch(m.id,{media:[{id:f.id,kind:'ficheiro',name:f.name,size:f.size}]});changed(x,chatIds(x,c),'chats');}),
  forward: write('chats', obj({ id, to: list(id, 20, 1), kind: opt(one('conversa', 'pessoa')) }), (x, i) => { const m = need(x.db.messages.get(i.id)), { m: access } = enter(x, m.chat); if (!visible(x, m, access) || access.state !== 'ativa' || m.due) ban('Esta mensagem não está disponível.'); if (guarded(x.db.chats.get(m.chat)!)) ban('Nesta conversa não se reencaminham mensagens.'); if (m.place || m.kind==='local' || m.once || m.deleted || ['cifrada', 'jogo', 'marcada', 'chamada', 'sistema'].includes(m.kind)) ban('Esta mensagem não se pode reencaminhar.'); const hops = (m.hops ?? Number(!!m.forwarded)) + 1; if (hops > FAR && i.to.length > 1) ban('Esta mensagem já passou por muitas conversas. Só dá para a enviar a uma de cada vez.'); limit(x, 'reencaminhar', 30); for (const t of new Set(i.to)) { const c = i.kind === 'pessoa' ? openPrivate(x, t) : enter(x, t).c, s = seat(x, c); if (!s || !canWrite(x, c, s) || c.secret || requestFull(x,c)) continue; const k = x.db.messages.put({ id: newId('m'), chat: c.id, from: x.me, at: Math.max(x.now, c.last + 1), kind: m.kind === 'sondagem' ? 'texto' : m.kind, text: m.text, media: m.media.map(withoutMediaTags), forwarded: true, hops, opened: [], hiddenFor: [], starred: [], ...(m.place && { place: m.place }), ...(m.post && { post: m.post }), ...(m.gif && { gif: m.gif }), ...(c.vanish && { until: x.now + c.vanish * HOUR }) }); deliver(x, c, k); } }),
  editMessage: write('chats', obj({ id, text: text(8000, 1), cipher: opt(raw(40000)) }), (x, i) => { const m = need(x.db.messages.get(i.id)), { c,m:access } = enter(x, m.chat); communityWords(x,c.group,i.text); if(access.state!=='ativa'||!canWrite(x,c,access)||!visible(x,m,access))ban('Não podes editar esta mensagem.');if(m.kind==='cifrada'&&(!c.secret||!i.cipher||i.text!=='.')||m.kind!=='cifrada'&&!!i.cipher)ban('O conteúdo desta mensagem não corresponde à proteção da conversa.');if (m.from !== x.me || m.deleted || !['texto', 'cifrada', 'sondagem'].includes(m.kind)) ban('Só dá para editar as tuas mensagens de texto e as perguntas das tuas sondagens.'); if (m.poll?.until && m.poll.until < x.now) ban('Esta sondagem já fechou.'); if (x.now - m.at > 15 * 6e4 && !m.due) ban('Só dá para editar nos primeiros 15 minutos.'); x.db.messages.patch(m.id, m.due ? { text: i.cipher ?? i.text } : { text: i.cipher ?? i.text, edited: x.now, ...(m.kind !== 'cifrada' && m.text !== i.text && { was: [...m.was ?? [], { text: m.text, at: m.edited ?? m.at }].slice(-10) }) }); changed(x,messageAudience(x,c,x.me), 'chats'); }),
  /** A minha etiqueta neste grupo. Cada um só mexe na sua, e toda a gente a vê. Vazia, tira-a. */
  setMyTag: write('chats', obj({ id, tag: text(24) }), (x, i) => { const { c, m } = enter(x, i.id); if (c.kind === 'privada' || c.group || m.state !== 'ativa') ban('As etiquetas são para conversas de grupo.'); x.db.chatMembers.patch(m.id, { tag: i.tag || undefined }); changed(x, chatIds(x, c), 'chats'); }),
  /** Fechar a sondagem antes da hora: quem a fez ou quem administra. */
  closeChatPoll: write('chats', obj({ id }), (x, i) => { const m = need(x.db.messages.get(i.id)), { c, m: access } = enter(x, m.chat); const k = need(m.poll, 'Esta sondagem já não existe.'); if (m.deleted || m.due || !visible(x, m, access)) ban('Esta sondagem não está disponível.'); if (m.from !== x.me && !isAdmin(x, c)) ban('Só quem fez a sondagem ou administra a conversa a pode fechar.'); if (k.told || (k.until && k.until < x.now)) return; endPoll(x, c, m, x.now - 1); }),
  deleteMessage: write('chats', obj({ id, all: bool }), (x, i) => { const m = need(x.db.messages.get(i.id)), { c } = enter(x, m.chat); if (!i.all) x.db.messages.patch(m.id, { hiddenFor: [...m.hiddenFor, x.me] }); else { if (m.from !== x.me && !isAdmin(x, c)) ban('Só podes apagar para todos as tuas mensagens.'); if (m.due) x.db.messages.del(m.id); else x.db.messages.patch(m.id,tombstone); x.db.reactions.by('target',m.id).forEach(r=>x.db.reactions.del(r.id)); freeMedia(x, m.media.map((k) => k.id)); if (c.pinned.includes(m.id)) x.db.chats.patch(c.id, withPins(c, c.pinned.filter((p) => p !== m.id))); } changed(x, i.all ? chatIds(x, c) : [x.me], 'chats'); }),
  /** Várias mensagens de uma vez, só do meu lado: apagar para mim, voltar atrás e pôr ou tirar estrelas. */
  manyMessages: write('chats', obj({ ids: list(id, 100, 1), do: one('apagar', 'repor', 'estrela', 'semEstrela') }), (x, i) => {
    const but=(l:string[])=>l.filter(u=>u!==x.me);
    // Validate the entire selection before any write, including the hidden
    // state used for undo. A guessed or stale ID must not leave a partial edit.
    const rows=[...new Set(i.ids)].map(k=>{
      const m=x.db.messages.get(k), c=m&&x.db.chats.get(m.chat), access=c&&seat(x,c);
      if(!m||!access||m.due) return ban('Uma mensagem já não está disponível.');
      const unhidden={...m,hiddenFor:but(m.hiddenFor)};
      const personalHide=i.do==='apagar'||i.do==='repor';
      const allowed=personalHide?visible(x,unhidden,access):
        i.do==='semEstrela'&&m.starred.includes(x.me)||access.state==='ativa'&&!m.deleted&&visible(x,m,access);
      if(!allowed)return ban('Uma mensagem já não está disponível.');
      return m;
    });
    for(const m of rows)x.db.messages.patch(m.id,
      i.do==='apagar'?{hiddenFor:[...but(m.hiddenFor),x.me]}:i.do==='repor'?{hiddenFor:but(m.hiddenFor)}:
      {starred:i.do==='estrela'?[...but(m.starred),x.me]:but(m.starred)});
    changed(x,[x.me],'chats');
  }),
  /** Quem está na conversa, todos ou os que tenham este nome. */
  getChatPeople: read('chats', obj({ id, q: opt(text(40)) }), (x, i) => {
    const { c } = enter(x, i.id), f = fold(i.q ?? '').trim(), lead = (u: string) => (u === c.owner ? 2 : c.admins.includes(u) ? 1 : 0); if (c.kind === 'privada') ban('Isto é só para conversas de grupo.');
    const all = chatIds(x, c).filter((u) => u === x.me || !c.group || isAdmin(x, c) || visibleChannelAssociation(x, c, u)).flatMap((u) => { const r = x.db.users.get(u); return r && (!f || fold(r.name).includes(f) || fold(r.handle).includes(f)) ? [r] : []; }).sort((a, b) => (c.group ? 0 : lead(b.id) - lead(a.id)) || a.name.localeCompare(b.name, 'pt'));
    return { n: all.length, people: all.slice(0, 200).map((u) => ({ person: person(x, u.id), ...(!c.group && lead(u.id) && { lead: lead(u.id) === 2 ? 'dono' as const : 'admin' as const }) })) };
  }),
  /** Os autocolantes que a pessoa recortou das suas fotografias. */
  getStickers: read('me', none, (x) => need(x.db.users.get(x.me)).stickers ?? []),
  saveSticker: write('me', obj({ id }), (x, i) => {
    limit(x, 'autocolante', 40, HOUR); const m = withoutMediaTags(useMedia(x, { id: i.id, kind: 'foto' })), u = need(x.db.users.get(x.me)), mine = (u.stickers ?? []).filter((k) => k.id !== m.id); if (m.kind !== 'foto') throw new Fault('Um autocolante é feito de uma fotografia.'); if (m.size! > 2_000_000) throw new Fault('O autocolante ficou grande demais. Recorta uma parte mais pequena.');
    if (mine.length >= STICKERS_MAX) throw new Fault(`Já tens ${STICKERS_MAX} autocolantes. Apaga algum primeiro.`, 'limite'); x.db.users.patch(x.me, { stickers: [m, ...mine] }); changed(x, [x.me], 'me'); return m;
  }),
  /** Sai da minha lista. Nas conversas onde já o enviei continua a ver-se. */
  dropSticker: write('me', obj({ id }), (x, i) => { const u = need(x.db.users.get(x.me)); if (!u.stickers?.some((k) => k.id === i.id)) return; x.db.users.patch(x.me, { stickers: u.stickers.filter((k) => k.id !== i.id) }); freeMedia(x, [i.id]); changed(x, [x.me], 'me'); }),
  /** O que ainda não saiu, de todas as conversas. */
  getScheduled: read('chats', none, (x) => x.db.messages.by('due', 'sim').filter((m) => m.from === x.me).flatMap((m) => { const c = x.db.chats.get(m.chat), s = c && seat(x, c); return c && s ? [{ chat: chatView(x, c, s), message: messageView(x, c, m, []) }] : []; }).sort((a, b) => a.message.at - b.message.at)),
  /** Muda a hora de uma mensagem agendada. Sem hora, segue já. */
  moveScheduled: write('chats', obj({ id, at: opt(int(0, 9e15)) }), (x, i) => { const m = need(x.db.messages.get(i.id)); if (m.from !== x.me || !m.due) ban('Esta mensagem já seguiu.'); const {c,m:access}=enter(x,m.chat);if(access.state!=='ativa'||!canWrite(x,c,access))ban('Não podes enviar nesta conversa.'); if (i.at === undefined) return void release(x, m,true); if (i.at <= x.now) throw new Fault('Essa hora já lá vai. Escolhe outra.'); if (i.at > x.now + 365 * DAY) throw new Fault('Só dá para agendar até um ano.'); const lifetime=scheduledLifetime(m,c); x.db.messages.patch(m.id, { due: i.at, at: i.at, ...(m.poll?.until && { poll: { ...m.poll, until: i.at + (m.poll.until - m.at) } }), termsHold:undefined, until:Number.isFinite(lifetime)?i.at+lifetime:undefined }); changed(x, [x.me], 'chats'); }),
  /** Uma das seis reações da casa ou um emoji qualquer. Cada pessoa tem uma por mensagem. */
  reactMessage: write('chats', obj({ id, kind: opt(reaction) }), (x, i) => { const m = need(x.db.messages.get(i.id)), { c,m:access } = enter(x, m.chat), k = `${m.id}:${x.me}`; if(!canInteractMessage(x,c,m,access))ban('Esta mensagem não está disponível.'); if (i.kind) x.db.reactions.put({ id: k, target: m.id, user: x.me, kind: i.kind as T.Reaction, at: x.now }); else x.db.reactions.del(k); changed(x,messageAudience(x,c,x.me),'chats'); }),
  setMessage: write('chats', obj({ id, starred: opt(bool), pinned: opt(bool), /** Dias que fica fixada. Sem número, até a tirarem. */ days: opt(int(1, 30)) }), (x, i) => {
    const m=x.db.messages.get(i.id), c=m&&x.db.chats.get(m.chat), access=c&&seat(x,c);
    if(!m||!c||!access||access.state!=='ativa'||m.deleted||m.due||!visible(x,m,access))return ban('Esta mensagem não está disponível.');
    if(i.pinned!==undefined){
      if(!canInteractMessage(x,c,m,access))ban('Esta mensagem não está disponível.');
      if(c.kind!=='privada'&&!isAdmin(x,c)&&!c.can?.fixar)ban('Só quem administra fixa mensagens.');
    }
    // A pin denied by permissions must not first change the personal star.
    if(i.starred!==undefined)x.db.messages.patch(m.id,{starred:i.starred?[...new Set([...m.starred,x.me])]:m.starred.filter(u=>u!==x.me)});
    if(i.pinned!==undefined){const rest=pinsOf(x,c).filter(p=>p!==m.id),{[m.id]:_was,...dates}=c.pinUntil??{};x.db.chats.patch(c.id,withPins({...c,pinUntil:dates},i.pinned?[m.id,...rest].slice(0,5):rest,i.pinned&&i.days?{[m.id]:x.now+i.days*DAY}:{}));}
    changed(x,i.pinned!==undefined?chatIds(x,c):[x.me],'chats');
  }),
  /** Localização em tempo real: a posição muda na própria mensagem até ao fim do prazo. */
  movePlace: write('chats', obj({ id, lat: opt(num(-90, 90)), lng: opt(num(-180, 180)), stop: opt(bool) }), (x, i) => { const m = need(x.db.messages.get(i.id)),c=x.db.chats.get(m.chat); if(m.from!==x.me)ban('Esta partilha não é tua.'); if(i.stop){if(m.place){x.db.messages.patch(m.id,{place:undefined});if(c)changed(x,chatIds(x,c),'chats');}return;} if(i.lat===undefined||i.lng===undefined)throw new Fault('Indica a localização atual.');if(!c)return ban('Esta partilha já acabou.');if(!m.place?.live||!currentChatPlace(x,c,m)||!seat(x,c))return ban('Esta partilha já acabou.'); x.db.messages.patch(m.id,{place:{...m.place!,lat:i.lat,lng:i.lng}});changed(x,chatIds(x,c),'chats'); }),
  /** O que é para ver ou ouvir uma vez só é entregue aqui, e nunca mais. */
  openOnce: write('chats', obj({ id }), (x, i) => { const m = need(x.db.messages.get(i.id)), { c, m: access } = enter(x, m.chat); if (!canInteractMessage(x,c,m,access) || !m.media.length) ban('Esta mensagem não está disponível.'); if (!m.once || m.from === x.me || m.opened.includes(x.me) || m.deleted) ban(m.media[0]?.kind === 'audio' ? 'Esta mensagem já foi ouvida.' : m.media[0]?.kind === 'video' ? 'Este vídeo já foi visto.' : 'Esta fotografia já foi vista.'); x.db.messages.patch(m.id, { opened: [...m.opened, x.me], openedAt: { ...m.openedAt, [x.me]: x.now } }); const files = m.media.map((k) => k.id); if (chatIds(x, c).every((u) => u === m.from || u === x.me || m.opened.includes(u))) x.env.after(60_000, () => { files.forEach((f) => x.db.media.del(f)); x.env.dropMedia(files); }); changed(x, chatIds(x, c), 'chats'); return withoutMediaTags(m.media[0]!); }),
  markRead: write('chats', obj({ id }), (x, i) => { const { c, m } = enter(x, i.id); if (m.read >= c.last && x.db.chatMembers.has(m.id)) { /* Só as reações ficaram por ver: mais ninguém precisa de saber. */ x.db.chatMembers.patch(m.id, { looked: x.now }); changed(x, [x.me], 'chats'); return; } x.db.chatMembers.put({ ...m, read: c.last, got: c.last, looked: x.now }); changed(x, c.group ? [x.me] : chatIds(x, c), 'chats'); }),
  typing: write('chats', obj({ id }), (x, i) => { const { c, m } = enter(x, i.id); /* Quem não mostra quando está, ou ainda não aceitou a conversa, também não mostra que escreve. */ if (!canWrite(x,c,m) || minor(x,x.db.users.get(x.me)!) || !x.db.users.get(x.me)!.settings.online || m.state === 'pedido') return; let t = typing.get(x.db); if (!t) typing.set(x.db, t = new Map()); t.set(c.id, { who: x.me, at: x.now }); x.env.emit(chatIds(x, c).filter((u) => u !== x.me && !blocked(x, x.me, u) && visibleChannelAssociation(as(x,u),c,x.me)), { t: 'escreve', chat: c.id, who: x.me }); }),
  searchMessages: read('chats', obj({ q: text(80, 1), chat: opt(id) }), (x, i) => { const f = fold(i.q), rows: { chat: T.Chat; message: T.Message; /** O que se disse logo antes, para se perceber a conversa. */ before?: { who: string; text: string } }[] = []; for (const s of x.db.chatMembers.by('user', x.me)) { const c = x.db.chats.get(s.chat); if (!c || (i.chat && c.id !== i.chat) || (s.locked && !i.chat) || /* O que ficou nos antigos canais das comunidades está guardado, mas já não tem onde se abrir. */ (c.group && !i.chat) || !seat(x, c)) continue; const all = list0(x, c, s).filter((m) => m.kind !== 'cifrada' && !m.deleted); all.forEach((m, k) => { if (!fold(m.text).includes(f)) return; const b = i.chat ? all[k - 1] : undefined; rows.push({ chat: chatView(x, c, s), message: messageView(x, c, m, []), ...(b?.text && b.kind !== 'sistema' && !b.once && { before: { who: b.from === x.me ? '' : person(x, b.from).name, text: clip(b.text, 90) } }) }); }); } return rows.sort((a, b) => b.message.at - a.message.at).slice(0, 60); }),
  getShared: read('chats', obj({ id }), (x, i) => { const { c, m } = enter(x, i.id), all = list0(x, c, m).filter((k) => !k.once && !k.deleted && k.kind !== 'cifrada' && k.kind !== 'autocolante').reverse(), media = all.flatMap((k) => k.media.map(withoutMediaTags)); return { media: media.filter((k) => k.kind === 'foto' || k.kind === 'video').slice(0, 60), files: media.filter((k) => k.kind === 'ficheiro').slice(0, 200), audio: all.flatMap((k) => k.media.filter((m) => m.kind === 'audio').map((m) => ({ media: withoutMediaTags(m), at: k.at, id: k.id, from: person(x, k.from) }))).slice(0, 60), links: all.filter((k) => k.kind !== 'cifrada').flatMap((k) => links(k.text)).slice(0, 200) }; }),
  getStarred: read('chats', none, (x) => x.db.chatMembers.by('user', x.me).flatMap((s) => { const c = x.db.chats.get(s.chat); return !c || s.locked || !seat(x, c) || !!c.group ? [] : list0(x, c, s).filter((m) => !m.deleted&&m.starred.includes(x.me)).map((m) => ({ chat: chatView(x, c, s), message: messageView(x, c, m, []) })); }).sort((a, b) => b.message.at - a.message.at)),
  inviteLink: write('chats', obj({ id, on: bool, /** Dias que a ligação dura. Sem número, não acaba. */ days: opt(int(1, 90)) }), (x, i) => { const { c } = enter(x, i.id); if (eventChatRefs(x,c).length || c.group || c.kind === 'privada' || !isAdmin(x, c)) ban('Esta conversa não permite ligações gerais de convite.'); const invite = i.on ? newId('') : undefined; x.db.chats.patch(c.id, { invite, inviteUntil: i.on && i.days ? x.now + i.days * DAY : undefined, asks: c.asks?.filter((u) => c.club?.state === 'ligado' && !!memberOf(x, c.club.group, u)) }); changed(x, [x.me,...c.asks??[]], 'chats','notices'); return { invite }; }),
  joinInvite: write('chats', obj({ invite: id }), (x, i) => { const c = need(x.db.chats.by('invite', i.invite)[0], 'Esta ligação de convite já não funciona.'); if (!chatAdmission(x,c,x.me)) ban('Não podes entrar nesta conversa.'); if (!seat(x, c) && (c.inviteUntil ?? Infinity) <= x.now) ban('Esta ligação de convite já passou do prazo. Pede uma nova.'); return admit(x, c, 'entrou pela ligação de convite'); }),
  /** Conversa secreta: aqui só passa a chave pública de cada dispositivo. As privadas nunca saem de lá. */
  putKey: write('chats', obj({ id, key: raw(2000) }), async (x, i) => {
    // Para ler conversas cifradas, permitir só a chave pública real, não texto arbitrário
    // disfarçado como chave. Nunca receber a chave privada ou alterar o formato ECDH.
    if(termsPending(x)){
      try {
        if(!/^[A-Za-z0-9+/]{87}=$/.test(i.key))throw Error();
        const raw=Uint8Array.from(atob(i.key),k=>k.charCodeAt(0));
        if(raw.length!==65||raw[0]!==4||btoa(String.fromCharCode(...raw))!==i.key)throw Error();
        await crypto.subtle.importKey('raw',raw,{name:'ECDH',namedCurve:'P-256'},false,[]);
      }catch{throw new Fault('Chave pública inválida.');}
      x=x.refreshSession?.()??x;
    }
    const { c, m } = enter(x, i.id); if (!c.secret) ban('Esta conversa não é secreta.'); if (m.keys === i.key) return; if (m.keys) system(x, c, 'mudou de aparelho: confirmem de novo o código de segurança'); x.db.chatMembers.patch(m.id, { keys: i.key }); changed(x, chatIds(x, c), 'chats'); }),
};

const scheduledLifetime = (m:T.MessageRow,c:T.ChatRow) => Math.min(m.until === undefined ? Infinity : Math.max(0,m.until-m.at),c.vanish ? c.vanish*HOUR : Infinity);
function release(x: Ctx, m: T.MessageRow, deliberate=false) {
  const c = x.db.chats.get(m.chat), y = as(x, m.from), author = x.db.users.get(m.from);
  if (!c || !author) return x.db.messages.del(m.id);
  if(termsPending(y)){if(!m.termsHold){x.db.messages.patch(m.id,{termsHold:true,due:HELD_TERMS_DUE});changed(y,[m.from],'chats');}return;}
  if(m.termsHold&&!deliberate)return;
  if (!active(x, author) || author.memorial || paused(y, author)) return;
  const s = seat(y,c);
  if (!s || !canWrite(y,c,s)) return x.db.messages.del(m.id);
  if (c.group && frozenFor(y, x.db.groups.get(c.group))) return;
  const { due: _d, termsHold:_h, until, ...rest } = m, at = Math.max(x.now, c.last + 1);
  // A delay does not consume the lifetime of an undelivered temporary message.
  // Never extend a shorter lifetime requested at scheduling time.
  const lifetime = scheduledLifetime(m,c);
  deliver(y,c,x.db.messages.put({ ...rest, at, ...(Number.isFinite(lifetime) && { until: at + lifetime }) }));
}
/** Mensagens agendadas e temporárias. */
/** Fecha a sondagem e deixa na conversa uma linha com o resultado. Quantos votos, nunca de quem. */
function endPoll(x: Ctx, c: T.ChatRow, m: T.MessageRow, until: number) {
  const k = m.poll!, votes = x.db.votes.by('target', m.id).filter((v) => !!seat(x, c, v.user)), n = k.options.map((o) => votes.filter((v) => v.options.includes(o.id)).length), top = Math.max(...n), won = k.options.filter((_, j) => n[j] === top).map((o) => `«${o.label}»`);
  x.db.messages.patch(m.id, { poll: { ...k, until, told: true } });
  const ask = m.text.length > 80 ? `${m.text.slice(0, 79)}…` : m.text, end = !votes.length ? 'Ninguém votou.' : won.length > 1 ? `Empate entre ${won.slice(0, -1).join(', ')} e ${won.at(-1)}, com ${top} ${top === 1 ? 'voto' : 'votos'} cada.` : `Ganhou ${won[0]}, com ${top} de ${votes.length} ${votes.length === 1 ? 'voto' : 'votos'}.`;
  system(as(x, m.from), c, `perguntou «${ask}». ${end}`, c.vanish ? x.now + c.vanish * HOUR : undefined); changed(x, chatIds(x, c), 'chats');
}
/** As sondagens das conversas que chegaram à hora marcada. */
export function closeChatPolls(x: Ctx) { for (const m of x.db.messages.by('poll', 'aberta')) { if (m.poll!.until! > x.now) continue; const c = x.db.chats.get(m.chat); if (c) endPoll(x, c, m, m.poll!.until!); } }
export function releaseMessages(x: Ctx) {
  for(const m of x.db.messages.all())if(m.place&&!currentChatPlace(x,x.db.chats.get(m.chat),m)){x.db.messages.patch(m.id,{place:undefined});const c=x.db.chats.get(m.chat);if(c)changed(x,chatIds(x,c),'chats');}
  for (const m of x.db.messages.by('due', 'sim')) if (m.due! <= x.now) release(x, m);
  // Uma fixada que passou do prazo volta a ser uma mensagem como as outras.
  for (const c of x.db.chats.all()) if (c.pinUntil && pinsOf(x, c).length < c.pinned.length) { x.db.chats.patch(c.id, withPins(c, pinsOf(x, c))); changed(x, chatIds(x, c), 'chats'); }
  const gone = x.db.messages.by('until', 'sim').filter((m) => !m.due && m.until! <= x.now); for (const m of gone) { x.db.messages.del(m.id); freeMedia(x, m.media.map((k) => k.id)); } for (const c of new Set(gone.map((m) => m.chat))) { const r = x.db.chats.get(c); if (r) changed(x, chatIds(x, r), 'chats'); }
}
/** A conversa de um encontro que já lá vai arruma-se sozinha duas semanas depois de se calar. Uma mensagem nova trá-la de volta. */
export function hushEventChats(x: Ctx) {
  for (const e of x.db.events.all()) { const c = e.chat && !e.hushed ? x.db.chats.get(e.chat) : undefined; if (!c || e.days || Math.max(e.until ?? e.at, e.at, c.last) > x.now - 14 * DAY) continue; x.db.events.patch(e.id, { hushed: true }); const all = x.db.chatMembers.by('chat', c.id).filter((s) => s.state === 'ativa' && !s.pinned && !s.archived); for (const s of all) x.db.chatMembers.patch(s.id, { archived: true }); changed(x, all.map((s) => s.user), 'chats'); }
}
