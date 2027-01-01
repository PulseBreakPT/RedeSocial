import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useGlide } from './motion';

let mede: () => void; const corre = new Set<{ cancel: () => void }>(), anima = vi.fn(() => { const k = { cancel: () => void corre.delete(k) }; corre.add(k); return k; });
function Fila({ n }: { n: number }) { const { box, pill } = useGlide<HTMLDivElement>('[aria-pressed=true]'); return <div ref={box}><span ref={pill} />{[0, 1, 2].map((i) => <button key={i} type="button" data-x={i * 80} aria-pressed={i === n} />)}</div>; }
beforeEach(() => {
  corre.clear(); anima.mockClear(); vi.stubGlobal('matchMedia', () => ({ matches: false })); vi.stubGlobal('ResizeObserver', class { constructor(f: () => void) { mede = f; } observe() {} disconnect() {} });
  Object.assign(Element.prototype, { animate: anima, getAnimations: () => [...corre] }); vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (this: HTMLElement) { return Number(this.dataset.x); }); for (const k of ['offsetWidth', 'offsetHeight'] as const) vi.spyOn(HTMLElement.prototype, k, 'get').mockReturnValue(70);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); delete (Element.prototype as Partial<Element>).animate; delete (Element.prototype as Partial<Element>).getAnimations; });

it('a fila a mudar de tamanho não corta a gota a meio do caminho', () => {
  const { rerender } = render(<Fila n={0} />); act(() => mede()); expect(anima).not.toHaveBeenCalled();
  rerender(<Fila n={1} />); expect(corre.size).toBe(1); act(() => mede()); expect(corre.size).toBe(1); expect(anima).toHaveBeenCalledOnce();
});
