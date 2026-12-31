import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MediaUse, Notice, Person } from '../../../core/types';
import { auth, connect, rpc } from '../../api/backend';
import { authQuery, q, queryClient } from '../../api/queries';
import { commentDrafts, messageDrafts } from '../../lib/sessionDrafts';
import { inviteOf, replyTo } from './alvo';
import { caption, groupShots, Parede } from './Album';
import { left } from './Capsula';
import { daysTo, facts, openers } from './Ligacao';
import { arrows } from './Procura';
import { hits, words } from './realce';
import Responder from './Responder';

let me: Person, pal: Person;
beforeEach(async () => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} }); vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  localStorage.clear(); sessionStorage.clear(); queryClient.clear(); commentDrafts.set(new Map()); await connect(); await auth('register', { name: 'Joana Teste', handle: 'joana.t', birth: '1990-05-01' }); await queryClient.fetchQuery(authQuery); me = await queryClient.fetchQuery(q('getMe')); pal = (await rpc('getPeople')).find((p) => p.friendship === 'amigo')!;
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

describe('a pesquisa', () => {
  it('acende o que coincide, sem ligar a acentos nem acender o meio das palavras num texto corrido', () => {
    expect(words('#Café  a Inês')).toEqual(['cafe', 'ines']); expect(hits('Inês Valadares', ['ines'])).toEqual([[0, 4]]); expect(hits('Tomás Quintela', ['in'])).toEqual([[8, 10]]);
    const long = 'O treinador disse que ia ao interior no domingo, se não chover até lá.'; expect(hits(long, ['in']).map(([a, b]) => long.slice(a, b + 6))).toEqual(['interior']);
    expect(hits('comboio', ['com', 'comboio'])).toHaveLength(1);
  });
  it('as setas descem do campo para os resultados e voltam', () => {
    render(<><input aria-label="campo" /><div data-corpo=""><ul><li><a href="#a">Inês Valadares</a></li><li><a href="#b">Tomás Quintela</a></li></ul></div></>); const box = screen.getByLabelText('campo'), press = (key: string) => { const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }); Object.defineProperty(e, 'target', { value: document.activeElement }); arrows(e, () => box); };
    // O jsdom não faz contas ao ecrã: sem isto, nada conta como visível.
    Object.defineProperty(HTMLElement.prototype, 'offsetParent', { configurable: true, get() { return document.body; } }); HTMLElement.prototype.scrollIntoView = () => {};
    box.focus(); press('ArrowDown'); expect(document.activeElement?.textContent).toBe('Inês Valadares'); press('ArrowDown'); press('ArrowDown'); expect(document.activeElement?.textContent).toBe('Tomás Quintela'); press('ArrowUp'); press('ArrowUp'); expect(document.activeElement).toBe(box);
  });
});

describe('os álbuns', () => {
  const photo = (n: number, alt?: string): MediaUse => ({ id: `data:image/gif;base64,R0lGODlhAQABAAAAACw${n}`, kind: 'foto', w: 300, h: 200, ...(alt && { alt }) }), day = 864e5, now = new Date(2026, 5, 10, 12).getTime();
  it('juntam por dias, ou por pessoas, sem trocar a ordem', () => {
    const list = [{ media: photo(1), by: me, at: now }, { media: photo(2), by: pal, at: now - 1000 }, { media: photo(3), by: pal, at: now - 3 * day }]; expect(groupShots(list, false).map((g) => g.list.length)).toEqual([2, 1]); expect(groupShots(list, true).map((g) => g.by!.id)).toEqual([me.id, pal.id]);
  });
  it('a fotografia aberta diz a legenda, de quem é e de quando', () => { expect(caption({ media: photo(1, 'A mesa posta'), by: pal, at: Date.now() })).toBe(`A mesa posta. ${pal.name.split(' ')[0]}, hoje`); expect(caption({ media: photo(1, 'Que dia!'), by: me, at: Date.now() })).toBe('Que dia! Tu, hoje'); });
  it('só mostra a cara quando há várias pessoas, e escolher não abre a fotografia', () => {
    const flip = vi.fn(), { container, unmount } = page(<Parede list={[{ media: photo(1), by: me, at: now }, { media: photo(2), by: pal, at: now }]} pick={{ on: [], flip }} />); expect(container.querySelectorAll('.ps-legenda')).toHaveLength(2); fireEvent.click(screen.getByRole('button', { name: `Abrir a fotografia de ${pal.name}` })); expect(flip).toHaveBeenCalledWith(photo(2).id); unmount();
    expect(page(<Parede list={[{ media: photo(1), by: me, at: now }]} />).container.querySelectorAll('.ps-legenda')).toHaveLength(0);
  });
});

describe('o que liga duas pessoas', () => {
  const who = { id: 'x', name: 'Inês Valadares', handle: 'ines', hooks: [], canMessage: true } as unknown as Parameters<typeof facts>[0];
  it('conta os dias até aos anos, também a passar o fim do ano', () => { expect(daysTo('01-02', new Date(2026, 11, 31, 18))).toBe(2); expect(daysTo('12-31', new Date(2026, 11, 31, 18))).toBe(0); });
  it('só diz o que está à vista: sem terra partilhada, não inventa nada', () => { expect(facts(who, { city: 'Porto' })).toEqual([]); expect(facts({ ...who, city: 'porto' }, { city: 'Porto' }).map((f) => f.text)).toEqual(['São da mesma terra, porto']); expect(facts({ ...who, city: 'Porto' }, {})).toEqual([]); });
  it('uma conta em memória não faz anos', () => { const d = new Date(), date = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; expect(facts({ ...who, birthday: date }, {}).map((f) => f.text)).toEqual(['Faz anos hoje']); expect(facts({ ...who, birthday: date, memorial: true } as typeof who, {})).toEqual([]); });
  it('há sempre por onde começar, com o nome certo', () => { expect(openers(who).every((k) => k.includes('Inês'))).toBe(true); expect(messageDrafts.get()).toEqual({}); });
});
it('uma cápsula diz o que falta em dias, meses ou anos', () => { const d = 864e5; expect(left(d / 2, 0)).toEqual(['1', 'dia']); expect(left(45 * d, 0)).toEqual(['45', 'dias']); expect(left(182 * d, 0)).toEqual(['6', 'meses']); expect(left(1826 * d, 0)).toEqual(['5', 'anos']); });
