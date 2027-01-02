// O que espera por ti, por ordem de urgência. Sem estado, para se poder testar: recebe o que se sabe e a hora, devolve a fila já ordenada.
import type { Chat, EventView, Person } from '../../core/types';
import type { Out } from '../api/backend';
import { t } from '../lib/i18n';
import { firstName, plural } from '../lib/util';
import { named } from './named';

const MIN = 6e4, HOUR = 60 * MIN, DAY = 24 * HOUR;
export type PulsoKind = 'chamada' | 'encontro' | 'sala' | 'resposta' | 'pergunta' | 'convite' | 'pedido' | 'comunidade';
export interface PulsoItem { /** Muda quando há novidade, para o que se deixou para depois voltar com ela. */ id: string; kind: PulsoKind; to: string; name: string; say: string; who?: Pick<Person, 'id' | 'name' | 'photo' | 'tone'>[]; /** Tem hora: é o que não pode esperar. */ now?: boolean; weight: number }
export interface PulsoData {
  pulse?: Out<'getPulse'> | undefined; groups?: Out<'getGroups'> | undefined; events?: EventView[] | undefined; voice?: Out<'getNow'>['voice'] | undefined;
  plans?: Out<'getPlans'> | undefined; chats?: Chat[] | undefined; /** Só quando a coluna do lado não os mostra. */ people?: Person[] | undefined;
}
/** «Começa daqui a 40 min». */
export const startsIn = (at: number, now: number) => { const m = Math.round((at - now) / MIN); return m < -1 ? t('Já começou') : m < 2 ? t('Está a começar') : m < 60 ? t('Começa daqui a {n} min', { n: m }) : t('Começa daqui a {n}', { n: plural(Math.round(m / 60), 'hora', 'horas') }); };
/** Quem abre sempre um assunto vê-o subir; quem o deixa para depois vê-o descer. Nunca ao ponto de o esconder. */
export const taste = (open = 0, later = 0) => Math.min(1.4, Math.max(.6, 1 + (open - later) * .08));

export function waitingForMe(d: PulsoData, now: number, like: (k: PulsoKind) => number = () => 1): PulsoItem[] {
  const out: PulsoItem[] = [], put = (k: PulsoItem) => { out.push(k.now ? k : { ...k, weight: k.weight * like(k.kind) }); };
  // Uma chamada marcada só entra na última hora: antes disso está no cartão de hoje.
  for (const { id, chat, plan } of d.plans ?? []) { const left = plan.at - now; if (left < HOUR && left > -10 * MIN) put({ id: `chamada:${id}`, kind: 'chamada', to: `/mensagens/${chat.id}?em=${id}`, name: plan.title, say: startsIn(plan.at, now), now: true, weight: 160 - Math.max(0, left / MIN) }); }
  for (const e of d.events ?? []) { const left = e.at - now; if (e.mine === 'vou' && !e.cancelled && !e.days && left < 3 * HOUR && left > -30 * MIN) put({ id: `encontro:${e.id}`, kind: 'encontro', to: `/eventos/${e.id}`, name: e.name, say: startsIn(e.at, now), now: true, weight: 150 - Math.max(0, left / MIN) / 3 }); }
  if (d.voice) put({ id: `sala:${d.voice.room}`, kind: 'sala', to: `/direto/${d.voice.room}`, name: t(d.voice.n === 1 ? '{names} está numa sala' : '{names} estão numa sala', { names: named(d.voice.who, d.voice.n) }), say: t('Entrar em «{name}»', { name: d.voice.name }), who: d.voice.who, weight: 70 });
  const r = d.pulse?.replied; if (r) put({ id: `resposta:${r.href}:${r.n}`, kind: 'resposta', to: r.href, name: t(r.n === 1 ? '{names} respondeu-te' : '{names} responderam-te', { names: named(r.who, r.n) }), say: r.href.startsWith('/p/') ? t('Ver a conversa') : t('Ver nas notificações'), who: r.who, weight: 60 });
  // Uma pergunta que ficou sem resposta: pesa mais a cada dia, e mais ainda se for de um amigo próximo. Conversas trancadas, secretas e pedidos não se mostram aqui.
  const owed = (d.chats ?? []).filter((k) => k.owed && !k.isGroup && !k.muted && !k.archived && !k.locked && !k.secret && !k.request && k.people[0]).map((k) => ({ k, who: k.people[0]!, days: Math.floor((now - k.owed!) / DAY) })).map((o) => ({ ...o, weight: Math.min(75, 55 + 4 * o.days) + (o.who.close ? 10 : 0) })).sort((a, b) => b.weight - a.weight)[0];
  if (owed) put({ id: `pergunta:${owed.k.id}:${owed.k.owed}`, kind: 'pergunta', to: `/mensagens/${owed.k.id}`, name: t('{name} fez-te uma pergunta', { name: firstName(owed.who.name) }), say: t('À tua espera há {n}', { n: plural(Math.max(1, owed.days), 'dia', 'dias') }), who: [owed.who], weight: owed.weight });
  const asks = (d.events ?? []).filter((e) => e.mine === 'convidado' && !e.cancelled).sort((a, b) => (a.at || Infinity) - (b.at || Infinity)), [ask] = asks;
  if (ask) { const soon = !ask.days && ask.at - now < 2 * DAY, one = asks.length === 1, host = firstName(ask.host.name); put({ id: `convite:${asks.map((e) => e.id).join()}`, kind: 'convite', to: one ? `/eventos/${ask.id}` : '/eventos?ver=convites', name: one ? ask.name : plural(asks.length, 'convite por responder', 'convites por responder'), say: one ? soon ? t('Está quase, e {name} espera a tua resposta', { name: host }) : t('{name} espera a tua resposta', { name: host }) : asks.map((e) => e.name).join(', '), weight: soon ? 75 : 50 }); }
  const met = (d.people ?? []).filter((p) => p.friendship === 'recebido').sort((a, b) => (b.mutual ?? 0) - (a.mutual ?? 0)), [first] = met;
  if (first) put({ id: `pedido:${met.map((p) => p.id).join()}`, kind: 'pedido', to: '/amigos?ver=pedidos', name: t(met.length === 1 ? '{names} quer a tua amizade' : '{names} querem a tua amizade', { names: named(met) }), say: first.mutual ? plural(first.mutual, 'amigo em comum', 'amigos em comum') : t('Ver o pedido'), who: met, weight: 40 + Math.min(20, 2 * (first.mutual ?? 0)) });
  const clubs = (d.groups ?? []).filter((g) => g.joined && !!g.fresh), [club] = clubs, fresh = clubs.reduce((n, g) => n + g.fresh!, 0);
  if (club) put({ id: `comunidade:${clubs.map((g) => `${g.id}.${g.fresh}`).join()}`, kind: 'comunidade', to: clubs.length === 1 ? `/grupos/${club.id}` : '/grupos', name: clubs.length === 1 ? club.name : plural(clubs.length, 'comunidade com novidades', 'comunidades com novidades'), say: clubs.length === 1 ? plural(club.fresh!, 'publicação nova', 'publicações novas') : clubs.map((g) => g.name).join(', '), who: [club], weight: 20 + Math.min(10, fresh) });
  return out.sort((a, b) => b.weight - a.weight);
}
