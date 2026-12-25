// O vídeo que continua numa janela pequena enquanto se anda pelo resto do site.
import type { MediaUse, Post, Words } from '../../core/types';
import { store } from './store';

export interface Mini { id: string; name: string; m?: MediaUse; sound?: MediaUse; words?: Words; music?: string; /** Segundo em que estava. */ at: number; /** Quando saiu de lá: o tempo da mudança também conta. */ left: number; /** A imagem em que ia. */ face?: string; /** Página de onde veio, para voltar. */ to: string }
export const mini = store<Mini | null>(null);
/** O som que veio de outro vídeo, quando não é uma das músicas do Largo. */
export const borrowed = (p: Post) => (p.sound && !p.sound.original ? p.sound.media : undefined);
/** De volta ao ecrã inteiro, retoma aqui. */
export const resume = store<{ id: string; at: number; left: number } | null>(null);
export const caught = (x: { at: number; left: number }) => x.at + Math.min(3, (Date.now() - x.left) / 1000);
/** A imagem em que o vídeo vai, para a outra janela a mostrar enquanto abre o ficheiro. */
export const still = (v: HTMLVideoElement | null | undefined) => { if (!v?.videoWidth) return undefined; try { const c = document.createElement('canvas'), k = Math.min(1, 480 / v.videoWidth); c.width = v.videoWidth * k; c.height = v.videoHeight * k; c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.7); } catch { return undefined; } };
/** Num vídeo de palavras, o que conta é a frase em que se ia. */
export const phrase = (el: Element | null | undefined) => Number(el?.querySelector<HTMLElement>('[data-frase]')?.dataset.frase ?? 0);
export function shrink(p: Post, at = 0, face?: string, to = p.short ? `/videos?v=${p.id}` : `/p/${p.id}`) { const m = p.media.find((k) => k.kind === 'video'), sound = borrowed(p); mini.set({ left: Date.now(), ...(face && { face }), id: p.id, name: p.author.name, at, to, ...(p.words ? { words: p.words } : m && { m }), ...(p.music && { music: p.music }), ...(sound && { sound }) }); }
