import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { q, queryClient } from './api/queries';
import * as api from './api/server';
import { Shell } from './layout/Shell';
import { appRoutes, entryRoute } from './routes';

// O jsdom não tem disposição nem <dialog> modal: só o mínimo para a aplicação correr.
beforeEach(async () => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('scrollTo', () => {});
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
  localStorage.clear();
  sessionStorage.clear();
  api.setLatency(0);
  await api.reset();
  queryClient.clear();
});
afterEach(cleanup);

async function open(path: string, signedIn = true) {
  if (signedIn) await api.signUp({ name: 'Joana Teste', handle: 'joana.t', tone: 1 });
  await queryClient.fetchQuery(q.me);
  const router = createMemoryRouter([entryRoute, { path: '/', Component: Shell, children: appRoutes }], { initialEntries: [path] });
  render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>);
  return router;
}
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });

it('pede o perfil a quem chega e volta à página que queria abrir', async () => {
  const router = await open('/grupos', false);
  type(await screen.findByLabelText('Nome'), 'Zé Conceição');
  expect(screen.getByLabelText<HTMLInputElement>(/Nome de utilizador/).value).toBe('ze.conceicao');
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
  await screen.findByRole('heading', { name: 'Grupos', level: 1 });
  expect(router.state.location.pathname).toBe('/grupos');
});

it('publica, recebe um gosto meu e um comentário', async () => {
  await open('/');
  fireEvent.click(await screen.findByText('Em que estás a pensar, Joana?'));
  const dialog = await screen.findByRole('dialog', { name: 'Criar publicação' });
  type(within(dialog).getByLabelText('Texto da publicação'), 'Isto é um teste');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Publicar' }));
  const card = await waitFor(() => screen.getByText('Isto é um teste', { selector: 'p' }).closest('article')!);
  fireEvent.click(within(card).getByRole('button', { name: 'Gosto' }));
  await within(card).findByText('1 gosto');
  fireEvent.click(within(card).getByRole('button', { name: 'Comentar' }));
  type(await within(card).findByLabelText('Escreve um comentário'), 'Primeiro!');
  fireEvent.click(within(card).getByRole('button', { name: 'Enviar comentário' }));
  await within(card).findByText('Primeiro!');
});

it('envia uma mensagem com a tecla Enter', async () => {
  await open('/mensagens/yara');
  const field = await screen.findByLabelText('Escreve uma mensagem');
  type(field, 'Até logo');
  fireEvent.keyDown(field, { key: 'Enter' });
  await waitFor(() => expect(within(screen.getByRole('log')).getByText('Até logo')).toBeTruthy());
});

it('explica quando o endereço não existe', async () => {
  await open('/nada/aqui');
  await screen.findByText('Este endereço não existe');
});
