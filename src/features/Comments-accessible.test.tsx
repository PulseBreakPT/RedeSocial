import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import type { Comment, Me, Person, Post } from '../../core/types';
import { q, queryClient } from '../api/queries';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../api/backend', async real => ({ ...await real<typeof import('../api/backend')>(), rpc }));

afterEach(() => { cleanup(); queryClient.clear(); vi.clearAllMocks(); vi.unstubAllGlobals(); });
const person = (id: string) => ({ id, handle: id, name: id, tone: 0, friendship: 'amigo' } as Person);
const me = person('eu'), author = person('Autor');
const comment = (id: string, extra: Partial<Comment> = {}): Comment => ({
  id, author, text: 'Comentário fictício ' + id, at: Date.now(), edited: false,
  pinned: false, hidden: false, likes: 0, canDelete: false, canPin: false, best: false, loved: false, replies: [], ...extra,
});
const setup = async (comments: Comment[], twice = false) => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('prefers-reduced-motion'), addEventListener() {}, removeEventListener() {} }));
  const scroll = vi.fn(), animate = vi.fn();
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scroll });
  Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate });
  const { Comments } = await import('./Comments');
  rpc.mockImplementation(async (op) => op === 'getMe' ? me : op === 'getComments' ? comments : undefined);
  queryClient.setQueryData(q('getMe').queryKey, me as Me);
  const post = { id: 'sintetica', author, at: Date.now(), text: 'Post fictício', canComment: false, audience: 'amigos', top: comments, commentCount: comments.length } as Post;
  render(<QueryClientProvider client={queryClient}><MemoryRouter><Comments post={post} />{twice && <Comments post={post} />}</MemoryRouter></QueryClientProvider>);
  await screen.findAllByText(/Comentário fictício/);
  return { scroll, animate };
};
const row = (id: string) => document.getElementById('c-' + id)!;

it('dá nome compreensível à reação com número visível e omite contagens ocultas', async () => {
  await setup([comment('um', { likes: 3 }), comment('dois', { likes: 19, hideLikes: true, mine: 'adoro' }), comment('tres')]);
  const like = within(row('um')).getByRole('button', { name: 'Gosto, 3 reações' });
  expect(like.getAttribute('aria-pressed')).toBe('false');
  const hidden = within(row('dois')).getByRole('button', { name: 'Gosto, Adoro' });
  expect(hidden.getAttribute('aria-pressed')).toBe('true');
  expect(hidden.getAttribute('aria-label')).not.toContain('19');
  expect(within(row('tres')).getByRole('button', { name: 'Gosto' })).toBeTruthy();
});

it('ao abrir mais respostas, transfere foco para a primeira resposta revelada', async () => {
  const replies = ['r1','r2','r3','r4'].map(id => comment(id, { parent: 'a' }));
  const { animate } = await setup([comment('a', { replies })]);
  const button = screen.getByRole('button', { name: 'Ver mais 2 respostas' });
  button.focus(); expect(document.activeElement).toBe(button);
  expect(row('r3')).toBeNull();
  fireEvent.click(button);
  await waitFor(() => expect(document.activeElement).toBe(row('r3')));
  expect(row('r3').getAttribute('tabindex')).toBe('-1');
  expect(animate).not.toHaveBeenCalled();
});

it('o salto para o comentário respondido também coloca foco e respeita movimento reduzido', async () => {
  const { scroll, animate } = await setup([comment('a'), comment('b', { to: { id: 'a', name: author.name } })]);
  fireEvent.click(within(row('b')).getByRole('button', { name: 'Ver o comentário de Autor' }));
  expect(document.activeElement).toBe(row('a'));
  expect(scroll).toHaveBeenCalledWith({ block: 'center', behavior: 'auto' });
  expect(animate).not.toHaveBeenCalled();
});

it('mantém o foco na própria lista quando há dois painéis da mesma publicação', async () => {
  await setup([comment('a'), comment('b', { to: { id: 'a', name: author.name } })], true);
  const scopes = document.querySelectorAll('[data-comments]'), second = scopes[1]! as HTMLElement;
  fireEvent.click(within(second).getByRole('button', { name: 'Ver o comentário de Autor' }));
  expect(document.activeElement).toBe(second.querySelector('[id="c-a"]'));
});
