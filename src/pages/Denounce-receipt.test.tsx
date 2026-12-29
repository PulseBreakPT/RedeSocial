// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Denounce from './Denounce';
import { auth } from '../api/backend';
import { kept } from '../lib/view';

vi.mock('../api/backend', async original => ({ ...await original<typeof import('../api/backend')>(), DEMO: false, auth: vi.fn() }));
const receipt = 'TEST-ONLY-2345', write = vi.fn();
const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('scrollTo', vi.fn());
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: write } });
  vi.mocked(auth).mockResolvedValue({ code: receipt } as never);
  kept.drop('denuncia');
});
afterEach(() => {
  cleanup(); kept.drop('denuncia'); vi.resetAllMocks(); vi.unstubAllGlobals();
  if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard);
  else Reflect.deleteProperty(navigator, 'clipboard');
});
async function openReceipt() {
  render(<MemoryRouter initialEntries={['/denunciar']}><Denounce /></MemoryRouter>);
  fireEvent.change(screen.getByRole('textbox', { name: /^Ligação para o conteúdo/ }), { target: {value:'https://lusorae.pt/p/sintetico'}});
  fireEvent.click(screen.getByRole('button', { name: 'Spam' }));
  fireEvent.change(screen.getByRole('textbox', { name: /^Porque achas que é ilegal ou vai contra as regras/ }), { target: {value:'Texto neutro e fictício de ensaio.'}});
  fireEvent.change(screen.getByRole('textbox', { name: 'O teu nome' }), { target: { value:'Pessoa teste' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'O teu email' }), { target: { value:'test@example.invalid' } });
  fireEvent.click(screen.getByRole('checkbox', {name:/Confirmo, de boa-fé/}));
  fireEvent.click(screen.getByRole('button', { name:'Enviar denúncia' }));
  const heading = await screen.findByRole('heading', { name:'Denúncia recebida' });
  await waitFor(() => expect(document.activeElement).toBe(heading));
  expect(auth).toHaveBeenCalledTimes(1);
  expect(write).not.toHaveBeenCalled();
}
const copy = () => screen.getByRole<HTMLButtonElement>('button', { name:'Copiar o código' });
describe('recibo da denúncia sem conta: copiar só quando pedido', () => {
  it('uma recusa da área de transferência explica a alternativa sem perder o recibo', async () => {
    write.mockRejectedValueOnce(new DOMException('Sem autorização', 'NotAllowedError'));
    write.mockResolvedValueOnce(undefined);
    await openReceipt(); fireEvent.click(copy());
    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível copiar');
    expect(screen.getByRole<HTMLInputElement>('textbox', {name:'Código de acompanhamento'}).value).toBe(receipt);
    expect(screen.queryByRole('button',{name:'Copiado'})).toBeNull();
    fireEvent.click(copy());
    await screen.findByRole('button',{name:'Copiado'});
    expect(write.mock.calls).toEqual([[receipt],[receipt]]);
    expect(auth).toHaveBeenCalledTimes(1);
  });
  it('sem Clipboard API mantém campo de só leitura selecionável e não repete denúncia', async () => {
    await openReceipt();
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
    fireEvent.click(copy());
    expect((await screen.findByRole('alert')).textContent).toContain('copia-o manualmente');
    const input = screen.getByRole<HTMLInputElement>('textbox', { name:'Código de acompanhamento' });
    expect(input.readOnly).toBe(true);
    expect(input.value).toBe(receipt);
    act(() => input.focus());
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(receipt.length);
    expect(write).not.toHaveBeenCalled();
    expect(auth).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(kept.read('denuncia'))).not.toContain(receipt);
    fireEvent.click(screen.getByRole('button', { name:'Fazer outra denúncia' }));
    expect(screen.queryByRole('textbox', {name:'Código de acompanhamento'})).toBeNull();
    expect(auth).toHaveBeenCalledTimes(1);
  });
  it('não anuncia uma cópia nem repete enquanto a operação está pendente', async () => {
    let finish!: () => void;
    write.mockReturnValueOnce(new Promise<void>(resolve => { finish = resolve; }));
    await openReceipt(); fireEvent.click(copy());
    await waitFor(() => expect(copy().disabled).toBe(true));
    fireEvent.click(copy());
    expect(write).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button',{name:'Copiado'})).toBeNull();
    await act(async () => finish());
    await screen.findByRole('button',{name:'Copiado'});
    expect(auth).toHaveBeenCalledTimes(1);
  });
});
