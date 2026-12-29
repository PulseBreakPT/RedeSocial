// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS } from '../../core/ctx';
import type { Me } from '../../core/types';
import { Wellness } from './Settings';
import { rpc } from '../api/backend';

vi.mock('../api/backend', async (original) => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn() }));
const me = { settings: DEFAULTS, usedToday: 1800 } as Me;
const usage = { week: [{ day: '2026-12-29', secs: 1800 }], before: 0 };
const nudge = () => screen.queryByRole('link', { name: 'Dizer olá a um amigo' });
function open() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><Wellness me={me} /></MemoryRouter></QueryClientProvider>);
}
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.resetAllMocks(); vi.unstubAllGlobals(); });
describe('bem-estar: não confundir informação indisponível com ausência de conversas', () => {
  it('não sugere falta de conversas enquanto aguarda a resposta da semana', async () => {
    let finish!: (value: unknown) => void;
    vi.mocked(rpc).mockImplementation(op => (op === 'friendships' ? new Promise(resolve => { finish = resolve; }) : Promise.resolve(usage)) as never);
    open();
    expect(nudge()).toBeNull();
    expect(screen.getByText('A carregar a tua semana…')).toBeTruthy();
    await act(async () => finish({ week: 2 }));
    await screen.findByText('Conversas privadas com 2 amigos nos últimos sete dias.');
    expect(nudge()).toBeNull();
  });
  it('uma falha de leitura não gera sugestão; só aparece após a confirmação de zero', async () => {
    let tries = 0;
    vi.mocked(rpc).mockImplementation(op => (op === 'friendships' ? (++tries === 1 ? Promise.reject(new Error('Rede indisponível.')) : Promise.resolve({ week: 0 })) : Promise.resolve(usage)) as never);
    open();
    await screen.findByText('Não foi possível carregar a tua semana.');
    expect(nudge()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar carregar a tua semana novamente' }));
    await waitFor(() => expect(nudge()).not.toBeNull());
    expect(tries).toBe(2);
  });
  it('o tempo pode ser recuperado independentemente, mantendo os controlos de limite disponíveis', async () => {
    let tries = 0;
    vi.mocked(rpc).mockImplementation(op => (op === 'friendships' ? Promise.resolve({ week: 1 }) : (++tries === 1 ? Promise.reject(new Error('Rede indisponível.')) : Promise.resolve(usage))) as never);
    open();
    await screen.findByText('Não foi possível carregar o teu tempo.');
    expect(screen.getByRole<HTMLButtonElement>('combobox', { name: 'Limite por dia' }).disabled).toBe(false);
    expect(screen.getByRole<HTMLButtonElement>('combobox', { name: 'Lembrar-me de fazer uma pausa' }).disabled).toBe(false);
    expect(screen.queryByText('Conversas privadas com 1 amigos nos últimos sete dias.')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar carregar o teu tempo novamente' }));
    await screen.findByRole('group', { name: 'Maneira de ver' });
    expect(tries).toBe(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
