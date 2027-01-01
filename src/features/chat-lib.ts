import type { Chat, Message } from '../../core/types';
import type { Writing } from '../layout/live';
import type { Face } from '../ui/controls';
import { locale, t } from '../lib/i18n';
import { named } from './named';
import { ago, clock, firstName, plural, sameDay } from '../lib/util';

export const chatFace = (chat: Chat): Face => (chat.isGroup ? { name: chat.name, tone: chat.tone, ...(chat.photo && { photo: chat.photo }) } : chat.people[0] ?? { name: chat.name, tone: chat.tone });
export const chatStatus = (chat: Chat, writing?: string | Writing) => {
  const ids = typeof writing === 'string' ? [writing] : writing ? Object.keys(writing.all ?? { [writing.who]: 0 }) : [], all = ids.flatMap((id) => chat.people.find((p) => p.id === id) ?? []), who = all[0] ?? (ids.length ? undefined : chat.typing);
  if (chat.isGroup && all.length > 1) return t('{names} estão a escrever…', { names: named(all) });
  if (who) return chat.isGroup ? t('{name} está a escrever…', { name: firstName(who.name) }) : t('Está a escrever…');
  if (chat.kind === 'difusao') return t('Difusão, {n}', { n: plural(chat.members, 'pessoa', 'pessoas') });
  if (chat.isGroup) return plural(chat.members, 'pessoa', 'pessoas');
  const p = chat.people[0]; if (chat.secret) return t('Conversa secreta'); return !p ? '' : p.online ? t('Está por cá') : p.lastSeen ? t('Esteve cá {when}', { when: ago(p.lastSeen) }) : `@${p.handle}`;
};
/** Num grupo, os nomes dizem mais do que a conta: os três primeiros e quantos faltam. */
export const whoIn = (chat: Chat) => {
  const names = chat.people.slice(0, 3).map((p) => firstName(chat.nicks[p.id] ?? p.name)), more = Math.max(chat.members - 1, chat.people.length) - names.length;
  const here = chat.people.filter((p) => p.online).length, lead = here ? `${t('{n} de {m} online', { n: here, m: chat.members })} · ` : '';
  return !chat.isGroup || chat.kind === 'difusao' || !names.length ? chatStatus(chat) : lead + (more > 0 ? t('{names} e mais {n}', { names: names.join(', '), n: more }) : t('{names} e tu', { names: names.join(', ') }));
};
const KINDS: [keyof NonNullable<Chat['files']>, string, string][] = [['foto', 'fotografia', 'fotografias'], ['video', 'vídeo', 'vídeos'], ['audio', 'áudio', 'áudios'], ['ficheiro', 'ficheiro', 'ficheiros']];
/** O que há de novo numa conversa, para além do número: chamadas, menções, o que vem nos ficheiros e reações. Uma coisa de cada vez. */
export const chatNews = (chat: Chat) => {
  if (chat.missed) return plural(chat.missed, 'chamada não atendida', 'chamadas não atendidas'); if ((chat.mentions ?? 0) > 1) return plural(chat.mentions!, 'menção', 'menções');
  // Um só ficheiro já se lê na última mensagem.
  const files = KINDS.flatMap(([k, one, many]) => (chat.files?.[k] ? [plural(chat.files[k], one, many)] : [])), n = Object.values(chat.files ?? {}).reduce((a, b) => a + b, 0);
  return n > 1 ? files.join(files.length === 2 ? ` ${t('e')} ` : ', ') : chat.reacted && !chat.unread ? plural(chat.reacted, 'reação nova às tuas mensagens', 'reações novas às tuas mensagens') : '';
};
/** A caixa numa linha: «12 mensagens em 4 conversas · 3 menções». As silenciadas não contam. */
export const inboxWords = (chats: Chat[]) => {
  const list = chats.filter((c) => !c.muted), fresh = list.filter((c) => c.unread > 0), sum = (pick: (c: Chat) => number | undefined) => list.reduce((n, c) => n + (pick(c) ?? 0), 0), all = sum((c) => c.unread), named = sum((c) => c.mentions), missed = sum((c) => c.missed), owed = list.filter((c) => c.owed).length;
  return [all > 0 && (fresh.length > 1 ? t('{a} em {b}', { a: plural(all, 'mensagem', 'mensagens'), b: plural(fresh.length, 'conversa', 'conversas') }) : t('{a} de {name}', { a: plural(all, 'mensagem nova', 'mensagens novas'), name: fresh[0]!.name })), named > 0 && plural(named, 'menção', 'menções'), missed > 0 && plural(missed, 'chamada não atendida', 'chamadas não atendidas'), owed > 0 && plural(owed, 'por responder', 'por responder')].filter(Boolean).join(' · ');
};
const DAY = 864e5;
/** Quando foi, em curto: hoje a hora, ontem «Ontem», nesta semana o dia e daí para trás a data. */
export const stamp = (at: number, now = Date.now()) => { const d = new Date(at); return sameDay(at, now) ? clock(at) : sameDay(at, now - DAY) ? t('Ontem') : at > now - 6 * DAY ? d.toLocaleDateString(locale, { weekday: 'short' }).replace('.', '') : d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', ...(d.getFullYear() !== new Date(now).getFullYear() && { year: '2-digit' }) }); };
/** A lista arrumada por alturas, sem mudar a ordem em que vem. */
export const byTime = (list: Chat[], now = Date.now()) => {
  const out: [string, Chat[]][] = [];
  for (const k of list) { const at = k.last?.at ?? 0, name = sameDay(at, now) || at > now ? t('Hoje') : sameDay(at, now - DAY) ? t('Ontem') : at > now - 6 * DAY ? t('Esta semana') : at > now - 30 * DAY ? t('Este mês') : t('Há mais tempo'), box = out.find(([x]) => x === name); if (box) box[1].push(k); else out.push([name, [k]]); }
  return out;
};
const NAMES = { voz: 'Mensagem de voz', recado: 'Recado em vídeo', autocolante: 'Autocolante', chamada: 'Chamada', local: 'Localização', sondagem: 'Sondagem', publicacao: 'Publicação', cifrada: 'Mensagem cifrada', gif: 'GIF', jogo: 'Jogo', marcada: 'Chamada marcada' } as const, FILES = { foto: 'Fotografia', video: 'Vídeo', audio: 'Áudio', ficheiro: 'Ficheiro' } as const;
export const ONCE = { foto: 'Fotografia para ver uma vez', video: 'Vídeo para ver uma vez', audio: 'Voz para ouvir uma vez', ficheiro: 'Ficheiro para ver uma vez' } as const;
export const gistOf = (m: Message) => (m.deleted ? t('Mensagem apagada') : m.once ? t(ONCE[m.onceKind ?? 'foto']) : m.kind === 'cifrada' ? t(NAMES.cifrada) : m.gif ? `GIF: ${m.gif.lines.join(' ')}` : m.plan ? t('Chamada marcada: {title}', { title: m.plan.title }) : m.text || (m.media[0] && m.kind !== 'recado' && m.kind !== 'autocolante' ? t(FILES[m.media[0].kind]) : m.kind in NAMES ? t(NAMES[m.kind as keyof typeof NAMES]) : ''));
/** A última coisa que se disse, e quem a disse. */
export const lastLine = ({ last: m, isGroup }: Chat) => (!m ? t('Ainda não há mensagens') : m.kind === 'sistema' ? t(m.text) : `${m.call ? '' : m.mine ? t('Tu: ') : isGroup ? `${firstName(m.from.name)}: ` : ''}${gistOf(m)}`);
/** Conversas trancadas: abertas durante cinco minutos depois de confirmada a palavra-passe. */
export { unlocked, messageDrafts as drafts, saveMessageDraft as saveDraft } from '../lib/sessionDrafts';
export const isOpen = (until: number) => until > Date.now();
export const MUTES: [number, string][] = [[1, '1 hora'], [8, '8 horas'], [168, '1 semana'], [0, 'Sempre']];
export const VANISH: [string, string][] = [['0', 'Desligadas'], ['1', '1 hora'], ['8', '8 horas'], ['24', '24 horas'], ['72', '3 dias'], ['168', '7 dias'], ['720', '30 dias'], ['2160', '90 dias']];
/** Quanto falta para uma mensagem temporária desaparecer. */
export const left = (until: number) => { const m = Math.max(1, Math.round((until - Date.now()) / 6e4)); return m < 60 ? `${m} min` : m < 48 * 60 ? `${Math.round(m / 60)} h` : t('{n} dias', { n: Math.round(m / 1440) }); };

/** Chave dos rascunhos por conta e conversa. Na aplicação real vivem só na sessão em memória. */
export const draftKey = (me: string, chat: Pick<Chat, 'id' | 'secret'>) => `${chat.secret ? 'secreta:' : ''}${me}:${chat.id}`;
