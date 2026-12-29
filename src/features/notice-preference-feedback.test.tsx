// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Notice } from '../../core/types';
import { Item } from './notice-rows';
import { toast } from '../ui/toast';
import { rpc } from '../api/backend';

const { settings } = vi.hoisted(() => ({ settings: { avisos: { interacoes: true, mencoes: true, amigos: true, grupos: true, eventos: true, diretos: true, mensagens: true, sistema: true } } }));
vi.mock('../api/backend', async (original) => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn() }));
vi.mock('../api/queries', async (original) => ({ ...await original<typeof import('../api/queries')>(), useMe: () => ({ settings }) }));
vi.mock('../ui/toast', () => ({ toast: vi.fn() }));
vi.mock('../features/people', () => ({ FollowButton: () => null, FriendButton: () => null, useOpenChat: () => vi.fn(), useWave: () => vi.fn() }));
vi.mock('../features/gather', () => ({ openPlan: vi.fn() }));
vi.mock('../features/marks', () => ({ openWhen: vi.fn() }));
vi.mock('../ui/kit', async (original) => ({ ...await original<typeof import('../ui/kit')>(), Menu: ({ items }: { items: import('../ui/Menu').Items }) => <>{items.map((item) => item && <button key={item.label} onClick={item.run}>{item.label}</button>)}</> }));

const n: Notice = { id: 'sintetico', kind: 'gosto', who: [], more: 1, at: 1, read: true, href: '/' };
function open() {
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><ul><Item n={n} /></ul></MemoryRouter></QueryClientProvider>);
  fireEvent.click(screen.getByRole('button', { name: 'Não me avisar disto' }));
}
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe('preferências de aviso: confirmação fiel à operação', () => {
  it('não anuncia sucesso nem oferece desfazer enquanto a alteração não for confirmada', async () => {
    let finish!: (value: unknown) => void;
    vi.mocked(rpc).mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }) as never);
    open();
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('updateSettings', { avisos: { ...settings.avisos, interacoes: false } }));
    expect(toast).not.toHaveBeenCalled();
    await act(async () => finish({ settings: { avisos: { ...settings.avisos, interacoes: false } } }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.stringContaining('não te avisamos mais'), { action: { label: 'Voltar atrás', run: expect.any(Function) } }));
    const undo = vi.mocked(toast).mock.calls.at(-1)![1]!.action!;
    vi.mocked(rpc).mockResolvedValueOnce({ settings } as never);
    await act(async () => undo.run());
    await waitFor(() => expect(rpc).toHaveBeenLastCalledWith('updateSettings', { avisos: settings.avisos }));
  });
  it('numa falha mostra apenas o erro verdadeiro, sem sucesso nem ação de desfazer', async () => {
    vi.mocked(rpc).mockRejectedValueOnce(new Error('Sem ligação. Tenta novamente.'));
    open();
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Sem ligação. Tenta novamente.'));
    expect(toast).toHaveBeenCalledTimes(1);
  });
});
