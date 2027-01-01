import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from './Dialog';
import { MenuBox } from './MenuBox';

let root: Root, touch = true; const at = { x: 300, y: 80, w: 44, h: 44 };
beforeEach(() => {
  vi.useFakeTimers(); touch = true; (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: touch && /coarse|640px/.test(q), addEventListener() {}, removeEventListener() {} }));
  Object.assign(HTMLDialogElement.prototype, { showModal(this: HTMLDialogElement) { this.open = true; }, close(this: HTMLDialogElement) { this.open = false; this.dispatchEvent(new Event('close')); } });
  const box = document.createElement('div'); document.body.append(box); root = createRoot(box);
});
afterEach(() => { act(() => root.unmount()); document.body.replaceChildren(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('janelas no telemóvel', () => {
  it('ao toque, o campo de procura não chama o teclado; com rato fica pronto a escrever', () => {
    const draw = () => act(() => root.render(<Dialog key={String(touch)} title="Enviar" onClose={() => {}}><input type="search" aria-label="Procurar" /></Dialog>)), typing = () => document.activeElement?.getAttribute('type') === 'search';
    draw(); expect(typing()).toBe(false); touch = false; draw(); expect(typing()).toBe(true);
  });
  it('pode abrir sem pôr o cursor no campo', () => { act(() => root.render(<Dialog title="Comentários" quiet onClose={() => {}}><textarea aria-label="Comentar" /></Dialog>)); expect(document.activeElement?.tagName).not.toBe('TEXTAREA'); });
  it('fecha quando se segue uma ligação para dentro do site, e só nesse caso', () => {
    const shut = vi.fn(); act(() => root.render(<Dialog title="Reações" onClose={shut}><a href="/perfil/ines" onClick={(e) => e.preventDefault()}>Inês</a><a href="#fora">Fora</a><button type="button">Gosto</button></Dialog>));
    const tap = (s: string) => act(() => document.querySelector<HTMLElement>(s)!.click()); tap('dialog button:not([aria-label])'); tap('a[href="#fora"]'); expect(shut).not.toHaveBeenCalled(); tap('a[href="/perfil/ines"]'); expect(shut).toHaveBeenCalledOnce();
  });
});
describe('menu', () => {
  const draw = (run = () => {}, shut = () => {}) => act(() => root.render(<MenuBox at={at} label="Mais opções" items={[{ label: 'Copiar ligação', run }]} quick={false} onClose={shut} />)), menu = () => document.querySelector('[role=menu]')!;
  it('as ações abrem na roda; uma lista comprida de escolhas continua a ser uma lista', () => { draw(); expect(menu().classList.contains('rd')).toBe(true); act(() => root.render(null)); act(() => root.render(<MenuBox pick at={at} label="Cidade" items={Array.from({ length: 20 }, (_, i) => ({ label: `Cidade ${i}` }))} quick={false} onClose={() => {}} />)); expect(document.querySelector('[role=listbox]')!.classList.contains('n-folha')).toBe(true); });
  it('escolher faz a ação uma vez', () => { const run = vi.fn(); draw(run); act(() => document.querySelector<HTMLElement>('[role=menuitem]')!.click()); expect(run).toHaveBeenCalledOnce(); });
});
