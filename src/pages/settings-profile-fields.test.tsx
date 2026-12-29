// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS } from '../../core/ctx';
import type { Settings } from '../../core/types';
import { Privacy } from './Settings';
import { rpc } from '../api/backend';

vi.mock('../api/backend', async (original) => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn() }));
vi.mock('../api/queries', async (original) => ({
  ...await original<typeof import('../api/queries')>(),
  useMe: () => ({ minor: false, settings: DEFAULTS, handle: 'pessoa.sintetica' }),
}));

const fields: NonNullable<Settings['campos']> = { cidade: 'todos', trabalho: 'todos', pronomes: 'amigos', ligacoes: 'ninguem' };
function open() {
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><Privacy s={{ ...DEFAULTS, campos: fields }} /></MemoryRouter></QueryClientProvider>);
}
async function choose(label: string, value: string) {
  fireEvent.click(screen.getByRole('combobox', { name: label }));
  const menu = await screen.findByRole('listbox', { name: label });
  fireEvent.click(within(menu).getByRole('option', { name: value }));
}
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.resetAllMocks(); vi.unstubAllGlobals(); });
describe('preferências de apresentação do perfil: alterações independentes', () => {
  it('envia unicamente o campo que o utilizador escolheu', async () => {
    vi.mocked(rpc).mockResolvedValueOnce({ settings: DEFAULTS } as never);
    open();
    await choose('Cidade', 'Só eu');
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('updateSettings', { campos: { cidade: 'ninguem' } }));
  });
  it('duas escolhas antes da primeira resposta não voltam a enviar valores antigos dos restantes campos', async () => {
    let finish!: (value: unknown) => void;
    vi.mocked(rpc).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }) as never);
    vi.mocked(rpc).mockResolvedValueOnce({ settings: DEFAULTS } as never);
    open();
    await choose('Cidade', 'Só eu');
    await choose('Trabalho', 'Amigos');
    await waitFor(() => expect(rpc).toHaveBeenCalledTimes(2));
    const changes = vi.mocked(rpc).mock.calls.map(call => (call[1] as { campos: Settings['campos'] }).campos);
    // A API existente faz merge apenas das chaves enviadas, inclusive com respostas fora de ordem.
    const expected = { cidade: 'ninguem', trabalho: 'amigos', pronomes: 'amigos', ligacoes: 'ninguem' };
    expect({ ...fields, ...changes[0], ...changes[1] }).toEqual(expected);
    expect({ ...fields, ...changes[1], ...changes[0] }).toEqual(expected);
    await act(async () => finish({ settings: DEFAULTS }));
  });
});
