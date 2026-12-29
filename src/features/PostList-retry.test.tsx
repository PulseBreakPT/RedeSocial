import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Post } from '../../core/types';
import { queryClient } from '../api/queries';
import { back } from '../lib/back';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../api/backend', async real => ({ ...await real<typeof import('../api/backend')>(), rpc }));
vi.mock('./PostCard', () => ({ PostCard: ({ post }: { post: Post }) => <article>{post.text}</article> }));

type Fire = (entries: { isIntersecting: boolean }[]) => void;
const observers = new Set<Fire>();
const hit = () => act(() => { [...observers].forEach(fn => fn([{ isIntersecting: true }])); });
const post = (id: string) => ({ id, text: 'Publicação fictícia ' + id, status: 'publicado', seen: false } as Post);
const pages = (next?: string) => ({ items: [post('um')], ...(next && { next }) });
const feed = async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('IntersectionObserver', class {
    constructor(private callback: Fire) {}
    observe() { observers.add(this.callback); }
    disconnect() { observers.delete(this.callback); }
  });
  const { Feed } = await import('./PostList');
  render(<QueryClientProvider client={queryClient}><Feed scope="grupos" /></QueryClientProvider>);
};
afterEach(() => {
  cleanup(); queryClient.clear(); vi.clearAllMocks(); vi.unstubAllGlobals(); observers.clear(); back.to = undefined;
});
const nextCalls = () => rpc.mock.calls.filter(([op, i]) => op === 'getFeed' && i.after === 'dois');

it('mantém a primeira página, suspende paginação automática após falha e permite repetir a página seguinte', async () => {
  let failed = false;
  rpc.mockImplementation(async (op, i) => {
    if (op !== 'getFeed') return undefined;
    if (!i.after) return pages('dois');
    if (!failed) { failed = true; throw new Error('Rede interrompida.'); }
    return { items: [post('dois')] };
  });
  await feed();
  await screen.findByText('Publicação fictícia um');
  await waitFor(() => expect(observers.size).toBe(1));
  hit();
  await waitFor(() => expect(queryClient.getQueryState(['posts','getFeed',{scope:'grupos'},'paginas'])?.status).toBe('error'));
  expect(screen.getByText('Publicação fictícia um')).toBeTruthy();
  expect(screen.queryByText('Já viste as novidades.')).toBeNull();
  const error = await screen.findByRole('alert');
  expect(error.textContent).toContain('Rede interrompida.');
  expect(observers.size).toBe(0);
  hit(); expect(nextCalls()).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' }));
  await screen.findByText('Publicação fictícia dois');
  expect(screen.getByText('Publicação fictícia um')).toBeTruthy();
  expect(nextCalls()).toHaveLength(2);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByText('Já viste as novidades.')).toBeTruthy();
});

it('não apresenta o fim como confirmado se a atualização em segundo plano falhar', async () => {
  rpc.mockResolvedValueOnce(pages()).mockRejectedValueOnce(new Error('Atualização indisponível.')).mockResolvedValueOnce(pages());
  await feed();
  await screen.findByText('Já viste as novidades.');
  await act(async () => { await queryClient.refetchQueries({ queryKey: ['posts','getFeed'] }); });
  expect(screen.getByText('Publicação fictícia um')).toBeTruthy();
  expect((await screen.findByRole('alert')).textContent).toContain('Atualização indisponível.');
  expect(screen.queryByText('Já viste as novidades.')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' }));
  await screen.findByText('Já viste as novidades.');
  expect(rpc.mock.calls).toHaveLength(3);
  expect(screen.queryByRole('alert')).toBeNull();
});

it('a recuperação da posição também para depois de uma falha', async () => {
  back.to = { at: '/inicio', y: 120, post: 'dois' };
  let failed = false;
  rpc.mockImplementation(async (op, i) => {
    if (op !== 'getFeed') return undefined;
    if (!i.after) return pages('dois');
    if (!failed) { failed = true; throw new Error('Rede interrompida.'); }
    return { items: [post('dois')] };
  });
  await feed();
  expect((await screen.findByRole('alert')).textContent).toContain('Rede interrompida.');
  expect(nextCalls()).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' }));
  await screen.findByText('Publicação fictícia dois');
  expect(nextCalls()).toHaveLength(2);
});
