import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { EventView } from '../../core/types';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { queryClient, q } from '../api/queries';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../api/backend', async real => ({ ...await real<typeof import('../api/backend')>(), rpc }));
vi.mock('../layout/Page', async real => ({ ...await real<typeof import('../layout/Page')>(), Page: ({ children, tabEnd }: { children: ReactNode; tabEnd: ReactNode }) => <>{tabEnd}{children}</> }));
vi.mock('../features/people', async real => ({ ...await real<typeof import('../features/people')>(), Aside: () => null }));
vi.mock('../features/NextFeast', () => ({ NextFeast: () => null }));

const setup = async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  return import('./Events');
};
const draw = (child: ReactNode, path = '/eventos') => render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={[path]}>{child}</MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); queryClient.clear(); vi.clearAllMocks(); vi.unstubAllGlobals(); localStorage.removeItem('largo:eventos'); });
const calls = () => rpc.mock.calls.filter(([op]) => op === 'getEvents');

it('uma lista de encontros da comunidade não fica indefinidamente a carregar após falha', async () => {
  const { EventList } = await setup();
  rpc.mockRejectedValueOnce(new Error('Ligação interrompida.')).mockResolvedValueOnce([]);
  draw(<EventList group="comunidade-ficticia" />);
  expect((await screen.findByRole('alert')).textContent).toContain('Ligação interrompida.');
  expect(screen.queryByText('Não há nada marcado')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' }));
  await screen.findByText('Não há nada marcado');
  expect(calls()).toEqual([['getEvents', { group: 'comunidade-ficticia' }], ['getEvents', { group: 'comunidade-ficticia' }]]);
});

it('uma consulta vazia anterior não é apresentada como resultado confirmado após falha de atualização', async () => {
  const { EventList } = await setup();
  rpc.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('Atualização indisponível.')).mockResolvedValueOnce([]);
  draw(<EventList when="convites" />);
  await screen.findByText('Não tens convites por responder');
  await act(async () => { await queryClient.refetchQueries({ queryKey: q('getEvents', { when: 'convites' }).queryKey }); });
  expect((await screen.findByRole('alert')).textContent).toContain('Atualização indisponível.');
  expect(screen.queryByText('Não tens convites por responder')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' }));
  await screen.findByText('Não tens convites por responder');
  expect(calls()).toHaveLength(3);
});

it('volta a carregar o calendário no separador escolhido sem obrigar a trocar para lista', async () => {
  localStorage.setItem('largo:eventos', 'calendario');
  const { default: Events } = await setup();
  let failed = false;
  rpc.mockImplementation(async (op, i) => {
    if (op === 'getEvents' && i.when === 'guardados' && !failed) { failed = true; throw new Error('Rede indisponível.'); }
    return [];
  });
  draw(<Events />, '/eventos?ver=guardados');
  expect((await screen.findByRole('alert')).textContent).toContain('Rede indisponível.');
  expect(screen.getByRole('button', { name: 'Ver em lista' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' }));
  await screen.findByRole('grid', { name: /Dias do calendário/ }, { timeout: 10000 });
  expect(screen.getByRole('button', { name: 'Ver em lista' })).toBeTruthy();
  await waitFor(() => expect(calls().filter(([, i]) => i.when === 'guardados')).toHaveLength(2));
});

it('mantém o filtro aplicado no resultado depois de repetir a consulta', async () => {
  const { EventList } = await setup();
  const event = { id: 'sintetico', name: 'Outro encontro' } as EventView, fits = vi.fn(() => false);
  rpc.mockRejectedValueOnce(new Error('Rede interrompida.')).mockResolvedValueOnce([event]);
  draw(<EventList when="meus" fits={fits} />);
  await screen.findByRole('alert');
  fireEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' }));
  await screen.findByText('Não há encontros assim');
  expect(fits).toHaveBeenCalledWith(event, 0, [event]);
});
