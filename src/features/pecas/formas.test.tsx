import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { askCode } from '../codigo';
import { ModalHost } from '../../ui/modal';
import { Barra, lugar } from './Barra';
import Casas from './Casas';
import { Corte, forma } from './Corte';
import { PARTIDO } from './ponto';

afterEach(cleanup);
Object.assign(HTMLDialogElement.prototype, { showModal(this: HTMLDialogElement) { this.open = true; }, close(this: HTMLDialogElement) { this.open = false; } }); Object.assign(HTMLElement.prototype, { setPointerCapture() {} }); window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as never;
const corte = (len: number, from: number, to: number) => { const said = vi.fn(); function One() { const [v, set] = useState([from, to] as [number, number]); return <Corte len={len} from={v[0]} to={v[1]} onChange={(a, b) => { said(a, b); set([a, b]); }} />; } const view = render(<One />); return { said, bar: view.container.querySelector<HTMLElement>('.ct-barra')!, view }; };

it('as duas pontas nunca se cruzam nem saem do ficheiro', () => {
  const { said } = corte(10, 2, 6), a = screen.getByLabelText<HTMLInputElement>('Início'), b = screen.getByLabelText<HTMLInputElement>('Fim');
  fireEvent.change(a, { target: { value: '9' } }); expect(said).toHaveBeenLastCalledWith(5.5, 6);
  fireEvent.change(b, { target: { value: '1' } }); expect(said).toHaveBeenLastCalledWith(5.5, 6);
  fireEvent.change(a, { target: { value: '0' } }); fireEvent.keyDown(b, { key: 'PageUp' }); expect(said).toHaveBeenLastCalledWith(0, 7); expect(a.getAttribute('aria-valuetext')).toBe('0,0 s');
});
it('agarrar no meio leva o pedaço inteiro, com o mesmo tamanho', () => {
  const { said, bar } = corte(10, 2, 6); fireEvent.pointerDown(bar, { clientX: 134, pointerId: 1, isPrimary: true }); fireEvent.pointerMove(bar, { clientX: 160, pointerId: 1 }); expect(said).toHaveBeenLastCalledWith(3, 7);
  fireEvent.pointerMove(bar, { clientX: 900, pointerId: 1 }); expect(said).toHaveBeenLastCalledWith(6, 10); fireEvent.pointerUp(bar, { pointerId: 1 }); said.mockClear(); fireEvent.pointerMove(bar, { clientX: 100, pointerId: 1 }); expect(said).not.toHaveBeenCalled();
});
it('só oferece «Usar tudo» quando há alguma coisa cortada', () => { const { said } = corte(10, 2, 6); fireEvent.click(screen.getByRole('button', { name: 'Usar tudo' })); expect(said).toHaveBeenLastCalledWith(0, 10); expect(screen.queryByRole('button', { name: 'Usar tudo' })).toBeNull(); });
it('longe são duas peças e uma linha; perto são uma só', () => { const far = forma(40, 260), near = forma(40, 104); expect(far).toMatch(/H2\d\d(\.\d+)?C/); expect(far).toContain(' 16 '); expect(near).not.toContain(' 16 '); expect(far + near).not.toMatch(/NaN|Infinity/); });

it('o painel fica por cima do botão e encosta às pontas em vez de deixar um degrau', () => {
  expect(lugar(200, 120, 400)).toEqual([140, 120]); expect(lugar(30, 120, 400)).toEqual([0, 120]); expect(lugar(80, 120, 400)).toEqual([0, 140]); expect(lugar(390, 120, 400)).toEqual([280, 120]); expect(lugar(200, 900, 400)).toEqual([0, 400]);
});
it('tocar noutra ferramenta troca o painel, e na mesma fecha-o', () => {
  function One() { const [v, set] = useState<'a' | 'b' | undefined>('a'); return <Barra label="Ferramentas" value={v} onChange={set} tools={[{ id: 'a', name: 'Letra', icon: 'A', folha: <p>letras</p> }, { id: 'b', name: 'Cor', icon: 'B', folha: <p>cores</p> }]} />; }
  render(<One />); expect(screen.getByText('letras')).toBeTruthy(); fireEvent.click(screen.getByRole('button', { name: 'Cor' })); expect(screen.queryByText('letras')).toBeNull(); expect(screen.getByText('cores')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Cor' })); expect(screen.queryByText('cores')).toBeNull(); expect(screen.getByRole('button', { name: 'Cor' }).getAttribute('aria-pressed')).toBe('false');
});

it('enquanto se confirma, o código não se muda', () => {
  const { container, rerender } = render(<Casas label="Código" value="123456" onChange={() => {}} ponto="ver" />); expect([...container.querySelectorAll<HTMLInputElement>('.cs-casas > input:not([aria-hidden])')].every((k) => k.readOnly)).toBe(true); expect(container.querySelectorAll('[data-cheia]').length).toBe(6);
  rerender(<Casas label="Código" value="123456" onChange={() => {}} ponto="certo" />); expect(screen.getByRole('status').textContent).toBe('Código confirmado');
});
it('um código errado esvazia-se e fica à espera de outro; sem rede, não se perde', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true }); try {
    const check = vi.fn().mockRejectedValueOnce(new Error('O código não está certo.')).mockRejectedValueOnce(new Error('Sem rede.')).mockResolvedValueOnce('sim'); render(<ModalHost />); let out: Promise<unknown>; act(() => { out = askCode('Escreve o código', check); });
    const first = await screen.findByLabelText<HTMLInputElement>('Código', { selector: 'input' }), all = () => [...document.querySelectorAll<HTMLInputElement>('.cs-casas > input:not([aria-hidden])')].map((k) => k.value).join('');
    fireEvent.paste(first, { clipboardData: { getData: () => '111111' } }); expect((await screen.findByRole('alert')).textContent).toBe('O código não está certo.'); await act(() => vi.advanceTimersByTimeAsync(PARTIDO + 50)); expect(all()).toBe('');
    fireEvent.paste(first, { clipboardData: { getData: () => '222222' } }); await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Sem rede.')); expect(all()).toBe('222222');
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' })); await act(() => vi.advanceTimersByTimeAsync(600)); expect(await out!).toBe('sim'); expect(check).toHaveBeenCalledTimes(3);
  } finally { vi.useRealTimers(); }
});
