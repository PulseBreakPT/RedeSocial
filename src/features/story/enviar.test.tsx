import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Reel } from '../../../core/types';
import { auth, connect, rpc } from '../../api/backend';
import { authQuery, q, queryClient } from '../../api/queries';
import { closeAll, ModalHost } from '../../ui/modal';
import { Viewer } from './Viewer';

beforeEach(async () => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} }); vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  HTMLDialogElement.prototype.showModal = function () { this.open = true; }; HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
  localStorage.clear(); sessionStorage.clear(); queryClient.clear(); await connect(); await auth('register', { name: 'Joana Teste', handle: 'joana.t', birth: '1990-05-01' }); await queryClient.fetchQuery(authQuery); await queryClient.fetchQuery(q('getMe'));
});
afterEach(() => { cleanup(); closeAll(); });
/** Uma história de outra pessoa, com o alcance que se pedir. */
const reel = async (change: Partial<Reel['stories'][number]>): Promise<Reel> => { const r = (await rpc('getReels', {})).find((k) => k.author.friendship === 'amigo' && k.stories.length)!; return { ...r, stories: [{ ...r.stories[0]!, once: false, ...change }] }; };
const open = (r: Reel) => { const router = createMemoryRouter([{ path: '*', element: <><Viewer reels={[r]} start={0} onClose={() => {}} /><ModalHost /></> }]); render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>); };

it('uma história pública envia-se a um amigo a partir do rodapé, e a história continua', async () => {
  const r = await reel({ audience: 'publico' }); open(r);
  fireEvent.click(screen.getByRole('button', { name: 'Enviar por mensagem' })); expect(screen.getByRole('button', { name: 'Continuar' })).toBeTruthy();
  const list = await screen.findByRole('dialog', { name: 'Enviar a…' }), pal = (await within(list).findAllByRole('checkbox'))[0]!; fireEvent.click(pal); fireEvent.click(within(list).getByRole('button', { name: 'Enviar' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Pausa' })).toBeTruthy());
  await waitFor(async () => { const chats = await rpc('getChats'); expect(JSON.stringify(chats)).toContain('Anda ver esta história'); });
}, 20_000);
it.each([['para amigos', { audience: 'amigos' }], ['que se vê uma só vez', { audience: 'publico', once: true }]] as const)('uma história %s não se pode passar adiante', async (_, change) => { open(await reel(change)); expect(screen.queryByRole('button', { name: 'Enviar por mensagem' })).toBeNull(); expect(screen.getByRole('button', { name: 'Gosto' })).toBeTruthy(); });

// ---------- ver e reagir ----------
const heart = () => screen.getByRole('button', { name: 'Gosto', pressed: false });
it('um toque no coração gosta; manter o dedo abre as seis reações e larga-lo não gosta', async () => {
  open(await reel({ audience: 'amigos' })); const h = heart();
  fireEvent.pointerDown(h, { button: 0, pointerType: 'touch', isPrimary: true }); await new Promise((r) => setTimeout(r, 450)); fireEvent.pointerUp(h, { pointerType: 'touch', isPrimary: true }); fireEvent.click(h); await waitFor(() => expect(screen.getByRole('group', { name: 'Reagir' })).toBeTruthy());
  expect(h.getAttribute('aria-pressed')).toBe('false'); expect(within(screen.getByRole('group', { name: 'Reagir' })).getAllByRole('button')).toHaveLength(6);
  fireEvent.click(within(screen.getByRole('group', { name: 'Reagir' })).getAllByRole('button')[1]!); expect(screen.queryByRole('group', { name: 'Reagir' })).toBeNull(); expect(h.getAttribute('aria-pressed')).toBe('true');
});
it('o tempo não corre enquanto a fotografia não chega, e se ela falhar pode tentar-se outra vez', async () => {
  const photo = { id: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', kind: 'foto' as const, name: 'x', size: 1, w: 9, h: 16 }; open(await reel({ audience: 'amigos', media: photo }));
  const bar = () => document.querySelector<HTMLElement>('.h-ecra [style*="animation-play-state"]')!, img = async () => waitFor(() => { const i = document.querySelector('.h-base img'); if (!i) throw new Error('ainda não'); return i; });
  expect(bar().style.animationPlayState).toBe('paused'); fireEvent.load(await img()); expect(bar().style.animationPlayState).toBe('running');
  fireEvent.error(await img()); expect(screen.getByRole('alert').textContent).toContain('Não conseguimos abrir esta história'); expect(bar().style.animationPlayState).toBe('paused');
  fireEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' })); expect(screen.queryByRole('alert')).toBeNull(); fireEvent.load(await img()); expect(bar().style.animationPlayState).toBe('running');
});
it('o nome leva ao perfil de quem a contou', async () => { const r = await reel({}); open(r); expect(screen.getByRole('link', { name: `Perfil de ${r.author.name}` }).getAttribute('href')).toBe(`/perfil/${r.author.handle}`); });
it('nas minhas vê-se logo quem as pode ver e quanto tempo ainda ficam', async () => {
  const r = await reel({ audience: 'proximos', until: Date.now() + 5 * 36e5 }), me = await rpc('getMe'); open({ ...r, author: me }); expect(screen.getByText(/mais 5 h no ar/)).toBeTruthy(); expect(screen.getByText('Próximos')).toBeTruthy();
});
