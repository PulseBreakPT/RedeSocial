import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from 'vitest';

/** 6 em etiquetas pequenas, 8 e 12 em peças dentro de cartões, 16 em cartões, 24 em folhas; 99 é o que se carrega, se escolhe ou se procura: botões, separadores, respostas e pesquisas são sempre uma pílula. 1 a 5 não existem. */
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
/** Margens e enchimentos na mesma escala, para tudo cair na mesma grelha: 4, 8, 12, 16, 24, 32 e, daí para cima, de quatro em quatro. 1 a 3 são riscos e acertos óticos. */
test('margens e enchimentos seguem a escala', () => {
  const odd: string[] = [], ok = (n: number) => n <= 4 || [8, 12, 16, 24, 32].includes(n) || (n > 32 && n % 4 === 0);
  for (const f of readdirSync('src', { recursive: true }) as string[]) {
    if (!/\.(tsx|css)$/.test(f) || /\.test\.|story\/|filmstrip/.test(f)) continue;
    const css = f.endsWith('.css');
    for (const m of readFileSync(`src/${f}`, 'utf8').matchAll(css ? /(?<![\w-])(?:padding|margin)[a-z-]*:\s*([^;{}]+)/g : /(?<![\w.])(?:padding|margin)[A-Za-z]*: (\{ [^{}]*\}|-?\d+(?![\w.])|'[^']*')/g))
      for (const n of m[1]!.replace(/'[:@][^']*':/g, '').matchAll(css || m[1]!.startsWith("'") ? /(?<![\w.#])-?(\d+)px/g : /(?<![\w.#])-?(\d+)(?:px)?(?![\w.%])/g)) if (!ok(+n[1]!)) odd.push(`${f}: ${m[0].slice(0, 90)}`);
  }
  expect(odd).toEqual([]);
});
test('a margem da página diz-se num só sítio', () => {
  const css = readFileSync('src/theme/global.css', 'utf8'); expect(css.match(/--margem: \d+px/g)).toEqual(['--margem: 24px', '--margem: 16px']);
  for (const f of ['layout/Page.tsx', 'layout/Shell.tsx', 'ui/motor/motor.css', 'pages/palco.css']) expect(readFileSync(`src/${f}`, 'utf8'), f).toContain('var(--margem)');
});
/** A letra cresce sempre na mesma proporção (×1,25 a partir de 16); 14, 13 e 12 são para o secundário. */
const SIZES = new Set([12, 13, 14, 16, 20, 25, 31, 39, 49, 61, 76, 95]), WEIGHTS = new Set([400, 500, 600, 700]);
test('a letra segue a escala e tem quatro pesos', () => {
  const odd: string[] = [];
  for (const f of readdirSync('src', { recursive: true }) as string[]) {
    // As palavras em grande, as histórias e a folha de imprimir têm medidas próprias.
    if (!/\.(tsx|css)$/.test(f) || /\.test\.|story\/|filmstrip|care-extras|Words\.tsx|global\.css/.test(f)) continue;
    const text = readFileSync(`src/${f}`, 'utf8').replace(/'@media[^']*'/g, '');
    for (const m of text.matchAll(/(?:fontSize: |font-size: ?|font: \d+ )(\{[^}(]*\}|\d+(?:\.\d+)?(?:px)?)/g)) for (const n of m[1]!.matchAll(/(?<![\w.])(\d+(?:\.\d+)?)/g)) if (+n[1]! > 1 && !SIZES.has(+n[1]!)) odd.push(`${f}: ${m[0]}`);
    for (const m of text.matchAll(/(?:fontWeight: |font-weight: ?|font: )(\d{3})\b/g)) if (!WEIGHTS.has(+m[1]!)) odd.push(`${f}: ${m[0]}`);
  }
  expect(odd).toEqual([]);
});

const tokens = readFileSync('src/theme/tokens.stylex.ts', 'utf8');
const pick = (name: string, dark: number) => { const v = new RegExp(`\\b${name}: 'light-dark\\((#\\w{6}), (#\\w{6})\\)'`).exec(tokens); if (!v) throw new Error(`Falta a cor ${name}`); return v[1 + dark]!; };
const light = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i]!, 0);
const ratio = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
test.each([['claro', 0], ['escuro', 1]] as const)('o texto e os contornos leem-se no tema %s', (_, dark) => {
  const low: string[] = [];
  for (const ground of ['wash', 'paper', 'inset', 'hover']) {
    for (const text of ['ink', 'second', 'muted', 'faint', 'link', 'danger']) if (ratio(pick(text, dark), pick(ground, dark)) < 4.5) low.push(`${text} em ${ground}: ${ratio(pick(text, dark), pick(ground, dark)).toFixed(2)}`);
    if (ground !== 'hover' && ratio(pick('field', dark), pick(ground, dark)) < 3) low.push(`contorno em ${ground}`);
  }
  expect(low).toEqual([]);
});
