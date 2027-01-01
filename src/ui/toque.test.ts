import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import { arco, FORA } from './roda-contas';

const files = (readdirSync('src', { recursive: true }) as string[]).filter((f) => /\.(tsx?|css)$/.test(f) && !f.includes('.test.')).map((f) => [f, readFileSync(`src/${f}`, 'utf8')] as const);
/** Há telemóveis que dizem ter rato. Sem `pointer: fine`, mostram botões que só existem para o rato e que o dedo não apanha. */
test('o que só aparece com o rato pede um rato a sério', () => {
  expect(files.filter(([, s]) => /\(hover: ?hover\)(?! and \(pointer: ?fine\))/.test(s)).map(([f]) => f)).toEqual([]);
});
/** A área de toque de um botão estica-se com `::before` e mede-se por ele: um botão `static` deixa-a solta por cima dos vizinhos. */
test('nas linhas de gente, o botão do fim segura a sua área de toque', () => {
  expect(readFileSync('src/features/gente.css', 'utf8')).not.toMatch(/button\)[^{]*\{[^}]*position: ?static/);
});
/** As sete reações cabem num ecrã de 320: a roda encolhe até ao ecrã, e cada uma fica com lugar para o dedo. */
test('as sete reações cabem no arco da roda, mesmo num ecrã de 320', () => {
  const l = arco(Array.from({ length: 7 }, (_, i) => ({ label: `r${i}`, cara: true })), 0)!, k = (320 - 12) / (FORA[1] * 2 + 8); expect(l.at(-1)![1] - l[0]![0]).toBeLessThan(Math.PI * 2);
  for (const [a, b] of l) { expect((b - a) * 166 * k).toBeGreaterThan(44); expect((FORA[1] - FORA[0]) * k).toBeGreaterThan(32); }
});
