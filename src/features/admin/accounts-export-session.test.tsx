// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Me, Person } from '../../../core/types';
import { DEFAULTS } from '../../../core/ctx';
import { rpc, type Out } from '../../api/backend';
import { clearDraftSession } from '../../lib/sessionDrafts';
import { download } from '../../lib/util';
import { ask } from '../../ui/ask';
import { toast } from '../../ui/toast';
import { Accounts } from './accounts';

vi.mock('../../api/backend', async original => ({ ...await original<typeof import('../../api/backend')>(), rpc: vi.fn() }));
vi.mock('../../lib/util', async original => ({ ...await original<typeof import('../../lib/util')>(), download: vi.fn() }));
vi.mock('../../ui/ask', async original => ({ ...await original<typeof import('../../ui/ask')>(), ask: vi.fn() }));
vi.mock('../../ui/toast', () => ({ toast: vi.fn() }));
const person: Person = { id: 'conta-ficticia', handle: 'conta-ficticia', name: 'Pessoa fictícia', tone: 0, online: false, verified: false, bio: '', friendship: 'eu', following: false, followsMe: false, close: false };
const me: Me = { ...person, id: 'admin-ficticio', role: 'admin', settings: DEFAULTS, birth: '1990-01-01', age: 36, minor: false, limit: 0, usedToday: 0, links: [], hooks: [], tags: [], ordered: false };
const sheet: Out<'getAccount'> = { person, role: 'pessoa', status: 'ativa', until: undefined, at: 1, seen: 1, minor: false, mine: false, can: true, memorial: false, canLiftSuspension: false, numbers: { publicacoes: 0, comentarios: 0, amigos: 0, comunidades: 0 }, files: { n: 0, size: 0 }, signs: { score: 0, why: [] }, cases: [], made: { n: 0, right: 0, wrong: 0 }, notes: [], log: [], access: undefined };
const purpose = 'Auditoria exclusivamente fictícia.';
const summary: Out<'exportAccountSummary'> = { at: 1, by: 'admin-ficticio', reason: purpose, account: { id: person.id, handle: person.handle, role: 'pessoa', status: 'ativa', created: 1 }, cases: [], investigations: [] };
const exports = () => vi.mocked(rpc).mock.calls.filter(([op]) => op === 'exportAccountSummary');
function later() { let resolve!: (v: unknown) => void, reject!: (e: Error) => void; const promise = new Promise((ok, no) => { resolve = ok; reject = no; }); return { promise, resolve, reject }; }
async function open(result: Promise<unknown> = Promise.resolve(summary)) {
  vi.mocked(rpc).mockImplementation((...args) => {
    const op = args[0];
    if (op === 'getMe') return Promise.resolve(me) as never;
    if (op === 'getAccounts') return Promise.resolve({ total: 0, counts: {}, items: [] }) as never;
    if (op === 'getAccount') return Promise.resolve(sheet) as never;
    if (op === 'exportAccountSummary') return result as never;
    throw new Error('RPC inesperada no teste fictício');
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  // O painel recebe a conta atual antes de montar a ficha.
  const { q } = await import('../../api/queries');
  client.setQueryData(q('getMe').queryKey, me);
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/administracao?conta=conta-ficticia']}><Accounts /></MemoryRouter></QueryClientProvider>);
  return screen.findByRole('button', { name: 'Exportar resumo autorizado' }, { timeout: 10000 });
}
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.resetAllMocks(); vi.unstubAllGlobals(); clearDraftSession(false); });

it('descarta finalidade confirmada depois de mudar de sessão antes de exportar', async () => {
  const pending = later(); vi.mocked(ask).mockReturnValueOnce(pending.promise as never);
  fireEvent.click(await open()); expect(ask).toHaveBeenCalledOnce();
  clearDraftSession(false); await act(async () => pending.resolve(purpose));
  expect(exports()).toHaveLength(0); expect(download).not.toHaveBeenCalled();
});
it('não descarrega o resumo que termina depois de mudar de sessão', async () => {
  const pending = later(); vi.mocked(ask).mockResolvedValueOnce(purpose);
  fireEvent.click(await open(pending.promise)); await waitFor(() => expect(exports()).toHaveLength(1));
  clearDraftSession(false); await act(async () => pending.resolve(summary));
  expect(download).not.toHaveBeenCalled(); expect(toast).not.toHaveBeenCalled();
});
it('não apresenta erro tardio de outra sessão', async () => {
  const pending = later(); vi.mocked(ask).mockResolvedValueOnce(purpose);
  fireEvent.click(await open(pending.promise)); await waitFor(() => expect(exports()).toHaveLength(1));
  clearDraftSession(false); await act(async () => pending.reject(new Error('Erro fictício de sessão anterior.')));
  expect(download).not.toHaveBeenCalled(); expect(toast).not.toHaveBeenCalled();
});
it('mantém a finalidade, operação e formato na sessão original', async () => {
  vi.mocked(ask).mockResolvedValueOnce(purpose);
  fireEvent.click(await open());
  await waitFor(() => expect(download).toHaveBeenCalledExactlyOnceWith('lusorae-conta-conta-ficticia.json', expect.any(Blob)));
  expect(exports().map(x => x[1])).toEqual([{ who: person.id, why: purpose }]);
});
it('mantém feedback de falha legítima', async () => {
  const pending = later(); vi.mocked(ask).mockResolvedValueOnce(purpose);
  fireEvent.click(await open(pending.promise)); await waitFor(() => expect(exports()).toHaveLength(1));
  await act(async () => pending.reject(new Error('Rede fictícia indisponível.')));
  await waitFor(() => expect(toast).toHaveBeenCalledWith('Rede fictícia indisponível.'));
  expect(download).not.toHaveBeenCalled();
});
