// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Items } from './Menu';
import { arco, arrumar, cabeNaRoda, curto, DENTRO, FORA, fatia, fatias, meio, qual, VOLTA } from './roda-contas';

vi.mock('../lib/touch', async (real) => ({ ...await real<typeof import('../lib/touch')>(), feel: vi.fn() }));
const { Roda } = await import('./Roda');
// O jsdom não abre popovers: mostram-se à força.
beforeEach(() => { document.head.insertAdjacentHTML('beforeend','<style>[popover]{display:block!important}</style>'); vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} })); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('contas', () => {
  it('as fatias dão sempre uma volta inteira, e a que está ao pé do dedo é a maior', () => {
    for (const n of [2, 3, 5, 8]) for (const d of [0, .85]) for (let p = -3; p < 3; p += .37) { const l = fatias(n, p, d); expect(l.reduce((s, [a, b]) => s + b - a, 0)).toBeCloseTo(VOLTA, 5); for (const [a, b] of l) expect(b).toBeGreaterThan(a); }
    const l = fatias(8, meio(2, 8), .85).map(([a, b]) => b - a); expect(Math.max(...l)).toBe(l[2]); expect(l[2]!).toBeGreaterThan(l[6]! * 1.8);
  });
  it('cada ângulo cai numa fatia só', () => { for (let a = -Math.PI; a < Math.PI; a += .05) expect(qual(a, fatias(7, 1, .85))).toBeGreaterThanOrEqual(0); for (let i = 0; i < 6; i++) expect(qual(meio(i, 6), fatias(6, 0, 0))).toBe(i); expect(Math.abs(curto(7))).toBeLessThan(Math.PI); });
  it('o desenho nunca sai com contas partidas', () => { for (const w of [.01, .3, 2, 6.28]) expect(fatia(...DENTRO, 0, w)).not.toMatch(/NaN|Infinity/); });
  it('nada se perde ao arrumar, e o que apaga fica no fim', () => {
    const muitos: Items = [{ label: 'Apagar', danger: true }, ...Array.from({ length: 12 }, (_, i) => ({ label: `A${i}` })), false], l = arrumar(muitos); expect(l).toHaveLength(8); const fora = l.at(-1)!.more as { label: string }[];
    expect(l.at(-1)!.label).toBe('Mais'); expect(fora.at(-1)!.label).toBe('Apagar'); expect([...l.slice(0, 7), ...fora]).toHaveLength(13);
  });
  it('o arco de fora fica à volta da fatia de onde sai, ou diz que não cabe', () => { const l = arco([{ label: 'Hoje' }, { label: 'Semana' }], 1)!; expect((l[0]![0] + l[1]![1]) / 2).toBeCloseTo(1); expect(arco(Array.from({ length: 9 }, () => ({ label: 'Um nome comprido demais' })), 0)).toBeUndefined(); });
  it('só vai para a roda a escolha que se lê toda de uma vez', () => { expect(cabeNaRoda([{ label: 'Público' }, { label: 'Amigos' }, { label: 'Só eu' }])).toBe(true); expect(cabeNaRoda(Array.from({ length: 22 }, (_, i) => ({ label: `Cidade ${i}` })))).toBe(false); });
});
describe('roda', () => {
  const seat = { x: 490, y: 380, w: 20, h: 20 }, k = { innerWidth: 1000, innerHeight: 780 };
  const abre = (items: Items) => { Object.assign(window, k); const onClose = vi.fn(); render(<Roda at={seat} label="Opções" items={items} onClose={onClose} />); return onClose; };
  const dedo = (type: string, r: number, a: number, pointerType = 'touch') => act(() => { dispatchEvent(Object.assign(new Event(type), { isPrimary: true, pointerId: 1, pointerType, button: 0, buttons: 1, clientX: 500 + Math.cos(a) * r, clientY: 390 + Math.sin(a) * r })); });
  it('arrasta-se e larga-se num gesto só', () => { const um = vi.fn(), dois = vi.fn(), fim = abre([{ label: 'Um', run: um }, { label: 'Dois', run: dois }, { label: 'Três' }, { label: 'Quatro' }]); dedo('pointermove', 2, 0); dedo('pointermove', 90, meio(1, 4)); dedo('pointerup', 90, meio(1, 4)); expect(dois).toHaveBeenCalledOnce(); expect(um).not.toHaveBeenCalled(); expect(fim).toHaveBeenCalledOnce(); });
  it('puxar mais para fora escolhe a ação', () => { const hoje = vi.fn(); abre([{ label: 'Um' }, { label: 'Dois', more: [{ label: 'Hoje', run: hoje }] }, { label: 'Três' }, { label: 'Quatro' }]); const a = meio(1, 4); dedo('pointermove', 2, 0); dedo('pointermove', 90, a); dedo('pointermove', (FORA[0] + FORA[1]) / 2, a); dedo('pointerup', 166, a); expect(hoje).toHaveBeenCalledOnce(); });
  it('largar no centro desiste', () => { const um = vi.fn(), fim = abre([{ label: 'Um', run: um }, { label: 'Dois' }]); dedo('pointermove', 2, 0); dedo('pointermove', 90, meio(0, 2)); dedo('pointermove', 10, 0); dedo('pointerup', 10, 0); expect(um).not.toHaveBeenCalled(); expect(fim).toHaveBeenCalledOnce(); });
  it('com o teclado anda-se à volta, escreve-se a letra e sai-se com Esc', () => {
    const fim = abre([{ label: 'Abrir' }, { label: 'Éditar' }, { label: 'Tirar' }]), menu = screen.getByRole('menu', { hidden: true }), foco = () => document.activeElement?.textContent; expect(foco()).toBe('Abrir');
    fireEvent.keyDown(menu, { key: 'ArrowLeft' }); expect(foco()).toBe('Tirar'); fireEvent.keyDown(menu, { key: 'e' }); expect(foco()).toBe('Éditar'); fireEvent.keyDown(menu, { key: 'Escape' }); expect(fim).toHaveBeenCalledOnce();
  });
});
