import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { Person } from '../../core/types';
import { Ties } from './Ties';

const h = vi.hoisted(() => ({ ask: vi.fn(), ties: {} as Record<string, unknown>, calls: {} as Record<string, ReturnType<typeof vi.fn>> }));
vi.mock('../ui/ask', () => ({ ask: h.ask }));
vi.mock('../api/queries', async (orig) => ({ ...await orig<typeof import('../api/queries')>(), useGet: () => ({ data: h.ties }), useDo: (name: string) => ({ mutate: (h.calls[name] ??= vi.fn()), isPending: false, isSuccess: false }) }));
const who = (id: string, name: string) => ({ id, name, handle: id, tone: 1, friendship: 'amigo' }) as Person, friends = [who('rui', 'Rui Barroso'), who('ines', 'Inês Valadares')];
const open = () => render(<MemoryRouter><Ties friends={friends} /></MemoryRouter>);
afterEach(() => { cleanup(); h.ask.mockReset(); h.calls = {}; });

it('sem nada a propor não deixa um cartão vazio, nem mostra quem já não é amigo', () => {
  h.ties = {}; const { container } = open(); expect(container.innerHTML).toBe(''); cleanup();
  h.ties = { hello: 'outra', pair: ['rui', 'outra'] }; expect(open().container.innerHTML).toBe('');
});
it('só apresenta dois amigos depois de confirmar', async () => {
  h.ties = { pair: ['rui', 'ines'] }; open(); expect(screen.getByText('Rui e Inês')).toBeTruthy();
  h.ask.mockResolvedValueOnce(false); fireEvent.click(screen.getByRole('button', { name: 'Apresentar' })); await Promise.resolve(); await Promise.resolve(); expect(h.calls.introduce).not.toHaveBeenCalled();
  h.ask.mockResolvedValueOnce(true); fireEvent.click(screen.getByRole('button', { name: 'Apresentar' })); await waitFor(() => expect(h.calls.introduce).toHaveBeenCalledWith({ a: 'rui', b: 'ines' }));
});
it('junta aos próximos com um toque e não repete a mesma pessoa', () => {
  h.ties = { close: 'ines', hello: 'rui', newest: 'rui' }; open(); expect(screen.getAllByText('Rui Barroso')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Juntar' })); expect(h.calls.setLink).toHaveBeenCalledWith({ who: 'ines', kind: 'proximo', on: true });
});
