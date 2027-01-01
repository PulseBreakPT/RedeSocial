import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { auth, connect } from '../api/backend';
import { authQuery, q, queryClient } from '../api/queries';
import { fresh } from './live';
import type { Group } from '../../core/types';
import { Shell } from './Shell';

const refresh = vi.hoisted(() => vi.fn());
vi.mock('../features/PostList', async (real) => ({ ...await real<typeof import('../features/PostList')>(), refreshFeed: refresh }));
const slow = { timeout: 15000 }, notice = (post: string) => ({ post, who: { id: 'sintetico', name: 'Pessoa fictícia', tone: 0 } }), scroll = vi.fn();
beforeEach(async () => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} }); vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); vi.stubGlobal('scrollTo', scroll); Element.prototype.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {};
  HTMLDialogElement.prototype.showModal = function () { this.open = true; }; HTMLDialogElement.prototype.close = function () { this.open = false; };
  localStorage.clear(); sessionStorage.clear(); queryClient.clear(); fresh.set([]); await connect();
});
afterEach(() => { cleanup(); queryClient.clear(); fresh.set([]); vi.unstubAllGlobals(); scroll.mockReset(); refresh.mockReset(); });
async function open(path: string) {
  await auth('register', { name: 'Pessoa Teste', handle: 'pessoa.t', birth: '1990-05-01' }); await queryClient.fetchQuery(authQuery);
  const router = createMemoryRouter([{ path: '/', Component: Shell, children: [{ index: true, element: <p>Feed sintético</p> }, { path: 'definicoes', element: <p>Outra página</p> }] }], { initialEntries: [path] });
  render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>);
  const tabs = await screen.findByRole('navigation', { name: 'Acessos principais' }, slow), side = screen.getByRole('navigation', { name: 'Navegação principal' });
  return { router, tabs, side };
}

it('um ponto no Início diz que chegaram publicações, e só conta o que chegou depois de lá se ter estado', async () => {
  const { router, tabs, side } = await open('/definicoes'); expect(within(tabs).getByRole('link', { name: 'Início' })).toBeTruthy();
  act(() => fresh.set([notice('a')]));
  for (const nav of [tabs, side]) expect(within(nav).getByRole('link', { name: 'Início (publicações novas)' })).toBeTruthy();
  await act(async () => { await router.navigate('/'); }); expect(within(tabs).getByRole('link', { name: 'Início' })).toBeTruthy();
  await act(async () => { await router.navigate('/definicoes'); }); expect(within(tabs).getByRole('link', { name: 'Início' })).toBeTruthy();
  act(() => fresh.set((l) => [...l, notice('b')])); expect(within(tabs).getByRole('link', { name: 'Início (publicações novas)' })).toBeTruthy();
}, 45000);
it('carregar em Início estando lá sobe ao topo; já no topo, atualiza; de outra página, só navega', async () => {
  const { router, tabs } = await open('/'), home = () => within(tabs).getByRole('link', { name: 'Início' });
  vi.stubGlobal('scrollY', 900); scroll.mockClear(); fireEvent.click(home()); expect(scroll).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' }); expect(refresh).not.toHaveBeenCalled();
  vi.stubGlobal('scrollY', 0); fireEvent.click(home()); await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1), slow);
  await act(async () => { await router.navigate('/definicoes'); }); fireEvent.click(home()); await screen.findByText('Feed sintético', {}, slow); expect(refresh).toHaveBeenCalledTimes(1);
}, 45000);
it('as comunidades com publicações por ver dizem quantas são no menu e na gaveta, que também diz quantos amigos tens', async () => {
  const { tabs, side } = await open('/definicoes'), group = (id: string, fresh: number) => ({ id, name: `Comunidade ${id}`, joined: true, tone: 0, fresh, friends: [], members: 2 }) as unknown as Group;
  await act(async () => { queryClient.setQueryData(q('getGroups').queryKey, [group('a', 3), group('b', 0)]); });
  expect(await within(side).findByRole('link', { name: 'Comunidade a (3 publicações novas)' }, slow)).toBeTruthy(); expect(within(side).getByRole('link', { name: 'Comunidade b' })).toBeTruthy();
  fireEvent.click(within(tabs).getByRole('button', { name: /^Menu/ })); const drawer = await screen.findByRole('dialog', { name: 'Menu' }, slow);
  expect(within(drawer).getByRole('link', { name: 'Comunidade a (3 publicações novas)' })).toBeTruthy(); expect(within(drawer).getByRole('link', { name: 'Comunidade b' })).toBeTruthy();
  expect(await within(drawer).findByText(/^\d+ amigos?$/, {}, slow)).toBeTruthy(); expect(within(drawer).getByText(/^\d+ seguidor(es)?$/)).toBeTruthy();
}, 45000);
