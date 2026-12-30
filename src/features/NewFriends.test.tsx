import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { Person } from '../../core/types';
import { NewFriends, useArrived } from './NewFriends';

const wave = vi.hoisted(() => vi.fn());
vi.mock('../api/queries', async (orig) => ({ ...await orig<typeof import('../api/queries')>(), useDo: () => ({ mutate: wave, isPending: false }) }));
const who = (id: string, name: string, friendship: Person['friendship']) => ({ id, name, handle: id, tone: 1, friendship }) as Person;
const Page = ({ people }: { people: Person[] }) => <MemoryRouter><NewFriends people={useArrived(people)} /></MemoryRouter>;
afterEach(() => { cleanup(); wave.mockReset(); });

it('só mostra quem foi aceite nesta visita, e não quem já era amigo nem quem foi recusado', () => {
  const old = who('rui', 'Rui Barroso', 'amigo'), { container, rerender } = render(<Page people={[old, who('leonor', 'Leonor Pratas', 'recebido'), who('vasco', 'Vasco Teles', 'recebido')]} />);
  expect(container.textContent).toBe('');
  rerender(<Page people={[old, who('leonor', 'Leonor Pratas', 'amigo'), who('vasco', 'Vasco Teles', 'nenhum')]} />);
  expect(screen.getByRole('heading', { name: 'Tu e Leonor já são amigos' })).toBeTruthy(); expect(screen.queryByText('Rui Barroso')).toBeNull(); expect(screen.queryByText('Vasco Teles')).toBeNull();
});
it('acena uma só vez', () => {
  const { rerender } = render(<Page people={[who('leonor', 'Leonor Pratas', 'recebido')]} />); rerender(<Page people={[who('leonor', 'Leonor Pratas', 'amigo')]} />);
  wave.mockImplementation((_i: unknown, o?: { onSuccess?: () => void }) => o?.onSuccess?.()); fireEvent.click(screen.getByRole('button', { name: 'Acenar' }));
  expect(wave).toHaveBeenCalledTimes(1); expect(wave.mock.calls[0]![0]).toEqual({ who: 'leonor' }); expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Acenaste' }).disabled).toBe(true);
});
