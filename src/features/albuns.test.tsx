import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MediaUse, Person } from '../../core/types';
import { auth, connect, rpc } from '../api/backend';
import { authQuery, q, queryClient } from '../api/queries';
import { Shots } from './shared';

let me: Person, pal: Person;
beforeEach(async () => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} }); vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  localStorage.clear(); sessionStorage.clear(); queryClient.clear(); await connect(); await auth('register', { name: 'Joana Teste', handle: 'joana.t', birth: '1990-05-01' }); await queryClient.fetchQuery(authQuery); me = await queryClient.fetchQuery(q('getMe')); pal = (await rpc('getPeople')).find((p) => p.friendship === 'amigo')!;
});
afterEach(cleanup);
const photo = (n: number): MediaUse => ({ id: `data:image/gif;base64,R0lGODlhAQABAAAAACw${n}`, kind: 'foto' });
const wall = (list: { media: MediaUse; by: Person }[], pick?: { on: string[]; flip: (id: string) => void }) => render(<QueryClientProvider client={queryClient}><RouterProvider router={createMemoryRouter([{ path: '*', element: <Shots list={list} pick={pick} /> }])} /></QueryClientProvider>);
/** Além do botão, cada fotografia só tem a cara de quem a pôs lá. */
const extras = () => screen.getAllByRole('button').map((b) => b.parentElement!.childElementCount - 1);

it('num álbum de várias pessoas cada fotografia traz a cara de quem a pôs', () => { wall([{ media: photo(1), by: me }, { media: photo(2), by: pal }]); expect(extras()).toEqual([1, 1]); expect(screen.getByRole('button', { name: `Abrir a fotografia de ${pal.name}` })).toBeTruthy(); });
it('quando são todas da mesma pessoa, não se repete a cara', () => { wall([{ media: photo(1), by: me }, { media: photo(2), by: me }]); expect(extras()).toEqual([0, 0]); });
it('apagar não está em cima de cada fotografia: escolhe-se primeiro', async () => {
  const flip = vi.fn(); wall([{ media: photo(1), by: me }, { media: photo(2), by: me }], { on: [photo(1).id], flip }); expect(screen.queryByRole('button', { name: /Apagar/ })).toBeNull();
  expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']); fireEvent.click(screen.getAllByRole('button')[1]!); await waitFor(() => expect(flip).toHaveBeenCalledWith(photo(2).id));
});
