import type { Post } from '../../core/types';
import { store } from '../lib/store';

export type ComposerStart = 'texto' | 'foto' | 'video' | 'gravar' | 'sondagem' | 'frases' | 'audio' | 'pergunta' | 'evento';
export interface ComposerState { start: ComposerStart; group?: { id: string; name: string }; quote?: Post; draft?: Post; edit?: Post; text?: string; event?: { id: string; name: string }; /** A pergunta do dia a que se responde. */ daily?: string }
const state = store<ComposerState | null>(null);
export const openComposer = (start: ComposerStart = 'texto', more: Omit<ComposerState, 'start'> = {}) => state.set({ start, ...more });
export const closeComposer = () => state.set(null);
export const useComposer = state.use;
