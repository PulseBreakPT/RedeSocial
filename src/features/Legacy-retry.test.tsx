// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { rpc } from '../api/backend';
import { Legacy } from './Legacy';

vi.mock('../api/backend', async original => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn() }));
const empty = { trusted: [], letters: [], sent: [] };
const about = { ...empty, about: { id: 'pedido-ficticio', by: { name: 'Pessoa fictícia' }, at: Date.now() } };
const load = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><Legacy /></MemoryRouter></QueryClientProvider>);
  return client;
};
const choose = () => screen.queryByRole('button', { name: 'Escolher um amigo' });
const cancel = () => screen.queryByRole('button', { name: 'Estou aqui, cancelar' });
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.resetAllMocks(); vi.unstubAllGlobals(); });

it('preenche o estado pendente sem inferir a ausência de contacto de confiança', async () => {
  let finish!: (value: unknown) => void;
  vi.mocked(rpc).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }) as never);
  load();
  expect(screen.getByRole('status').textContent).toContain('A carregar');
  expect(choose()).toBeNull();
  await act(async () => finish(empty));
  await screen.findByRole('button', { name: 'Escolher um amigo' });
  expect(screen.queryByRole('status')).toBeNull();
  expect(vi.mocked(rpc).mock.calls.every(([op]) => op === 'getLegacy')).toBe(true);
});
it('a falha inicial apresenta erro e recupera a informação com a mesma consulta', async () => {
  vi.mocked(rpc).mockRejectedValueOnce(new Error('Rede indisponível.'));
  vi.mocked(rpc).mockResolvedValueOnce(about as never);
  load();
  expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível');
  expect(choose()).toBeNull(); expect(cancel()).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
  await screen.findByRole('button', { name: 'Estou aqui, cancelar' });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(rpc).toHaveBeenCalledTimes(2);
  expect(vi.mocked(rpc).mock.calls.every(([op]) => op === 'getLegacy')).toBe(true);
});
it('uma atualização falhada identifica a informação anterior e preserva a possibilidade de reagir a um pedido', async () => {
  vi.mocked(rpc).mockResolvedValueOnce(about as never);
  vi.mocked(rpc).mockRejectedValueOnce(new Error('Rede indisponível.'));
  vi.mocked(rpc).mockResolvedValueOnce(empty as never);
  const client = load();
  await screen.findByRole('button', { name: 'Estou aqui, cancelar' });
  await act(async () => { await client.invalidateQueries(); });
  expect((await screen.findByRole('alert')).textContent).toContain('informação anterior');
  expect(cancel()).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
  await waitFor(() => expect(cancel()).toBeNull());
  expect(choose()).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(rpc).toHaveBeenCalledTimes(3);
  expect(vi.mocked(rpc).mock.calls.every(([op]) => op === 'getLegacy')).toBe(true);
});
