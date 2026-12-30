// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Comment, Person, Reaction } from '../../core/types';
import { rpc } from '../api/backend';
import { invitation } from './Invitation';
vi.mock('../api/backend', async original => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn() }));
const author: Person = { id: 'autor-ficticio', name: 'Pessoa fictícia', handle: 'autor-ficticio', tone: 0, online: false, verified: false, bio: '', friendship: 'amigo', following: false, followsMe: false, close: false };
const comment = (mine?: Reaction): Comment => ({ id: 'comentario-ficticio', author, text: 'Comentário fictício', at: 1, edited: false, pinned: false, hidden: false, likes: mine ? 1 : 0, mine, canDelete: false, canPin: false, best: false, loved: false, replies: [] });
function open(mine?: Reaction) {
  vi.mocked(rpc).mockResolvedValue(undefined as never);
  render(<QueryClientProvider client={new QueryClient()}><invitation.Like item={comment(mine)} /></QueryClientProvider>);
  return screen.getByRole('button', { name: 'Gosto no comentário de Pessoa fictícia' });
}
afterEach(() => { cleanup(); vi.resetAllMocks(); });
it('o botão dedicado a Gosto não aparece como já pressionado para outra reação', () => {
  expect(open('adoro').getAttribute('aria-pressed')).toBe('false');
});
it('tocar em Gosto quando Adoro existe escolhe Gosto em vez de apagar silenciosamente outra reação', async () => {
  fireEvent.click(open('adoro'));
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('react', { id: 'comentario-ficticio', kind: 'gosto' }));
});
it('continua a alternar o Gosto propriamente dito', async () => {
  expect(open('gosto').getAttribute('aria-pressed')).toBe('true'); fireEvent.click(screen.getByRole('button'));
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('react', { id: 'comentario-ficticio' }));
});
it('continua a escolher Gosto quando não havia reação', async () => {
  expect(open().getAttribute('aria-pressed')).toBe('false'); fireEvent.click(screen.getByRole('button'));
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('react', { id: 'comentario-ficticio', kind: 'gosto' }));
});
