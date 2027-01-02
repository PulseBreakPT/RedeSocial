import { expect, it } from 'vitest';
import { alto, bate, calma, COLUNAS, contorno, energia, lisa, ondula, TOPO } from './mare-contas';

const ys = (d: string) => [...d.matchAll(/-?\d+\.\d+ (-?\d+\.\d+)/g)].map((m) => +m[1]!);
it('uma pancada mexe a água, nunca a faz explodir, e ela volta a ficar lisa', () => {
  let a = bate(calma(), .5, 90), top = 0; expect(a.v.reduce((t, n) => t + n, 0)).toBeCloseTo(0);
  for (let i = 0; i < 300; i++) { a = ondula(a, 1 / 60); top = Math.max(top, ...a.h.map(Math.abs)); } expect(top).toBeGreaterThan(.5); expect(top).toBeLessThan(TOPO); expect(energia(a)).toBeLessThan(.05); expect(a.h).toHaveLength(COLUNAS);
});
it('com poucos fotogramas por segundo continua estável', () => { let a = bate(calma(), .1, 200); for (let i = 0; i < 80; i++) a = ondula(a, .2); expect(energia(a)).toBeLessThan(.05); });
it('parada é a barra de sempre, e nunca sai do espaço que tem', () => {
  const flat = contorno(358, 60, () => 0); expect(Math.min(...ys(flat))).toBe(TOPO); expect(flat.startsWith(`M0.00 ${(TOPO + 30).toFixed(2)}`)).toBe(true);
  expect(Math.min(...ys(contorno(358, 60, () => 99)))).toBeGreaterThanOrEqual(2);
});
it('a correr, a gota alarga e baixa', () => { expect(alto(0, 0, 7, 0)).toBe(7); expect(alto(0, 0, 7, 900)).toBeLessThan(6); expect(alto(50, 0, 7, 900)).toBeGreaterThan(alto(50, 0, 7, 0)); });
it('a conta rápida dá o mesmo que a conta escrita por extenso', () => {
  const extenso = ({ h, v }: { h: number[]; v: number[] }, dt: number) => { const n = Math.ceil(dt * 240), s = dt / n; for (let k = 0; k < n; k++) { v = v.map((u, i) => (u + (((h[i - 1] ?? h[i]!) + (h[i + 1] ?? h[i]!) - 2 * h[i]!) * 5200 - h[i]! * 90) * s) * Math.exp(-4.2 * s)); h = h.map((a, i) => a + v[i]! * s); } return { h, v }; };
  let a = bate(calma(), .3, 180), b = a; for (let i = 0; i < 90; i++) { a = ondula(a, 1 / 60); b = extenso(b, 1 / 60); } a.h.forEach((x, i) => expect(x).toBeCloseTo(b.h[i]!, 6));
});
it('a água para quando já não se vê mexer, e não antes', () => {
  expect(lisa(calma())).toBe(true); let a = bate(calma(), .5, 180); expect(lisa(a)).toBe(false);
  let n = 0; while (!lisa(a) && n < 600) { a = ondula(a, 1 / 60); n++; } expect(n).toBeGreaterThan(20); expect(n).toBeLessThan(600); expect(Math.max(...a.h.map(Math.abs))).toBeLessThan(.12);
});
