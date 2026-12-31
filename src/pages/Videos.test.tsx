import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { auth, connect, rpc } from '../api/backend';
import { authQuery, q, queryClient } from '../api/queries';

beforeEach(async () => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} }); vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); Element.prototype.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {};
  localStorage.clear(); sessionStorage.clear(); queryClient.clear(); await connect(); await auth('register', { name: 'Joana Teste', handle: 'joana.t', birth: '1990-05-01' }); await queryClient.fetchQuery(authQuery); await queryClient.fetchQuery(q('getMe'));
});
afterEach(cleanup);
// A página pergunta logo pelo tamanho do ecrã: só se carrega depois de o jsdom saber responder.
const open = async () => { const { default: Videos } = await import('./Videos'); render(<QueryClientProvider client={queryClient}><RouterProvider router={createMemoryRouter([{ path: '*', element: <Videos /> }], { initialEntries: ['/videos'] })} /></QueryClientProvider>); return (await screen.findAllByRole('article', {}, { timeout: 15_000 }))[0]!; };
const twice = (el: HTMLElement) => { fireEvent.click(el, { detail: 1 }); fireEvent.click(el, { detail: 2 }); }, screenTap = (a: HTMLElement) => a.querySelector<HTMLElement>('[data-toque]')!;

it('dois toques dão gosto e mostram o coração; repetir não o tira', async () => {
  const slide = await open(); expect(slide.querySelector('.z-coracao')).toBeNull(); twice(screenTap(slide)); expect(slide.querySelector('.z-coracao')).toBeTruthy();
  await waitFor(() => expect(within(slide).getByRole('button', { name: /^Gosto/, pressed: true })).toBeTruthy());
  await new Promise((r) => setTimeout(r, 350)); twice(screenTap(slide)); expect(within(slide).getByRole('button', { name: /^Gosto/, pressed: true })).toBeTruthy();
}, 20_000);
it('um toque só pára o vídeo, sem coração', async () => { const slide = await open(); fireEvent.click(screenTap(slide), { detail: 1 }); expect(slide.querySelector('.z-coracao')).toBeNull(); expect(within(slide).getByRole('button', { name: /^Gosto/ }).getAttribute('aria-pressed')).toBe('false'); }, 20_000);
it('num vídeo teu, dois toques não fazem nada', async () => {
  const id = (await rpc('getShorts', {})).items[0]!.author.id; queryClient.setQueryData(q('getMe').queryKey, (m) => m && { ...m, id }); const slide = await open(); twice(screenTap(slide)); expect(slide.querySelector('.z-coracao')).toBeNull(); expect(within(slide).getByRole('button', { name: /^Gosto/ }).getAttribute('aria-pressed')).toBe('false');
}, 20_000);
it('num vídeo de palavras anda-se de frase em frase, na barra e com as setas', async () => {
  const slide = await open(), bar = within(slide).getByRole<HTMLInputElement>('slider', { name: 'Frase' }), total = Number(bar.max) + 1; expect(bar.getAttribute('aria-valuetext')).toBe(`1 de ${total}`);
  fireEvent.click(screenTap(slide), { detail: 1 }); expect(slide.querySelector('.z-parado')).toBeTruthy();
  fireEvent.keyDown(document.body, { key: 'ArrowRight' }); expect(bar.value).toBe('1'); fireEvent.keyDown(document.body, { key: 'ArrowLeft' }); expect(bar.value).toBe('0');
  fireEvent.pointerDown(bar); expect(slide.querySelector('.z-hora')?.textContent).toBe(`1/ ${total}`); fireEvent.change(bar, { target: { value: String(total - 1) } }); expect(bar.getAttribute('aria-valuetext')).toBe(`${total} de ${total}`); fireEvent.pointerUp(bar); expect(slide.querySelector('.z-hora')).toBeNull();
  fireEvent.keyDown(document.body, { key: ' ' }); expect(slide.querySelector('.z-parado')).toBeNull();
}, 20_000);
