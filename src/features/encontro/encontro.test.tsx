import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Person } from '../../../core/types';
import type { Out } from '../../api/backend';
import { queryClient } from '../../api/queries';
import { Cheguei, Ida, Saber } from './Chegada';
import { Days } from './Dias';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../../api/backend', async real => ({ ...await real<typeof import('../../api/backend')>(), rpc }));
type Meeting = Out<'getEvent'>;
const H = 36e5, who = (name: string) => ({ id: name, name, handle: name.toLowerCase(), tone: 0, friendship: 'nada' }) as unknown as Person;
const day = (id: string, h: number, n: number, mine: boolean, best = false) => ({ id, at: Date.now() + h * H, n, mine, best, who: n ? [who('Fictícia Um')] : [] });
const e = (over: Partial<Meeting> = {}) => ({ id: 'e1', name: 'Encontro fictício', at: Date.now() + 48 * H, end: Date.now() + 51 * H, host: who('Anfitriã'), going: 2, mine: 'vou', cancelled: false, canEdit: false, guests: [], here: 0, mineHere: false, ...over }) as Meeting;
const draw = (x: ReactNode) => render(<QueryClientProvider client={queryClient}><MemoryRouter>{x}</MemoryRouter></QueryClientProvider>);
const sent = (op: string) => rpc.mock.calls.filter(([k]) => k === op).map(([, i]) => i);
beforeEach(() => { rpc.mockImplementation(async (op) => (op === 'getEvents' ? [] : undefined)); });
afterEach(() => { cleanup(); queryClient.clear(); vi.clearAllMocks(); });
it('«Posso em todos» deixa de fora os dias que já passaram', async () => {
  draw(<Days e={e({ mine: 'convidado', days: [day('ontem', -24, 1, false), day('a', 24, 1, false, true), day('b', 48, 0, false)] })} />);
  expect((screen.getAllByRole('checkbox')[0] as HTMLInputElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Posso em todos' }));
  await waitFor(() => expect(sent('voteDays')).toEqual([{ id: 'e1', days: ['a', 'b'] }]));
});
it('tirar um dia mantém os outros que já tinha escolhido', async () => {
  draw(<Days e={e({ mine: 'talvez', days: [day('a', 24, 1, true), day('b', 48, 1, true)] })} />);
  fireEvent.click(screen.getAllByRole('checkbox')[0]!);
  await waitFor(() => expect(sent('voteDays')).toEqual([{ id: 'e1', days: ['b'] }]));
  expect(screen.queryByRole('button', { name: 'Não posso em nenhum' })).toBeNull();
});
it('só quem organiza vê quem falta responder e pode fechar o dia', () => {
  const guests = [{ person: who('Convidada'), state: 'convidado' }] as Meeting['guests'], days = [day('a', 24, 1, false, true)];
  draw(<Days e={e({ guests, days })} />); expect(screen.queryByText(/Ainda não respondeu/)).toBeNull(); expect(screen.queryByRole('button', { name: /^Marcar para/ })).toBeNull(); cleanup();
  draw(<Days e={e({ guests, days, canEdit: true })} />); expect(screen.getByText('Ainda não respondeu: Convidada.')).toBeTruthy(); expect(screen.getByRole('button', { name: /^Marcar para/ })).toBeTruthy();
});
it('mudar uma escolha da chegada não apaga as outras', async () => {
  draw(<Ida e={e({ solo: true, ride: 'Procuro boleia' })} />);
  fireEvent.click(screen.getByRole('switch', { name: 'Levo alguém comigo' }));
  await waitFor(() => expect(sent('tripOptions')).toEqual([{ id: 'e1', guest: true, solo: true, ride: 'Procuro boleia' }]));
});
it('a chegada só se regista perto da hora, e o sítio escondido é explicado a quem ainda não vai', () => {
  draw(<Cheguei e={e()} />); expect(screen.queryByRole('button', { name: 'Cheguei' })).toBeNull();
  draw(<Cheguei e={e({ at: Date.now() + H / 2, end: Date.now() + 3 * H })} />); expect(screen.getByRole('button', { name: 'Cheguei' })).toBeTruthy(); cleanup();
  draw(<Saber e={e({ mine: 'nada', minimum: 5 })} />); expect(screen.getByText('O sítio exato aparece quando confirmares')).toBeTruthy(); expect(screen.getByText('Faltam 3 pessoas para acontecer')).toBeTruthy(); cleanup();
  draw(<Saber e={e()} />); expect(screen.queryByRole('list')).toBeNull();
});
it('leva-se tanta gente quanta o encontro deixar, e a boleia não muda a conta', async () => {
  draw(<Ida e={e({ plus: 3, guest: true, n: 2, ride: 'Procuro boleia' })} />);
  expect(screen.getByRole('button', { name: '+2' }).getAttribute('aria-pressed')).toBe('true'); expect(screen.queryByRole('button', { name: '+4' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '+3' })); await waitFor(() => expect(sent('tripOptions').at(-1)).toMatchObject({ guest: true, n: 3 })); cleanup();
  draw(<Ida e={e({ plus: 0 })} />); expect(screen.queryByRole('switch', { name: /Levo alguém comigo/ })).toBeNull();
});
