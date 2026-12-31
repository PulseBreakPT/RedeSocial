import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('../../lib/touch', async (real) => ({ ...await real<typeof import('../../lib/touch')>(), feel: vi.fn() }));
const { Foco, assentar } = await import('./foco');
const Forma = () => null;
let bolha: HTMLElement;
const abre = (x: object = {}) => {
  const onClose = vi.fn(), responder = vi.fn(), fixar = vi.fn(), gosto = vi.fn();
  render(<Foco onClose={onClose} alvo={{ bolha, minha: false, secreta: false, reagir: [{ label: 'Gosto', icon: Forma as never, on: false, run: gosto }], menu: [{ label: 'Responder', tile: true, run: responder }, { label: 'Copiar', tile: true, run: vi.fn() }, { label: 'Mais opções', more: [{ label: 'Fixar na conversa', run: fixar }], run: () => {} }], ...x }} />);
  act(() => { vi.advanceTimersByTime(1000); }); return { onClose, responder, fixar, gosto };
};
const botao = (name: string) => screen.getByRole('button', { name, hidden: true });
beforeEach(() => {
  vi.useFakeTimers(); vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; }; HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
  bolha = document.createElement('div'); bolha.id = 'original'; bolha.textContent = 'Só entre nós'; document.body.append(bolha);
});
afterEach(() => { cleanup(); bolha.remove(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it('assenta sem sair do ecrã, com lugar para as reações e para a lista', () => {
  expect(assentar(300, 40, 68, 300, 12, 832)).toEqual({ altura: 40, y: 300 });
  expect(assentar(0, 40, 68, 300, 12, 832).y).toBe(80);
  expect(assentar(780, 40, 68, 300, 12, 832).y).toBe(492);
  const grande = assentar(-900, 3000, 68, 300, 12, 832); expect(grande.y).toBe(80); expect(grande.y + grande.altura + 300).toBe(832);
});
it('mostra uma cópia sem repetir identificadores e devolve a verdadeira ao fechar', () => {
  const { responder, onClose } = abre(); expect(bolha.style.visibility).toBe('hidden'); expect(document.querySelectorAll('#original')).toHaveLength(1);
  fireEvent.click(botao('Responder')); expect(responder).toHaveBeenCalledOnce(); act(() => { vi.advanceTimersByTime(400); }); expect(onClose).toHaveBeenCalledOnce(); cleanup(); expect(bolha.style.visibility).toBe('');
});
it('o segundo nível abre no mesmo sítio e a seta volta atrás', () => {
  const { fixar } = abre(); fireEvent.click(botao('Mais opções')); expect(screen.queryByRole('button', { name: 'Responder', hidden: true })).toBeNull();
  fireEvent.click(botao('Mais opções')); expect(botao('Responder')).toBeTruthy(); fireEvent.click(botao('Mais opções')); fireEvent.click(botao('Fixar na conversa')); expect(fixar).toHaveBeenCalledOnce();
});
it('numa conversa secreta, o texto sai do ecrã mal se muda de janela', () => {
  const { onClose } = abre({ secreta: true }); expect(document.querySelector('.f-copia')?.textContent).toBe('Só entre nós');
  fireEvent.blur(window); expect(document.querySelector('.f-copia')?.textContent).toBe(''); act(() => { vi.advanceTimersByTime(400); }); expect(onClose).toHaveBeenCalledOnce();
});
it('o dedo que abriu não escolhe nada ao levantar', () => {
  const run = vi.fn(); render(<Foco onClose={vi.fn()} alvo={{ bolha, minha: false, secreta: false, reagir: false, menu: [{ label: 'Apagar para mim', run }] }} />);
  fireEvent.click(botao('Apagar para mim'), { detail: 1 }); expect(run).not.toHaveBeenCalled(); act(() => { vi.advanceTimersByTime(1000); }); fireEvent.click(botao('Apagar para mim'), { detail: 1 }); expect(run).toHaveBeenCalledOnce();
});
