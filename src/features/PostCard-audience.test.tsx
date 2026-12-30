// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import type { Me, Person, Post } from '../../core/types';
import { q } from '../api/queries';
import { PostCard } from './PostCard';

vi.mock('../api/backend', async original => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn() }));
vi.mock('../lib/seen', () => ({ useSeen: vi.fn() }));
const author = { id: 'eu', handle: 'eu', name: 'Pessoa fictícia', tone: 0, friendship: 'amigo' } as Person;
const post = { id: 'sintetico', author, co: [], at: Date.now(), edited: false, text: 'Publicação fictícia', audience: 'publico', status: 'publicado', media: [], question: false, short: false, reposts: 0, reposted: false, counts: {}, likes: 0, friendsWho: [], saved: false, commentCount: 0, top: [], canComment: false, ai: false, sensitive: false, pinned: false, views: 0, why: [], canModerate: false, coAsked: false, tagAsked: false, answered: false, seen: false, canDuet: false } satisfies Post;

afterEach(() => { cleanup(); vi.clearAllMocks(); vi.unstubAllGlobals(); history.replaceState(null, '', '/'); });
function display(p: Post, path = '/') {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('prefers-reduced-motion'), addEventListener() {}, removeEventListener() {} }));
  history.replaceState(null, '', path);
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(q('getMe').queryKey, { ...author, settings: { autoplay: false } } as Me);
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><PostCard post={p} /></MemoryRouter></QueryClientProvider>);
}
it('não confunde a audiência técnica de uma publicação da comunidade com uma publicação pública', () => {
  display({ ...post, group: { id: 'grupo-ficticio', name: 'Comunidade fictícia' } }, '/grupos/grupo-ficticio');
  const group = screen.getByRole('img', { name: 'Publicação da comunidade' });
  expect(group.getAttribute('data-dica')).toBe('Publicação da comunidade');
  expect(screen.queryByRole('img', { name: 'Público' })).toBeNull();
});
it('mantém a audiência de uma publicação pessoal limitada a amigos próximos', () => {
  display({ ...post, audience: 'proximos' });
  expect(screen.getByRole('img', { name: 'Amigos próximos' }).getAttribute('data-dica')).toBe('Amigos próximos');
});
it('mantém a ligação para a comunidade quando vista fora da página do grupo', () => {
  display({ ...post, group: { id: 'grupo-ficticio', name: 'Comunidade fictícia' } });
  expect(screen.getByRole('link', { name: 'Comunidade fictícia' }).getAttribute('href')).toBe('/grupos/grupo-ficticio');
});
