import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { Me, MediaUse, Post } from '../../../core/types';
import { auth, connect, rpc } from '../../api/backend';
import { authQuery, q, queryClient } from '../../api/queries';
import { ModalHost } from '../../ui/modal';
import { draftPosts } from '../Preview';
import { Conta } from './Conta';
import { openDescribe } from './Descrever';
import { slide } from './deslizar';
import Fita from './Fita';
import { Fotos, type Piece } from './Fotos';
import { phrases } from './frases';
import { postItems } from './menu';

beforeAll(() => { HTMLDialogElement.prototype.showModal = function () { this.open = true; }; HTMLDialogElement.prototype.close = function () { this.open = false; }; Element.prototype.scrollIntoView = () => {}; });
let me: Me;
beforeEach(async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  localStorage.clear(); sessionStorage.clear(); queryClient.clear(); await connect(); await auth('register', { name: 'Pessoa Teste', handle: 'pessoa.t', birth: '1990-05-01' }); await queryClient.fetchQuery(authQuery); me = await queryClient.fetchQuery(q('getMe'));
});
afterEach(() => { cleanup(); queryClient.clear(); vi.unstubAllGlobals(); });
const draw = (node: ReactNode) => render(<QueryClientProvider client={queryClient}><RouterProvider router={createMemoryRouter([{ path: '*', element: <>{node}<ModalHost /></> }])} /></QueryClientProvider>);
const foto = (id: string, w: number, h: number, alt?: string): MediaUse => ({ id, kind: 'foto', w, h, ...(alt && { alt }) });
const five = [foto('a', 1600, 900, 'Serra'), foto('b', 900, 1200), foto('c', 100, 900), foto('d', 900, 900), foto('e', 4000, 500)];
const base = { me: undefined as unknown as Me, text: 'Olá', media: [], parts: [], music: '', place: '', audience: 'amigos' as const, at: '', question: false, sensitive: false, warn: '', ai: false };

it('várias fotografias aparecem todas, por ordem e com a sua forma, sem grelha nem «+1»', () => {
  draw(<Fita media={five} />); const all = screen.getAllByRole('button', { name: /^Abrir \d de 5/ });
  expect(all.map((b) => b.getAttribute('aria-label'))).toEqual(['Abrir 1 de 5: Serra', ...[2, 3, 4, 5].map((n) => `Abrir ${n} de 5: Fotografia sem descrição`)]);
  const forms = all.map((b) => Number(b.closest('li')!.style.aspectRatio.split('/')[0])); expect(forms[0]).toBeCloseTo(1600 / 900); expect(forms[1]).toBeCloseTo(0.75); expect(forms[2]).toBe(0.6); expect(forms[4]).toBe(1.91);
  expect(screen.queryByText(/^\+\d/)).toBeNull(); expect(all[0]!.closest('[data-fica]')).toBeTruthy();
});
it('nas fotografias por publicar, as setas mudam a ordem e não passam das pontas', () => {
  const move = vi.fn(), items: Piece[] = five.slice(0, 3).map((m) => ({ m, key: m.id, part: 1, name: m.id })), none = vi.fn();
  draw(<Fotos items={items} canDrop onMove={move} onDrop={none} onEdit={none} onDescribe={none} onAdd={none} />);
  const seats = screen.getAllByRole('button', { name: /usa as setas/ }); fireEvent.keyDown(seats[0]!, { key: 'ArrowLeft' }); expect(move).not.toHaveBeenCalled();
  fireEvent.keyDown(seats[0]!, { key: 'ArrowRight' }); expect(move).toHaveBeenLastCalledWith('a', 1); fireEvent.keyDown(seats[2]!, { key: 'ArrowLeft' }); expect(move).toHaveBeenLastCalledWith('c', 1);
  expect(screen.getAllByRole('button', { name: 'Descrever' })).toHaveLength(2); expect(screen.getByRole('button', { name: 'Descrita' })).toBeTruthy();
});
it('uma fotografia que não chegou deixa tentar outra vez no próprio lugar', () => {
  const again = vi.fn(), none = vi.fn(); draw(<Fotos items={[{ key: 'x', part: 0, name: 'x.jpg', again }]} canDrop onMove={none} onDrop={none} onEdit={none} onDescribe={none} />);
  fireEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' })); expect(again).toHaveBeenCalledOnce(); expect(screen.queryByRole('button', { name: 'Descrever' })).toBeNull();
});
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
it('um texto passa a frases de vídeo sem perder nenhuma palavra, ou não passa', () => {
  expect(phrases('Hoje acordei cedo. Fui ao rio!\nQuem vem?')).toEqual(['Hoje acordei cedo.', 'Fui ao rio!', 'Quem vem?']);
  const long = 'uma palavra atrás da outra '.repeat(12).trim(), out = phrases(long); expect(out.every((k) => k.length <= 80)).toBe(true); expect(out.join(' ')).toBe(long);
  expect(phrases('palavra '.repeat(400))).toEqual([]); expect(phrases('x'.repeat(90))).toEqual([]);
});
it('a pré-visualização é a publicação que vai sair: partes do fio, sondagem e hora', () => {
  const [a, b, ...rest] = draftPosts({ ...base, me, parts: [{ text: 'Segunda', media: [] }], options: ['Sim', 'Não'], place: ' Porto ', at: '2030-01-02T10:00' }); expect(rest).toHaveLength(0);
  expect(a!.poll?.options.map((o) => o.label)).toEqual(['Sim', 'Não']); expect(a!.place).toBe('Porto'); expect(a!.at).toBe(+new Date('2030-01-02T10:00')); expect(a!.chain).toMatchObject({ n: 0, total: 2 }); expect(b!.text).toBe('Segunda'); expect(b!.poll).toBeUndefined();
  expect(draftPosts({ ...base, me, options: ['Só uma'] })[0]!.poll).toBeUndefined();
});
it('o menu da publicação muda conforme é minha ou de outra pessoa', async () => {
  const post = (await rpc('getFeed', { scope: 'paraTi' }) as { items: Post[] }).items.find((p) => p.author.id !== me.id)!, acts = { me } as never, names = (p: Post) => postItems(p, acts).flatMap((i) => (i ? [i.label] : []));
  expect(names(post)).toContain('Denunciar'); expect(names(post)).not.toContain('Apagar'); const mine = names({ ...post, author: me }); expect(mine).toContain('Apagar'); expect(mine).not.toContain('Denunciar');
});
it('deslizar até uma cara e largar escolhe-a; largar fora não escolhe nenhuma', () => {
  const tray = document.createElement('div'), pick = vi.fn(); document.body.append(tray); tray.getBoundingClientRect = () => ({ left: 0, right: 100, top: 0, bottom: 50 }) as DOMRect;
  [0, 1].forEach((i) => { const b = document.createElement('button'); b.onclick = () => pick(i); b.getBoundingClientRect = () => ({ left: i * 50, width: 50 }) as DOMRect; tray.append(b); });
  const ev = (type: string, x: number, y: number) => window.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y }));
  slide(() => tray); ev('pointermove', 80, 30); expect((tray.children[1] as HTMLElement).style.scale).toBe('1.3'); ev('pointerup', 80, 30); expect(pick).toHaveBeenCalledExactlyOnceWith(1);
  slide(() => tray); ev('pointermove', 80, 30); ev('pointermove', 80, 300); ev('pointerup', 80, 300); expect(pick).toHaveBeenCalledOnce(); ev('pointermove', 20, 30); ev('pointerup', 20, 30); expect(pick).toHaveBeenCalledOnce(); tray.remove();
});
