import { expect, it } from 'vitest';
import { folded, settle } from './nav';

it('as barras seguem o scroll, sem saltos e sem passar dos limites', () => { expect(folded(0, 36, 500)).toBe(0.5); expect(folded(0.5, -18, 500)).toBe(0.25); expect(folded(0.9, 400, 900)).toBe(1); expect(folded(0.1, -400, 900)).toBe(0); });
it('no cimo da página estão sempre inteiras', () => { expect(folded(1, -10, 0)).toBe(0); expect(folded(1, 0, 36)).toBe(0.5); });
it('paradas a meio acabam para o lado em que se ia', () => { expect(settle(0.5, 1)).toBe(1); expect(settle(0.5, -1)).toBe(0); expect(settle(0.05, 1)).toBe(0); expect(settle(0.95, -1)).toBe(1); });
