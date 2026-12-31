import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Notice, Person } from '../../../core/types';
import { auth, connect, rpc } from '../../api/backend';
import { authQuery, q, queryClient } from '../../api/queries';
import { commentDrafts } from '../../lib/sessionDrafts';
import { inviteOf, replyTo } from './alvo';
import Responder from './Responder';

let pal: Person;
beforeEach(async () => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} }); vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  localStorage.clear(); sessionStorage.clear(); queryClient.clear(); commentDrafts.set(new Map()); await connect(); await auth('register', { name: 'Joana Teste', handle: 'joana.t', birth: '1990-05-01' }); await queryClient.fetchQuery(authQuery); await queryClient.fetchQuery(q('getMe')); pal = (await rpc('getPeople')).find((p) => p.friendship === 'amigo')!;
});
afterEach(cleanup);
const page = (el: ReactNode) => render(<StrictMode><QueryClientProvider client={queryClient}><RouterProvider router={createMemoryRouter([{ path: '*', element: el }])} /></QueryClientProvider></StrictMode>);
const notice = (x: Partial<Notice>): Notice => ({ id: 'n1', kind: 'comentario', who: [pal], more: 0, at: Date.now(), read: false, href: '/p/x?c=y', ...x });

describe('o que um aviso pede', () => {
  it('só se responde dali ao que tem um comentário a que responder', () => {
    expect(replyTo(notice({ href: '/p/abc?c=def' }))).toEqual({ kind: 'comentario', post: 'abc', comment: 'def' });
    expect(replyTo(notice({ kind: 'mencao', href: '/p/abc' }))).toBeUndefined(); expect(replyTo(notice({ kind: 'gosto', href: '/p/abc?c=def' }))).toBeUndefined(); expect(replyTo(notice({ who: [] }))).toBeUndefined();
    expect(replyTo(notice({ kind: 'aniversario', href: '/aniversarios' }))).toEqual({ kind: 'anos' });
  });
  it('um convite já respondido deixa de pedir resposta', () => {
    expect(inviteOf(notice({ kind: 'evento', href: '/eventos/e1', open: true }))).toEqual({ kind: 'encontro', id: 'e1' }); expect(inviteOf(notice({ kind: 'evento', href: '/eventos/e1' }))).toBeUndefined();
    expect(inviteOf(notice({ kind: 'grupoConvite', href: '/grupos/g1', open: true }))).toEqual({ kind: 'comunidade', id: 'g1' }); expect(inviteOf(notice({ kind: 'grupoPedido', href: '/grupos/g1', open: true }))).toBeUndefined();
  });
  it('responder junta a resposta ao comentário certo e limpa o rascunho', async () => {
    const { id: post } = await rpc('publish', { text: 'Quem vem ao jantar?', audience: 'amigos', media: [] }), c = await rpc('comment', { post, text: 'Eu levo a sobremesa' }), done = vi.fn();
    page(<Responder n={notice({ href: `/p/${post}?c=${c.id}` })} to={{ kind: 'comentario', post, comment: c.id }} done={done} onClose={() => {}} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '  Combinado!  ' } }); fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    await waitFor(() => expect(done).toHaveBeenCalledWith('Combinado!')); const all = await rpc('getComments', { post, sort: 'recentes' }); expect(all.find((k) => k.id === c.id)!.replies.map((k) => k.text)).toEqual(['Combinado!']); expect(commentDrafts.get().size).toBe(0);
  });
  it('os parabéns vêm escritos, mas só saem quando a pessoa os manda', async () => {
    const done = vi.fn(), close = vi.fn(); page(<Responder n={notice({ kind: 'aniversario', href: '/aniversarios' })} to={{ kind: 'anos' }} done={done} onClose={close} />);
    const box = screen.getByRole<HTMLTextAreaElement>('textbox'); expect(box.value).toBe(`Parabéns, ${pal.name.split(' ')[0]}!`); expect(done).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: 'Escape' }); expect(close).toHaveBeenCalled(); expect(done).not.toHaveBeenCalled();
  });
});
