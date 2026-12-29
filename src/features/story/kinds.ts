import {localState} from '../../lib/workspaceStorage';
// Os autocolantes que há, e o que cada pessoa usou por último. Fica à parte para a gaveta só chegar quando se abre.
import { AlarmClock, AtSign, BarChart3, CircleHelp, CirclePlus, Clapperboard, Clock3, CloudSun, Hash, ImagePlus, Link2, MapPin, MessageCircleQuestion, Music, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import type { StickerKind } from '../../../core/types';
import type { Sky } from '../../../core/weather';

/** Nome, ícone e outras palavras por que se procura. */
export const KINDS: [StickerKind, string, LucideIcon, string][] = [
  ['junta', 'Junta o teu', CirclePlus, 'corrente add yours desafio'], ['local', 'Local', MapPin, 'sitio cidade onde'], ['mencao', 'Mencionar', AtSign, 'pessoa amigo arroba'], ['sondagem', 'Sondagem', BarChart3, 'votar poll'], ['quiz', 'Adivinha', CircleHelp, 'certa adivinha jogo'], ['pergunta', 'Perguntas', MessageCircleQuestion, 'caixa responder'],
  ['escala', 'Escala', SlidersHorizontal, 'emoji arrastar slider'], ['contagem', 'Contagem', AlarmClock, 'data relogio falta'], ['musica', 'Música', Music, 'som cancao'], ['gif', 'GIF', Clapperboard, 'frase animada'], ['foto', 'Fotografia', ImagePlus, 'imagem recorte'], ['hora', 'Hora', Clock3, 'relogio data dia'], ['tempo', 'Tempo', CloudSun, 'temperatura graus chuva meteorologia'], ['link', 'Ligação', Link2, 'site endereco link'], ['tema', 'Tema', Hash, 'etiqueta hashtag'],
];
/** Guarda no dispositivo pequenas escolhas: a última letra, a última caneta, a última câmara. */
export const memo = <T extends object>(key: string, base: T) => ({ get: (): T => { try { return { ...base, ...JSON.parse((import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).getItem(`largo:h:${key}`) ?? '{}') as Partial<T> }; } catch { return base; } }, set: (x: Partial<T>) => { try { (import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).setItem(`largo:h:${key}`, JSON.stringify({ ...memo(key, base).get(), ...x })); } catch { /* sem espaço: fica como de origem */ } } });
export const recent = memo<{ list: string[] }>('emojis', { list: [] });
export const SKY: Record<Sky, string> = { limpo: '☀️', poucas: '⛅', nublado: '☁️', nevoeiro: '🌫️', chuviscos: '🌦️', chuva: '🌧️', neve: '❄️', trovoada: '⛈️' };
