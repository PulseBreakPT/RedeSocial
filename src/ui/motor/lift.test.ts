import { expect, it } from 'vitest';
import { fit } from './lift';

/** Onde fica, no ecrã, o pedaço que se vê ao arrancar. */
const seen = (from: Parameters<typeof fit>[0], to: Parameters<typeof fit>[1], hold: number) => { const { k, x, y, cut: [t, r, b, l] } = fit(from, to, hold); return { x: x + l * k, y: y + t * k, w: (to.w - l - r) * k, h: (to.h - t - b) * k }; };
const near = (a: object, b: object) => { for (const [k, v] of Object.entries(b)) expect((a as Record<string, number>)[k]).toBeCloseTo(v, 5); };
it('uma fotografia quadrada que abre ao alto parte do quadrado, sem esticar', () => { const from = { x: 20, y: 300, w: 120, h: 120 }; near(seen(from, { x: 0, y: 56, w: 390, h: 520 }, 0.5), from); });
it('e também quando encolhe de volta', () => { const from = { x: 0, y: 56, w: 390, h: 520 }; near(seen(from, { x: 20, y: 300, w: 120, h: 120 }, 0.5), from); });
it('uma caixa alinha pelo topo e abre para baixo', () => { const from = { x: 16, y: 200, w: 358, h: 90 }; near(seen(from, { x: 0, y: 48, w: 390, h: 700 }, 0), from); });
it('sem mudar de tamanho, só se desloca', () => { const { k, cut } = fit({ x: 5, y: 9, w: 80, h: 80 }, { x: 50, y: 90, w: 80, h: 80 }, 0.5); expect(k).toBe(1); expect(cut).toEqual([0, 0, 0, 0]); });
