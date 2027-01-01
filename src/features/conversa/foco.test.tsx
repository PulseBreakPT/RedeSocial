import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('../../lib/touch', async (real) => ({ ...await real<typeof import('../../lib/touch')>(), feel: vi.fn() }));
const { Foco } = await import('./foco');
const Forma = () => null; let bolha: HTMLElement;
const abre = () => {
  const onClose = vi.fn(), responder = vi.fn(), fixar = vi.fn(), gosto = vi.fn();
  render(<Foco onClose={onClose} alvo={{ bolha, minha: false, reagir: [{ label: 'Gosto', icon: Forma as never, on: false, run: gosto }], menu: [{ label: 'Responder', run: responder }, { label: 'Mais opções', more: [{ label: 'Fixar na conversa', run: fixar }] }] }} />);
  return { onClose, responder, fixar, gosto };
};
beforeEach(() => { document.head.insertAdjacentHTML('beforeend','<style>[popover]{display:block!important}</style>'); vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} })); bolha = document.createElement('div'); bolha.textContent = 'Só entre nós'; document.body.append(bolha); });
afterEach(() => { cleanup(); bolha.remove(); vi.unstubAllGlobals(); });

it('a mensagem escolhida abre a roda sem copiar o que lá está escrito', () => { abre(); expect(screen.getByRole('menu', { name: 'Opções da mensagem', hidden: true }).textContent).not.toContain('Só entre nós'); });
it('reagir e o segundo nível ficam no arco de fora e fazem o que dizem', () => {
  const um = abre(); fireEvent.click(screen.getByRole('menuitem', { name: 'Reagir', hidden: true })); fireEvent.click(screen.getByRole('menuitemradio', { name: 'Gosto', hidden: true })); expect(um.gosto).toHaveBeenCalledOnce(); expect(um.onClose).toHaveBeenCalledOnce(); cleanup();
  const dois = abre(); fireEvent.click(screen.getByRole('menuitem', { name: 'Mais opções', hidden: true })); fireEvent.click(screen.getByRole('menuitem', { name: 'Fixar na conversa', hidden: true })); expect(dois.fixar).toHaveBeenCalledOnce(); expect(dois.responder).not.toHaveBeenCalled();
});
it('o dedo que abriu não escolhe nada se levantar sem andar', () => {
  const k = abre(), solta = (x: number, y: number, type: string) => act(() => { dispatchEvent(Object.assign(new Event(type), { isPrimary: true, pointerId: 1, pointerType: 'touch', button: 0, clientX: x, clientY: y })); });
  solta(200, 200, 'pointerup'); expect(k.onClose).not.toHaveBeenCalled(); expect(k.responder).not.toHaveBeenCalled();
});
