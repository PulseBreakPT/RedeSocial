import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Chat, Me } from '../../core/types';
import { q, queryClient } from '../api/queries';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../api/backend', async (real) => ({ ...await real<typeof import('../api/backend')>(), rpc }));
vi.mock('./ChatInfo', () => ({ useChatMenu: () => [] }));
const { AskCard, Asks, ChatRow, Invites, Pinned } = await import('./ChatRow');

const person = (name: string) => ({ id: name, name, handle: name.toLowerCase(), tone: 1, online: false, mutual: 2 });
const chat = (x: object = {}) => ({ id: 'c1', name: 'Conversa fictícia', kind: 'privada', isGroup: false, people: [person('Marta')], lists: [], tone: 0, unread: 0, members: 2, nicks: {}, pins: [], can: {}, last: { id: 'm', at: Date.now(), mine: false, from: person('Marta'), kind: 'texto', text: 'Até logo', media: [], status: 'entregue' }, ...x }) as unknown as Chat;
const draw = (x: ReactNode) => render(<QueryClientProvider client={queryClient}><MemoryRouter>{x}</MemoryRouter></QueryClientProvider>), sent = (op: string) => rpc.mock.calls.filter(([k]) => k === op).map(([, i]) => i);
beforeEach(() => { vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); queryClient.setQueryData(q('getMe').queryKey, { id: 'eu', name: 'Pessoa fictícia', settings: {} } as Me); rpc.mockImplementation((op) => Promise.resolve(op === 'chatInvites' ? [{ id: 'g1', name: 'Caminhada', owner: person('Rui') }] : [])); });
afterEach(() => { cleanup(); queryClient.clear(); vi.clearAllMocks(); vi.unstubAllGlobals(); });

it('a linha leva à conversa, diz o que falta ler e arquiva sem abrir o menu', async () => {
  draw(<ul><ChatRow chat={chat({ unread: 3 })} on={false} /></ul>);
  expect(screen.getByRole('link', { name: /Conversa fictícia/ }).getAttribute('href')).toBe('/mensagens/c1'); expect(screen.getByLabelText('3 por ler').textContent).toBe('3');
  fireEvent.click(screen.getByRole('button', { name: 'Marcar como lida' })); fireEvent.click(screen.getByRole('button', { name: 'Arquivar' }));
  await waitFor(() => { expect(sent('manyChats')).toEqual([{ ids: ['c1'], do: 'ler' }]); expect(sent('setChat')).toEqual([{ id: 'c1', archived: true }]); });
});
it('já lida, a ação passa a marcar por ler', async () => {
  draw(<ul><ChatRow chat={chat()} on={false} /></ul>); fireEvent.click(screen.getByRole('button', { name: 'Marcar como não lida' })); await waitFor(() => expect(sent('setChat')).toEqual([{ id: 'c1', unread: true }]));
});
it('a escolher várias, o toque na linha escolhe em vez de abrir, e não há mais ações', () => {
  const flip = vi.fn(); draw(<ul><ChatRow chat={chat()} on={false} pick={{ on: false, flip }} /></ul>); fireEvent.click(screen.getByRole('link', { name: /Conversa fictícia/ })); expect(flip).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('checkbox', { name: 'Escolher Conversa fictícia' })).toBeTruthy(); expect(screen.queryByRole('button', { name: 'Arquivar' })).toBeNull();
});
it('as fixadas mostram o primeiro nome das pessoas e o nome inteiro dos grupos', () => {
  draw(<Pinned list={[chat({ name: 'Marta Lopes' }), chat({ id: 'c2', name: 'Jantar de quinta', isGroup: true, kind: 'conversa' })]} at="c2" />);
  expect(screen.getByText('Marta')).toBeTruthy(); expect(screen.getByRole('link', { name: /Jantar de quinta/ }).getAttribute('aria-current')).toBe('page');
});
it('um pedido diz o que há em comum e responde-se sem o abrir', async () => {
  draw(<ul><AskCard chat={chat({ request: true })} on={false} /></ul>); expect(screen.getByText('2 amigos em comum')).toBeTruthy(); fireEvent.click(screen.getByRole('button', { name: 'Recusar' })); await waitFor(() => expect(sent('answerRequest')).toEqual([{ id: 'c1', on: false }]));
});
it('a faixa dos pedidos conta-os e leva à vista deles; um convite aceita-se logo ali', async () => {
  const open = vi.fn(); draw(<><Asks list={[chat({ name: 'Ana Reis' }), chat({ id: 'c2', name: 'Bruno Sá' }), chat({ id: 'c3', name: 'Carla Dias' })]} open={open} /><Invites /></>);
  fireEvent.click(screen.getByRole('button', { name: /Ana, Bruno e mais 1 querem falar contigo/ })); expect(open).toHaveBeenCalledTimes(1);
  fireEvent.click(await screen.findByRole('button', { name: 'Entrar' })); await waitFor(() => expect(sent('answerGroupChat')).toEqual([{ id: 'g1', on: true }]));
});
