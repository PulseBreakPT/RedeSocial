// Os gestos novos: responder a um aceno na mesma moeda, responder à pergunta de um amigo e recusar uma só emenda.
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { Notice, Person } from '../../core/types';
import { q, queryClient } from '../api/queries';
import { ModalHost } from '../ui/modal';
import { Daily } from './Daily';
import Amigos from './Perguntas';
import { Item } from './notice-rows';
import { openRever } from './Rever';

const { rpc, open } = vi.hoisted(() => ({ rpc: vi.fn(), open: vi.fn() })); vi.mock('../layout/composer-state', async (real) => ({ ...await real<object>(), openComposer: open }));
vi.mock('../api/backend', async (real) => ({ ...await real<typeof import('../api/backend')>(), rpc }));
const rui = { id: 'rui', name: 'Rui Barroso', handle: 'rui', tone: 1, friendship: 'amigo' } as unknown as Person;
const show = (ui: React.ReactNode) => render(<QueryClientProvider client={queryClient}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);
beforeAll(() => { window.matchMedia ??= ((media: string) => ({ media, matches: false, addEventListener: () => {}, removeEventListener: () => {} })) as never; HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; }; HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; }; });
beforeEach(() => { rpc.mockImplementation(async (name: string) => name === 'getMe' ? { ...rui, id: 'eu', settings: { avisos: {} } } : name === 'getDaily' ? { day: 'x', text: 'E hoje?', count: 0, people: [], said: [], mine: false, pass: false, past: [], asks: [{ id: 'q1', text: 'Que música ouves?', by: rui }] } : name === 'getAsks' ? { team: false, list: [], line: [], waiting: [], sent: [] } : {}); });
beforeEach(async () => { queryClient.setQueryData(q('getMe').queryKey, await rpc('getMe')); });
afterEach(() => { cleanup(); vi.clearAllMocks(); queryClient.clear(); });
const wave = (text: string) => ({ id: 'n', kind: 'aceno', who: [rui], more: 0, at: 1, read: true, href: '/perfil/rui', text }) as unknown as Notice;

it.each([['Um abraço para ti.', 'Outro abraço', 'abraco'], ['Já tenho saudades tuas.', 'Eu também', 'saudades']])('a «%s» responde-se com «%s»', async (text, label, how) => {
  show(<Item n={wave(text)} />); fireEvent.click(await screen.findByRole('button', { name: label }));
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('wave', { who: 'rui', how })); expect(await screen.findByRole('button', { name: 'Café?' })).toBeTruthy(); expect(screen.getByRole('button', { name: 'Mensagem' })).toBeTruthy();
});
it('um aceno que já é a resposta não pede outro', async () => { show(<Item n={wave('Também te manda um abraço.')} />); expect(await screen.findByRole('button', { name: 'Café?' })).toBeTruthy(); expect(screen.queryByRole('button', { name: 'Outro abraço' })).toBeNull(); });
it('o cartão da pergunta do dia traz a do amigo, e responde-se a essa', async () => { show(<Daily />); expect(await screen.findByText('Que música ouves?')).toBeTruthy(); fireEvent.click(screen.getAllByRole('button', { name: 'Responder' })[1]!); expect(open).toHaveBeenCalledWith('texto', { asked: { id: 'q1', text: 'Que música ouves?' } }); });
it('sem perguntas de amigos, convida a fazer a primeira', async () => { show(<><Amigos /><ModalHost /></>); expect(await screen.findByText(/começares tu/)).toBeTruthy(); fireEvent.click(screen.getByRole('button', { name: 'Perguntar' })); fireEvent.change(await screen.findByLabelText(/A tua pergunta/), { target: { value: 'Quem vem jantar?' } }); fireEvent.click(screen.getAllByRole('button', { name: 'Perguntar' }).at(-1)!); await waitFor(() => expect(rpc).toHaveBeenCalledWith('askPeople', { text: 'Quem vem jantar?', to: 'amigos' })); });
it('rever: recusa-se uma emenda e as outras ficam', async () => { const use = vi.fn(); show(<ModalHost />); openRever('Nao sei ja', use); fireEvent.click(await screen.findByRole('button', { name: 'Deixar «Nao» como estava' })); fireEvent.click(screen.getByRole('button', { name: 'Usar este texto' })); expect(use).toHaveBeenCalledWith('Nao sei já'); });
