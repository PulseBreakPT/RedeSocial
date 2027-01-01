import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { Liquido } from './Liquido';

const at = { x: 300, y: 80, w: 44, h: 44 }, item = (name: string) => screen.getByRole('menuitem', { name, hidden: true }), seta = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
let largar: HTMLElement;
const abre = (extra = {}) => { const onClose = vi.fn(), a = vi.fn(), b = vi.fn(); render(<Liquido at={at} label="Opções" onClose={onClose} items={[{ label: 'Apagar', danger: true, run: b }, { label: 'Áudio', run: a }, { label: 'Listas', more: [{ label: 'Família', run: a }] }, false]} {...extra} />); return { onClose, a, b }; };
beforeEach(() => { document.head.innerHTML = '<style>[popover]{display:block!important}</style>'; vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} })); largar = document.createElement('button'); document.body.append(largar); largar.focus(); });
afterEach(() => { cleanup(); largar.remove(); delete (document as { elementFromPoint?: unknown }).elementFromPoint; vi.unstubAllGlobals(); });

it('começa na primeira linha, o que não se desfaz vai para o fim, e ao fechar devolve o lugar onde se estava', () => {
  abre(); expect(document.activeElement).toBe(item('Áudio')); seta('End'); expect(document.activeElement).toBe(item('Apagar')); cleanup(); expect(document.activeElement).toBe(largar);
});
it('setas, primeiras letras sem acento, e entrar e sair do segundo nível', () => {
  const k = abre(); seta('l'); expect(document.activeElement).toBe(item('Listas')); seta('ArrowRight'); expect(document.activeElement).toBe(item('Voltar')); seta('Escape'); expect(k.onClose).not.toHaveBeenCalled(); seta('End'); seta('ArrowDown'); expect(document.activeElement).toBe(item('Áudio')); seta('Escape'); expect(k.onClose).toHaveBeenCalledOnce();
});
it('escolher fecha e faz uma vez só, mesmo com dois toques', () => { const k = abre(), el = item('Áudio'); fireEvent.click(el); fireEvent.click(el); expect(k.a).toHaveBeenCalledOnce(); expect(k.onClose).toHaveBeenCalledOnce(); });
it('arrastar o dedo que abriu e largar numa linha escolhe-a; largar sem andar não faz nada', () => {
  const k = abre(), solta = (type: string, x: number, y: number) => act(() => { dispatchEvent(Object.assign(new Event(type), { isPrimary: true, pointerId: 1, pointerType: 'touch', button: 0, buttons: 1, clientX: x, clientY: y })); });
  solta('pointerup', 310, 90); expect(k.onClose).not.toHaveBeenCalled(); document.elementFromPoint = () => item('Áudio'); solta('pointermove', 310, 90); solta('pointermove', 260, 160); solta('pointerup', 260, 160); expect(k.a).toHaveBeenCalledOnce();
});
it('numa lista de escolha diz-se o que está escolhido', () => { abre({ pick: true, items: [{ label: 'Porto' }, { label: 'Braga', on: true }] }); expect(screen.getByRole('option', { selected: true, hidden: true }).textContent).toContain('Braga'); expect(document.activeElement?.textContent).toContain('Braga'); });
it('num segundo nível, deslizar o dedo para a direita recua; pouco, não faz nada', () => {
  const k = abre(), dedo = (type: string, x: number) => act(() => { item('Voltar').dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { isPrimary: true, pointerId: 1, pointerType: 'touch', button: 0, buttons: 1, clientX: x, clientY: 200 })); });
  fireEvent.click(item('Listas')); dedo('pointerdown', 100); dedo('pointermove', 130); dedo('pointerup', 130); expect(item('Voltar')).toBeTruthy();
  dedo('pointerdown', 100); dedo('pointermove', 130); dedo('pointermove', 220); dedo('pointerup', 220); expect(screen.queryByRole('menuitem', { name: 'Voltar', hidden: true })).toBeNull(); expect(item('Áudio')).toBeTruthy(); expect(k.a).not.toHaveBeenCalled(); expect(k.onClose).not.toHaveBeenCalled();
});
it('mexer a forma não volta a pintar o menu: nada se recorta nem muda de tamanho em cada fotograma', () => {
  const s = readFileSync('src/ui/Liquido.tsx', 'utf8'), css = readFileSync('src/ui/liquido.css', 'utf8'), d = s.slice(s.indexOf('const draw = '), s.indexOf('const estende = ')), escritos = [...d.matchAll(/style\.(\w+) =/g)].map((m) => m[1]);
  expect(escritos.length).toBeGreaterThan(2); expect(escritos.filter((k) => k !== 'transform' && k !== 'opacity')).toEqual([]); expect(d).not.toMatch(/clipPath|getBoundingClientRect|offset(Width|Height)|getComputedStyle/); expect(css).not.toMatch(/\.lm-nivel > \*/);
});
