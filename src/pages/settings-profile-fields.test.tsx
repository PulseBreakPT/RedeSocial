// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

// O jsdom não implementa o popover de seleção. Mantém o componente Privacy e o useDo reais.
vi.mock('../ui/kit', async (original) => ({
  ...await original<typeof import('../ui/kit')>(),
  Select: ({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (value: string) => void }) => <label>{label}<select value={value} onChange={e => onChange(e.target.value)}>{options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>,
}));

const fields: NonNullable<Settings['campos']> = { cidade: 'todos', trabalho: 'todos', pronomes: 'amigos', ligacoes: 'ninguem' };
function open() {
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><Privacy s={{ ...DEFAULTS, campos: fields }} /></MemoryRouter></QueryClientProvider>);
}
async function choose(label: string, value: string) {
  fireEvent.change(screen.getByRole('combobox', { name: label }), { target: { value } });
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
    await choose('Cidade', 'ninguem');
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('updateSettings', { campos: { cidade: 'ninguem' } }));
  });
  it('duas escolhas antes da primeira resposta não voltam a enviar valores antigos dos restantes campos', async () => {
    let finish!: (value: unknown) => void;
    vi.mocked(rpc).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }) as never);
    vi.mocked(rpc).mockResolvedValueOnce({ settings: DEFAULTS } as never);
    open();
    await choose('Cidade', 'ninguem');
    await choose('Trabalho', 'amigos');
    await waitFor(() => expect(rpc).toHaveBeenCalledTimes(2));
    const changes = vi.mocked(rpc).mock.calls.map(call => (call[1] as { campos: Settings['campos'] }).campos);
    // A API existente faz merge apenas das chaves enviadas, inclusive com respostas fora de ordem.
    const expected = { cidade: 'ninguem', trabalho: 'amigos', pronomes: 'amigos', ligacoes: 'ninguem' };
    expect({ ...fields, ...changes[0], ...changes[1] }).toEqual(expected);
    expect({ ...fields, ...changes[1], ...changes[0] }).toEqual(expected);
    await act(async () => finish({ settings: DEFAULTS }));
  });
});
