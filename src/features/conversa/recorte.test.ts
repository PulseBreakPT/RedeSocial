import { expect, it } from 'vitest';
import { caixa, contorno, encaixe, LADO, limita, type Ponto } from './recorte-contas';

const volta = (n: number, r: number, cx = 256, cy = 256) => Array.from({ length: n }, (_, i): Ponto => [cx + Math.cos((i / n) * 2 * Math.PI) * r, cy + Math.sin((i / n) * 2 * Math.PI) * r]);
it('a fotografia cobre sempre a tela, por mais que se arraste', () => {
  for (const f of [{ width: 4000, height: 1000 }, { width: 300, height: 900 }, { width: 512, height: 512 }]) for (const z of [1, 2.5]) for (const p of [[9999, 9999], [-9999, -9999], [0, 0]] as Ponto[]) {
    const r = encaixe(f, z, limita(f, z, p)); expect(r.x).toBeLessThanOrEqual(0.001); expect(r.y).toBeLessThanOrEqual(0.001); expect(r.x + r.w).toBeGreaterThanOrEqual(LADO - 0.001); expect(r.y + r.h).toBeGreaterThanOrEqual(LADO - 0.001);
  }
});
it('um toque ou um risco não chegam para recortar; uma volta chega', () => {
  expect(caixa([[10, 10]])).toBeUndefined(); expect(caixa(Array.from({ length: 50 }, (_, i): Ponto => [i * 5, 100]))).toBeUndefined();
  const r = caixa(volta(60, 100))!; expect(r.w).toBeGreaterThan(190); expect(r.w).toBeLessThanOrEqual(200);
});
it('o que sai da tela encosta à beira', () => { for (const [x, y] of contorno(volta(80, 400))) { expect(x).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(LADO); } });
