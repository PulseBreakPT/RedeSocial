import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';

const now = vi.hoisted(() => ({ data: undefined as unknown, me: 'ana', settle: vi.fn() }));
vi.mock('@tanstack/react-query', async (real) => ({ ...(await real<object>()), useQuery: () => ({ data: now.data, isLoading: now.data === undefined }) }));
vi.mock('../api/queries', async (real) => ({ ...(await real<object>()), useMe: () => ({ id: now.me, name: 'Ana Reis' }), useGetIf: () => ({ data: undefined }), useDo: () => ({ mutate: now.settle, isPending: false }) }));
vi.mock('./people', () => ({ FriendButton: () => null })); vi.mock('./join', () => ({ JoinButton: () => null })); vi.mock('./CityField', () => ({ CityField: () => null }));
const steps = ['interesses', 'terra', 'pessoas', 'comunidade', 'conversa'], with_ = (next: string, missing: string[]) => ({ next, steps, done: Object.fromEntries(steps.map((k) => [k, !missing.includes(k)])), temas: [], city: '', people: [], talks: [] });
const draw = async (data: unknown) => { const { Start } = await import('./Start'); now.data = data; const page = (k: ReactNode) => <MemoryRouter>{k}</MemoryRouter>, v = render(page(<Start />)); return (next: unknown) => { now.data = next; v.rerender(page(<Start />)); }; };
beforeEach(() => { cleanup(); localStorage.clear(); vi.resetModules(); now.me = 'ana'; });

it('o último passo acaba com um final, mesmo dado noutra página, e fecha-se', async () => {
  await draw(with_('conversa', ['conversa'])); cleanup(); await draw(null);
  expect(screen.getByRole('status').textContent).toContain('Já és cá de casa, Ana'); fireEvent.click(screen.getByRole('button', { name: 'Fechar' })); expect(screen.queryByRole('status')).toBeNull();
});
it('não festeja o que não se fez: passos por dar, ajuda dispensada, outra conta ou quem já cá andava', async () => {
  let to = await draw(with_('terra', ['terra', 'conversa'])); to(null); expect(screen.queryByRole('status')).toBeNull(); cleanup();
  to = await draw(with_('conversa', ['conversa'])); fireEvent.click(screen.getByRole('button', { name: 'Já me oriento' })); to(null); expect(screen.queryByRole('status')).toBeNull(); cleanup();
  await draw(with_('conversa', ['conversa'])); cleanup(); now.me = 'rui'; await draw(null); expect(screen.queryByRole('status')).toBeNull(); cleanup();
  await draw(null); expect(screen.queryByRole('status')).toBeNull();
});
it('enquanto não se sabe o passo, guarda o lugar da linha; a quem já acabou, nesta conta, não', async () => {
  const region = () => document.querySelector('section'), to = await draw(undefined); expect(region()).not.toBeNull(); expect(screen.queryByRole('button')).toBeNull();
  to(with_('terra', ['terra', 'conversa'])); expect(screen.getByRole('button', { name: 'Começar' })).toBeTruthy(); to(null); cleanup();
  await draw(undefined); expect(region()).toBeNull(); cleanup(); now.me = 'rui'; await draw(undefined); expect(region()).not.toBeNull();
});
