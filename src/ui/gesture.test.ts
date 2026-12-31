import type { PointerEvent } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { both, hold, swipeSides } from './gesture';

beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const el = document.createElement('div'), at = (x: number, y = 0, type = 'touch') => ({ pointerId: 1, isPrimary: true, pointerType: type, clientX: x, clientY: y, currentTarget: el, target: el }) as unknown as PointerEvent<HTMLElement>;
function drag(to: number, y = 0, type = 'touch') { const done = vi.fn(), going = vi.fn(), s = swipeSides(done, going); s.onPointerDown(at(200, 0, type)); s.onPointerMove(at(200 + to / 2, y / 2)); s.onPointerMove(at(200 + to, y)); s.onPointerUp(at(200 + to, y)); vi.advanceTimersByTime(400); return { done, going }; }

it('para a direita e para a esquerda, só quando passa do limite', () => {
  expect(drag(140).done.mock.calls).toEqual([['direita']]); expect(drag(-140).done.mock.calls).toEqual([['esquerda']]); const short = drag(60); expect(short.done).not.toHaveBeenCalled(); expect(short.going.mock.calls).toEqual([['direita'], [undefined]]); expect(el.style.translate).toBe('');
});
it('rolar a página ou usar o rato não mexe na linha', () => { const down = drag(20, 160); expect(down.done).not.toHaveBeenCalled(); expect(down.going).not.toHaveBeenCalled(); expect(drag(-160, 0, 'mouse').done).not.toHaveBeenCalled(); });
it('depois de deslizar, levantar o dedo não abre o aviso; um toque simples abre', () => {
  const s = swipeSides(() => {}, () => {}), click = () => { const e = { preventDefault: vi.fn(), stopPropagation: vi.fn() }; s.onClickCapture(e as never); return e.preventDefault.mock.calls.length; };
  s.onPointerDown(at(0)); s.onPointerMove(at(40)); s.onPointerUp(at(40)); expect(click()).toBe(1); s.onPointerDown(at(0)); s.onPointerUp(at(0)); expect(click()).toBe(0);
});
it('dois gestos na mesma linha: deslizar não abre o menu, manter o dedo abre', () => {
  const run = (moves: number[], wait: number) => { const slid = vi.fn(), held = vi.fn(), s = both(swipeSides(slid, () => {}), hold(held)) as Record<string, (e: unknown) => void>; s.onPointerDown!(at(200)); vi.advanceTimersByTime(wait); for (const m of moves) s.onPointerMove!(at(200 + m)); s.onPointerUp!(at(200 + (moves.at(-1) ?? 0))); vi.advanceTimersByTime(500); return [slid.mock.calls.length, held.mock.calls.length]; };
  expect(run([70, 140], 0)).toEqual([1, 0]); expect(run([], 450)).toEqual([0, 1]); expect(run([70, 140], 450)).toEqual([1, 0]); expect(run([], 100)).toEqual([0, 0]);
});
