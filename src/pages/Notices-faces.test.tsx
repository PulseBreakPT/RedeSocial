import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Me, Notice, NoticeKind, Person } from '../../core/types';
import { q, queryClient } from '../api/queries';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../api/backend', async (real) => ({ ...await real<typeof import('../api/backend')>(), rpc }));
vi.mock('../features/people', async (real) => ({ ...await real<typeof import('../features/people')>(), Aside: () => null }));

const person = (id: string, name: string): Person => ({ id, handle: id, name, tone: 1, online: false, verified: false, bio: '', friendship: 'amigo', following: false, followsMe: false, close: false });
const ana = person('ana', 'Ana Teste'), rui = person('rui', 'Rui Teste');
const notice = (id: string, kind: NoticeKind, who: Person[], more: Partial<Notice> = {}): Notice => ({ id, kind, who, more: Math.max(0, who.length - 1), at: Date.now(), read: false, href: `/p/${id}`, text: `Texto ${id}`, ...more });
const list = [notice('a', 'comentario', [ana]), notice('b', 'gosto', [rui]), notice('c', 'gosto', [ana, rui], { read: true }), notice('d', 'grupoConvite', [rui], { open: true })];
const me = { id: 'eu', name: 'Pessoa fictícia', settings: { avisos: {} } } as Me, slow = { timeout: 10_000 };
beforeEach(() => { vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} }); });
afterEach(() => { cleanup(); queryClient.clear(); vi.clearAllMocks(); vi.unstubAllGlobals(); });
async function draw(at = '/notificacoes', who = me) {
  queryClient.setQueryData(q('getMe').queryKey, who); rpc.mockImplementation((op) => Promise.resolve(op === 'getNotices' ? list : op === 'getNoisy' ? null : op === 'updateSettings' ? who : []));
  const { default: Notices } = await import('./Notices'); render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={[at]}><Notices /></MemoryRouter></QueryClientProvider>); await screen.findByText('Texto b', {}, slow);
}

it('tocar numa cara mostra só o que é dessa pessoa, e tocar outra vez mostra tudo', async () => {
  await draw(); const faces = within(screen.getByRole('list', { name: 'Quem te chamou esta semana' })), one = faces.getByRole('button', { name: /^Ana/ }); expect(one.getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(one); await waitFor(() => expect(screen.queryByText('Texto b')).toBeNull()); expect(screen.getByText('Texto a')).toBeTruthy(); expect(screen.getByText('Texto c')).toBeTruthy(); expect(one.getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('link', { name: 'Ver o perfil' }).getAttribute('href')).toBe('/perfil/ana'); fireEvent.click(one); await screen.findByText('Texto b');
}, 30_000);
it('o que espera por resposta fica à parte e não se repete no dia', async () => {
  await draw(); const wait = screen.getByRole('region', { name: 'À espera de ti' }); expect(within(wait).getByText('Texto d')).toBeTruthy(); expect(screen.getAllByText('Texto d')).toHaveLength(1); expect(within(screen.getByRole('region', { name: 'Hoje' })).getByText('2 por ver')).toBeTruthy();
}, 30_000);
it('uma cara que já não está na lista não esconde os avisos', async () => { await draw('/notificacoes?quem=ninguem'); expect(screen.getByText('Texto a')).toBeTruthy(); expect(screen.queryByText(/^Só de/)).toBeNull(); }, 30_000);
it('em sossego diz até quando e deixa acabar', async () => {
  await draw('/notificacoes', { ...me, settings: { ...me.settings, sossego: Date.now() + 36e5 } } as Me); expect(screen.getByText(/^Em sossego até às \d\d:\d\d$/)).toBeTruthy();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Acabar já' })); }); expect(rpc).toHaveBeenCalledWith('updateSettings', { sossego: 0 });
}, 30_000);
