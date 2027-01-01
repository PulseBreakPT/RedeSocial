import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import { lugar } from './liquido-contas';

const files = (readdirSync('src', { recursive: true }) as string[]).filter((f) => /\.(tsx?|css)$/.test(f) && !f.includes('.test.')).map((f) => [f, readFileSync(`src/${f}`, 'utf8')] as const);
/** Há telemóveis que dizem ter rato. Sem `pointer: fine`, mostram botões que só existem para o rato e que o dedo não apanha. */
test('o que só aparece com o rato pede um rato a sério', () => {
  expect(files.filter(([, s]) => /\(hover: ?hover\)(?! and \(pointer: ?fine\))/.test(s)).map(([f]) => f)).toEqual([]);
});
/** A área de toque de um botão estica-se com `::before` e mede-se por ele: um botão `static` deixa-a solta por cima dos vizinhos. */
test('nas linhas de gente, o botão do fim segura a sua área de toque', () => {
  expect(readFileSync('src/features/gente.css', 'utf8')).not.toMatch(/button\)[^{]*\{[^}]*position: ?static/);
});
/** As sete reações cabem num ecrã de 320, mesmo com a mensagem encostada à borda, e cada uma fica com lugar para o dedo. */
test('as sete reações cabem no menu, mesmo num ecrã de 320', () => {
  for (const x of [0, 30, 160, 290, 320]) { const s = lugar({ x, y: 300, w: 0, h: 60 }, { w: 320, h: 568 }, 304, 400); expect(s.a).toBeGreaterThanOrEqual(8); expect(s.b).toBeLessThanOrEqual(312); expect((s.b - s.a - 16) / 7).toBeGreaterThanOrEqual(40); }
});
