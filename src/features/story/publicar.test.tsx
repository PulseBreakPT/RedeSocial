import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import type { Person } from '../../../core/types';
import { auth, backend, connect, rpc } from '../../api/backend';
import { authQuery, q, queryClient } from '../../api/queries';
import { closeAll, ModalHost, show } from '../../ui/modal';
import { Partilhar, reach, some, type Share } from './Partilhar';
import { Studio } from './Studio';

beforeEach(async () => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} }); vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); Element.prototype.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {};
  HTMLDialogElement.prototype.showModal = function () { this.open = true; }; HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
  localStorage.clear(); sessionStorage.clear(); queryClient.clear(); await connect(); await auth('register', { name: 'Joana Teste', handle: 'joana.t', birth: '1990-05-01' }); await queryClient.fetchQuery(authQuery); await queryClient.fetchQuery(q('getMe'));
});
afterEach(() => { cleanup(); closeAll(); vi.restoreAllMocks(); });
const wrap = (el: React.ReactNode) => render(<QueryClientProvider client={queryClient}><RouterProvider router={createMemoryRouter([{ path: '*', element: <>{el}<ModalHost /></> }])} /></QueryClientProvider>);
const pal = (id: string, o: Partial<Person> = {}) => ({ id, name: `${id} Silva`, handle: id, friendship: 'amigo', ...o }) as Person;

it('a quem chega: só amigos, só próximos, e nunca quem ficou de fora', () => {
  const l = [pal('ana', { close: true }), pal('rui'), pal('eva', { close: true }), pal('ze', { friendship: 'nenhum' })];
  expect(reach(l, 'amigos', new Set()).map((p) => p.id)).toEqual(['ana', 'rui', 'eva']); expect(reach(l, 'proximos', new Set(['eva'])).map((p) => p.id)).toEqual(['ana']);
  expect(some(l.slice(0, 3))).toBe('ana, rui, eva'); expect(some([...l, pal('bia')])).toBe('ana, rui e mais 3');
});
it('sem amigos próximos escolhidos não se publica para ninguém: diz-se porquê e escolhe-se ali', async () => {
  const go = vi.fn(), base: Share = { audience: 'proximos', onAudience: () => {}, to: [], onTo: () => {}, once: false, onOnce: () => {}, ai: false, onAi: () => {}, but: [], onBut: () => {}, edit: false, busy: false, part: 1, error: '', onGo: go, onClose: () => {} };
  wrap(<Partilhar {...base} />); await screen.findByText('Escolhe primeiro os teus amigos próximos'); const send = screen.getByRole<HTMLButtonElement>('button', { name: 'Partilhar' }); expect(send.disabled).toBe(true); fireEvent.click(send); expect(go).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Escolher amigos' })); const list = await screen.findByRole('dialog', { name: 'Amigos próximos' }); fireEvent.click((await within(list).findAllByRole('checkbox'))[0]!); fireEvent.click(within(list).getByRole('button', { name: 'Guardar' }));
  await screen.findByText('Chega a 1 pessoa'); expect(send.disabled).toBe(false);
}, 20_000);
it('uma história que não seguiu fica à espera: volta-se a ela, ou tenta-se outra vez, e só então desaparece', async () => {
  wrap(null); show((close) => <Studio link="https://exemplo.pt/noticia" onClose={close} />); await screen.findByRole('dialog', { name: 'Criar história' }); await import('./Envio');
  const b = backend(), real = b.rpc.bind(b); let fail = true; const spy = vi.spyOn(b, 'rpc').mockImplementation(((op: string, i: unknown) => (op === 'addStory' && fail ? Promise.reject(new Error('Sem ligação à rede.')) : (real as (op: string, i: unknown) => unknown)(op, i))) as never);
  const publish = () => fireEvent.click(document.querySelector('.h-pe .h-enviar')!); publish();
  await screen.findByText('A tua história não seguiu'); expect(screen.getByText('Sem ligação à rede.')).toBeTruthy(); expect(screen.queryByRole('dialog', { name: 'Criar história' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Voltar a ela' })); await screen.findByRole('dialog', { name: 'Criar história' }); publish(); await screen.findByText('A tua história não seguiu');
  const before = (await rpc('getStoryArchive')).length; fail = false; fireEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' }));
  await waitFor(() => expect(document.querySelector('.env')).toBeNull()); await waitFor(async () => expect((await rpc('getStoryArchive')).length).toBe(before + 1)); expect(spy).toHaveBeenCalled();
}, 20_000);
it('a coluna do desfazer não partilha o nome com o fundo desfocado da câmara, que a esticava por cima do X', () => {
  const css = readFileSync('src/features/story/story.css', 'utf8'); expect(css.match(/\.h-atras \{/g)).toHaveLength(1); expect(readFileSync('src/features/story/Camera.tsx', 'utf8')).not.toContain('h-atras');
});
