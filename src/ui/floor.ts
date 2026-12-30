// Desenhos que uma pessoa ou comunidade pode escolher para a capa. Sem escolha, a capa é lisa.
// São ladrilhos que se repetem sem costura, usados como máscara e pintados com a cor do texto.
import type { CSSProperties } from 'react';

const line = (w: number, d: string) => `<path d='${d}' fill='none' stroke='#000' stroke-width='${w}'/>`, wrap = (h: number, inside: string) => `<g id='a'>${inside}</g><use href='#a' y='${h}'/><use href='#a' y='-${h}'/>`, stone = (d: string) => `<path d='${d}' fill-rule='evenodd'/>`;
/** Nome, largura, altura e desenho do ladrilho. */
const FLOORS: [string, number, number, string][] = [
  ['Mar aberto', 132, 44, wrap(44, line(21, 'M-66 22c16 22 50 22 66 0s50-22 66 0 50 22 66 0 50-22 66 0'))],
  ['Rosa dos ventos', 96, 96, stone('M48 4 55 31 74 22 65 41 92 48 65 55 74 74 55 65 48 92 41 65 22 74 31 55 4 48 31 41 22 22 41 31zM48 40a8 8 0 1 0 0 16 8 8 0 0 0 0-16z') + stone('M0-9 9 0 0 9-9 0zM96-9l9 9-9 9-9-9zM0 87l9 9-9 9-9-9zM96 87l9 9-9 9-9-9z')],
  ['Malmequer', 72, 72, stone('M36 36C22 26 20 10 36 2 52 10 50 26 36 36ZM36 36C46 22 62 20 70 36 62 52 46 50 36 36ZM36 36C50 46 52 62 36 70 20 62 22 46 36 36ZM36 36C26 50 10 52 2 36 10 20 26 22 36 36Z') + stone('M0-7a7 7 0 1 0 .1 0zM72-7a7 7 0 1 0 .1 0zM0 65a7 7 0 1 0 .1 0zM72 65a7 7 0 1 0 .1 0z')],
  ['Losangos', 72, 72, stone('M36 1 71 36 36 71 1 36zM36 17 17 36 36 55 55 36zM36 27l9 9-9 9-9-9z') + stone('M0-9 9 0 0 9-9 0zM72-9l9 9-9 9-9-9zM0 63l9 9-9 9-9-9zM72 63l9 9-9 9-9-9z')],
  ['Espinha', 72, 44, wrap(44, line(15, 'M-18 44 18 8 54 44 90 8'))],
  ['Corda', 60, 88, stone('M0 46C4 18 26 28 30 4 56 6 38 40 0 46ZM30 46C34 18 56 28 60 4 86 6 68 40 30 46ZM-30 46C-26 18-4 28 0 4 26 6 8 40-30 46Z') + line(9, 'M-5 68H65')],
];
export const FLOOR_NAMES = FLOORS.map(([name]) => name);
const urls = FLOORS.map(([, w, h, inside]) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${inside}</svg>`)}")`);
/** As variáveis que `[data-mar]` lê, no elemento onde o chão aparece. */
export const floor = (n = 0, scale = 1) => ({ '--chao': urls[n] ?? urls[0], '--onda': `${(FLOORS[n] ?? FLOORS[0]!)[1] * scale}px ${(FLOORS[n] ?? FLOORS[0]!)[2] * scale}px` }) as CSSProperties;
/** O chão escolhido ou, sem escolha, sempre o mesmo para o mesmo nome. */
export const floorOf = (who: { floor?: number | undefined; name: string }) => who.floor ?? [...who.name].reduce((n, x) => (n * 31 + x.charCodeAt(0)) % 9973, 7) % FLOORS.length;
/** A capa com o desenho escolhido, ou nada quando ninguém escolheu. */
export const drawn = (n?: number) => (n === undefined ? undefined : { ...floor(n, 1.9), '--mar': 0.2 } as CSSProperties);
