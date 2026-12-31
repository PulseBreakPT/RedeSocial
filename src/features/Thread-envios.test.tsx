import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Chat, Me, Message } from '../../core/types';
import { q, queryClient } from '../api/queries';

const { rpc, send } = vi.hoisted(() => ({ rpc: vi.fn(), send: vi.fn() }));
vi.mock('../api/backend', async (real) => ({ ...await real<typeof import('../api/backend')>(), rpc }));
vi.mock('../lib/media', async (real) => ({ ...await real<typeof import('../lib/media')>(), send }));
vi.mock('./Bubble', () => ({ Bubble: ({ m }: { m: Message }) => <div data-id={m.id}>{m.text}</div>, SecretBodyView: () => null }));
const me = { id: 'eu-envios', name: 'Pessoa fictícia', settings: {} } as Me, slow = { timeout: 10000 };
const base = { id: 'chat-envios', name: 'Conversa teste', kind: 'conversa', isGroup: true, people: [], lists: [], tone: 0, unread: 0, muted: false, vanish: 0, secret: false, canWrite: true, pins: [], nicks: {}, members: 2, can: {} } as unknown as Chat;
const msg = (id: string, x: Partial<Message> = {}) => ({ id, from: { id: 'outro', name: 'Outra pessoa' }, at: Date.now(), kind: 'texto', text: id, mine: false, deleted: false, media: [], readBy: [], ...x }) as unknown as Message;
let chat = base, items: Message[] = [];
const chamadas = (op: string) => rpc.mock.calls.filter(([k]) => k === op);
async function abre() {
  rpc.mockImplementation((op: string) => Promise.resolve(op === 'getChat' ? chat : op === 'getMessages' ? { items } : op === 'sendMessage' ? msg('enviada', { mine: true }) : [])); queryClient.setQueryData(q('getMe').queryKey, me);
  const { Thread } = await import('./Thread'); render(<QueryClientProvider client={queryClient}><MemoryRouter><Thread id={chat.id} header={() => null} /></MemoryRouter></QueryClientProvider>); return screen.findByRole('textbox', { name: 'Escreve uma mensagem' }, slow);
}
const larga = (...nomes: string[]) => fireEvent.drop(document.querySelector('.b-caixa')!, { dataTransfer: { files: nomes.map((n) => new File(['olá'], n, { type: 'text/plain' })), types: ['Files'] } });
beforeEach(() => { chat = base; items = [msg('primeira')]; vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} }); vi.stubGlobal('CSS', { escape: (s: string) => s }); HTMLElement.prototype.scrollBy = vi.fn(); });
afterEach(() => { cleanup(); queryClient.clear(); vi.clearAllMocks(); vi.unstubAllGlobals(); });

it('um ficheiro que falha fica à vista, e tentar outra vez não repete os que já subiram', async () => {
  await abre(); send.mockResolvedValueOnce({ id: 'um', kind: 'ficheiro', name: 'um.txt', size: 3 }).mockRejectedValueOnce(new Error('A ligação foi abaixo.')).mockResolvedValueOnce({ id: 'dois', kind: 'ficheiro', name: 'dois.txt', size: 3 });
  larga('um.txt', 'dois.txt'); expect((await screen.findByRole('alert', {}, slow)).textContent).toBe('A ligação foi abaixo.'); expect(chamadas('sendMessage')).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' })); await waitFor(() => expect(chamadas('sendMessage')).toHaveLength(1), slow);
  expect(send.mock.calls.map(([f]) => (f as File).name)).toEqual(['um.txt', 'dois.txt', 'dois.txt']); expect(chamadas('sendMessage')[0]![1].media.map((m: { id: string }) => m.id)).toEqual(['um', 'dois']);
}, 45000);
it('apagar um envio que falhou não manda nada', async () => {
  await abre(); send.mockRejectedValue(new Error('Sem rede.')); larga('um.txt'); await screen.findByRole('alert', {}, slow); fireEvent.click(screen.getByRole('button', { name: 'Apagar' }));
  expect(screen.queryByRole('alert')).toBeNull(); expect(chamadas('sendMessage')).toHaveLength(0);
}, 45000);
it('só marca como lido o que está à vista: lá em cima não, ao chegar ao fim sim', async () => {
  const h = vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(3000), v = vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(500);
  try {
    await abre(); const log = screen.getByRole('log'); await screen.findByText('primeira', {}, slow); log.scrollTop = 0; fireEvent.scroll(log);
    items = [msg('primeira'), msg('nova')]; chat = { ...base, unread: 1 }; await act(async () => { await queryClient.refetchQueries(); }); await screen.findByText('nova', {}, slow);
    expect(chamadas('markRead')).toHaveLength(0); expect(screen.getByRole('button', { name: /Ir para o fim/ })).toBeTruthy();
    log.scrollTop = 2500; fireEvent.scroll(log); expect(chamadas('markRead').length).toBeGreaterThan(0);
  } finally { h.mockRestore(); v.mockRestore(); }
}, 45000);
it('a seta para cima emenda a minha última mensagem, mas só com o campo vazio e ainda a tempo', async () => {
  items = [msg('Já passou', { mine: true, at: Date.now() - 20 * 6e4 })]; const campo = await abre(); await screen.findByText('Já passou', {}, slow); fireEvent.keyDown(campo, { key: 'ArrowUp' }); expect(screen.queryByRole('textbox', { name: 'Editar mensagem' })).toBeNull();
  items = [...items, msg('Vou as oito', { mine: true })]; await act(async () => { await queryClient.refetchQueries(); }); await screen.findByText('Vou as oito', {}, slow);
  fireEvent.change(campo, { target: { value: 'rascunho' } }); fireEvent.keyDown(campo, { key: 'ArrowUp' }); expect(screen.queryByRole('textbox', { name: 'Editar mensagem' })).toBeNull();
  fireEvent.change(campo, { target: { value: '' } }); fireEvent.keyDown(campo, { key: 'ArrowUp' }); expect(await screen.findByRole('textbox', { name: 'Editar mensagem' }, slow)).toBeTruthy();
  const emenda = screen.getByRole('textbox', { name: 'Editar mensagem' }) as HTMLTextAreaElement; expect(emenda.value).toBe('Vou as oito'); fireEvent.keyDown(emenda, { key: 'Escape' }); expect(screen.queryByRole('textbox', { name: 'Editar mensagem' })).toBeNull();
}, 45000);
it('Ctrl+F abre a procura na conversa, e numa conversa secreta fica o do navegador', async () => {
  await abre(); expect(fireEvent.keyDown(window, { key: 'f', ctrlKey: true })).toBe(false); expect(await screen.findByRole('search', {}, slow)).toBeTruthy(); cleanup(); queryClient.clear();
  chat = { ...base, id: 'chat-secreto', kind: 'privada', isGroup: false, secret: true, people: [{ id: 'outro', name: 'Outra pessoa' }] } as unknown as Chat; rpc.mockImplementation((op: string) => Promise.resolve(op === 'getChat' ? chat : op === 'getMessages' ? { items } : [])); queryClient.setQueryData(q('getMe').queryKey, me);
  const { Thread } = await import('./Thread'); render(<QueryClientProvider client={queryClient}><MemoryRouter><Thread id={chat.id} header={() => null} /></MemoryRouter></QueryClientProvider>); await screen.findByRole('log', {}, slow);
  expect(fireEvent.keyDown(window, { key: 'f', ctrlKey: true })).toBe(true); expect(screen.queryByRole('search')).toBeNull(); expect(chamadas('searchMessages')).toHaveLength(0);
}, 45000);
