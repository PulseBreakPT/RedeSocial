// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS } from '../../core/ctx';
import { Quiet } from './care-extras';
import { rpc } from '../api/backend';

vi.mock('../api/backend', async (original) => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn() }));
vi.mock('../ui/toast', () => ({ toast: vi.fn() }));
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.resetAllMocks(); vi.unstubAllGlobals(); });
const end = () => screen.getByRole<HTMLButtonElement>('button', { name: /^Acabar já/ });
function open(active: boolean) {
  const client = new QueryClient();
  render(<QueryClientProvider client={client}><Quiet s={{ ...DEFAULTS, sossego: active ? Date.now() + 3600000 : 0 }} /></QueryClientProvider>);
}
describe('Sossego: estado do pedido de alteração', () => {
  it('impede pedidos repetidos para acabar o sossego enquanto aguarda confirmação', async () => {
    let finish!: (value: unknown) => void;
    vi.mocked(rpc).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }) as never);
    open(true);
    fireEvent.click(end());
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('updateSettings', { sossego: 0 }));
    await waitFor(() => expect(end().disabled).toBe(true));
    fireEvent.click(end());
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status').textContent).toContain('A atualizar');
    await act(async () => finish({}));
    await waitFor(() => expect(end().disabled).toBe(false));
  });
  it('uma falha ao terminar mantém o sossego e permite tentar de novo', async () => {
    vi.mocked(rpc).mockRejectedValueOnce(new Error('Rede indisponível.'));
    vi.mocked(rpc).mockResolvedValueOnce({} as never);
    open(true);
    fireEvent.click(end());
    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível atualizar');
    expect(end().disabled).toBe(false);
    fireEvent.click(end());
    await waitFor(() => expect(rpc).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });
  it('durante o início mantém as opções de duração indisponíveis', async () => {
    let finish!: (value: unknown) => void;
    vi.mocked(rpc).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }) as never);
    open(false);
    fireEvent.click(screen.getByRole('button', { name: /^Uma hora/ }));
    await waitFor(() => expect(screen.getAllByRole<HTMLButtonElement>('button').every(b => b.disabled)).toBe(true));
    expect(screen.getByRole('status').textContent).toContain('A atualizar');
    await act(async () => finish({}));
  });
});
