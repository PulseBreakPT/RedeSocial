import { expect, it } from 'vitest';
import { drift, notched } from './glide';

it('trava devagar e chega sempre ao mesmo sítio, seja qual for o ecrã', () => {
  let slow = 0, fast = 0; for (let i = 0; i < 6; i++) slow = drift(slow, 100, 1000 / 60); for (let i = 0; i < 12; i++) fast = drift(fast, 100, 1000 / 120);
  expect(slow).toBeCloseTo(fast, 5); expect(slow).toBeGreaterThan(50); expect(slow).toBeLessThan(100); expect(drift(0, 100, 2000)).toBeCloseTo(100, 3);
});
it('só pega em rodas de rato: a placa tátil fica com a inércia do sistema', () => {
  expect(notched({ deltaMode: 0, deltaY: 100, wheelDeltaY: -120 })).toBe(true); expect(notched({ deltaMode: 1, deltaY: 3 })).toBe(true);
  expect(notched({ deltaMode: 0, deltaY: 4, wheelDeltaY: -12 })).toBe(false); expect(notched({ deltaMode: 0, deltaY: 53.5, wheelDeltaY: -160 })).toBe(false);
});
