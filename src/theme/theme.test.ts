import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// O tema escolhido no site tem de ganhar ao do aparelho, também dentro da moldura.
test('os tokens seguem o color-scheme da página e não o sistema', () => {
  const values = readFileSync('src/theme/tokens.stylex.ts', 'utf8').split('defineVars')[1] ?? '';
  expect(values).toContain('light-dark(');
  expect(values).not.toMatch(/prefers-color-scheme|@media/);
});
