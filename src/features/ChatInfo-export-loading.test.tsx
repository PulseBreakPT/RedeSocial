import type { Item } from '../ui/Menu';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { Chat } from '../../core/types';
import { clearDraftSession } from '../lib/sessionDrafts';
import { toast } from '../ui/toast';
import { useChatMenu } from './ChatInfo';

vi.mock('../ui/toast', () => ({ toast: vi.fn() }));
const chat: Chat = { id: 'conversa-ficticia', name: 'Conversa teste', kind: 'conversa', isGroup: true, people: [], lists: [], tone: 0, unread: 0, mentioned: false, muted: false, pinned: false, archived: false, locked: false, request: false, vanish: 0, secret: false, admin: false, canWrite: false, pins: [], nicks: {}, members: 2, closed: false, own: false, can: {}, ask: false, canAll: false };
function later() { let release!: () => void, reject!: (e: Error) => void; const promise = new Promise<void>((yes, no) => { release = yes; reject = no; }); return { promise, release, reject }; }
function clickExport() {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>;
  const { result } = renderHook(() => useChatMenu(chat), { wrapper });
  const menu = result.current().find(x => x && x.label === 'Outras opções');
  if (!menu) throw new Error('Menu em falta');
  const item = (menu.more as Item[]).find(x => x && x.label === 'Guardar num ficheiro');
  if (!item || !item.run) throw new Error('Exportação em falta');
  act(item.run);
}
afterEach(() => { cleanup(); vi.doUnmock('./msg-extras'); vi.clearAllMocks(); clearDraftSession(false); });

it.each([true, false])('valida a sessão após carregar o módulo; troca=%s', async swap => {
  const pending = later(), start = vi.fn(), exportChat = vi.fn();
  vi.doMock('./msg-extras', async () => { start(); await pending.promise; return { exportChat }; });
  clickExport();
  try { await vi.waitFor(() => expect(start).toHaveBeenCalledOnce()); if (swap) clearDraftSession(false); }
  finally { pending.release(); await vi.dynamicImportSettled(); }
  if (swap) expect(exportChat).not.toHaveBeenCalled();
  else expect(exportChat).toHaveBeenCalledExactlyOnceWith(chat);
  expect(toast).not.toHaveBeenCalled();
});
it.each([true, false])('só apresenta falha de carregamento na sessão original; troca=%s', async swap => {
  const pending = later(), start = vi.fn();
  vi.doMock('./msg-extras', async () => { start(); await pending.promise; return {}; });
  clickExport();
  try { await vi.waitFor(() => expect(start).toHaveBeenCalledOnce()); if (swap) clearDraftSession(false); }
  finally { pending.reject(new Error('Falha fictícia de carregamento')); await vi.dynamicImportSettled(); }
  if (swap) expect(toast).not.toHaveBeenCalled();
  else expect(toast).toHaveBeenCalledWith('Estás sem rede. Tenta outra vez daqui a pouco.');
});
