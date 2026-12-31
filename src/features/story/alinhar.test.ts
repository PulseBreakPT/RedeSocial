import { expect, it } from 'vitest';
import { align, covered, SAFE } from './alinhar';

it('puxa para o centro e diz onde desenhar a linha', () => {
  expect(align({ x: 0.51, y: 0.3 })).toEqual({ x: 0.5, y: 0.3, v: 0.5 });
  expect(align({ x: 0.3, y: 0.506 })).toEqual({ x: 0.3, y: 0.5, h: 0.5 });
  expect(align({ x: 0.6, y: 0.6 })).toEqual({ x: 0.6, y: 0.6 });
});
it('encosta a beira da peça às margens, e não o centro', () => {
  const k = align({ x: 0.255, y: SAFE.top + 0.05 + 0.004, w: 0.4, h: 0.1 });
  expect(k.x).toBeCloseTo(SAFE.left + 0.2); expect(k.v).toBe(SAFE.left); expect(k.y).toBeCloseTo(SAFE.top + 0.05); expect(k.h).toBe(SAFE.top);
});
it('uma peça mais larga do que as margens só alinha pelo centro', () => { expect(align({ x: 0.7, y: 0.7, w: 1.4, h: 1.2 })).toEqual({ x: 0.7, y: 0.7 }); });
it('alinha com as outras peças, e o mais perto ganha', () => {
  expect(align({ x: 0.31, y: 0.7 }, [{ x: 0.3, y: 0.2 }])).toEqual({ x: 0.3, y: 0.7, v: 0.3 });
  expect(align({ x: 0.508, y: 0.7 }, [{ x: 0.51, y: 0.2 }])).toEqual({ x: 0.51, y: 0.7, v: 0.51 });
});
it('avisa quando a peça vai para debaixo do nome', () => { expect(covered({ x: 0.5, y: 0.1, h: 0.1 })).toBe(true); expect(covered({ x: 0.5, y: 0.2, h: 0.1 })).toBe(false); });
