import { afterEach, expect, it, vi } from 'vitest';
import type { Chat, Message, Person } from '../../core/types';
import { rpc } from '../api/backend';
import { clearDraftSession } from '../lib/sessionDrafts';
import { download } from '../lib/util';
import { ask } from '../ui/ask';
import { toast } from '../ui/toast';
import { exportChat } from './msg-extras';

vi.mock('../api/backend', async original => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn() }));
vi.mock('../lib/util', async original => ({ ...await original<typeof import('../lib/util')>(), download: vi.fn() }));
vi.mock('../ui/ask', () => ({ ask: vi.fn() }));
vi.mock('../ui/toast', () => ({ toast: vi.fn() }));
const chat: Chat = { id: 'conversa-ficticia', name: 'Conversa teste', kind: 'conversa', isGroup: true, people: [], lists: [], tone: 0, unread: 0, mentioned: false, muted: false, pinned: false, archived: false, locked: false, request: false, vanish: 0, secret: false, admin: false, canWrite: false, pins: [], nicks: {}, members: 2, closed: false, own: false, can: {}, ask: false, canAll: false };
const from: Person = { id: 'ficticio', name: 'Pessoa fictícia', handle: 'ficticio', tone: 0, online: false, verified: false, bio: '', friendship: 'eu', following: false, followsMe: false, close: false };
const message = (id: string, change: Partial<Message> = {}): Message => ({ id, from, mine: true, at: 1, kind: 'texto', text: id, media: [], status: 'entregue', readBy: [], edited: false, deleted: false, forwarded: false, starred: false, pinned: false, reactions: [], ...change });
function later() { let resolve!: (value: unknown) => void, reject!: (e: Error) => void; const promise = new Promise((ok, no) => { resolve = ok; reject = no; }); return { promise, resolve, reject }; }
afterEach(() => { clearDraftSession(false); vi.resetAllMocks(); });

it('descarta uma confirmação tardia depois de mudar de sessão antes de pedir mensagens', async () => {
  const consent = later(); vi.mocked(ask).mockReturnValueOnce(consent.promise as never);
  vi.mocked(rpc).mockResolvedValueOnce({ items: [message('antiga')] } as never);
  const work = exportChat(chat); clearDraftSession(false); consent.resolve('Guardar'); await work;
  expect(rpc).not.toHaveBeenCalled(); expect(download).not.toHaveBeenCalled(); expect(toast).not.toHaveBeenCalled();
});
it('para a paginação e não descarrega uma resposta de sessão anterior', async () => {
  const first = later(); vi.mocked(ask).mockResolvedValue('Guardar'); vi.mocked(rpc).mockReturnValueOnce(first.promise as never).mockResolvedValueOnce({ items: [message('outra-pagina')] } as never);
  const work = exportChat(chat); await Promise.resolve(); expect(rpc).toHaveBeenCalledTimes(1);
  clearDraftSession(false); first.resolve({ items: [message('antiga')], next: 'pagina-antiga' }); await work;
  expect(rpc).toHaveBeenCalledTimes(1); expect(download).not.toHaveBeenCalled(); expect(toast).not.toHaveBeenCalled();
});
it('não mostra erro tardio de outra sessão', async () => {
  const first = later(); vi.mocked(ask).mockResolvedValue('Guardar'); vi.mocked(rpc).mockReturnValueOnce(first.promise as never);
  const work = exportChat(chat); await Promise.resolve(); clearDraftSession(false); first.reject(new Error('Erro fictício')); await work;
  expect(download).not.toHaveBeenCalled(); expect(toast).not.toHaveBeenCalled();
});
it('exporta normalmente quando a sessão não muda, incluindo paginação e filtros existentes', async () => {
  vi.mocked(ask).mockResolvedValue('Guardar'); vi.mocked(rpc).mockResolvedValueOnce({ items: [message('recente'), message('ver-uma-vez', { once: 'fechada' })], next: 'anterior' } as never).mockResolvedValueOnce({ items: [message('antiga'), message('apagada', { deleted: true })] } as never);
  await exportChat(chat);
  expect(rpc).toHaveBeenNthCalledWith(1, 'getMessages', { chat: chat.id, take: 500 });
  expect(rpc).toHaveBeenNthCalledWith(2, 'getMessages', { chat: chat.id, take: 500, before: 'anterior' });
  expect(download).toHaveBeenCalledExactlyOnceWith('Conversa-teste.txt', expect.any(Blob));
  expect(toast).toHaveBeenCalledWith('Conversa guardada, com 2 mensagens.');
});

it('descarta todo o conteúdo já recolhido se a sessão mudar na última página', async () => {
  const second = later(); vi.mocked(ask).mockResolvedValue('Guardar'); vi.mocked(rpc).mockResolvedValueOnce({ items: [message('primeira')], next: 'segunda' } as never).mockReturnValueOnce(second.promise as never);
  const work = exportChat(chat); await vi.waitFor(() => expect(rpc).toHaveBeenCalledTimes(2));
  clearDraftSession(false); second.resolve({ items: [message('segunda')] }); await work;
  expect(download).not.toHaveBeenCalled(); expect(toast).not.toHaveBeenCalled();
});
it('apresenta a falha real se continuar na mesma sessão e não descarrega', async () => {
  vi.mocked(ask).mockResolvedValue('Guardar'); vi.mocked(rpc).mockRejectedValueOnce(new Error('Rede fictícia indisponível.'));
  await exportChat(chat); expect(download).not.toHaveBeenCalled(); expect(toast).toHaveBeenCalledWith('Rede fictícia indisponível.');
});
