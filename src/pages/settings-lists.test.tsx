// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Blocked } from './Settings';
import { rpc } from '../api/backend';
import type { Person } from '../../core/types';
import type { ReactNode } from 'react';

vi.mock('../api/backend', async (original) => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn() }));
vi.mock('../features/people', async (original) => ({ ...await original<typeof import('../features/people')>(), PersonRow: ({ who, children }: { who: Person; children: ReactNode }) => <li>{who.name}{children}</li> }));

function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><Blocked /></MemoryRouter></QueryClientProvider>);
  return client;
}
const empty = () => screen.queryByText('Esta lista está vazia.');
const sample = { id: 'sintetico', name: 'Pessoa fictícia' } as Person;
afterEach(() => { cleanup(); vi.resetAllMocks(); });
describe('listas de preferências: estados de carregamento e falha', () => {
  it('só apresenta lista vazia quando o servidor confirma esse resultado', async () => {
    let finish!: (value: unknown) => void;
    vi.mocked(rpc).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }) as never);
    open();
    expect(empty()).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('A carregar');
    await act(async () => finish([]));
    await waitFor(() => expect(empty()).not.toBeNull());
  });
  it('apresenta erro em vez de lista vazia e permite uma nova tentativa', async () => {
    vi.mocked(rpc).mockRejectedValueOnce(new Error('Sem ligação.'));
    vi.mocked(rpc).mockResolvedValueOnce([] as never);
    open();
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Não foi possível');
    expect(empty()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    await waitFor(() => expect(empty()).not.toBeNull());
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('mantém a lista recebida se uma atualização posterior falhar', async () => {
    vi.mocked(rpc).mockResolvedValueOnce([sample] as never);
    vi.mocked(rpc).mockRejectedValueOnce(new Error('Rede indisponível.'));
    const client = open();
    await screen.findByText('Pessoa fictícia');
    await act(async () => { await client.invalidateQueries(); });
    await screen.findByRole('alert');
    expect(screen.getByText('Pessoa fictícia')).toBeTruthy();
    expect(empty()).toBeNull();
    expect(rpc).toHaveBeenCalledTimes(2);
  });
});
