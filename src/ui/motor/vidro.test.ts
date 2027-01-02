import { expect, it } from 'vitest';
import { channels, pour } from '../mar';
import { bend } from './vidro';

it('a lente não mexe no meio e puxa para dentro nas bordas, igual dos dois lados', () => {
  expect(bend(180, 30, 360, 60, 30)).toEqual([0, 0]);
  const [lx, ly] = bend(2, 30, 360, 60, 30), [rx] = bend(358, 30, 360, 60, 30), [, top] = bend(180, 1, 360, 60, 30), [, low] = bend(180, 59, 360, 60, 30);
  expect(lx).toBeGreaterThan(.5); expect(ly).toBeCloseTo(0); expect(rx).toBeCloseTo(-lx); expect(top).toBeGreaterThan(.5); expect(low).toBeCloseTo(-top);
  expect(bend(1, 1, 360, 60, 30)).toEqual([0, 0]); // fora do canto redondo
});
it('a água guarda poucas gotas, as mais novas, e esquece as que já acalmaram', () => {
  let l = pour([], { x: 0, y: 0, at: 0, amp: 1 }); for (let i = 1; i < 9; i++) l = pour(l, { x: i, y: 0, at: i / 10, amp: 1 });
  expect(l.map((d) => d.x)).toEqual([3, 4, 5, 6, 7, 8]); expect(pour(l, { x: 99, y: 0, at: 60, amp: 1 }).map((d) => d.x)).toEqual([99]);
});
it('lê as cores como o navegador as escreve', () => { expect(channels('rgb(255, 0, 51)')).toEqual([1, 0, .2]); expect(channels('color(srgb 0.5 0 1)')).toEqual([.5, 0, 1]); expect(channels('')).toEqual([0, 0, 0]); });
