import type { Post } from '../../core/types';
import { store } from '../lib/store';

export type ComposerStart = 'texto' | 'foto' | 'video' | 'gravar' | 'sondagem' | 'frases' | 'audio' | 'pergunta' | 'evento';
export interface ComposerState { start: ComposerStart; group?: { id: string; name: string }; quote?: Post; draft?: Post; edit?: Post; text?: string; event?: { id: string; name: string }; /** Desafio da comunidade a que se responde. */ challenge?: { id: string; title: string; /** A etapa a que se responde. */ step?: number }; /** A pergunta do dia a que se responde. */ daily?: string; /** A pergunta de um amigo ou da comunidade. */ asked?: { id: string; text: string }; /** Parte de um fio meu que esta continua. */ after?: Post; /** Esta parte conta como acabou a história. */ fim?: boolean; /** Vídeo ao lado do qual este aparece. */ duet?: Post; /** Vídeo de onde vem o som. */ sound?: Post }
const state = store<ComposerState | null>(null);
export const openComposer = (start: ComposerStart = 'texto', more: Omit<ComposerState, 'start'> = {}) => state.set({ start, ...more });
export const closeComposer = () => state.set(null);
export const useComposer = state.use;
