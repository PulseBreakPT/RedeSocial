// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { Chat, EventView, Happening, Me, Person, Post, Reel } from '../../core/types';
import { q } from '../api/queries';
import { typing } from '../layout/live';
import Novidades from './Novidades';
import { Aside } from './people';
import { PostCard } from './PostCard';

vi.mock('../api/backend', async (original) => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn(() => new Promise(() => {})) }));
vi.mock('../lib/seen', () => ({ useSeen: vi.fn() }));
const who = (id: string, extra: Partial<Person> = {}): Person => ({ id, handle: id, name: `${id} Apelido`, tone: 0, online: false, verified: false, bio: '', friendship: 'amigo', following: false, followsMe: false, close: false, ...extra });
const me = { ...who('eu', { friendship: 'eu' }), minor: false, settings: { autoplay: false, limite: 0 } } as unknown as Me;
const post = { id: 'p1', author: who('Sofia', { friendship: 'nenhum' }), co: [], at: Date.now(), edited: false, text: 'Olá', audience: 'publico', status: 'publicado', media: [], question: false, short: false, reposts: 0, reposted: false, counts: {}, likes: 0, friendsWho: [], saved: false, commentCount: 0, top: [], canComment: false, ai: false, sensitive: false, pinned: false, views: 0, why: ['É recente'], canModerate: false, coAsked: false, tagAsked: false, answered: false, seen: false, canDuet: false } satisfies Post;
let client: QueryClient;
function draw(node: ReactNode, fill: () => void = () => {}) {
  vi.stubGlobal('matchMedia', (k: string) => ({ matches: k.includes('prefers-reduced-motion'), addEventListener() {}, removeEventListener() {} }));
  client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } }); client.setQueryData(q('getMe').queryKey, me); fill();
  return render(<QueryClientProvider client={client}><MemoryRouter>{node}</MemoryRouter></QueryClientProvider>);
}
afterEach(() => { cleanup(); localStorage.clear(); typing.set({}); vi.unstubAllGlobals(); });
const reason = () => document.querySelector('[data-amigos]')?.textContent?.replace(/^[A-ZÁ-Ú]{1,4}(?=[A-ZÁ-Ú])/, '');

it('por cima da publicação diz que amigos comentaram, com o nome de quem é; quem reagiu só vem nomeado por baixo', () => {
  const show = (k: Partial<Post>) => { cleanup(); draw(<PostCard post={{ ...post, ...k }} />); return reason(); };
  expect(show({ talkers: { who: [who('Inês')], friends: 1 } })).toContain('Inês Apelido comentou isto');
  expect(show({ talkers: { who: [who('Inês'), who('Rui')], friends: 2 } })).toContain('Inês e Rui comentaram isto');
  expect(show({ likes: 5, friendsWho: [who('Rui'), who('Ana')], friendsLiked: 3 })).toBeUndefined(); expect(document.querySelector('[data-reacoes]')?.textContent).toContain('Rui, Ana e mais 3'); expect(document.querySelector('[data-quantidade]')).toBeNull();
  // Quem comentou e não é meu amigo não é razão, e fora do Início não se diz nada.
  expect(show({ talkers: { who: [who('Gil')], friends: 0 } })).toBeUndefined(); expect(show({ why: [], talkers: { who: [who('Inês')], friends: 1 } })).toBeUndefined();
});
it('debaixo do nome diz o que há em comum, e ao lado dos comentários mostra quem falou', () => {
  draw(<PostCard post={{ ...post, known: { friends: 3 } }} />); expect(screen.getByText('3 amigos em comum')).toBeTruthy(); cleanup();
  draw(<PostCard post={{ ...post, known: { friends: 3 } }} again />); expect(screen.queryByText('3 amigos em comum')).toBeNull(); cleanup();
  draw(<PostCard post={{ ...post, known: { friends: 0, group: { id: 'g', name: 'Correr Devagar' } } }} />); expect(screen.getByText('Também está em Correr Devagar')).toBeTruthy(); cleanup();
  const first = { id: 'c1', author: who('Inês'), text: 'Boa', at: Date.now(), edited: false, pinned: false, hidden: false, hideLikes: false, likes: 0, replies: [], canDelete: false, canPin: false, best: false, loved: false } as unknown as Post['top'][number];
  draw(<PostCard post={{ ...post, commentCount: 3, top: [first], talkers: { who: [who('Inês'), who('Rui'), who('Ana')], friends: 0 } }} />); expect(screen.queryByText('3 comentários')).toBeNull();
  expect(screen.getByText('Ver os 3 comentários').querySelectorAll('[data-cara]')).toHaveLength(2);
});
it('os Contactos dizem quantas mensagens novas há, quem está a escrever e quem tem história, sem mostrar conversas postas à parte', async () => {
  const chat = (id: string, p: string, extra: Partial<Chat> = {}) => ({ id, kind: 'privada', isGroup: false, people: [who(p)], unread: 2, name: p, lists: [], tone: 0, ...extra }) as unknown as Chat;
  draw(<Aside />, () => {
    client.setQueryData(q('getPeople').queryKey, ['Ana', 'Bia', 'Caio', 'Dora', 'Edu'].map((k) => who(k)) as never);
    client.setQueryData(q('getChats').queryKey, [chat('c1', 'Edu'), chat('c2', 'Bia', { secret: true }), chat('c3', 'Caio', { unread: 0 }), chat('c4', 'Ana', { locked: true })] as never);
    client.setQueryData(q('getReels', {}).queryKey, [{ author: who('Dora'), seen: false, stories: [{}] }, { author: who('Ana'), seen: true, stories: [{}] }] as unknown as Reel[] as never);
  });
  const names = () => screen.getAllByRole('button', { name: /^Falar com/ }).map((b) => b.textContent);
  expect(names()[0]).toContain('Edu Apelido2 mensagens novas'); expect(names().join()).toContain('Dora Apelidohistória nova'); expect(screen.getAllByText(/mensagens novas/)).toHaveLength(1); expect(screen.getAllByText('história nova')).toHaveLength(1);
  act(() => typing.set({ c3: { who: 'Caio', until: Date.now() + 5000 }, c2: { who: 'Bia', until: Date.now() + 5000 } })); expect(screen.getAllByText('a escrever…')).toHaveLength(1);
});
it('os próximos encontros mostram os amigos que vão, e a data diz-se uma vez só', () => {
  const e = (id: string, days: number, friends: Person[]) => ({ id, name: id, at: new Date().setHours(12, 0, 0, 0) + days * 864e5, mine: 'vou', friends, tone: 0 }) as unknown as EventView;
  draw(<Aside />, () => client.setQueryData(q('getEvents', { when: 'futuros' }).queryKey, [e('Favas', 2, [who('Duarte')]), e('Livro', 1, [who('Ana'), who('Bia')])] as never));
  expect(screen.queryByText(/faltam|amanhã/)).toBeNull(); expect(screen.getByText('Duarte vai')).toBeTruthy(); expect(screen.getByText('Ana e Bia vão')).toBeTruthy();
});
it('as novidades dos amigos dizem o que aconteceu, levam ao sítio certo e escondem-se por hoje', () => {
  const at = Date.now() - 3600e3, list: Happening[] = [{ kind: 'amizade', id: '1', who: who('Beatriz'), other: who('Zé', { friendship: 'nenhum' }), at }, { kind: 'fotografia', id: '2', who: who('Duarte'), at }, { kind: 'comunidade', id: '3', who: who('Sofia'), group: { id: 'horta', name: 'Horta do Bairro', tone: 0 }, at }, { kind: 'fotografia', id: '4', who: who('Rui'), at }];
  const fill = () => client.setQueryData(q('getHappenings').queryKey, list); draw(<Novidades />, fill); const box = within(screen.getByRole('list'));
  expect(box.getByRole('link', { name: /Beatriz e Zé agora são amigos/ }).getAttribute('href')).toBe('/perfil/Zé'); expect(box.getByRole('link', { name: /Duarte mudou de fotografia/ }).getAttribute('href')).toBe('/perfil/Duarte'); expect(box.getByRole('link', { name: /Sofia entrou em Horta do Bairro/ }).getAttribute('href')).toBe('/grupos/horta');
  expect(box.queryByText(/Rui mudou/)).toBeNull(); fireEvent.click(screen.getByRole('button', { name: 'Ver todas' })); expect(box.getByText(/Rui mudou/)).toBeTruthy(); expect(screen.getByRole('link', { name: 'Escolher se contam as tuas' }).getAttribute('href')).toBe('/definicoes/privacidade');
  fireEvent.click(screen.getByRole('button', { name: 'Esconder por hoje' })); expect(screen.queryByText('Novidades dos teus amigos')).toBeNull(); cleanup(); draw(<Novidades />, fill); expect(screen.queryByText('Novidades dos teus amigos')).toBeNull();
});
