import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Post } from '../../core/types';
import { auth, connect, rpc } from '../api/backend';
import { authQuery, q, queryClient } from '../api/queries';
import { Lightbox } from '../ui/Lightbox';
import { closeAll, ModalHost } from '../ui/modal';

beforeEach(async () => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} }); vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} })); Element.prototype.scrollIntoView = () => {}; Element.prototype.animate ??= (() => ({ cancel() {}, finished: Promise.resolve() })) as never;
  HTMLDialogElement.prototype.showModal = function () { this.open = true; }; HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
  localStorage.clear(); sessionStorage.clear(); queryClient.clear(); await connect(); await auth('register', { name: 'Joana Teste', handle: 'joana.t', birth: '1990-05-01' }); await queryClient.fetchQuery(authQuery); await queryClient.fetchQuery(q('getMe'));
});
afterEach(() => { cleanup(); closeAll(); });
const photo = { id: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', kind: 'foto' as const, alt: 'O mar' };
const open = (of?: Post) => { const onClose = vi.fn(), router = createMemoryRouter([{ path: '*', element: <><Lightbox media={[photo]} of={of} onClose={onClose} /><ModalHost /></> }]); render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>); return { onClose, router }; };
const other = async () => (await rpc('getFeed', { scope: 'paraTi' })).items.find((p) => p.author.friendship !== 'eu' && !p.mine && !p.saved && p.canComment)!;

it('com a fotografia em grande dá para gostar, guardar e abrir os comentários', async () => {
  const post = await other(); open(post); const bar = screen.getByRole('group', { name: 'Conversa desta fotografia' });
  await waitFor(() => expect(queryClient.getQueryData(q('getPost', { id: post.id }).queryKey)).toBeTruthy());
  fireEvent.click(within(bar).getByRole('button', { name: /^Gosto/ })); await waitFor(() => expect(within(bar).getByRole('button', { name: /^Gosto/, pressed: true })).toBeTruthy());
  fireEvent.click(within(bar).getByRole('button', { name: 'Guardar' })); await waitFor(() => expect(within(bar).getByRole('button', { name: 'Tirar dos guardados', pressed: true })).toBeTruthy());
  await waitFor(async () => { const now = await rpc('getPost', { id: post.id }); expect([now.mine, now.saved]).toEqual(['gosto', true]); });
  fireEvent.click(within(bar).getByRole('button', { name: 'Comentários' })); await waitFor(() => expect(document.querySelectorAll('dialog[open]')).toHaveLength(2), { timeout: 15_000 });
}, 20_000);
it('ir ao perfil de quem publicou fecha a fotografia', async () => {
  const post = await other(), { onClose, router } = open(post); fireEvent.click(screen.getByRole('link', { name: new RegExp(post.author.name) }));
  await waitFor(() => expect(onClose).toHaveBeenCalled()); expect(router.state.location.pathname).toBe(`/perfil/${post.author.handle}`);
});
it('uma fotografia sem publicação, como a de uma conversa, não mostra a barra', () => { open(); expect(screen.queryByRole('group', { name: 'Conversa desta fotografia' })).toBeNull(); expect(screen.getByRole('button', { name: 'Fechar' })).toBeTruthy(); });
