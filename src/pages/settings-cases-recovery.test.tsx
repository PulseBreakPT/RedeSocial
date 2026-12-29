// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cases } from './Settings';
import { AskHost } from '../ui/AskHost';
import { rpc } from '../api/backend';

vi.mock('../api/backend', async original => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn() }));
vi.mock('../features/accountRequests', () => ({ AccountRequests: () => null }));
vi.mock('../features/care-extras', async original => ({ ...await original<typeof import('../features/care-extras')>(), OpenNotes: () => null }));
vi.mock('../ui/toast', () => ({ toast: vi.fn() }));
const phrase = 'Informação fictícia do teste';
const fixture = (state = 'aberta', talk: { at: number; by: string; text: string }[] = []) => ({
  received: [], receivedTotal: 0, sent: [{ id: 'sintetico', reason: 'spam', at: Date.now(), state, acted: false, talk }], sentTotal: 1
});
function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><Cases /><AskHost /></MemoryRouter></QueryClientProvider>);
  return client;
}
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});
afterEach(() => { cleanup(); vi.resetAllMocks(); vi.unstubAllGlobals(); });
const begin = async (label = 'Juntar informação', title = 'Juntar informação') => {
  const button = await screen.findByRole<HTMLButtonElement>('button', { name: label });
  await waitFor(() => expect(button.disabled).toBe(false));
  fireEvent.click(button);
  const dialog = await screen.findByRole('dialog', { name: title });
  return { dialog, input: within(dialog).getByRole<HTMLTextAreaElement>('textbox') };
};
const submit = (dialog: HTMLElement, label = 'Juntar') => fireEvent.click(within(dialog).getByRole('button', { name: label }));
describe('Denúncias e recursos: recuperação sem persistir o relato', () => {
  it('conserva informação após falha, sem a escrever fora do formulário, e repete apenas por ação explícita', async () => {
    let calls = 0;
    vi.mocked(rpc).mockImplementation((...args: unknown[]) => (args[0] === 'getMyCases' ? Promise.resolve(fixture()) : ++calls === 1 ? Promise.reject(new Error('Rede indisponível.')) : Promise.resolve(undefined)) as never);
    open();
    const first = await begin();
    fireEvent.change(first.input, { target: { value: phrase } }); submit(first.dialog);
    await waitFor(() => expect(calls).toBe(1));
    await screen.findByRole('alert');
    expect(calls).toBe(1);
    expect(screen.queryByText(phrase)).toBeNull();
    const second = await begin();
    expect(second.input.value).toBe(phrase);
    submit(second.dialog);
    await waitFor(() => expect(calls).toBe(2));
    expect(vi.mocked(rpc).mock.calls.filter(([op]) => op === 'addToReport')).toEqual([['addToReport', { id: 'sintetico', text: phrase }], ['addToReport', { id: 'sintetico', text: phrase }]]);
  });
  it('depois de falha de resposta confirma a história atual e não repete um relato já recebido', async () => {
    let committed = false, calls = 0;
    vi.mocked(rpc).mockImplementation((...args: unknown[]) => {
      if (args[0] === 'getMyCases') return Promise.resolve(fixture('aberta', committed ? [{at: Date.now(), by:'pessoa', text:phrase}] : [])) as never;
      calls++; committed = true;
      return Promise.reject(new Error('Resposta perdida.')) as never;
    });
    open(); const first = await begin();
    fireEvent.change(first.input, { target: { value: phrase } }); submit(first.dialog);
    await screen.findByText('Juntaste: '+phrase);
    expect(calls).toBe(1);
    const second = await begin();
    expect(second.input.value).toBe('');
    fireEvent.click(within(second.dialog).getByRole('button', { name: 'Cancelar' }));
  });
  it('não repete uma operação quando nem o historial pôde ser confirmado', async () => {
    let reads = 0, calls = 0;
    vi.mocked(rpc).mockImplementation((...args: unknown[]) => {
      if (args[0] === 'getMyCases') return (++reads === 1 ? Promise.resolve(fixture()) : Promise.reject(new Error('Rede indisponível.'))) as never;
      calls++; return Promise.reject(new Error('Resposta perdida.')) as never;
    });
    open(); const first = await begin();
    fireEvent.change(first.input, { target: { value: phrase } }); submit(first.dialog);
    await screen.findByText('Não foi possível confirmar o envio. Atualiza o historial antes de tentar novamente.');
    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Juntar informação' });
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(calls).toBe(1);
    const discard = screen.getByRole<HTMLButtonElement>('button', { name: 'Descartar explicação' });
    await waitFor(() => expect(discard.disabled).toBe(false));
    fireEvent.click(discard);
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('um recurso falhado conserva o texto até cancelamento explícito', async () => {
    vi.mocked(rpc).mockImplementation((...args: unknown[]) => (args[0] === 'getMyCases' ? Promise.resolve(fixture('fechada')) : Promise.reject(new Error('Rede indisponível.'))) as never);
    open(); const first = await begin('Recorrer', 'Porque é que a decisão está errada?');
    fireEvent.change(first.input, { target: { value: phrase } }); submit(first.dialog, 'Recorrer');
    await screen.findByRole('alert');
    const second = await begin('Recorrer', 'Porque é que a decisão está errada?');
    expect(second.input.value).toBe(phrase);
    fireEvent.click(within(second.dialog).getByRole('button', { name:'Cancelar' }));
    const third = await begin('Recorrer', 'Porque é que a decisão está errada?');
    expect(third.input.value).toBe('');
    fireEvent.click(within(third.dialog).getByRole('button', { name:'Cancelar' }));
  });
});
