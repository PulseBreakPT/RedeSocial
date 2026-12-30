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

it('manter premido o gosto abre as reações, conta a escolhida e deixa o texto do botão a dizer qual foi', async () => {
  await setup([comment('a', { likes: 2, counts: { gosto: 2 } })]);
  const main = within(row('a')).getByRole('button', { name: 'Gosto, 2 reações' });
  fireEvent.pointerDown(main, { pointerType: 'touch' });
  const all = await within(row('a')).findByRole('group', { name: 'Reações' });
  fireEvent.pointerUp(main, { pointerType: 'touch' }); fireEvent.click(main, { detail: 1 });
  expect(rpc.mock.calls.filter(([op]) => op === 'react')).toHaveLength(0);
  fireEvent.click(within(all).getByRole('button', { name: 'Adoro' }));
  expect(rpc).toHaveBeenCalledWith('react', { id: 'a', kind: 'adoro' });
  expect(within(row('a')).queryByRole('group', { name: 'Reações' })).toBeNull();
  expect(within(row('a')).getByRole('button', { name: 'Gosto, Adoro, 3 reações' }).textContent).toBe('Adoro');
  expect(within(row('a')).getByRole('button', { name: 'Ver 3 reações ao comentário' }).textContent).toBe('3');
});

it('com o teclado abre-se com a seta e fecha-se com Escape, sem perder o foco', async () => {
  await setup([comment('a')]);
  const main = within(row('a')).getByRole('button', { name: 'Gosto' });
  main.focus(); fireEvent.keyDown(main, { key: 'ArrowUp' });
  expect(main.getAttribute('aria-expanded')).toBe('true');
  fireEvent.keyDown(within(row('a')).getByRole('button', { name: 'Uau' }), { key: 'Escape' });
  expect(main.getAttribute('aria-expanded')).toBe('false'); expect(document.activeElement).toBe(main);
});

it('sem contas por reação não mostra a pastilha', async () => {
  await setup([comment('a', { likes: 0, hideLikes: true, mine: 'gosto' })]);
  expect(within(row('a')).queryByRole('button', { name: /ao comentário/ })).toBeNull();
});
