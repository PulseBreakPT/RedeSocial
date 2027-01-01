import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('por trás de menus e janelas a página fica nítida', () => {
  for (const [file, piece] of [['src/ui/liquido.css', '.lm-veu'], ['src/ui/motor/motor.css', '.jn-sombra'], ['src/ui/menu.css', '.n-folha::backdrop']] as const) { const css = readFileSync(file, 'utf8'); expect(css).toContain(piece); expect(css.match(/blur\(/g)?.length ?? 0, file).toBe(0); }
});
