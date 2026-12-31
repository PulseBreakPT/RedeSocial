import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { EventView } from '../../../core/types';
import { auth, connect, rpc } from '../../api/backend';
import { authQuery, queryClient } from '../../api/queries';
import { Leitura, pieces } from '../../legal/Leitura';
import { marks, NaConversa, Preparar, Temas } from './momentos';

beforeEach(async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  localStorage.clear(); sessionStorage.clear(); queryClient.clear(); await connect(); await auth('register', { name: 'Pessoa Teste', handle: 'pessoa.t', birth: '1990-05-01' }); await queryClient.fetchQuery(authQuery);
});
afterEach(() => { cleanup(); queryClient.clear(); vi.unstubAllGlobals(); });
const draw = (node: ReactNode) => render(<QueryClientProvider client={queryClient}><RouterProvider router={createMemoryRouter([{ path: '*', element: node }])} /></QueryClientProvider>);

it('os marcos de uma amizade vêm por ordem, com o que já passou e o que falta', () => {
  const since = +new Date('2026-01-31T12:00'), list = marks(since, +new Date('2026-03-15T12:00'));
  expect(list.map((k) => k.name)).toEqual(['Uma semana', 'Um mês', 'Cem dias', 'Meio ano', '1 ano']); expect(list.map((k) => k.done)).toEqual([true, true, false, false, false]);
  expect(new Date(list[1]!.at).toDateString()).toBe(new Date('2026-02-28T12:00').toDateString());
  expect(marks(since, +new Date('2100-01-01')).every((k) => k.done)).toBe(true);
});
it('a lista antes do encontro só aparece a quem vai e deixa tratar do que falta', async () => {
  const e = { ...(await rpc('getEvents', { when: 'futuros' }))[0]!, cancelled: false, days: undefined, friends: [], at: Date.now() + 864e5 } as unknown as EventView, remind = vi.fn(), invite = vi.fn();
  draw(<Preparar e={{ ...e, mine: 'vou' }} bell={false} remind={remind} invite={invite} />); expect(await screen.findByRole('img', { name: '1 de 3' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Lembrar-me' })); fireEvent.click(screen.getByRole('button', { name: 'Convidar' })); expect(remind).toHaveBeenCalledOnce(); expect(invite).toHaveBeenCalledOnce();
  cleanup(); draw(<Preparar e={{ ...e, mine: 'nada' }} bell={false} remind={remind} />); expect(screen.queryByText('Antes de ires')).toBeNull();
  cleanup(); draw(<Preparar e={{ ...e, mine: 'vou', cancelled: true }} bell remind={remind} />); expect(screen.queryByText('Está tudo tratado')).toBeNull();
});
it('um tema de direto só prepara a janela, com o tipo e o nome', () => {
  const start = vi.fn(); draw(<Temas start={start} />); fireEvent.click(screen.getByRole('button', { name: /Vamos falar do jogo/ })); expect(start).toHaveBeenCalledExactlyOnceWith('sala', 'Vamos falar do jogo');
});
it('quem entrou na conversa aparece uma vez e sem contar quem publicou', async () => {
  const posts = (await rpc('getPosts', { author: (await rpc('getPeople')).find((k) => k.handle === 'ines')!.id } as never) as { items: { id: string }[] }).items; let found = 0;
  for (const p of posts) { const post = await rpc('getPost', { id: p.id }), talk = await rpc('getComments', { post: p.id, sort: 'melhores' }), names = new Set(talk.filter((k) => !k.hidden && k.author.id !== post.author.id).map((k) => k.author.name)); if (names.size < 2) continue; found++; draw(<NaConversa post={post} />); await screen.findByText('Quem entrou na conversa'); expect(screen.getAllByRole('link').map((k) => k.getAttribute('aria-label')).sort()).toEqual([...names].sort()); break; }
  expect(found).toBe(1);
});
it('a leitura em voz alta parte frases compridas e deixa de fora os comandos', () => {
  const root = document.createElement('main'); root.innerHTML = `<nav><p>Menu</p></nav><h2>Título <a href="#a">#</a></h2><ul><li><p>Dentro</p></li><li>Solto</li></ul><p>${'Uma frase com algum tamanho. '.repeat(20)}</p><section data-calado><p>Atalho</p></section>`;
  const list = pieces(root); expect(list.slice(0, 3)).toEqual(['Título', 'Dentro', 'Solto']); expect(list.every((k) => k.length <= 221)).toBe(true); expect(list.join(' ')).not.toMatch(/Menu|Atalho/); expect(list.slice(3).join(' ')).toBe('Uma frase com algum tamanho. '.repeat(20).trim());
});
it('onde há dados da própria pessoa não se oferece a leitura em voz alta', () => {
  vi.stubGlobal('speechSynthesis', { cancel() {}, getVoices: () => [], speak() {} }); const text = { current: null };
  draw(<Leitura text={text} size="normal" onSize={() => {}} voice />); expect(screen.getByRole('button', { name: 'Ouvir' })).toBeTruthy(); cleanup();
  draw(<Leitura text={text} size="normal" onSize={() => {}} voice={false} />); expect(screen.queryByRole('button', { name: 'Ouvir' })).toBeNull(); expect(screen.getByRole('button', { name: 'Imprimir' })).toBeTruthy();
});
