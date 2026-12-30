// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import type { Person } from '../../core/types';
import { q } from '../api/queries';
import { rpc } from '../api/backend';
import { ask } from '../ui/ask';
import { toast } from '../ui/toast';
import { ModalHost, closeAll } from '../ui/modal';
import { openHidden } from './PostExtra';

vi.mock('../api/backend', async original => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn() }));
vi.mock('../ui/ask', () => ({ ask: vi.fn() }));
vi.mock('../ui/toast', () => ({ toast: vi.fn() }));

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.mocked(ask).mockResolvedValue(true as never);
});
afterEach(() => { cleanup(); closeAll(); vi.clearAllMocks(); vi.unstubAllGlobals(); });
function open(n: number, m: number) {
  const who: Person = { id: 'eu', handle: 'eu', name: 'Pessoa fictícia', tone: 0, online: false, verified: false, bio: '', friendship: 'nenhum', following: false, followsMe: false, close: false };
  const data = { posts: Array.from({ length: n }, (_, i) => ({ id: 'post-' + i, who, at: 1, text: 'Publicação fictícia ' + i })), people: Array.from({ length: m }, (_, i) => ({ who: { ...who, id: 'pessoa-' + i, handle: 'pessoa-' + i }, at: 1 })) };
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(q('getHidden').queryKey, data);
  vi.mocked(rpc).mockResolvedValue({} as never);
  render(<QueryClientProvider client={client}><MemoryRouter><ModalHost /></MemoryRouter></QueryClientProvider>);
  act(() => openHidden());
}
it('não promete repor tudo quando a lista apresentada ultrapassa o limite de 100 itens', async () => {
  open(100, 2);
  fireEvent.click(screen.getByRole('button', { name: 'Repor até 100' }));
  await waitFor(() => expect(vi.mocked(rpc).mock.calls.filter(([op]) => op === 'unhideAll')).toHaveLength(1));
  const result = vi.mocked(rpc).mock.calls.find(([op]) => op === 'unhideAll')!;
  expect((result[1] as { ids: string[] }).ids).toEqual(Array.from({ length: 100 }, (_, i) => 'post-' + i));
  expect(ask).toHaveBeenCalledWith({ title: 'Repor até 100 itens apresentados?', yes: 'Repor até 100' });
  await waitFor(() => expect(toast).toHaveBeenCalledWith('Pedido de reposição concluído.'));
});
it('refere apenas os itens apresentados mesmo numa lista pequena', async () => {
  open(1, 1);
  fireEvent.click(screen.getByRole('button', { name: 'Repor apresentados' }));
  await waitFor(() => expect(vi.mocked(rpc).mock.calls.filter(([op]) => op === 'unhideAll')).toHaveLength(1));
  expect(ask).toHaveBeenCalledWith({ title: 'Repor os itens apresentados?', yes: 'Repor apresentados' });
});
it('não mostra ação de reposição em lote quando a lista apresentada está vazia', () => {
  open(0, 0);
  expect(screen.queryByRole('button', { name: /^Repor/ })).toBeNull();
});
