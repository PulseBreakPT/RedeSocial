// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS } from '../../core/ctx';
import { Tuning } from './Settings';
import { rpc } from '../api/backend';
import { ask } from '../ui/ask';
import { toast } from '../ui/toast';

vi.mock('../api/backend', async (original) => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn() }));
vi.mock('../ui/ask', async (original) => ({ ...await original<typeof import('../ui/ask')>(), ask: vi.fn() }));
vi.mock('../ui/toast', () => ({ toast: vi.fn() }));
const topics = { topics: [{ name: 'fotografia', learned: 1, choice: 0 }], people: [], studyActive: false };
const button = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Recomeçar' });
function open() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><Tuning s={DEFAULTS} /></MemoryRouter></QueryClientProvider>);
}
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => { cleanup(); vi.resetAllMocks(); vi.unstubAllGlobals(); });
describe('preferências de recomendações', () => {
  it('assinala leitura falhada e permite recuperar os assuntos', async () => {
    vi.mocked(rpc).mockRejectedValueOnce(new Error('Rede indisponível.'));
    vi.mocked(rpc).mockResolvedValueOnce(topics as never);
    open();
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    await screen.findByText('#fotografia');
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('não repete a confirmação nem o pedido de reposição em curso', async () => {
    let confirm!: (value: string | false) => void, finish!: (value: unknown) => void;
    vi.mocked(rpc).mockResolvedValueOnce(topics as never);
    vi.mocked(rpc).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }) as never);
    vi.mocked(ask).mockImplementation(() => new Promise(resolve => { confirm = resolve; }));
    open(); await screen.findByText('#fotografia');
    fireEvent.click(button()); fireEvent.click(button());
    expect(ask).toHaveBeenCalledTimes(1);
    expect(button().disabled).toBe(true);
    expect(within(screen.getByRole('group', {name:'fotografia'})).getByRole('button', {name:'Mais'}).matches(':disabled')).toBe(true);
    await act(async () => confirm('sim'));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('resetFeed', undefined));
    fireEvent.click(button());
    expect(ask).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledTimes(2);
    await act(async () => finish({ ok: true }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Preferências de recomendação repostas.'));
    await waitFor(() => expect(button().disabled).toBe(false));
  });
  it('cancelamento de reposição não escreve e mantém o controlo disponível', async () => {
    vi.mocked(rpc).mockResolvedValueOnce(topics as never);
    vi.mocked(ask).mockResolvedValueOnce(false);
    open(); await screen.findByText('#fotografia');
    await act(async () => fireEvent.click(button()));
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(button().disabled).toBe(false);
  });
});
