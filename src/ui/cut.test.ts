import { expect, test } from 'vitest';
import { bite, spot } from './cut';

const CASES = [[64, 24, 3], [48, 22, 2.5], [48, 12, 2], [24, 9, 2], [96, 36, 4], [142, 44, 4]] as const;

test('o recorte tem o centro do selo, em redondo e em quadrado, em baixo e em cima', () => {
  for (const [size, px, gap] of CASES) for (const square of [false, true]) for (const up of [false, true]) {
    if (square && px < 20) continue;
    const at = spot({ size, px, gap, square, up }), x = Number(at.left) + px / 2, y = Number(at.top) + px / 2, R = px / 2 + gap;
    const path = bite({ size, px, gap, square, up }), arcs = [...path.matchAll(/A([\d.]+) [\d.]+ 0 \d \d ([\d.]+) ([\d.]+)/g)].map((m) => m.slice(1).map(Number)), i = arcs.findIndex((a) => a[0] === +R.toFixed(2));
    // A ponta onde o arco grande começa e aquela onde acaba ficam as duas à mesma distância do centro do selo.
    expect(i, path).toBeGreaterThan(0);
    for (const [, px1, py1] of [arcs[i - 1]!, arcs[i]!]) expect(Math.hypot(px1! - x, py1! - y)).toBeCloseTo(R, 1);
    expect(path).not.toMatch(/NaN|Infinity|e-/);
  }
});
test('o selo cai em cima da borda da cara', () => {
  const at = spot({ size: 64, px: 24 }), c = Number(at.left) + 12 - 32;
  expect(Math.hypot(c, c)).toBeCloseTo(32, 5);
});
