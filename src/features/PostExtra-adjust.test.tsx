// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import type { Person, Post } from '../../core/types';
import { rpc } from '../api/backend';
import { toast } from '../ui/toast';
import { ModalHost, closeAll } from '../ui/modal';
import { openAdjust } from './PostExtra';

vi.mock('../api/backend', async original => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn() }));
vi.mock('../ui/toast', () => ({ toast: vi.fn() }));

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => { cleanup(); closeAll(); vi.resetAllMocks(); vi.unstubAllGlobals(); });
const calls = () => vi.mocked(rpc).mock.calls.filter(([op]) => op === 'editPost');
const pick = (label: string) => screen.getByRole('button', { name: label });
function open() {
  const author: Person = { id: 'eu', handle: 'eu', name: 'Pessoa fictícia', tone: 0, online: false, verified: false, bio: '', friendship: 'eu', following: false, followsMe: false, close: false };
  const post: Post = { id: 'publicacao-ficticia', author, co: [], at: Date.now(), edited: false, text: 'Publicação de teste', audience: 'amigos', status: 'publicado', media: [], question: false, short: false, reposts: 0, reposted: false, counts: {}, likes: 0, friendsWho: [], saved: false, commentCount: 0, top: [], canComment: true, ai: false, sensitive: false, pinned: false, views: 0, why: [], canModerate: false, coAsked: false, tagAsked: false, answered: false, seen: false, canDuet: false };
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  render(<QueryClientProvider client={client}><MemoryRouter><ModalHost /></MemoryRouter></QueryClientProvider>);
  act(() => openAdjust(post));
  fireEvent.click(pick('Quem pode comentar'));
}
it('mantém a seleção aberta após erro e só fecha quando uma tentativa explícita é confirmada', async () => {
  vi.mocked(rpc).mockRejectedValueOnce(new Error('Ligação interrompida.')).mockResolvedValueOnce({} as never);
  open();
  fireEvent.click(pick('Amigos'));
  await waitFor(() => expect(calls()).toHaveLength(1));
  await screen.findByRole('alert');
  expect(screen.getByRole('dialog')).toBeTruthy();
  expect(toast).not.toHaveBeenCalledWith('Guardado.');
  expect(pick('Amigos').matches(':disabled')).toBe(false);
  fireEvent.click(pick('Amigos'));
  await waitFor(() => expect(toast).toHaveBeenCalledWith('Guardado.'));
  expect(calls().map(c => c[1])).toEqual([{ id: 'publicacao-ficticia', comments: 'amigos' }, { id: 'publicacao-ficticia', comments: 'amigos' }]);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});
it('mantém a seleção desativada enquanto aguarda e não inicia pedidos concorrentes', async () => {
  let finish!: (value: unknown) => void;
  vi.mocked(rpc).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }) as never);
  open();
  fireEvent.click(pick('Amigos'));
  await screen.findByRole('status');
  expect(pick('Ninguém').matches(':disabled')).toBe(true);
  fireEvent.click(pick('Ninguém'));
  expect(calls()).toHaveLength(1);
  expect(screen.getByRole('dialog')).toBeTruthy();
  await act(async () => finish({}));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});
