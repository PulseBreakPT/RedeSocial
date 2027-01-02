import { expect, it } from 'vitest';
import { cheio, copo, gota, ladoDe } from './entrada-agua-contas';

const nums = (d: string) => d.match(/-?[\d.]+/g)!.map(Number), ys = (d: string) => nums(d).filter((_, i) => i % 2 === 1);
it('parada, a gota enche o seu lado; esticada, fica mais fina a meio mas nunca se parte', () => {
  expect(gota(0, 200, 48, 200)).toContain('100.00 0.00'); const neck = (r: number) => Number(/([\d.]+)C/.exec(gota(0, r, 48, 200).split(' ').slice(6).join(' '))![1]);
  const d = gota(0, 400, 48, 200), mid = d.split('C')[1]!.split(' ').at(-1)!; expect(Number(mid)).toBeGreaterThan(10); expect(Number(mid)).toBeLessThan(24); expect(neck(400)).toBeDefined();
  for (const y of ys(gota(0, 900, 48, 200, 99))) { expect(y).toBeGreaterThanOrEqual(-8); expect(y).toBeLessThanOrEqual(56); }
});
it('o botão enche com o que já está certo e só transborda quando está tudo', () => {
  expect(cheio(0, 4)).toBeCloseTo(.16); expect(cheio(2, 4)).toBeCloseTo(.58); expect(cheio(4, 4)).toBe(1); expect(cheio(0, 0)).toBe(1);
  const top = (k: number) => Math.min(...ys(copo(300, 56, k, Array<number>(48).fill(0)))); expect(top(.5)).toBeGreaterThan(24); expect(top(.5)).toBeLessThan(28); expect(top(1)).toBe(0); expect(top(.16)).toBeGreaterThan(40);
});
it('largada com balanço, a gota vai para onde ia', () => { expect(ladoDe(120, 0, 400)).toBe(0); expect(ladoDe(150, 900, 400)).toBe(1); expect(ladoDe(260, 0, 400)).toBe(1); expect(ladoDe(250, -900, 400)).toBe(0); });
