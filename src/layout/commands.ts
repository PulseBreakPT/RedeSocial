// Tudo o que se pode fazer ou abrir de qualquer sítio: a paleta, o botão + e os atalhos dos separadores leem daqui.
import { Bell, Bookmark, Cake, CalendarDays, CalendarPlus, CircleDashed, Clapperboard, Compass, History, House, Image, Keyboard, LifeBuoy, MessageCircle, Moon, PenLine, Radio, Settings, Sparkles, UserRound, UserRoundPlus, UsersRound, Video, type LucideIcon } from 'lucide-react';
import { fold } from '../lib/util';
import { MORE_TONES, nextTone, setTone } from '../lib/prefs';
import { toast } from '../ui/toast';
import { openComposer } from './composer-state';

export interface Command { id: string; label: string; icon: LucideIcon; /** Tecla que faz o mesmo. */ key?: string; note?: string; to?: string; run?: () => void; /** Outras maneiras de lhe chamar. */ also?: string }
const late = <M,>(load: () => Promise<M>, then: (m: M) => void) => () => void load().then(then, () => toast('Estás sem rede. Tenta outra vez daqui a pouco.'));
export const DO: Command[] = [
  { id: 'publicar', label: 'Publicar', icon: PenLine, key: 'N', also: 'escrever post publicacao texto novo', run: () => openComposer() },
  { id: 'foto', label: 'Fotografia ou vídeo', icon: Image, also: 'imagem foto galeria enviar', run: () => openComposer('foto') },
  { id: 'historia', label: 'História', icon: CircleDashed, also: 'story stories camara tirar', run: late(() => import('../features/Stories'), (m) => m.openStoryMaker()) },
  { id: 'combinar', label: 'Combinar um encontro', icon: CalendarPlus, also: 'evento marcar cafe jantar plano', run: late(() => import('../features/Plan'), (m) => m.openPlan()) },
  { id: 'gravar', label: 'Gravar um vídeo', icon: Video, also: 'filmar reel curto', run: () => openComposer('gravar') },
  ...(MORE_TONES ? [{ id: 'tema', label: 'Mudar entre misto, escuro e claro', icon: Moon, also: 'tema dark noite modo', run: () => setTone(nextTone()) }] : []),
  { id: 'atalhos', label: 'Ver os atalhos do teclado', icon: Keyboard, key: '?', also: 'teclas', run: late(() => import('../features/care-extras'), (m) => m.openShortcuts()) },
];
export const PLACES = (handle: string): Command[] => [
  { id: 'inicio', label: 'Início', icon: House, key: 'H', to: '/', also: 'feed home principal' }, { id: 'mensagens', label: 'Mensagens', icon: MessageCircle, key: 'M', to: '/mensagens', also: 'dm chat conversas' },
  { id: 'notificacoes', label: 'Notificações', icon: Bell, key: 'A', to: '/notificacoes', also: 'avisos alertas' }, { id: 'amigos', label: 'Amigos', icon: UserRoundPlus, to: '/amigos', also: 'pedidos contactos' },
  { id: 'comunidades', label: 'Comunidades', icon: UsersRound, to: '/grupos', also: 'grupos' }, { id: 'eventos', label: 'Eventos', icon: CalendarDays, to: '/eventos', also: 'encontros agenda calendario' },
  { id: 'videos', label: 'Vídeos', icon: Clapperboard, to: '/videos', also: 'reels shorts' }, { id: 'explorar', label: 'Explorar', icon: Compass, to: '/explorar', also: 'descobrir tendencias' }, { id: 'diretos', label: 'Diretos', icon: Radio, to: '/diretos', also: 'live emissao' },
  { id: 'perfil', label: 'O teu perfil', icon: UserRound, to: `/perfil/${handle}`, also: 'eu conta' }, { id: 'guardados', label: 'Guardados', icon: Bookmark, to: '/guardados', also: 'colecoes favoritos' }, { id: 'atividade', label: 'A tua atividade', icon: History, to: '/atividade', also: 'historico gostos' },
  { id: 'recordacoes', label: 'Recordações', icon: Sparkles, to: '/memorias', also: 'memorias neste dia' }, { id: 'aniversarios', label: 'Aniversários', icon: Cake, to: '/aniversarios', also: 'parabens anos' }, { id: 'definicoes', label: 'Definições', icon: Settings, to: '/definicoes', also: 'configuracoes privacidade seguranca preferencias' }, { id: 'ajuda', label: 'Ajuda', icon: LifeBuoy, to: '/ajuda', also: 'suporte duvidas' },
];

/** Quanto mais alto, melhor. Aceita acentos a menos, palavras fora de ordem e uma letra trocada, a mais ou a menos. */
export function match(query: string, ...names: string[]): number {
  const words = fold(query).split(/[^a-z0-9]+/).filter(Boolean); if (!words.length) return 0; let best = 0;
  // Primeiro o nome, depois tudo junto: as palavras podem vir de um lado e do outro.
  [names[0] ?? '', names.join(' ')].forEach((name, i) => { const parts = fold(name).split(/[^a-z0-9]+/).filter(Boolean); let sum = 0; for (const w of words) { const hit = Math.max(0, ...parts.map((p) => (p === w || p === `${w}s` ? 4 : p.startsWith(w) ? 3 : w.length > 2 && p.includes(w) ? 2 : w.length > 3 && near(w, p.slice(0, w.length + 1)) ? 1 : 0))); if (!hit) return; sum += hit; } best = Math.max(best, sum / words.length + (i ? 0 : 0.5 + words.length / Math.max(words.length, parts.length) / 2)); });
  return best;
}
/** Uma letra de diferença, ou duas vizinhas trocadas. */
export function near(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1 && !b.startsWith(a)) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i);
  return !x || y.startsWith(x.slice(1)) || y.slice(1).startsWith(x) || y.slice(1).startsWith(x.slice(1)) || (x[0] === y[1] && x[1] === y[0] && y.slice(2).startsWith(x.slice(2)));
}

const KEY = 'largo:usos';
const read = (): Record<string, number> => { try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return v && typeof v === 'object' ? v as Record<string, number> : {}; } catch { return {}; } };
/** O que se usa mais sobe. Só guarda o nome da ação, neste aparelho, e o que é antigo vai pesando menos. */
export function used(id: string) { const all = read(); for (const k of Object.keys(all)) all[k] = Math.round(Number(all[k]) * 95) / 100; all[id] = (all[id] || 0) + 1; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* sem espaço: fica a ordem de origem */ } }
export function byUse(list: Command[]) { const all = read(); return list.map((c, i) => ({ c, i })).sort((a, b) => (Number(all[b.c.id]) || 0) - (Number(all[a.c.id]) || 0) || a.i - b.i).map(({ c }) => c); }
