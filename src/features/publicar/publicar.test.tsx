import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { MediaUse } from '../../../core/types';
import { auth, connect } from '../../api/backend';
import { authQuery, q, queryClient } from '../../api/queries';
import { ModalHost } from '../../ui/modal';
import { Conta } from './Conta';
import { openDescribe } from './Descrever';

beforeAll(() => { HTMLDialogElement.prototype.showModal = function () { this.open = true; }; HTMLDialogElement.prototype.close = function () { this.open = false; }; Element.prototype.scrollIntoView = () => {}; });
beforeEach(async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  localStorage.clear(); sessionStorage.clear(); queryClient.clear(); await connect(); await auth('register', { name: 'Pessoa Teste', handle: 'pessoa.t', birth: '1990-05-01' }); await queryClient.fetchQuery(authQuery); await queryClient.fetchQuery(q('getMe'));
});
afterEach(() => { cleanup(); queryClient.clear(); vi.unstubAllGlobals(); });
const draw = (node: ReactNode) => render(<QueryClientProvider client={queryClient}><RouterProvider router={createMemoryRouter([{ path: '*', element: <>{node}<ModalHost /></> }])} /></QueryClientProvider>);
const foto = (id: string, w: number, h: number, alt?: string): MediaUse => ({ id, kind: 'foto', w, h, ...(alt && { alt }) });
const five = [foto('a', 1600, 900, 'Serra'), foto('b', 900, 1200), foto('c', 100, 900), foto('d', 900, 900), foto('e', 4000, 500)];

it('descrever começa na primeira por descrever, guarda ao fechar e só publica pelo botão', async () => {
  const save = vi.fn(), next = vi.fn(); draw(null); act(() => openDescribe({ media: five.slice(0, 2), save, next, go: 'Publicar' }));
  const field = () => screen.getByRole('textbox', { name: /O que se vê/ }) as HTMLTextAreaElement; await screen.findByText('1 de 2 descritas'); expect(field().value).toBe('');
  fireEvent.change(field(), { target: { value: 'Um cão a dormir' } }); expect(screen.getByText('2 de 2 descritas')).toBeTruthy(); fireEvent.click(screen.getByRole('button', { name: 'Anterior' })); expect(field().value).toBe('Serra');
  expect(next).not.toHaveBeenCalled(); fireEvent.click(screen.getByRole('button', { name: 'Publicar' })); expect(next).toHaveBeenCalledOnce(); expect((next.mock.calls[0]![0] as Map<string, string>).get('b')).toBe('Um cão a dormir'); expect(save).toHaveBeenCalledOnce();
});
it('a contagem só aparece perto do limite e avisa quem ouve a página', () => {
  const view = render(<Conta n={100} max={2000} />); expect(view.container.firstChild).toBeNull(); view.rerender(<Conta n={1750} max={2000} />); expect(screen.getByText('250')).toBeTruthy();
  view.rerender(<Conta n={1990} max={2000} />); expect(screen.getByRole('status').textContent).toBe('Faltam menos de 21 letras'); view.rerender(<Conta n={2000} max={2000} />); expect(screen.getByRole('status').textContent).toBe('Chegaste ao limite de letras');
});
