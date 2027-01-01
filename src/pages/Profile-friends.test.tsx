import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { auth, connect, rpc } from '../api/backend';
import { authQuery, q, queryClient } from '../api/queries';
import Profile from './Profile';

beforeEach(async () => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} }); vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); vi.stubGlobal('scrollTo', () => {}); Element.prototype.scrollTo = () => {};
  localStorage.clear(); sessionStorage.clear(); queryClient.clear(); await connect(); await auth('register', { name: 'Joana Teste', handle: 'joana.t', birth: '1990-05-01' }); await queryClient.fetchQuery(authQuery); await queryClient.fetchQuery(q('getMe'));
});
afterEach(cleanup);
const open = (path: string) => render(<QueryClientProvider client={queryClient}><RouterProvider router={createMemoryRouter([{ path: '/perfil/:id', Component: Profile }], { initialEntries: [path] })} /></QueryClientProvider>);
const rail = () => document.querySelector<HTMLElement>('ul.x-fila') ?? undefined;

it('mostra os amigos de quem se visita, com os que têm em comum à frente e sem mim', async () => {
  const all = await rpc('getLinks', { who: 'ines', what: 'amigos' }), others = all.filter((p) => p.friendship !== 'eu'); expect(others.length).toBeLessThan(all.length); expect(others.some((p) => p.friendship !== 'amigo')).toBe(true);
  open('/perfil/ines'); let list: HTMLElement | undefined; await waitFor(() => { list = rail(); expect(list).toBeTruthy(); }, { timeout: 15000 });
  const order = within(list!).getAllByRole('link').map((a) => others.find((p) => a.getAttribute('href') === `/perfil/${p.handle}`)?.friendship === 'amigo');
  expect(order).toHaveLength(others.length); expect(order.filter(Boolean)).toHaveLength(others.filter((p) => p.friendship === 'amigo').length); expect(order).toEqual([...order].sort((a, b) => Number(b) - Number(a)));
}, 20_000);
it('no próprio perfil não marca ninguém como sendo em comum', async () => {
  open('/perfil/joana.t'); let list: HTMLElement | undefined; await waitFor(() => { list = rail(); expect(list).toBeTruthy(); }, { timeout: 15000 });
  expect(within(list!).queryByText('em comum')).toBeNull(); expect(screen.getByRole('link', { name: 'Ver todos' }).getAttribute('href')).toBe('/amigos?ver=todos');
}, 20_000);
it('quem não mostra a contagem de amigos também não mostra as caras', async () => {
  const ines = await rpc('getProfile', { who: 'ines' }); queryClient.setQueryDefaults(q('getProfile', { who: 'ines' }).queryKey, { staleTime: Infinity }); queryClient.setQueryData(q('getProfile', { who: 'ines' }).queryKey, { ...ines, counts: { ...ines.counts, friends: null } });
  open('/perfil/ines'); await screen.findAllByText('Inês Valadares', {}, { timeout: 15000 }); await waitFor(() => expect(queryClient.getQueryData(q('getLinks', { who: ines.id, what: 'amigos' }).queryKey)).toBeTruthy());
  expect(rail()).toBeUndefined();
}, 20_000);
it('ao lado estão as fotografias quando são mais do que duas, e o «Sobre» não repete o que o topo já diz', async () => {
  const ines = await rpc('getProfile', { who: 'ines' }), shots = (await rpc('getPosts', { author: ines.id, show: 'multimedia' })).items; expect(shots.length).toBeGreaterThan(0); expect(ines.work).toBeTruthy();
  open('/perfil/ines'); await screen.findAllByText(ines.work!, {}, { timeout: 15000 }); await waitFor(() => expect(document.querySelectorAll('.p-fotos li')).toHaveLength(shots.length > 2 ? Math.min(shots.length, 9) : 0), { timeout: 15000 });
  expect(screen.getAllByText(ines.work!)).toHaveLength(1);
}, 20_000);
