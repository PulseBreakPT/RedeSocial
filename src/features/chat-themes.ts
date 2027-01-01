import type { StoryArt } from '../../core/storyBackgrounds';
import { scenery } from './scenery';
// Temas das conversas: um tom, um padrão repetido e a cor das mensagens de quem escreve.
// O padrão é uma máscara desenhada em SVG, pintada com a cor do tema: muda sozinho entre claro e escuro.
import * as stylex from '@stylexjs/stylex';
import type { CSSProperties } from 'react';
import type { ChatTheme } from '../../core/types';

const tile = (w: number, h: number, inside: string) => [`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' fill='none' stroke='#000' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'>${inside}</svg>`)}")`, `${w}px ${h}px`] as const;
interface Theme { scenery?: StoryArt; name: string; back: string; line: string; mine: string; tile: readonly [string, string] }
export const THEMES: Record<ChatTheme, Theme> = {
  azulejo: { name: 'Azulejo', back: 'light-dark(#f8fafd, #0f1015)', line: 'light-dark(#d3def1, #212836)', mine: '#1f55ad', tile: tile(52, 52, "<path d='M0 14A14 14 0 0 0 14 0M38 0A14 14 0 0 0 52 14M52 38A14 14 0 0 0 38 52M14 52A14 14 0 0 0 0 38M26 11 41 26 26 41 11 26Z'/><circle cx='26' cy='26' r='5'/>") },
  calcada: { name: 'Calçada', back: 'light-dark(#fafaf9, #110f10)', line: 'light-dark(#edebe9, #1e1c1c)', mine: 'light-dark(#3a3436, #4d4648)', tile: tile(72, 40, "<path fill='#000' stroke='none' d='M0 14Q18-4 36 14T72 14V26Q54 44 36 26T0 26Z'/>") },
  mar: { name: 'Mar', back: 'light-dark(#f6fbfb, #0c1213)', line: 'light-dark(#cbe5e6, #192729)', mine: '#0f6c78', tile: tile(56, 22, "<path d='M0 11Q14-3 28 11T56 11'/>") },
  vinha: { name: 'Vinha', back: 'light-dark(#fcf9fa, #130e10)', line: 'light-dark(#f3e5e9, #281d21)', mine: '#8c2d4c', tile: tile(44, 44, "<path d='M0 44 44 0M-4 4 4-4M40 48 48 40'/><g fill='#000' stroke='none'><circle cx='11' cy='9' r='2.6'/><circle cx='17' cy='9' r='2.6'/><circle cx='14' cy='14' r='2.6'/></g>") },
  renda: { name: 'Renda', back: 'light-dark(#fcfafc, #120f12)', line: 'light-dark(#efe8ee, #231e23)', mine: '#7b4f74', tile: tile(48, 48, "<circle cx='24' cy='24' r='20' stroke-dasharray='.1 5.2' stroke-width='2.6'/><circle cx='24' cy='24' r='13'/><circle cx='24' cy='24' r='5'/><g stroke-width='2.6'><path d='M0 0h.1M48 0h.1M0 48h.1M48 48h.1'/></g>") },
  cortica: { name: 'Cortiça', back: 'light-dark(#fcfaf5, #120f0d)', line: 'light-dark(#eadcc8, #27211a)', mine: '#87552b', tile: tile(70, 70, "<g stroke-width='2.4'><path d='M8 12l5 2M30 6l2 5M54 14l6-2M18 30l3 5M42 28l6 1M62 36l2 5M6 48l6-1M30 50l4 4M52 56l5-3M16 64l5 1M40 64l2 4'/></g>") },
  serra: { name: 'Serra', back: 'light-dark(#f8fbf8, #0e120f)', line: 'light-dark(#d5e4d3, #1d251d)', mine: '#37683f', tile: tile(84, 42, "<path d='M0 34 20 12 32 24 50 5 84 34M26 18l6-1 4 3'/>") },
  noite: { name: 'Noite', back: 'light-dark(#f9f9fd, #0d0d13)', line: 'light-dark(#e5e5f5, #28283b)', mine: '#4b4aa3', tile: tile(90, 90, "<path fill='#000' stroke='none' d='M20 12q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8zM66 50q1 5 6 6-5 1-6 6-1-5-6-6 5-1 6-6z'/><g stroke-width='3'><path d='M58 18h.1M34 60h.1M78 82h.1M10 80h.1M80 30h.1'/></g>") },
  ria: { name: 'Ria Formosa', scenery: 'ria-vertical', back: 'light-dark(#f4f9fd, #0b1424)', line: 'transparent', mine: '#1742a2', tile: ['none', 'auto'] },
  varandas: { name: 'Varandas', scenery: 'varandas-vertical', back: 'light-dark(#fbf6f0, #16121c)', line: 'transparent', mine: '#8a3c1b', tile: ['none', 'auto'] },
  esplanada: { name: 'Esplanada', scenery: 'esplanada-vertical', back: 'light-dark(#f3faf9, #0a1313)', line: 'transparent', mine: '#00675d', tile: ['none', 'auto'] },
};
const s = stylex.create({
  on: { isolation: 'isolate', backgroundColor: 'var(--fundo)', '::before': { content: '""', position: 'absolute', zIndex: -1, inset: 0, pointerEvents: 'none', backgroundColor: 'var(--linha)', maskImage: 'var(--malha)', maskSize: 'var(--passo)' } },
});
/** Sem tema escolhido: um chão liso e neutro. */
const PLAIN: Omit<Theme, 'mine' | 'name'> = { back: 'var(--sala)', line: 'transparent', tile: ['none', 'auto'] };
/** Põe-se no elemento que envolve as mensagens. As bolhas leem `--minha`. */
export function themed(theme: ChatTheme | undefined, preview = false) {
  const own = theme && THEMES[theme], x = own ?? PLAIN;
  const veil = preview ? 'transparent' : 'color-mix(in srgb, var(--fundo) 76%, transparent)';
  return { style: s.on, vars: {
    '--fundo': x.back, '--linha': x.line, ...(own && { '--minha': own.mine }),
    '--malha': x.tile[0], '--passo': x.tile[1],
    ...(x.scenery && {
      backgroundImage: 'linear-gradient(' + veil + ', ' + veil + '), ' + scenery(x.scenery, preview),
      backgroundSize: 'cover', backgroundPosition: 'center',
    }),
  } as CSSProperties };
}
