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
import { clearDraftSession } from '../lib/sessionDrafts';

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
function example(id = 'publicacao-ficticia') {
  const author: Person = { id: 'eu', handle: 'eu', name: 'Pessoa fictícia', tone: 0, online: false, verified: false, bio: '', friendship: 'eu', following: false, followsMe: false, close: false };
  const post: Post = { id, author, co: [], at: Date.now(), edited: false, text: 'Publicação de teste', audience: 'amigos', status: 'publicado', media: [], question: false, short: false, reposts: 0, reposted: false, counts: {}, likes: 0, friendsWho: [], saved: false, commentCount: 0, top: [], canComment: true, ai: false, sensitive: false, pinned: false, views: 0, why: [], canModerate: false, coAsked: false, tagAsked: false, answered: false, seen: false, canDuet: false };
  return post;
}
function open() {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  render(<QueryClientProvider client={client}><MemoryRouter><ModalHost /></MemoryRouter></QueryClientProvider>);
  act(() => openAdjust(example()));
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

it.each(['X', 'Esc', 'fundo'] as const)('impede segundo pedido após fechar por %s e reabrir, sem bloquear outra publicação', async (method) => {
  let finish!: (value: unknown) => void;
  vi.mocked(rpc).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }) as never).mockResolvedValue({} as never);
  open();
  fireEvent.click(pick('Amigos'));
  await screen.findByRole('status');
  const dialog = screen.getByRole('dialog');
  if (method === 'X') fireEvent.click(pick('Fechar'));
  else if (method === 'Esc') (dialog as HTMLDialogElement).close(); // jsdom não implementa fechamento nativo por Esc
  else { fireEvent.pointerDown(dialog); fireEvent.click(document.body); } // o clique do toque no fundo é consumido por swallow
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  act(() => openAdjust(example()));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(calls()).toHaveLength(1);
  act(() => openAdjust(example('outra-publicacao')));
  fireEvent.click(pick('Quem pode comentar'));
  fireEvent.click(pick('Ninguém'));
  await waitFor(() => expect(calls()).toHaveLength(2));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await act(async () => finish({}));
  act(() => openAdjust(example()));
  expect(screen.getByRole('dialog')).toBeTruthy();
});

it('separa a gravação por sessão e não liberta a seguinte ao concluir a anterior', async () => {
  let first!: (value: unknown) => void, second!: (value: unknown) => void;
  vi.mocked(rpc).mockReturnValueOnce(new Promise(resolve => { first = resolve; }) as never).mockReturnValueOnce(new Promise(resolve => { second = resolve; }) as never);
  open(); fireEvent.click(pick('Amigos')); await screen.findByRole('status');
  act(() => { closeAll(); clearDraftSession(false); openAdjust(example()); });
  fireEvent.click(pick('Quem pode comentar')); fireEvent.click(pick('Ninguém')); await screen.findByRole('status');
  expect(calls()).toHaveLength(2);
  await act(async () => first({}));
  expect(toast).not.toHaveBeenCalledWith('Guardado.');
  fireEvent.click(pick('Fechar'));
  act(() => openAdjust(example()));
  expect(screen.queryByRole('dialog')).toBeNull();
  await act(async () => second({}));
  act(() => openAdjust(example()));
  expect(screen.getByRole('dialog')).toBeTruthy();
});
