import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Birthday, Notice } from '../../../core/types';
import { auth, connect, rpc } from '../../api/backend';
import { authQuery, queryClient } from '../../api/queries';
import { messageDrafts } from '../../lib/sessionDrafts';
import { draftKey } from '../chat-lib';
import { Ano, Procuraram, Ritmo } from './conta';
import { Chegados, Reencontro } from './gente';
import Semana from './Semana';

beforeEach(async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  localStorage.clear(); sessionStorage.clear(); queryClient.clear(); await connect(); await auth('register', { name: 'Pessoa Teste', handle: 'pessoa.t', birth: '1990-05-01' }); await queryClient.fetchQuery(authQuery);
});
afterEach(() => { cleanup(); queryClient.clear(); vi.unstubAllGlobals(); });
const draw = (node: ReactNode) => { const router = createMemoryRouter([{ path: '/', element: node }, { path: '*', element: <p>Outra página</p> }]); render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>); return router; };

it('a frase para recomeçar fica por enviar e não apaga o que já estava escrito', async () => {
  const people = (await rpc('getPeople')).filter((p) => p.friendship === 'amigo').map((p) => ({ ...p, talked: 0 })), first = people[0]!, { id } = await rpc('openChat', { who: first.id }), key = draftKey((await rpc('getMe')).id, { id, secret: false }), before = (await rpc('getMessages', { chat: id } as never) as { items: unknown[] }).items.length;
  const router = draw(<Reencontro people={people} />); fireEvent.click(await screen.findByRole('button', { name: new RegExp(`^Escrever a ${first.name}`) }));
  await waitFor(() => expect(router.state.location.pathname).toBe(`/mensagens/${id}`)); const text = messageDrafts.get()[key]!; expect(text).toContain(first.name.split(' ')[0]);
  expect((await rpc('getMessages', { chat: id } as never) as { items: unknown[] }).items.length).toBe(before);
  messageDrafts.set((d) => ({ ...d, [key]: 'O que eu já tinha escrito' })); cleanup(); const again = draw(<Reencontro people={people} />); fireEvent.click(await screen.findByRole('button', { name: new RegExp(`^Escrever a ${first.name}`) }));
  await waitFor(() => expect(again.state.location.pathname).toBe(`/mensagens/${id}`)); expect(messageDrafts.get()[key]).toBe('O que eu já tinha escrito');
});
it('quem já falou esta semana não aparece em «Há quanto tempo!»', async () => {
  draw(<Reencontro people={(await rpc('getPeople')).map((p) => ({ ...p, talked: Date.now() }))} />); expect(screen.queryByText('Há quanto tempo!')).toBeNull();
});
it('a semana tem sete dias e mostra o que está marcado no dia escolhido', async () => {
  draw(<Semana />); const group = await screen.findByRole('group', { name: 'Escolher o dia' }), days = group.querySelectorAll('button'); expect(days).toHaveLength(7);
  const empty = [...days].find((d) => d.getAttribute('aria-label')!.includes('sem nada marcado')); if (empty) { fireEvent.click(empty); expect(screen.getByText(/^Nada marcado/)).toBeTruthy(); }
});
it('o ano só deixa escolher meses com aniversários, e o segundo toque volta a mostrar todos', () => {
  const pick = vi.fn(), data = [{ person: { id: 'a', name: 'Ana Teste', tone: 0 }, date: '03-10', days: 4, wished: false }] as unknown as Birthday[]; draw(<Ano data={data} on="03" pick={pick} />);
  expect((screen.getByRole('button', { name: 'abril, 0 aniversários' }) as HTMLButtonElement).disabled).toBe(true); fireEvent.click(screen.getByRole('button', { name: 'março, 1 aniversário' })); expect(pick).toHaveBeenCalledWith('');
});
it('o ritmo e o resumo só aparecem quando há com que os fazer', () => {
  draw(<><Ritmo times={[1, 2]} /><Procuraram list={[] as Notice[]} group={() => 'amigos'} names={{}} pick={() => {}} /></>); expect(screen.queryByRole('heading')).toBeNull(); cleanup();
  const at = new Date(2026, 4, 1, 21).getTime(); draw(<Ritmo times={[at, at, at, at, at - 36e5 * 5]} />); expect(screen.getByText('É à noite que andas mais por aqui, à volta das 21 horas.')).toBeTruthy();
});
it('não se dá as boas-vindas a quem cuida da comunidade', async () => {
  const all = await rpc('getMembers', { id: 'codigo' }), staff = all.filter((m) => m.role !== 'membro'); expect(staff.length).toBeGreaterThan(0);
  draw(<Chegados id="codigo" />); await waitFor(() => expect(queryClient.isFetching()).toBe(0)); for (const m of staff) expect(screen.queryByText(m.person.name)).toBeNull();
});
