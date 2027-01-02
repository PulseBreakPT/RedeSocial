// Trabalho que acontece sozinho com o passar do tempo. Corre de minuto a minuto no servidor e na demonstração.
import { forgetReports } from './mod';
import { tickOps } from './opsAdmin';
import { remindBirthdays } from './birthdays';
import { as, blocked, notify, changed, friendIds, type Ctx } from './ctx';
import { remindCalls } from './calls';
import { closeChatPolls, hushEventChats, releaseMessages, seat, visible } from './chats';
import { wakeNotices } from './notices';
import { closeChallenges, nudgeCapsules, openCapsules } from './juntos';
import { remindMarks } from './marcas';
import { endBans, endWaits, groupClock, handOver } from './groups';
import { missed } from './ligar';
import { askEndings } from './fim';
import { sweepCafes } from './cafe';
import { nudgeEvents, remindEvents, repeatEvents, rescueEvents } from './events';
import { closePolls, fond, releasePosts, remindSaved, allowsPostPlace } from './posts';
import { endPauses, mapPlace } from './people';
import { turnAsks } from './ask';
import { remindMentors, sweepMentors } from './mentoria';
import { sweepGuests, sweepOuts } from './visita';
import { sweepRooms } from './rooms';
import { closeStories, remindCountdowns } from './stories';
import { DAY, HOUR, day } from './text';

const lastDay = new WeakMap<object, string>();
/** Uma vez por dia, a partir das nove: aniversários, memórias e, para quem pediu, o resumo. */
export function daily(x: Ctx) {
  const today = day(x.now), h = new Date(x.now).getHours(); if (h < 9 || lastDay.get(x.db) === today) return; lastDay.set(x.db, today); const d = new Date(x.now);
  for (const u of x.db.users.all()) { if (u.status !== 'ativa' || u.demo || u.memorial) continue; remindBirthdays(x, u.id); const y = as(x, u.id), key = `dia:${today}`; if (x.db.notices.by('key', `${u.id}:memoria:${key}`).length || x.db.notices.by('key', `${u.id}:resumo:${key}`).length) continue;
    const old = x.db.posts.by('author', u.id).filter((p) => { const k = new Date(p.at); return p.author === u.id && p.status === 'publicado' && k.getDate() === d.getDate() && k.getMonth() === d.getMonth() && k.getFullYear() < d.getFullYear() && fond(y, p) && ![...p.co, ...p.tagged].some((m) => x.db.users.get(m)?.memorial) && !(u.settings.semMemorias ?? []).some((m) => m === p.id || p.co.includes(m) || p.tagged.includes(m)); }); if (old.length) notify(y, u.id, 'memoria', { href: '/memorias', key, text: old[0]!.text.slice(0, 120) });
    if (u.settings.resumo) { const since = x.now - DAY, news = u.seen < since ? missed(y, since) : [], n = news.filter((k) => k.kind === 'respostas').reduce((t, k) => t + k.n, 0), p = news.filter((k) => k.kind === 'publicou').length, m = x.db.chatMembers.by('user', u.id).reduce((t,s)=>{const c=x.db.chats.get(s.chat),access=c&&seat(y,c);return !access||access.state!=='ativa'?t:t+x.db.messages.by('chat',s.chat).filter(k=>k.at>Math.max(since,s.read)&&k.from!==u.id&&!k.deleted&&!k.due&&!blocked(y,u.id,k.from)&&visible(y,k,access)).length;},0); if (n + m + p) notify(y, u.id, 'resumo', { href: '/', key, text: `Respostas: ${n}. Mensagens: ${m}. Da tua gente: ${p}.` }); } }
}

// A conservação de dados é independente dos resumos e notificações diários.
// Executar no primeiro ciclo e depois, pelo menos, de hora a hora; só marcar após sucesso.
const lastRetention = new WeakMap<object, number>();
export function privacyRetention(x: Ctx) {
  const previous = lastRetention.get(x.db); if (previous !== undefined && x.now >= previous && x.now - previous < HOUR) return;
  for(const u of x.db.users.all()) {
    if(u.status==='suspensa' && u.until && u.until<=x.now) x.db.users.patch(u.id,{status:'ativa',until:undefined});
    if(u.recusas?.length) { const left=u.recusas.filter(r=>r.at>x.now-DAY); if(left.length!==u.recusas.length) x.db.users.patch(u.id,{recusas:left.length?left:undefined}); }
    if(u.recentRequests?.length) x.db.users.patch(u.id,{recentRequests:u.recentRequests.filter(r=>r.at>x.now-DAY)});
  }
  for (const u of x.db.users.all()) if (u.note && (u.note.until ?? u.note.at + DAY) < x.now) x.db.users.patch(u.id, { note: undefined });
  // Registos órfãos de histórias já apagadas por versões anteriores não têm finalidade de conservação.
  for(const p of x.db.posts.all())if((p.place||p.pendingPlace)&&!allowsPostPlace(x,p))x.db.posts.patch(p.id,{place:undefined,pendingPlace:undefined});
  for (const v of x.db.storyViews.all()) if (!x.db.stories.has(v.story) || !x.db.users.has(v.user)) x.db.storyViews.del(v.id);
  for (const v of x.db.storyViews.all()) if (v.at < x.now - 60 * DAY) x.db.storyViews.del(v.id);
  const since = day(x.now - 190 * DAY); for (const u of x.db.usage.all()) if (u.day < since) x.db.usage.del(u.id);
  for (const a of x.db.audit.all()) if (a.at < x.now - 730 * DAY) x.db.audit.del(a.id);
  // A prova de um pedido de conta em memória já decidido. O pedido, a resposta e a carta ficam.
  for (const m of x.db.memorials.all()) if (m.note && m.closed !== undefined && m.closed < x.now - 90 * DAY) x.db.memorials.patch(m.id, { note: '' });
  for (const n of x.db.memberNotes.all()) if (n.at < x.now - 365 * DAY) x.db.memberNotes.del(n.id);
  for (const n of x.db.notices.all()) if (n.at < x.now - 90 * DAY) x.db.notices.del(n.id); for (const l of x.db.roomLines.all()) if (l.at < x.now - 7 * DAY) x.db.roomLines.del(l.id); for (const v of x.db.views.all()) if (v.at < x.now - 60 * DAY) x.db.views.del(v.id); forgetReports(x); lastRetention.set(x.db, x.now);
}
const lastSlow = new WeakMap<object, number>();
/** O que não tem pressa: arrumar conversas, convites e comunidades sem ninguém. De hora a hora chega. */
function slow(x: Ctx) { if ((lastSlow.get(x.db) ?? 0) > x.now - HOUR) return; lastSlow.set(x.db, x.now); hushEventChats(x); endWaits(x); handOver(x); nudgeCapsules(x); closeChallenges(x); askEndings(x); }
/** O acesso caduca imediatamente; o ciclo remove a localização persistida, no máximo no ciclo seguinte. */
export function expirePlaces(x:Ctx) { for(const u of x.db.users.all())if(u.place&&!mapPlace(x,u)){x.db.users.patch(u.id,{place:undefined});changed(x,[u.id,...friendIds(x,u.id)],'people','me');} }
export function tick(x: Ctx) { for (const job of [releasePosts, closePolls, remindSaved, releaseMessages, closeChatPolls, remindCalls, rescueEvents, remindEvents, nudgeEvents, repeatEvents, sweepCafes, openCapsules, remindCountdowns, closeStories, sweepGuests, sweepRooms, sweepOuts, sweepMentors, remindMentors, turnAsks, endPauses, endBans, groupClock, slow, remindMarks, wakeNotices, tickOps, expirePlaces, privacyRetention, daily]) try { job(x); } catch { console.error('Falha em tarefa',job.name); } }
