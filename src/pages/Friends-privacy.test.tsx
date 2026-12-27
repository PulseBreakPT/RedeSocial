import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { FriendMap } from './Friends';
const { ask, where, share } = vi.hoisted(() => ({ ask: vi.fn(), where: vi.fn(), share: vi.fn() }));
vi.mock('../ui/ask', () => ({ ask }));
vi.mock('../lib/media', async (orig) => ({ ...await orig<typeof import('../lib/media')>(), where }));
vi.mock('../api/queries', async (orig) => ({ ...await orig<typeof import('../api/queries')>(), useMe: () => ({ minor: false, settings: { mapa: 'amigos' } }), useGet: () => ({ data: [] }), useDo: (name: string) => ({ mutate: name === 'sharePlace' ? share : vi.fn() }) }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('no GPS permission or location is collected before the explanation and positive confirmation', async () => {
  let confirm!: (v: string | false) => void; ask.mockImplementationOnce(() => new Promise(resolve => { confirm = resolve; }));
  render(<MemoryRouter><FriendMap /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Partilhar onde estou' }));
  expect(ask).toHaveBeenCalledWith(expect.objectContaining({ text: expect.stringContaining('24 horas') }));
  expect(where).not.toHaveBeenCalled(); confirm(false); await Promise.resolve();
  expect(where).not.toHaveBeenCalled(); expect(share).not.toHaveBeenCalled();
  ask.mockResolvedValueOnce(''); where.mockResolvedValueOnce({ lat: 38.12345, lng: -8.98765 });
  fireEvent.click(screen.getByRole('button', { name: 'Partilhar onde estou' }));
  await waitFor(() => expect(share).toHaveBeenCalledWith({ lat: 38.12, lng: -8.99 }));
  expect(where).toHaveBeenCalledTimes(1); expect(share).toHaveBeenCalledTimes(1);
});
