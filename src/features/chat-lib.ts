import { DEMO } from '../api/backend';
import type { Chat, Message } from '../../core/types';
import type { Face } from '../ui/controls';
import { store } from '../lib/store';
import { t } from '../lib/i18n';
import { ago, firstName, plural } from '../lib/util';

export const chatFace = (chat: Chat): Face => (chat.isGroup ? { name: chat.name, tone: chat.tone, ...(chat.photo && { photo: chat.photo }) } : chat.people[0] ?? { name: chat.name, tone: chat.tone });
export const chatStatus = (chat: Chat, writing?: string) => {
  const who = writing ? chat.people.find((p) => p.id === writing) : chat.typing;
  if (who) return chat.isGroup ? t('{name} está a escrever…', { name: firstName(who.name) }) : t('Está a escrever…');
  if (chat.kind === 'difusao') return t('Difusão · {n}', { n: plural(chat.members, 'pessoa', 'pessoas') });
  if (chat.isGroup) return plural(chat.members, 'pessoa', 'pessoas');
  const p = chat.people[0]; if (chat.secret) return t('Conversa secreta'); return !p ? '' : p.online ? t('Está por cá') : p.lastSeen ? t('Esteve cá {when}', { when: ago(p.lastSeen) }) : `@${p.handle}`;
};
const NAMES = { voz: 'Mensagem de voz', chamada: 'Chamada', local: 'Localização', sondagem: 'Sondagem', publicacao: 'Publicação', cifrada: 'Mensagem cifrada', gif: 'GIF', jogo: 'Jogo', marcada: 'Chamada marcada' } as const, FILES = { foto: 'Fotografia', video: 'Vídeo', audio: 'Áudio', ficheiro: 'Ficheiro' } as const;
export const ONCE = { foto: 'Fotografia para ver uma vez', video: 'Vídeo para ver uma vez', audio: 'Voz para ouvir uma vez', ficheiro: 'Ficheiro para ver uma vez' } as const;
export const gistOf = (m: Message) => (m.deleted ? t('Mensagem apagada') : m.once ? t(ONCE[m.onceKind ?? 'foto']) : m.kind === 'cifrada' ? t(NAMES.cifrada) : m.gif ? `GIF: ${m.gif.lines.join(' ')}` : m.plan ? t('Chamada marcada: {title}', { title: m.plan.title }) : m.text || (m.media[0] ? t(FILES[m.media[0].kind]) : m.kind in NAMES ? t(NAMES[m.kind as keyof typeof NAMES]) : ''));
/** A última coisa que se disse, e quem a disse. */
export const lastLine = ({ last: m, isGroup }: Chat) => (!m ? t('Ainda não há mensagens') : m.kind === 'sistema' ? t(m.text) : `${m.call ? '' : m.mine ? t('Tu: ') : isGroup ? `${firstName(m.from.name)}: ` : ''}${gistOf(m)}`);
/** Conversas trancadas: abertas durante cinco minutos depois de confirmada a palavra-passe. */
export const unlocked = store(0);
export const isOpen = (until: number) => until > Date.now();
export const MUTES: [number, string][] = [[1, '1 hora'], [8, '8 horas'], [168, '1 semana'], [0, 'Sempre']];
export const VANISH: [string, string][] = [['0', 'Desligadas'], ['1', '1 hora'], ['8', '8 horas'], ['24', '24 horas'], ['72', '3 dias'], ['168', '7 dias'], ['720', '30 dias'], ['2160', '90 dias']];
/** Quanto falta para uma mensagem temporária desaparecer. */
export const left = (until: number) => { const m = Math.max(1, Math.round((until - Date.now()) / 6e4)); return m < 60 ? `${m} min` : m < 48 * 60 ? `${Math.round(m / 60)} h` : t('{n} dias', { n: Math.round(m / 1440) }); };

/** O que ficou por enviar em cada conversa. Fica neste aparelho; o das conversas secretas vive só na memória. */
const KEY = 'largo:rascunhos', stored = (): Record<string, string> => { try { const raw=JSON.parse(localStorage.getItem(KEY)??'{}') as Record<string,string>;if(!DEMO)localStorage.removeItem(KEY);return raw; } catch { return {}; } };
export const drafts = store<Record<string, string>>(stored());
export const draftKey = (me: string, chat: Chat) => `${chat.secret ? 'secreta:' : ''}${me}:${chat.id}`;
export function saveDraft(key: string, text: string) { if ((drafts.get()[key] ?? '') === (text.trim() ? text : '')) return; drafts.set(({ [key]: _, ...rest }) => (text.trim() ? { ...rest, [key]: text } : rest)); try { if(DEMO)localStorage.setItem(KEY,JSON.stringify(Object.fromEntries(Object.entries(drafts.get()).filter(([k]) => !k.startsWith('secreta:'))))); } catch { /* sem espaço: fica até fechar a página */ } }
