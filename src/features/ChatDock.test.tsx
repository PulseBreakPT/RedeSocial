import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { Chat, Me } from '../../core/types';
import { q, queryClient } from '../api/queries';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../api/backend', async (real) => ({ ...await real<typeof import('../api/backend')>(), rpc }));
// A conversa verdadeira marca como lido o que mostra: aqui basta saber se está montada.
vi.mock('./Thread', () => ({ Thread: ({ id, header }: { id: string; header: (c?: Chat) => React.ReactNode }) => <div data-testid="conversa">{header(queryClient.getQueryData<Chat>(q('getChat', { id }).queryKey))}</div> }));
const { ChatDock } = await import('./ChatDock'), { folded, openChat } = await import('./dock-state');
const chat = (x: object) => ({ id: 'c1', name: 'Inês Valadares', kind: 'privada', isGroup: false, people: [], unread: 2, members: 2, last: { id: 'm', kind: 'texto', text: 'Jantamos na quinta?', media: [], mine: false, from: { id: 'o', name: 'Inês' }, at: Date.now() }, ...x }) as unknown as Chat;
const abre = (x: object = {}) => { vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); queryClient.setQueryData(q('getMe').queryKey, { id: 'eu', name: 'Rita', settings: {} } as Me); queryClient.setQueryData(q('getChat', { id: 'c1' }).queryKey, chat(x)); rpc.mockResolvedValue(chat(x)); render(<QueryClientProvider client={queryClient}><MemoryRouter><ChatDock ids={['c1']} /></MemoryRouter></QueryClientProvider>); };
afterEach(() => { cleanup(); act(() => folded.set([])); queryClient.clear(); vi.clearAllMocks(); vi.unstubAllGlobals(); });

it('recolhida, a conversa não se monta, por isso nada fica lido, e diz quantas há por ler', () => {
  abre(); fireEvent.click(screen.getByRole('button', { name: 'Recolher' })); expect(screen.queryByTestId('conversa')).toBeNull();
  const barra = screen.getByRole('button', { name: 'Estender a conversa com Inês Valadares, 2 por ler' }); expect(barra.textContent).toContain('Jantamos na quinta?'); expect(rpc.mock.calls.some(([op]) => op === 'markRead')).toBe(false);
  fireEvent.click(barra); expect(screen.getByTestId('conversa')).toBeTruthy();
});
it('Esc recolhe, e abrir outra vez a mesma conversa volta a estendê-la', () => {
  abre(); fireEvent.keyDown(screen.getByTestId('conversa'), { key: 'Escape' }); expect(screen.queryByTestId('conversa')).toBeNull(); act(() => openChat('c1')); expect(screen.getByTestId('conversa')).toBeTruthy();
});
it('uma conversa secreta ou trancada não mostra na barra o que lá se disse', () => {
  for (const x of [{ secret: true }, { locked: true }]) { folded.set(['c1']); abre(x); expect(screen.queryByText(/Jantamos/)).toBeNull(); expect(screen.getByText('Inês Valadares')).toBeTruthy(); cleanup(); }
});
