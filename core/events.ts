import { termsPending } from './termsGate';
// Encontros: marcar, escolher o dia em conjunto, lugares, quem leva o quê, conversa, álbum, repetição e a ida à terra.
import { chatIds, ROOM, sit, system } from './chats';
import { answerCafe, company, dropQuietly, isCafe } from './cafe';
import { active, age, as, ban, blocked, canInvitePerson, canSeeGroup, changed, friendIds, friends, guardOf, limit, minor, memberOf, need, notify, own, person, rank, sealedFor, read, write, idFor, onceKey, visibleCity, type Ctx } from './ctx';
import { memberIds } from './groups';
import { bool, Fault, id, int, list, obj, one, opt, text, url } from './schema';
import { mediaIn, useMedia, withoutMediaTags } from './stories';
import { holiday, LATE } from './sinais';
import { clip, DAY, day, fold, HOUR, newId } from './text';
import type * as T from './types';

export const isHost = (x: Ctx, e: T.EventRow) => e.host === x.me || !!e.co?.includes(x.me) || (!!e.group && rank(memberOf(x, e.group)) >= 2);
const href = (e: T.EventRow) => `/eventos/${e.id}`, answer = (x: Ctx, e: T.EventRow, who = x.me) => {const state=x.db.rsvps.get(`${e.id}:${who}`)?.state;return state==='convidado'&&!validEventInvite(x,e,who)?undefined:state;};
const crowd = (x: Ctx, e: T.EventRow) => x.db.rsvps.by('event', e.id).map((r) => r.user), IN: T.RsvpRow['state'][] = ['vou', 'talvez', 'espera'];
/** Sem hora de acabar, um encontro dura três horas. Com o dia por escolher, vale até passar o último dos dias propostos. */
export const endOf = (e: T.EventRow) => (e.days ? Math.max(...e.days.map((d) => d.at)) + 3 * HOUR : e.until ?? e.at + 3 * HOUR);
function groupEventAccess(x:Ctx,e:T.EventRow){
 if(!e.group)return true;
 const g=x.db.groups.get(e.group);
 return !!g && e.made>=sealedFor(x,g) && x.db.members.get(g.id+':'+x.me)?.state!=='banido' && (g.privacy==='publico'||!!memberOf(x,g.id));
}
// Convites antigos não conservam autorização. O RSVP não guarda o autor do convite,
// pelo que a autorização atual do organizador é também necessária.
function eventInviteAllowed(x:Ctx,e:T.EventRow,who:string){
 const y=as(x,who),u=x.db.users.get(who),h=x.db.users.get(e.host);
 return !e.cancelled&&endOf(e)>=x.now&&groupEventAccess(y,e)&&groupEventAccess(as(x,e.host),e)&&canInvitePerson(as(x,e.host),who)
   &&(!x.env.requireGuardianVerification||(age(u?.birth??'',x.now)>=18&&age(h?.birth??'',x.now)>=18));
}
export function validEventInvite(x:Ctx,e:T.EventRow,who=x.me){
 return x.db.rsvps.get(`${e.id}:${who}`)?.state==='convidado'&&eventInviteAllowed(x,e,who);
}
// Um RSVP histórico ou um coorganizador não conserva acesso a uma comunidade revogada.
export const seesEvent = (x: Ctx, e: T.EventRow) => groupEventAccess(x,e) && (e.host === x.me || (!!answer(x,e) && (!blocked(x, x.me, e.host) || IN.includes(answer(x,e)!))) || (!blocked(x, x.me, e.host) && active(x, x.db.users.get(e.host)) && (e.group ? !!x.db.groups.get(e.group) && canSeeGroup(x, x.db.groups.get(e.group)!) : e.audience === 'publico' || (e.audience === 'amigos' && friends(x, x.me, e.host)))));
export const eventRow = (x: Ctx, eid: string) => { const e = need(x.db.events.get(eid), 'Este encontro já não existe.'); if (!seesEvent(x, e)) throw new Fault('Não encontrámos este encontro.', 'nada'); return e; };
// O endereço e a ligação do encontro têm audiência mais restrita que a ficha.
export function eventLocationVisible(x:Ctx,e:T.EventRow){
 return eligibleParticipation(x,e,x.me)&&(isHost(x,e)||answer(x,e)==='vou');
}
// Presença num encontro não autoriza por si só a divulgação da associação.
export function eventAssociationVisible(x:Ctx,e:T.EventRow,who:string){
 if(!seesEvent(x,e))return false;
 if(who===x.me||isHost(x,e))return true;
 const u=x.db.users.get(who),state=answer(x,e,who);
 return active(x,u)&&!u.memorial&&!blocked(x,x.me,who)&&seesEvent(as(x,who),e)
   &&(state==='vou'||state==='talvez')
   &&((friends(x,x.me,who)&&friends(x,who,x.me))||(age(u.birth,x.now)>=18&&!u.settings.privado));
}
// Uma decisão automática não deve transformar uma participação histórica em nova autorização.
export const eligibleParticipation=(x:Ctx,e:T.EventRow,who:string)=>{
 const u=x.db.users.get(who),h=x.db.users.get(e.host);
 return active(x,u)&&!u.memorial&&active(x,h)&&!h.memorial&&(!x.env.requireGuardianVerification||(age(u.birth,x.now)>=18&&age(h.birth,x.now)>=18))&&seesEvent(as(x,who),e)
   &&(who===e.host||!blocked(x,who,e.host));
};
/** Quantas pessoas leva consigo. As respostas antigas só diziam se levava alguém. */
const brings = (r:T.RsvpRow) => r.guest ? r.n ?? 1 : 0;
/** Quantas se podem levar. Sem nada escolhido, uma. */
export const plusOf = (e:T.EventRow) => e.plus ?? 1;
/** Os lugares tomados, com acompanhantes e com quem respondeu sem conta. */
export const occupied = (x:Ctx,e:T.EventRow) => x.db.rsvps.by('event',e.id).reduce((n,r)=>n+(r.state==='vou'?1+brings(r):0),outsIn(e));
const outsIn = (e:T.EventRow) => (e.outs ?? []).reduce((n,o)=>n+(o.state==='vou'?1+o.n:0),0);
export function eventView(x: Ctx, e: T.EventRow): T.EventView {
  const confirmed = eventLocationVisible(x,e), own = x.db.rsvps.get(e.id+':'+x.me);
  const all = x.db.rsvps.by('event', e.id), of = (s: T.RsvpRow['state']) => all.filter((r) => r.state === s), going = of('vou'), g = e.group ? x.db.groups.get(e.group) : undefined, wait = of('espera').filter(r=>eligibleParticipation(x,e,r.user)).sort((a, b) => a.at - b.at), place = wait.findIndex((r) => r.user === x.me) + 1;
  return {
    id: e.id, name: e.name, about: e.about, at: e.at, end: endOf(e), place: confirmed ? e.place : '', plus:plusOf(e), minimum:e.minimum, access:e.access, ...(confirmed && {rain:e.rain, guest:own?.guest, ...(own?.guest && { n: brings(own) }), solo:own?.solo, ride:own?.ride}), host: person(x, e.host), going: occupied(x,e), maybe: of('talvez').length, waiting: wait.length, mine: answer(x, e) ?? 'nada', friends: going.filter((r) => friends(x, x.me, r.user)&&eventAssociationVisible(x,e,r.user)).slice(0, 5).map((r) => person(x, r.user)), tone: e.tone, cancelled: !!e.cancelled, canEdit: isHost(x, e), ...(e.open && { open: true }), ...(outsIn(e) > 0 && { outsiders: outsIn(e) }), audience: e.audience, saved: x.db.marks.has(`${x.me}:evento:${e.id}`), co: (e.co ?? []).filter((u) => x.db.users.has(u)).map((u) => person(x, u)), here: e.here?.length ?? 0, mineHere: !!e.here?.includes(x.me),
    ...(e.until && { until: e.until }), ...(confirmed && e.url && { url: e.url }), ...(g && { group: { id: g.id, name: g.name } }), ...(e.seats && { seats: e.seats, free: Math.max(0, e.seats - occupied(x,e)) }), ...(place && { queue: place }), ...(!e.cancelled && e.at > x.now && { ...(x.db.rsvps.get(`${e.id}:${x.me}`)?.ask && { confirm: true }), ...(isHost(x, e) && all.some((r) => r.ask) && { unsure: all.filter((r) => r.ask).length }), ...(!e.days && holiday(e.at) && { holiday: holiday(e.at)! }) }), ...(e.every && { every: e.every }), ...(e.was && { was: e.was }), ...(e.cover && { cover: e.cover }), ...(e.plan?.length && { plan: e.plan }), ...(e.days && { days: dayViews(x, e, e.days) }),
  };
}
/** Os dias propostos, com quem pode em cada um. O melhor é o que junta mais gente. */
function dayViews(x: Ctx, e: T.EventRow, days: T.EventDay[]) {
  const votes = x.db.votes.by('target', e.id), all = days.map((d) => { const who = votes.filter((v) => v.options.includes(d.id)&&eligibleParticipation(x,e,v.user)); return { id: d.id, at: d.at, n: who.length, mine: who.some((v) => v.user === x.me), who: who.filter(v=>eventAssociationVisible(x,e,v.user)).slice(0, 4).map((v) => person(x, v.user)) }; }), top = Math.max(...all.map((d) => d.n));
  return all.map((d) => ({ ...d, best: top > 0 && d.n === top }));
}
/** Quem respondeu que vai ou talvez, e quem organiza: são eles que tratam do encontro. */
const inside = (x: Ctx, e: T.EventRow) => { if (e.cancelled) ban('Este encontro foi cancelado.'); if(!eligibleParticipation(x,e,x.me))ban('Já não podes participar neste encontro.'); if (e.host !== x.me && !IN.includes(answer(x, e) ?? 'nao')) ban('Diz primeiro se vais, ou se talvez vás.'); };
const album = (x: Ctx, e: T.EventRow) => eligibleParticipation(x,e,x.me)&&(e.host === x.me || answer(x, e) === 'vou');
export const eventAlbumVisible=(x:Ctx,e:T.EventRow)=>album(x,e)&&!e.days&&!e.cancelled&&e.at<=x.now;
export const eventPhotoVisible=(x:Ctx,e:T.EventRow,by:string)=>eventAlbumVisible(x,e)&&active(x,x.db.users.get(by))&&!blocked(x,x.me,by);
const tell = (x: Ctx, e: T.EventRow, what: string, cancelled=false) => { for (const r of x.db.rsvps.by('event', e.id)) if (IN.includes(r.state) && (cancelled || eligibleParticipation(x,e,r.user))) notify(x, r.user, 'eventoMudou', { href: href(e), key: e.id, name: e.name, text: what }); };
export const say = (x: Ctx, e: T.EventRow, ...more: T.Topic[]) => changed(x, [x.me, e.host, ...crowd(x, e), ...(e.group ? memberIds(x, e.group) : [])], 'events', ...more);
/** Quem está à espera entra pela ordem em que chegou, assim que houver lugar. */
export function fillSeats(x: Ctx, e: T.EventRow) {
  const all = x.db.rsvps.by('event', e.id); let free = e.seats ? e.seats - occupied(x,e) : Infinity;
  for (const r of all.filter((k) => k.state === 'espera'&&eligibleParticipation(x,e,k.user)).sort((a, b) => a.at - b.at)) { const seats = 1 + brings(r); if (free < seats) return; free -= seats; x.db.rsvps.patch(r.id, { state: 'vou' }); if (r.user !== x.me) notify(as(x, 'sistema'), r.user, 'vaga', { href: href(e), key: e.id, name: e.name }); tellGuard(as(x,r.user),e); }
}
/** O que deixa de contar quando alguém desiste: os dias em que podia e o que ia levar. */
function letGo(x: Ctx, e: T.EventRow, who: string) { x.db.votes.del(`${e.id}:${who}`); if (e.bring?.some((b) => b.who === who)) x.db.events.patch(e.id, { bring: e.bring.map(({ who: w, ...b }) => (w && w !== who ? { ...b, who: w } : b)) }); }
export const forgetGuest = (x: Ctx, who: string) => { for (const r of x.db.rsvps.by('user', who)) { const e = x.db.events.get(r.event); x.db.rsvps.del(r.id); if (!e) continue; letGo(x, e, who); if (e.photos?.some((p) => p.by === who)) x.db.events.patch(e.id, { photos: e.photos.filter((p) => p.by !== who) }); if (!e.cancelled && e.at > x.now) fillSeats(x, need(x.db.events.get(e.id))); } };

/** Alguém com menos de 18 anos que vai ter com quem não é da sua gente: quem é responsável fica a saber onde e quando. */
function tellGuard(x: Ctx, e: T.EventRow) { const me = x.db.users.get(x.me), g = me && minor(x, me) && e.host !== x.me && !friends(x, x.me, e.host) ? guardOf(x, x.me) : undefined; if (g?.state !== 'ativa') return; const d = new Date(e.at); notify(x, g.parent, 'tutela', { href: '/definicoes/familia', key: `encontro:${e.id}:${x.me}`, text: `${me!.name} vai a um encontro de ${x.db.users.get(e.host)?.name ?? 'alguém'}, que não é da sua lista de amigos: ${clip(e.name, 40)}, dia ${d.getDate()}/${d.getMonth() + 1}${e.place ? `, em ${clip(e.place, 40)}` : ''}.` }); }
const EVERY = one('semana', 'quinzena', 'mes'), when = int(0, 9e15), DATE = /^\d{4}-\d{2}-\d{2}$/;
const EVENT = { /** Acompanhantes por pessoa. */ plus: opt(int(0, 5)), minimum:opt(int(0,5000)), access:opt(text(240)), rain:opt(text(200)), name: text(80, 3), about: text(1500), at: when, until: opt(when), place: text(120), url: opt(url), audience: one('publico', 'amigos', 'grupo', 'convidados'), group: opt(id), tone: int(0, 5), /** Vários dias à escolha. */ days: opt(list(when, 8)), /** Zero: sem limite. */ seats: opt(int(0, 5000)), every: opt(EVERY), /** Vazia, retira-se. */ cover: opt(text(80)), /** O programa, por ordem. */ plan: opt(list(obj({ at: text(5, 4), what: text(80, 1) }), 12)), bring: opt(list(text(60, 1), 20)) };

export const events = {
  getEvents: read('events', obj({ group: opt(id), when: opt(one('futuros', 'meus', 'passados', 'convites', 'guardados')) }), (x, i) => x.db.events.all().filter((e) => (i.when !== 'convites' || (answer(x, e) === 'convidado' && !e.cancelled)) && (i.when !== 'guardados' || x.db.marks.has(`${x.me}:evento:${e.id}`)) && (!i.group || e.group === i.group) && seesEvent(x, e) && (i.when === 'guardados' || (i.when === 'passados') === endOf(e) < x.now) && (i.when !== 'meus' || e.host === x.me || ['vou', 'talvez', 'espera', 'convidado'].includes(answer(x, e) ?? ''))).sort((a, b) => (i.when === 'passados' ? b.at - a.at : a.at - b.at)).slice(0, 200).map((e) => eventView(x, e))),
  getEvent: read('events', obj({ id }), (x, i) => {
    const e = eventRow(x, i.id), order = ['vou', 'espera', 'talvez', 'convidado'], see = eventAlbumVisible(x, e), c = e.chat ? x.db.chats.get(e.chat) : undefined;
    return {
      ...eventView(x, e), log: [...(e.log ?? [])].reverse().map((l) => ({ at: l.at, what: l.what, by: person(x, l.by) })), once: !!e.base, ...(isHost(x, e) && e.open && { door: e.open }), ...(isHost(x, e) && e.outs?.length && { outs: e.outs.map(({ id, name, state, n }) => ({ id, name, state, n })) }), guests: x.db.rsvps.by('event', e.id).filter((r) => r.state !== 'nao' && (!isCafe(e) || r.state === 'vou') && (r.state!=='convidado'||validEventInvite(x,e,r.user)) && eventAssociationVisible(x,e,r.user)).sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || a.at - b.at).slice(0, 300).map((r) => ({ person: person(x, r.user), state: r.state,
        ...(r.state==='vou' && isHost(x,e) && {solo:r.solo, absent:endOf(e)<x.now && !e.here?.includes(r.user)}),
        ...(r.state==='vou' && (isHost(x,e)||answer(x,e)==='vou') && {ride:r.ride, ...(brings(r) && { plus: brings(r) })}) })),
      bring: (e.bring ?? []).map((b) => ({ id: b.id, what: b.what, mine: b.who === x.me, canDrop: b.by === x.me || isHost(x, e), taken:!!b.who, ...(b.who && eventAssociationVisible(x,e,b.who) && { who: person(x, b.who) }) })), album: see, photos: see ? (e.photos ?? []).filter(p=>eventPhotoVisible(x,e,p.by)).map((p) => ({ media: withoutMediaTags(p.media), by: person(x, p.by), canDrop: p.by === x.me || isHost(x, e) })) : [], talking: c&&eligibleParticipation(x,e,x.me) ? chatIds(x, c).length : 0,
    };
  }),
  saveEvent: write('events', obj({ id: opt(id), ...EVENT, /** Num encontro que se repete: mudar só esta data. */ only: opt(bool), key: opt(onceKey) }), (x, i) => {
    const fresh = idFor(x, 'e', i.key); if (!i.id && i.key && x.db.events.has(fresh)) return { id: fresh };
    const old = i.id ? eventRow(x, i.id) : undefined, { id: _i, days, bring, seats, plan, cover: face, only, key: _key, ...rest } = i, cover = face ?? old?.cover; if (face && face !== old?.cover) own(x, [face]); if (plan?.some((k) => !/^([01]?\d|2[0-3]):[0-5]\d$/.test(k.at))) throw new Fault('Escreve as horas do programa como 18:30.'); if (old && !isHost(x, old)) ban('Só quem organiza pode mudar o encontro.'); if (i.group && !memberOf(x, i.group)) ban('Só quem é da comunidade marca encontros aqui.'); if (old?.cancelled) ban('Este encontro foi cancelado.');
    const dates = [...new Set(days)].sort((a, b) => a - b), at = dates[0] ?? i.at; if (dates.length === 1) throw new Fault('Propõe pelo menos dois dias, ou marca logo o dia.'); if (i.until && i.until <= at) throw new Fault('O encontro tem de acabar depois de começar.'); if ((!old || dates.length) && at < x.now) throw new Fault('Essa data já lá vai. Escolhe outra.'); if (dates.length && i.every) throw new Fault('Escolhe primeiro o dia. Depois podes pôr o encontro a repetir-se.'); limit(x, 'evento', 10, HOUR);
    const moved = !old || old.at !== at || !!dates.length, eid = old?.id ?? fresh, before = !old ? undefined : old.days ? old.was : old.at !== at || dates.length ? old.at : old.was, was = before !== at || dates.length ? before : undefined, steps = plan ? plan.map((k) => ({ at: k.at.padStart(5, '0'), what: k.what })) : old?.plan;
    const news = !old ? [] : [moved && 'a data', old.place !== i.place && 'o sítio', old.name !== i.name && 'o nome', old.about !== i.about && 'a descrição', JSON.stringify(old.plan ?? []) !== JSON.stringify(steps ?? []) && 'o programa', (old.seats ?? 0) !== (seats ?? 0) && 'os lugares'].filter((k): k is string => !!k), base = old?.every && i.every ? (only ? old.base ?? { at: old.at, place: old.place, name: old.name, about: old.about, ...(old.until && { until: old.until }) } : undefined) : undefined;
    if (i.seats && ((i.minimum ?? 0)>i.seats || (old && occupied(x,old)>i.seats))) throw new Fault('Revê o mínimo e os lugares já ocupados.');
    const e = x.db.events.put({ ...(old && { ...(old.open && { open: old.open }), ...(old.outs && { outs: old.outs }), chat: old.chat, photos: old.photos, bring: old.bring, ...(old.co && { co: old.co }), ...(old.here && { here: old.here }), ...(base && { base }), log: [...old.log ?? [], ...(news.length ? [{ at: x.now, by: x.me, what: news.join(', ') }] : [])].slice(-30), ...(!moved && { reminded: old.reminded, eve: old.eve }) }), ...rest, ...(rest.plus === undefined && old?.plus !== undefined && { plus: old.plus }), ...(was && { was }), ...(cover && { cover }), ...(steps?.length && { plan: steps }), id: eid, at, host: old?.host ?? x.me, made: old?.made ?? x.now, audience: i.group ? 'grupo' : i.audience === 'grupo' ? 'amigos' : i.audience, ...(seats && { seats }), ...(dates.length && { until: undefined, days: dates.map((d) => old?.days?.find((k) => k.at === d) ?? { id: newId('d'), at: d }) }), ...(!old && bring?.length && { bring: [...new Set(bring)].map((what) => ({ id: newId('b'), what, by: x.me })) }) } as T.EventRow);
    // Baixar o máximo acerta quem levava mais gente do que agora cabe.
    if (old && plusOf(e) < plusOf(old)) for (const r of x.db.rsvps.by('event', e.id)) if (brings(r) > plusOf(e)) x.db.rsvps.patch(r.id, { guest: plusOf(e) > 0, n: plusOf(e) || undefined });
    if (!old) { x.db.rsvps.put({ id: `${e.id}:${x.me}`, event: e.id, user: x.me, state: 'vou', at: x.now }); if (e.days) x.db.votes.put({ id: `${e.id}:${x.me}`, target: e.id, user: x.me, options: e.days.map((d) => d.id), at: x.now }); }
    // Adiado, com o dia outra vez por escolher: quem ia passa a talvez, até dizer em que dias pode.
    else if (e.days && !old.days) { for (const r of x.db.rsvps.by('event', e.id)) if (r.user !== e.host && (r.state === 'vou' || r.state === 'espera')) x.db.rsvps.patch(r.id, { state: 'talvez' }); x.db.votes.put({ id: `${e.id}:${e.host}`, target: e.id, user: e.host, options: e.days.map((d) => d.id), at: x.now }); tell(x, e, 'Foi adiado. Diz em que dias podes.'); }
    else { if (old.days) for (const v of x.db.votes.by('target', e.id)) { const left = v.options.filter((o) => e.days?.some((d) => d.id === o)); if (left.length) x.db.votes.patch(v.id, { options: left }); else x.db.votes.del(v.id); } fillSeats(x, e);
      // Dizer que se ia num dia não é dizer que se vai noutro: o lugar fica guardado, mas a pessoa confirma.
      if (moved && !old.days) for (const r of x.db.rsvps.by('event', e.id)) if ((r.state === 'vou' || r.state === 'espera') && r.user !== e.host && r.user !== x.me) x.db.rsvps.patch(r.id, { ask: true });
      const hot = [old.at, e.at].some((k) => k > x.now && k - x.now < LATE), what = news.filter((k) => k !== 'a descrição' && k !== 'o programa' && k !== 'os lugares'); if (moved || old.place !== e.place || old.name !== e.name || old.url !== e.url) tell(x, e, hot && what.length ? `Mudou em cima da hora: ${what.join(', ')}.` : moved ? old.days ? 'Mudou de data.' : 'Mudou de data. Confirma se ainda vais.' : 'O encontro mudou.'); }
    say(x, e, 'posts'); return { id: e.id };
  }),
  /** Quem organiza trata de cada convidado: dá-lhe ajuda, tira-o da lista ou passa-o à frente na espera. */
  setGuest: write('events', obj({ id, who: id, do: one('coorganizar', 'tirarCo', 'retirar', 'entrar') }), (x, i) => {
    const e = eventRow(x, i.id); if (!isHost(x, e) || i.who === e.host) ban('Só quem organiza pode fazer isto.'); if (e.cancelled) ban('Este encontro foi cancelado.'); const r = need(x.db.rsvps.get(`${e.id}:${i.who}`), 'Esta pessoa já não está na lista.'), co = (e.co ?? []).filter((u) => u !== i.who);
    if ((i.do === 'coorganizar' || i.do === 'tirarCo') && e.host !== x.me) ban('Só quem marcou o encontro escolhe quem o ajuda.');
    if (i.do === 'coorganizar') { if(!eligibleParticipation(x,e,i.who))ban('Esta pessoa já não pode participar.'); if (co.length >= 5) throw new Fault('Já tens cinco pessoas a ajudar. Mais não dá.', 'limite'); if (r.state !== 'vou' && r.state !== 'talvez') ban('Escolhe alguém que já tenha dito que vai.'); x.db.events.patch(e.id, { co: [...co, i.who] }); notify(x, i.who, 'eventoMudou', { href: href(e), key: e.id, name: e.name, text: 'Agora também organizas este encontro.' }); }
    else if (i.do === 'tirarCo') x.db.events.patch(e.id, { co });
    else if (i.do === 'entrar') { if (r.state !== 'espera') return; if(e.days||endOf(e)<x.now)ban('O encontro não está disponível para confirmação.'); if(!eligibleParticipation(x,e,i.who))ban('Esta pessoa já não pode participar.'); if(e.seats&&occupied(x,e)+1+brings(r)>e.seats)ban('Não há lugares suficientes.'); x.db.rsvps.patch(r.id, { state: 'vou' }); notify(x, i.who, 'vaga', { href: href(e), key: e.id, name: e.name }); tellGuard(as(x,i.who),e); }
    else { if (e.co?.includes(i.who) && e.host !== x.me) ban('Só quem marcou o encontro pode tirar quem o ajuda.'); x.db.rsvps.del(r.id); letGo(x, e, i.who); x.db.events.patch(e.id, { co }); fillSeats(x, need(x.db.events.get(e.id))); changed(x, [i.who], 'events'); }
    say(x, e);
  }),
  /** Já cheguei. Abre uma hora antes e fecha quando o encontro acaba. */
  checkIn: write('events', obj({ id, on: bool }), (x, i) => { const e = eventRow(x, i.id); inside(x, e); if (e.days || x.now < e.at - HOUR || x.now > endOf(e)) ban('Só dá para dizer que chegaste a partir de uma hora antes.'); const here = (e.here ?? []).filter((u) => u !== x.me); x.db.events.patch(e.id, { here: i.on ? [...here, x.me] : here }); say(x, e); }),
  cancelEvent: write('events', obj({ id }), (x, i) => { const e = eventRow(x, i.id); if (!isHost(x, e)) ban('Só quem organiza pode cancelar.'); if (isCafe(e) && !company(x, e)) return dropQuietly(x, e); const recipients=x.db.rsvps.by('event',e.id).filter(r=>r.state!=='nao'&&(r.state!=='convidado'||validEventInvite(x,e,r.user))); x.db.events.patch(e.id, { cancelled: true }); for (const r of recipients) notify(x, r.user, 'eventoMudou', { href: href(e), key: e.id, name: e.name, text: e.at > x.now && e.at - x.now < LATE ? 'Foi cancelado em cima da hora. Já não vás.' : 'O encontro foi cancelado.' }); say(x, e, 'posts'); }),
  tripOptions: write('events',obj({id,guest:bool,/** Quantas pessoas, quando é mais do que uma. */n:opt(int(1,5)),solo:bool,ride:text(100)}),(x,i)=>{
    const e=eventRow(x,i.id), m=need(x.db.rsvps.get(e.id+':'+x.me));
    if (e.cancelled || e.at<=x.now || m.state!=='vou') ban('Confirma a presença antes do encontro.');
    const now=i.guest?i.n??1:0, more=now-brings(m);
    if (more>0 && now>plusOf(e)) ban(plusOf(e)?`Neste encontro cada pessoa leva até ${plusOf(e)}.`:'Neste encontro não se levam acompanhantes.');
    if (more>0 && e.seats && occupied(x,e)+more>e.seats) ban(now>1?'Já não há lugar para tantos acompanhantes.':'Já não há lugar para um acompanhante.');
    if (i.solo && !m.solo) notify(x,e.host,'alinhou',{key:'solo:'+e.id+':'+x.me,href:href(e),name:e.name,text:'Vou só. Podes receber-me à chegada?'});
    x.db.rsvps.patch(m.id,{guest:i.guest,n:now>1?now:undefined,solo:i.solo,ride:i.ride});
    if (more<0) fillSeats(x,e);
    say(x,e,'posts');
  }),
  rsvp: write('events', obj({ id, state: one('vou', 'talvez', 'nao') }), (x, i) => {
    const e = eventRow(x, i.id), had = answer(x, e); if (isCafe(e) && e.host !== x.me) { answerCafe(x, e, i.state === 'vou'); return { state: i.state }; } if (e.cancelled) ban('Este encontro foi cancelado.'); if (endOf(e) < x.now) ban('Este encontro já lá vai.'); if (e.days && i.state === 'vou') ban('Escolhe primeiro os dias em que podes.'); if(i.state!=='nao'&&!eligibleParticipation(x,e,x.me))ban('Já não podes confirmar presença neste encontro.');
    const mine = x.db.rsvps.get(`${e.id}:${x.me}`); if (i.state === 'vou' && had === 'vou') { if (mine?.ask) { const { ask: _a, ...kept } = mine; x.db.rsvps.put(kept); say(x, e, 'posts'); } return { state: had }; }
    const full = i.state === 'vou' && !!e.seats && occupied(x,e) >= e.seats, state = full ? 'espera' as const : i.state;
    x.db.rsvps.put({ id: `${e.id}:${x.me}`, event: e.id, user: x.me, state, at: had === state ? need(x.db.rsvps.get(`${e.id}:${x.me}`)).at : x.now });
    if (state === 'nao') letGo(x, e, x.me); if (had === 'vou') fillSeats(x, e); if (state === 'vou') { notify(x, e.host, 'alinhou', { href: href(e), key: e.id, name: e.name }); tellGuard(x, e); }
    say(x, e, 'posts'); return { state };
  }),
  inviteToEvent: write('events', obj({ id, who: list(id, 100, 1) }), (x, i) => {
    const e = eventRow(x, i.id); if (isCafe(e)) ban('Para juntar mais gente, combina outra coisa.'); if (e.audience === 'convidados' && !isHost(x, e)) ban('Neste encontro, só quem organiza convida.'); if (e.cancelled) ban('Este encontro foi cancelado.'); limit(x, 'convite', 60, HOUR); let n = 0;
    for (const w of i.who) { const prior=x.db.rsvps.get(`${e.id}:${w}`); if ((prior&&(prior.state!=='convidado'||validEventInvite(x,e,w))) || !canInvitePerson(x,w) || !eventInviteAllowed(x,e,w)) continue; n++; x.db.rsvps.put({ id: `${e.id}:${w}`, event: e.id, user: w, state: 'convidado', at: x.now }); notify(x, w, 'evento', { href: href(e), key: e.id, name: e.name }); }
    say(x, e); return { n };
  }),
  voteDays: write('events', obj({ id, days: list(id, 8) }), (x, i) => {
    const e = eventRow(x, i.id), key = `${e.id}:${x.me}`, days = e.days; if (e.cancelled) ban('Este encontro foi cancelado.'); if (!days) return ban('O dia deste encontro já está escolhido.'); const ok = i.days.filter((d) => days.some((k) => k.id === d)), had = answer(x, e);
    if(ok.length&&!eligibleParticipation(x,e,x.me))ban('Já não podes escolher uma data neste encontro.'); if (ok.length) x.db.votes.put({ id: key, target: e.id, user: x.me, options: ok, at: x.now }); else x.db.votes.del(key);
    if (ok.length && !IN.includes(had ?? 'nao')) { x.db.rsvps.put({ id: key, event: e.id, user: x.me, state: 'talvez', at: x.now }); notify(x, e.host, 'podeNosDias', { href: href(e), key: e.id, name: e.name }); }
    say(x, e, 'posts');
  }),
  /** Quem organiza fecha a data. Quem podia nesse dia fica logo na lista, sem ter de responder outra vez. */
  pickDay: write('events', obj({ id, day: id }), (x, i) => {
    const e = eventRow(x, i.id); if (!isHost(x, e)) ban('Só quem organiza escolhe o dia.'); const d = need(e.days?.find((k) => k.id === i.day), 'Esse dia já não está na lista.'); if (d.at < x.now) throw new Fault('Esse dia já lá vai. Escolhe outro.');
    x.db.events.patch(e.id, { at: d.at, days: undefined, until: undefined, reminded: false, eve: false, ...(e.was === d.at && { was: undefined }) }); const now = need(x.db.events.get(e.id));
    for (const v of x.db.votes.by('target', e.id)) { if (v.options.includes(d.id) && eligibleParticipation(x,e,v.user) && !['nao', 'vou'].includes(x.db.rsvps.get(v.id)?.state ?? '')) x.db.rsvps.put({ id: v.id, event: e.id, user: v.user, state: 'espera', at: v.at }); x.db.votes.del(v.id); }
    fillSeats(x, now); tell(x, now, 'O dia está escolhido.'); say(x, now, 'posts');
  }),
  /** Juntar uma coisa à lista, ficar com ela, largá-la ou tirá-la de lá. */
  bring: write('events', obj({ id, what: opt(text(60, 1)), item: opt(id), on: opt(bool), drop: opt(bool) }), (x, i) => {
    const e = eventRow(x, i.id), all = e.bring ?? []; inside(x, e); limit(x, 'levar', 40); let next: NonNullable<T.EventRow['bring']>;
    if (i.what) { if (all.length >= 40) throw new Fault('A lista já tem 40 coisas.', 'limite'); if (all.some((b) => fold(b.what) === fold(i.what!))) throw new Fault('Isso já está na lista.'); next = [...all, { id: newId('b'), what: i.what, by: x.me, ...(i.on && { who: x.me }) }]; }
    else {
      const b = need(all.find((k) => k.id === i.item), 'Isso já saiu da lista.');
      if (i.drop) { if (b.by !== x.me && !isHost(x, e)) ban('Só quem juntou isto, ou quem organiza, é que o pode tirar.'); next = all.filter((k) => k !== b); }
      else { if (b.who && b.who !== x.me) ban(`${eventAssociationVisible(x,e,b.who)?x.db.users.get(b.who)?.name??'Alguém':'Alguém'} já leva isto.`); const { who: _w, ...free } = b; next = all.map((k) => (k === b ? { ...free, ...(i.on && { who: x.me }) } : k)); }
    }
    x.db.events.patch(e.id, { bring: next }); say(x, e);
  }),
  /** A conversa nasce quando alguém a abre, com quem organiza. Os outros entram se quiserem. */
  eventChat: write('chats', obj({ id }), (x, i) => {
    const e = eventRow(x, i.id); inside(x, e); let c = e.chat ? x.db.chats.get(e.chat) : undefined;
    if (!c) { c = x.db.chats.put({ id: newId('ch'), kind: 'conversa', name: clip(e.name, 60), tone: e.tone, owner: e.host, admins: [], at: x.now, last: x.now, pinned: [], vanish: 0 }); sit(x, c.id, e.host); if (e.host !== x.me) sit(x, c.id, x.me); system(x, c, 'abriu a conversa do encontro'); x.db.events.patch(e.id, { chat: c.id }); }
    else if (!chatIds(x, c).includes(x.me)) { if (chatIds(x, c).length >= ROOM) throw new Fault('A conversa do encontro está cheia.', 'limite'); sit(x, c.id, x.me); system(x, c, 'entrou na conversa'); }
    changed(x, chatIds(x, c), 'chats'); say(x, e); return { id: c.id };
  }),
  addEventPhotos: write('events', obj({ id, media: list(mediaIn, 10, 1) }), (x, i) => {
    const e = eventRow(x, i.id), all = e.photos ?? []; if (!album(x, e)) ban('O álbum é de quem foi.'); if (e.cancelled || e.days || e.at > x.now) ban('O álbum abre quando o encontro começar.'); limit(x, 'album', 30, HOUR); own(x, i.media.map((m) => m.id)); const media=i.media.map(m=>useMedia(x,m));if (media.some((m) => m.kind !== 'foto' && m.kind !== 'video')) throw new Fault('No álbum entram fotografias e vídeos.'); if (all.length + i.media.length > 300) throw new Fault('O álbum já tem 300 fotografias.', 'limite');
    x.db.events.patch(e.id, { photos: [...all, ...media.filter((m) => !all.some((p) => p.media.id === m.id)).map((m) => ({ media: m, by: x.me, at: x.now }))] }); tell(x, e, 'Há fotografias novas no álbum.'); say(x, e);
  }),
  dropEventPhoto: write('events', obj({ id, media: id }), (x, i) => { const e = eventRow(x, i.id), p = need(e.photos?.find((k) => k.media.id === i.media), 'Essa fotografia já não está no álbum.'); if (p.by !== x.me && !isHost(x, e)) ban('Esta fotografia não é tua.'); x.db.events.patch(e.id, { photos: e.photos!.filter((k) => k !== p) }); x.db.media.del(p.media.id); x.env.dropMedia([p.media.id]); say(x, e); }),
  /** O tempo que se espera à hora do encontro. Nada, se ainda faltar muito ou se não se souber onde é. */
  getEventSky: read('events', obj({ id }), async (x, i) => {
    const e = eventRow(x, i.id), city = visibleCity(x,e.host) ?? ''; if (!eventLocationVisible(x,e) || e.days || e.cancelled || (e.url && !e.place) || e.at < x.now || e.at > x.now + 9 * DAY || !x.env.weather || (!city && !e.place)) return null; limit(x, 'tempo', 60, HOUR / 6);
    const w = await x.env.weather(city, x.now, { at: e.at, place: e.place }); return w && !w.lost && w.hour ? { ...w.hour, city: w.city, by: w.by } : null;
  }),
  setTrip: write('people', obj({ city: opt(text(60, 2)), from: opt(text(10, 10)), to: opt(text(10, 10)) }), (x, i) => {
    const me = need(x.db.users.get(x.me)), all = friendIds(x, x.me); if (!i.city) { x.db.users.patch(x.me, { trip: undefined }); changed(x, [x.me, ...all], 'people', 'me'); return; }
    if (!(age(me.birth,x.now)>=18)) ban('Isto é só a partir dos 18 anos.'); if (!i.from || !i.to || !DATE.test(i.from) || !DATE.test(i.to) || i.to < i.from) throw new Fault('O regresso tem de ser no dia da chegada ou depois.'); if (i.to < day(x.now)) throw new Fault('Essas datas já lá vão.'); if (Date.parse(i.from) > x.now + 366 * DAY) throw new Fault('Ainda falta muito. Só dá para dizer com um ano de antecedência.');
    limit(x, 'ida', 10, HOUR); const { from, to } = i, key = fold(i.city).trim(), again = !!me.trip && fold(me.trip.city).trim() === key; x.db.users.patch(x.me, { trip: { city: i.city, from, to } });
    // Só interessa a quem lá vive ou a quem lá estará nos mesmos dias. Mudar as datas não volta a avisar.
    if (!again) for (const f of all) { const t = x.db.users.get(f)?.trip; if (fold(x.db.users.get(f)?.city ?? '').trim() === key || (t && fold(t.city).trim() === key && t.from <= to && t.to >= from)) notify(x, f, 'terra', { href: `/perfil/${me.handle}`, key: x.me, name: i.city }); }
    changed(x, [x.me, ...all], 'people', 'me');
  }),
};
/** Quem dos meus amigos vai estar numa terra, com as datas. Só os amigos o sabem: dizer que se viaja é dizer que a casa fica vazia. */
export const tripOf = (x: Ctx, u: T.UserRow | undefined) => (u?.trip && u.trip.to >= day(x.now) && (u.id === x.me || (active(x, u) && !u.memorial && friends(x, x.me, u.id) && !blocked(x, x.me, u.id))) ? u.trip : undefined);
export const tripsTo = (x: Ctx, key: string) => friendIds(x, x.me).flatMap((f) => { const t = tripOf(x, x.db.users.get(f)); return t && fold(t.city).trim() === key ? [{ person: person(x, f), from: t.from, to: t.to }] : []; }).sort((a, b) => a.from.localeCompare(b.from));

// ---------- o que acontece sozinho ----------
export function remindEvents(x: Ctx) {
  for (const e of x.db.events.all()) {
    if (e.cancelled || e.days || e.at < x.now) continue; const soon = e.at < x.now + HOUR, eve = !soon && !e.eve && e.at < x.now + DAY && x.now - e.made > 6 * HOUR && new Date(e.at).getDate() !== new Date(x.now).getDate(); if (soon ? e.reminded : !eve) continue;
    if (soon && e.minimum && occupied(x,e) < e.minimum) {
      x.db.events.patch(e.id,{cancelled:true});
      tell(as(x,'sistema'),e,'Cancelado por falta de participantes.',true);
      say(x,e,'posts'); continue;
    }
    if (eve) for (const r of x.db.rsvps.by('event',e.id)) if(r.state==='vou'&&eligibleParticipation(x,e,r.user)) x.db.rsvps.patch(r.id,{ask:true});
    x.db.events.patch(e.id, soon ? { reminded: true } : { eve: true }); for (const r of x.db.rsvps.by('event', e.id)) if ((r.state === 'vou' || r.state === 'talvez')&&eligibleParticipation(x,e,r.user)) notify(as(x, r.user), r.user, soon ? 'lembrete' : 'vespera', { href: href(e), key: e.id, name: clip(e.name, 40) });
    // Quem o guardou e ainda não disse nada também gosta de saber que é amanhã.
    if (!soon) for (const u of new Set(x.db.posts.all().filter((p) => p.event === e.id).flatMap((p) => x.db.saves.by('post', p.id).map((s) => s.user)))) { const y = as(x, u); if (u !== e.host && !x.db.rsvps.by('event', e.id).some((r) => r.user === u) && seesEvent(y, e)) notify(y, u, 'vespera', { href: href(e), key: e.id, name: clip(e.name, 40), text: 'Guardaste este encontro e ainda não disseste se vais.' }); }
  }
}
/** Nas vésperas: quem hesita sabe que restam poucos lugares, quem vai sabe que há gente à espera, e quem organiza sabe se ainda não vem ninguém. */
export function nudgeEvents(x: Ctx) {
  for (const e of x.db.events.all()) {
    if (e.cancelled || e.days || e.at < x.now + HOUR || x.now - e.made < 6 * HOUR || (e.nudged && e.lone)) continue; const all = x.db.rsvps.by('event', e.id), going = occupied(x,e), h = as(x, e.host);
    if (!e.nudged && e.seats && e.at > x.now + LATE && e.at < x.now + 2 * DAY) { const free = e.seats - going, line = all.some((r) => r.state === 'espera'&&eligibleParticipation(x,e,r.user)); if (free <= 0 ? line : free <= 3) { x.db.events.patch(e.id, { nudged: true }); for (const r of all) if (r.user !== e.host && eligibleParticipation(x,e,r.user) && r.state === (free > 0 ? 'talvez' : 'vou')) notify(h, r.user, 'eventoMudou', { href: href(e), key: `${e.id}:lugares`, name: e.name, text: free > 0 ? (free === 1 ? 'Resta um lugar. Diz se vais.' : `Restam ${free} lugares. Diz se vais.`) : 'Há gente à espera de lugar. Se já não puderes ir, avisa.' }); } }
    if (!e.lone && e.at < x.now + 6 * HOUR && !outsIn(e) && !all.some((r) => r.user !== e.host && r.state === 'vou')) { x.db.events.patch(e.id, { lone: true }); notify(h, e.host, 'lembrete', { href: href(e), key: `${e.id}:ninguem`, name: clip(e.name, 40), text: 'Ainda ninguém confirmou. Chama mais gente ou muda o dia, enquanto há tempo.' }); }
  }
}
/** Quem marcou o encontro saiu ou ficou sem conta: passa para quem ajudava, depois para quem administra a comunidade. Sem ninguém, cancela-se e diz-se. */
export function rescueEvents(x: Ctx) {
  for (const e of x.db.events.all()) {
    const h: T.UserRow | undefined = x.db.users.get(e.host); if (e.cancelled || endOf(e) < x.now || (h?.status === 'suspensa' && (h.until ?? Infinity) < e.at) || active(x, h)) continue;
    const ok = (u: string) => active(x, x.db.users.get(u)), next = e.co?.find(ok) ?? (e.group ? x.db.members.by('group', `membro:${e.group}`).filter((m) => rank(m) >= 2 && m.user !== e.host && ok(m.user)).sort((a, b) => rank(b) - rank(a) || a.at - b.at)[0]?.user : undefined), s = as(x, 'sistema');
    if (next) { x.db.events.patch(e.id, { host: next, co: e.co?.filter((u) => u !== next) }); const r = x.db.rsvps.get(`${e.id}:${next}`); x.db.rsvps.put({ id: `${e.id}:${next}`, event: e.id, user: next, state: 'vou', at: r?.at ?? x.now }); x.db.rsvps.del(`${e.id}:${e.host}`); notify(s, next, 'lembrete', { href: href(e), key: `${e.id}:heranca`, name: clip(e.name, 40), text: 'Quem marcou este encontro já não está por cá. Agora és tu quem organiza.' }); }
    else { x.db.events.patch(e.id, { cancelled: true }); for (const r of x.db.rsvps.by('event', e.id)) if (IN.includes(r.state)) notify(s, r.user, 'lembrete', { href: href(e), key: `${e.id}:sem`, name: clip(e.name, 40), text: 'Quem o marcou já não está por cá. O encontro ficou sem efeito.' }); }
    say(as(x, next ?? e.host), need(x.db.events.get(e.id)), 'posts');
  }
}
export function later(at: number, every: T.Every) { const d = new Date(at), n = d.getDate(); if (every === 'mes') { d.setMonth(d.getMonth() + 1, 1); d.setDate(Math.min(n, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); } else d.setDate(n + (every === 'semana' ? 7 : 14)); return +d; }
/** O encontro que se repete: o seguinte só nasce quando o anterior acaba, com a lista por preencher e quem costuma ir já convidado. */
export function repeatEvents(x: Ctx) {
  for (const e of x.db.events.all()) {
    if (!e.every || e.cancelled || endOf(e) > x.now || termsPending(x,e.host)) continue; let at = later(e.base?.at ?? e.at, e.every); while (at < x.now) at = later(at, e.every);
    // Uma data mudada só daquela vez não passa para a seguinte.
    const { reminded: _r, eve: _e, nudged: _n, lone: _o, hushed: _u, photos: _p, was: _w, here: _h, log: _l, open: _a, outs: _b, base, bring, ...kept } = e, same = base ? { ...kept, ...base } : kept, end = base ? base.until && base.until - base.at : e.until && e.until - e.at, next = x.db.events.put({ ...same, id: newId('e'), at, made: x.now, until: end ? at + end : undefined, ...(bring && { bring: bring.map(({ who: _q, ...b }) => b) }) }), h = as(x, e.host);
    x.db.events.patch(e.id, { every: undefined }); x.db.rsvps.put({ id: `${next.id}:${e.host}`, event: next.id, user: e.host, state: 'vou', at: x.now });
    for (const r of x.db.rsvps.by('event', e.id)) if (r.user !== e.host && IN.includes(r.state) && eventInviteAllowed(x,next,r.user)) { x.db.rsvps.put({ id: `${next.id}:${r.user}`, event: next.id, user: r.user, state: 'convidado', at: x.now }); notify(h, r.user, 'evento', { href: href(next), key: next.id, name: next.name, text: 'Outra vez, na próxima data.' }); }
    say(h, next);
  }
}
