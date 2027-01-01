import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from 'vitest';

const files = (readdirSync('src', { recursive: true }) as string[]).filter((f) => /\.(tsx?|css)$/.test(f) && !f.includes('.test.')).map((f) => [f, readFileSync(`src/${f}`, 'utf8')] as const);
/** Há telemóveis que dizem ter rato. Sem `pointer: fine`, mostram botões que só existem para o rato e que o dedo não apanha. */
test('o que só aparece com o rato pede um rato a sério', () => {
  expect(files.filter(([, s]) => /\(hover: ?hover\)(?! and \(pointer: ?fine\))/.test(s)).map(([f]) => f)).toEqual([]);
});
/** A área de toque de um botão estica-se com `::before` e mede-se por ele: um botão `static` deixa-a solta por cima dos vizinhos. */
test('nas linhas de gente, o botão do fim segura a sua área de toque', () => {
  expect(readFileSync('src/features/gente.css', 'utf8')).not.toMatch(/button\)[^{]*\{[^}]*position: ?static/);
});
/** As sete reações cabem num ecrã de 320. */
test('a fila de reações encolhe em vez de sair do ecrã', () => {
  const s = readFileSync('src/features/conversa/foco.css', 'utf8'); expect(s).toMatch(/\.f-reagir \{[^}]*max-width: calc\(100vw/); expect(s).toMatch(/\.f-reagir button \{[^}]*flex: 0 1 50px[^}]*min-width: 0/);
});
