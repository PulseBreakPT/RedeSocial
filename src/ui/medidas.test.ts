import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from 'vitest';

/** 6 em etiquetas pequenas, 8 e 12 em campos e botões, 16 em cartões, 24 em folhas; 99 é redondo. 1 a 5 não existem. */
const FAMILY = new Set([0, 6, 8, 12, 16, 24, 99]);
test('os cantos são todos da mesma família', () => {
  const odd: string[] = [];
  for (const f of readdirSync('src', { recursive: true }) as string[]) {
    if (!/\.(tsx?|css)$/.test(f) || f.includes('.test.')) continue;
    const css = f.endsWith('.css');
    for (const m of readFileSync(`src/${f}`, 'utf8').matchAll(css ? /border-radius:\s*([^;}]+)/g : /borderRadius:\s*(\{[^}]*\}|'[^']*'|\d+)/g))
      for (const n of m[1]!.matchAll(css ? /(?<![\w.#])(\d+)px/g : /(?<![\w.#])(\d+)(?:px)?(?![\w.%])/g)) if (!FAMILY.has(+n[1]!)) odd.push(`${f}: ${m[0]}`);
  }
  expect(odd).toEqual([]);
});
/** Uma só escala entre as coisas: 4, 8, 12, 16, 24, 32, 40… Até 4 são acertos óticos. As histórias medem-se em proporção da capa. */
const STEPS = new Set([0, 1, 2, 3, 4, 8, 12, 16, 24, 32, 40, 48, 56, 64]);
test('as distâncias entre elementos seguem a escala', () => {
  const odd: string[] = [];
  for (const f of readdirSync('src', { recursive: true }) as string[]) {
    if (!/\.(tsx|css)$/.test(f) || /\.test\.|story\/|filmstrip/.test(f)) continue;
    for (const m of readFileSync(`src/${f}`, 'utf8').matchAll(f.endsWith('.css') ? /(?<![\w-])(?:row-|column-)?gap:\s*([^;}(]+)[;}]/g : /(?<!\w)(?:gap|rowGap|columnGap)(?:: |=\{)(\{ default[^}(]*\}|'[^'(]*'|\d+)/g))
      for (const n of m[1]!.matchAll(/(?<![\w.#-])(\d+)(?:px)?(?![\w.%])/g)) if (!STEPS.has(+n[1]!)) odd.push(`${f}: ${m[0]}`);
  }
  expect(odd).toEqual([]);
});
