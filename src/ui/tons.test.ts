import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

/** A luz de uma cor oklch, para medir se se lê. */
const luz = (L: number, C: number, H: number) => {
  const h = (H * Math.PI) / 180, a = C * Math.cos(h), b = C * Math.sin(h), [l, m, s] = [L + .3963377774 * a + .2158037573 * b, L - .1055613458 * a - .0638541728 * b, L - .0894841775 * a - 1.291485548 * b].map((n) => n ** 3) as [number, number, number], c = (n: number) => Math.max(0, Math.min(1, n));
  return .2126 * c(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s) + .7152 * c(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s) + .0722 * c(-.0041960863 * l - .7034186147 * m + 1.707614701 * s);
};
const contraste = (a: number, b: number) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
const s = readFileSync('src/ui/controls.tsx', 'utf8'), cores = (nome: string) => [...s.slice(s.indexOf(`const ${nome} = stylex`)).split('\n});')[0]!.matchAll(/^ {2}t\d: .*$/gm)].map(([l]) => [...l.matchAll(/oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/g)].map((k) => luz(Number(k[1]), Number(k[2]), Number(k[3]))));

it('as iniciais leem-se em todas as caras, de dia e à noite', () => { const l = cores('faces'); expect(l).toHaveLength(6); for (const [dia, noite, letraDia, letraNoite] of l) { expect(contraste(dia!, letraDia!)).toBeGreaterThan(4.5); expect(contraste(noite!, letraNoite!)).toBeGreaterThan(4.5); } });
it('o branco lê-se em todos os papéis das histórias e das capas', () => { const l = cores('papers'); expect(l).toHaveLength(6); for (const [dia, noite] of l) { expect(contraste(1, dia!)).toBeGreaterThan(4.5); expect(contraste(1, noite!)).toBeGreaterThan(4.5); } });
