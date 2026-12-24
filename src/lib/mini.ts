// O vídeo que continua numa janela pequena enquanto se anda pelo resto do site.
import type { MediaUse, Post, Words } from '../../core/types';
import { store } from './store';

export interface Mini { id: string; name: string; m?: MediaUse; sound?: MediaUse; words?: Words; music?: string; /** Segundo em que estava. */ at: number; /** Página de onde veio, para voltar. */ to: string }
export const mini = store<Mini | null>(null);
/** O som que veio de outro vídeo, quando não é uma das músicas do Largo. */
export const borrowed = (p: Post) => (p.sound && !p.sound.original ? p.sound.media : undefined);
export function shrink(p: Post, at = 0, to = p.short ? `/videos?v=${p.id}` : `/p/${p.id}`) { const m = p.media.find((k) => k.kind === 'video'), sound = borrowed(p); mini.set({ id: p.id, name: p.author.name, at, to, ...(p.words ? { words: p.words } : m && { m }), ...(p.music && { music: p.music }), ...(sound && { sound }) }); }
