import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { Chat, Group } from '../../core/types';
import { q, queryClient } from '../api/queries';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../api/backend', async real => ({ ...await real<typeof import('../api/backend')>(), rpc }));
const group = { id: 'grupo-ficticio', name: 'Grupo fictício', joined: true, role: 'membro' } as Group;
const channel = { id: 'canal-ficticio', kind: 'canal', name: 'Conversa fictícia', about: 'Exemplo', unread: 2, mentioned: false } as Chat;
const calls = () => rpc.mock.calls.filter(([op]) => op === 'getChannels');
async function draw(wide = false, response: () => Promise<Chat[]>) {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  rpc.mockImplementation((op) => op === 'getChannels' ? response() : Promise.resolve([]));
  const { ChannelList } = await import('../features/comunidade/Canais');
  render(<QueryClientProvider client={queryClient}><MemoryRouter><ChannelList g={group} wide={wide} at="canal-ficticio" /></MemoryRouter></QueryClientProvider>);
}
afterEach(() => { cleanup(); queryClient.clear(); vi.clearAllMocks(); vi.unstubAllGlobals(); });
it('o separador de canais apresenta a falha e permite recuperar a mesma consulta', async () => {
  const response = vi.fn().mockRejectedValueOnce(new Error('Rede indisponível.')).mockResolvedValueOnce([channel]);
  await draw(true, response);
  expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível carregar os canais');
  expect(screen.queryByLabelText('A carregar')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' }));
  const link = await screen.findByRole('link', { name: /Conversa fictícia/ });
  expect(link.getAttribute('href')).toBe('/grupos/grupo-ficticio/canais/canal-ficticio');
  expect(link.getAttribute('aria-current')).toBe('page');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(calls()).toEqual([['getChannels', { group: group.id }], ['getChannels', { group: group.id }]]);
}, 45000);
it('na navegação lateral uma lista antiga não é apresentada como atual após falha', async () => {
  const response = vi.fn().mockResolvedValueOnce([channel]).mockRejectedValueOnce(new Error('Atualização indisponível.')).mockResolvedValueOnce([]);
  await draw(false, response);
  await screen.findByRole('link', { name: /Conversa fictícia/ });
  await act(async () => { await queryClient.refetchQueries({ queryKey: q('getChannels', { group: group.id }).queryKey }); });
  await screen.findByRole('alert');
  expect(screen.queryByRole('link', { name: /Conversa fictícia/ })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Marcar tudo como lido' })).toBeNull();
  expect(screen.queryByText('Ainda não há canais')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' }));
  expect((await screen.findByRole('status')).textContent).toContain('Ainda não há canais');
  expect(calls()).toHaveLength(3);
}, 45000);
it('o vazio é confirmado só após a resposta efetiva, não durante o carregamento', async () => {
  let finish!: (value: Chat[]) => void;
  await draw(true, () => new Promise(resolve => { finish = resolve; }));
  await waitFor(() => expect(calls()).toHaveLength(1));
  expect(screen.queryByText('Ainda não há canais')).toBeNull();
  await act(async () => finish([]));
  expect((await screen.findByRole('status')).textContent).toContain('Ainda não há canais');
  expect(screen.queryByRole('alert')).toBeNull();
}, 45000);
