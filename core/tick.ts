// Trabalho que acontece sozinho com o passar do tempo. Corre de minuto a minuto no servidor e na demonstração.
import { forgetReports } from './mod';
import { remindBirthdays } from './birthdays';
import { as, changed, notify, type Ctx } from './ctx';
import { remindCalls } from './calls';
import { releaseMessages } from './chats';
import { wakeNotices } from './notices';
import { openCapsules } from './juntos';
import { remindMarks } from './marcas';
import { endBans } from './groups';
import { missed } from './ligar';
import { remindEvents, repeatEvents } from './events';
import { balance, FEE, MONTH, move } from './money';
import { closePolls, releasePosts, remindSaved } from './posts';
import { endPauses } from './people';
import { sweepRooms } from './rooms';
import { remindCountdowns } from './stories';
import { DAY, day } from './text';

export function renewSubs(x: Ctx) {
  for (const s of x.db.subs.all()) { if (s.until > x.now || !s.renew) continue; const plan = x.db.plans.get(s.creator), u = x.db.users.get(s.user);
    // Se o preço subiu, não se cobra sem a pessoa voltar a aceitar.
    if (!u || !plan?.on || plan.cents > s.cents || balance(x, s.user) < plan.cents) { x.db.subs.patch(s.id, { renew: false }); if (u) changed(x, [s.user], 'wallet', 'posts'); continue; }
    const fee = Math.round(plan.cents * FEE); move(x, s.user, s.creator, plan.cents - fee, 'subscricao', s.creator); move(x, s.user, 'casa', fee, 'comissao', s.creator); x.db.subs.patch(s.id, { until: x.now + MONTH, cents: plan.cents }); changed(x, [s.user, s.creator], 'wallet', 'me'); }
}
const lastDay = new WeakMap<object, string>();
/** Uma vez por dia, a partir das nove: aniversários, memórias e, para quem pediu, o resumo. */
export function daily(x: Ctx) {
  const today = day(x.now), h = new Date(x.now).getHours(); if (h < 9 || lastDay.get(x.db) === today) return; lastDay.set(x.db, today); const d = new Date(x.now);
  for (const u of x.db.users.all()) { if (u.status !== 'ativa' || u.demo || u.memorial) continue; remindBirthdays(x, u.id); const y = as(x, u.id), key = `dia:${today}`; if (x.db.notices.by('key', `${u.id}:memoria:${key}`).length || x.db.notices.by('key', `${u.id}:resumo:${key}`).length) continue;
    const old = x.db.posts.by('author', u.id).filter((p) => { const k = new Date(p.at); return p.author === u.id && p.status === 'publicado' && k.getDate() === d.getDate() && k.getMonth() === d.getMonth() && k.getFullYear() < d.getFullYear() && !(u.settings.semMemorias ?? []).some((m) => m === p.id || p.co.includes(m) || p.tagged.includes(m)); }); if (old.length) notify(y, u.id, 'memoria', { href: '/memorias', key, text: old[0]!.text.slice(0, 120) });
    if (u.settings.resumo) { const since = x.now - DAY, news = u.seen < since ? missed(y, since) : [], n = news.filter((k) => k.kind === 'respostas').reduce((t, k) => t + k.n, 0), p = news.filter((k) => k.kind === 'publicou').length, m = x.db.chatMembers.by('user', u.id).reduce((t, s) => t + x.db.messages.by('chat', s.chat).filter((k) => k.at > Math.max(since, s.read) && k.from !== u.id).length, 0); if (n + m + p) notify(y, u.id, 'resumo', { href: '/', key, text: `Respostas: ${n}. Mensagens: ${m}. Da tua gente: ${p}.` }); } }
  for (const u of x.db.users.all()) if (u.note && (u.note.until ?? u.note.at + DAY) < x.now) x.db.users.patch(u.id, { note: undefined });
  for (const n of x.db.notices.all()) if (n.at < x.now - 90 * DAY) x.db.notices.del(n.id); for (const l of x.db.roomLines.all()) if (l.at < x.now - 7 * DAY) x.db.roomLines.del(l.id); for (const v of x.db.views.all()) if (v.at < x.now - 60 * DAY) x.db.views.del(v.id); forgetReports(x);
}
export function tick(x: Ctx) { for (const job of [releasePosts, closePolls, remindSaved, releaseMessages, remindCalls, remindEvents, repeatEvents, openCapsules, remindCountdowns, sweepRooms, endPauses, endBans, remindMarks, wakeNotices, daily]) try { job(x); } catch (e) { console.error('tarefa', job.name, e); } }
