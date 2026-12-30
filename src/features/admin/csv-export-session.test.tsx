// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Person } from '../../../core/types';
import { rpc, type Out } from '../../api/backend';
import { clearDraftSession } from '../../lib/sessionDrafts';
import { download } from '../../lib/util';
import { toast } from '../../ui/toast';
import { Log } from './log';
import { Operations } from './operations';

vi.mock('../../api/backend', async original => ({ ...await original<typeof import('../../api/backend')>(), rpc: vi.fn() }));
vi.mock('../../lib/util', async original => ({ ...await original<typeof import('../../lib/util')>(), download: vi.fn() }));
vi.mock('../../ui/toast', () => ({ toast: vi.fn() }));
const person: Person = { id: 'equipa-ficticia', handle: 'equipa-ficticia', name: 'Pessoa fictícia', tone: 0, online: false, verified: false, bio: '', friendship: 'eu', following: false, followsMe: false, close: false };
const log: Out<'getLog'> = { total: 1, items: [{ id: 'registo-ficticio', at: 1, what: '=Ação fictícia', who: person, on: undefined }], by: [{ id: person.id, name: person.name }] };
const ops: Out<'getOpsRecords'> = { total: 0, open: 0, overdue: 0, items: [], staff: [], legalKinds: [], me: person.id, canEdit: true, pilot: undefined };
const rows: Out<'exportOpsRecords'> = [{ id: '=tarefa-ficticia', kind: 'tarefas', state: 'novo', priority: 'normal', at: 1, updated: 1, due: undefined }];
const paths = [
  { name: 'Registo', button: 'Guardar em folha', file: 'lusorae-registo.csv', data: log, marker: "\"'=Ação fictícia\"", args: ['getLog', { q: '', take: 5000 }] },
  { name: 'Operações', button: 'Exportar metadados', file: 'lusorae-tarefas.csv', data: rows, marker: "\"'=tarefa-ficticia\"", args: ['exportOpsRecords', { kind: 'tarefas' }] },
] as const;
function later() { let resolve!: (v: unknown) => void, reject!: (e: Error) => void; const promise = new Promise((ok, no) => { resolve = ok; reject = no; }); return { promise, resolve, reject }; }
function read(blob: Blob) { return new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsText(blob); }); }
const exports = () => vi.mocked(rpc).mock.calls.filter(([op, input]) => op === 'exportOpsRecords' || (op === 'getLog' && (input as { take?: number }).take === 5000));
async function open(path: typeof paths[number], result: Promise<unknown>) {
  vi.mocked(rpc).mockImplementation((...args) => {
    const [op, input] = args;
    if (op === 'getLog') return (input as { take?: number }).take === 5000 ? result as never : Promise.resolve(log) as never;
    if (op === 'getOpsRecords') return Promise.resolve(ops) as never;
    if (op === 'exportOpsRecords') return result as never;
    throw new Error('RPC inesperada no teste fictício');
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter>{path.name === 'Registo' ? <Log /> : <Operations section="tarefas" />}</MemoryRouter></QueryClientProvider>);
  const button = await screen.findByRole<HTMLButtonElement>('button', { name: path.button }, { timeout: 10000 });
  await waitFor(() => expect(button.disabled).toBe(false));
  return button;
}
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.resetAllMocks(); vi.unstubAllGlobals(); clearDraftSession(false); });

for (const path of paths) {
  it(`${path.name}: descarta descarga e notificação obsoletas após mudar de sessão`, async () => {
    const pending = later(); fireEvent.click(await open(path, pending.promise));
    await waitFor(() => expect(exports()).toHaveLength(1)); clearDraftSession(false);
    await act(async () => pending.resolve(path.data));
    expect(download).not.toHaveBeenCalled(); expect(toast).not.toHaveBeenCalled();
  });
  it(`${path.name}: não mostra erro de sessão anterior`, async () => {
    const pending = later(); fireEvent.click(await open(path, pending.promise));
    await waitFor(() => expect(exports()).toHaveLength(1)); clearDraftSession(false);
    await act(async () => pending.reject(new Error('Erro fictício de sessão anterior')));
    expect(download).not.toHaveBeenCalled(); expect(toast).not.toHaveBeenCalled();
  });
  it(`${path.name}: mantém pedido e CSV legítimos com escaping existente`, async () => {
    fireEvent.click(await open(path, Promise.resolve(path.data)));
    await waitFor(() => expect(download).toHaveBeenCalledExactlyOnceWith(path.file, expect.any(Blob)));
    expect(exports()).toEqual([path.args]);
    const blob = vi.mocked(download).mock.calls[0]![1];
    expect(blob.type).toBe('text/csv;charset=utf-8'); expect(await read(blob)).toContain(path.marker);
  });
  it(`${path.name}: mantém erro da sessão original sem descarga`, async () => {
    const pending = later(); fireEvent.click(await open(path, pending.promise));
    await waitFor(() => expect(exports()).toHaveLength(1));
    await act(async () => pending.reject(new Error('Rede fictícia indisponível')));
    expect(download).not.toHaveBeenCalled(); expect(toast).toHaveBeenCalledWith('Rede fictícia indisponível');
  });
}
