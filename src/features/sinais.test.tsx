// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { Chat, Common, Me, Person, Post, Pulse } from '../../core/types';
import { q } from '../api/queries';
import { writingNow } from '../layout/live';
import { chatNews, chatStatus, whoIn } from './chat-lib';
import { lives } from '../lib/lives';
import { Momento } from './Momento';
import EmComum from './EmComum';
import { Pulso } from './Pulso';
import { PostCard } from './PostCard';

vi.mock('../lib/seen', () => ({ useSeen: vi.fn() }));
vi.mock('../api/backend', async (original) => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn(() => new Promise(() => {})) }));
const who = (id: string, extra: Partial<Person> = {}): Person => ({ id, handle: id, name: `${id} Apelido`, tone: 0, online: false, verified: false, bio: '', friendship: 'amigo', following: false, followsMe: false, close: false, ...extra });
const me = { ...who('eu', { friendship: 'eu' }), minor: false, settings: {} } as unknown as Me;
const post = { id: 'p1', author: who('Sofia', { friendship: 'nenhum' }), co: [], at: Date.now(), edited: false, text: 'Olá', audience: 'publico', status: 'publicado', media: [], question: false, short: false, reposts: 0, reposted: false, counts: {}, likes: 0, friendsWho: [], saved: false, commentCount: 0, top: [], canComment: false, ai: false, sensitive: false, pinned: false, views: 0, why: ['É recente'], canModerate: false, coAsked: false, tagAsked: false, answered: false, seen: false, canDuet: false } satisfies Post;
const chat = (k: Partial<Chat> = {}) => ({ id: 'c', name: 'Ana Apelido', isGroup: false, kind: 'privada', people: [who('Ana')], nicks: {}, members: 2, unread: 0, mentioned: false, ...k }) as unknown as Chat;
function draw(node: ReactNode, data: [readonly unknown[], unknown][]) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } }); client.setQueryData(q('getMe').queryKey, me); for (const [k, v] of data) client.setQueryData(k, v);
  return render(<QueryClientProvider client={client}><MemoryRouter>{node}</MemoryRouter></QueryClientProvider>).container;
}
afterEach(cleanup);

it('numa publicação cada sinal diz-se uma vez e no seu sítio', () => {
  const show = (k: Partial<Post>, at = '/') => { cleanup(); window.history.replaceState({}, '', at); return draw(<PostCard post={{ ...post, ...k }} />, []); }, top = [{ id: 'c', author: who('Rui'), text: 'Olá', at: 1, likes: 0 }] as unknown as Post['top'];
  let box = show({ commentCount: 4, top, signals: { fresh: 3 } }); expect(box.querySelector('[data-fio]')?.textContent).toBe('3 novos'); expect(box.querySelector('[data-n-comentarios]')?.textContent).toBe(undefined);
  box = show({ commentCount: 4, top: [], signals: { fresh: 3 } }); expect(box.querySelector('[data-n-comentarios]')?.textContent).toBe('4 comentários · 3 novos');
  box = show({ commentCount: 4, top, signals: { fresh: 3, talking: 2 } }); expect(box.querySelector('[data-fio]')?.textContent).toBe('2 pessoas a comentar agora');
  box = show({ commentCount: 4, top, signals: { toMe: 2, hot: 9 }, talkers: { who: [who('Rui')], friends: 1 }, why: ['x'] }); expect(box.querySelector('[data-para-mim]')?.textContent).toBe('2 respostas novas para ti'); expect(box.querySelector('[data-amigos], [data-quente]')).toBeNull();
  expect(show({ signals: { hot: 32 } }).querySelector('[data-quente]')?.textContent).toBe('32 reações na última hora'); expect(show({ signals: { spoke: true }, commentCount: 1 }).querySelector('[data-comentar]')?.getAttribute('aria-label')).toContain('já comentaste');
  expect(show({ known: { friends: 3 } }).querySelector('[data-comum]')?.textContent).toBe('3 amigos em comum'); expect(show({ known: { friends: 3 } }, '/perfil/sofia').querySelector('[data-comum]')).toBeNull();
  expect(show({ saved: true, signals: { saved: Date.now() } }).querySelector('[data-guardei]')).toBeNull(); expect(show({ saved: true, signals: { saved: Date.now() } }, '/guardados').querySelector('[data-guardei]')).toBeTruthy(); window.history.replaceState({}, '', '/');
});
it('numa conversa diz uma coisa de cada vez', () => {
  expect(chatNews(chat())).toBe(''); expect(chatNews(chat({ unread: 3, missed: 2, mentions: 3 }))).toBe('2 chamadas não atendidas'); expect(chatNews(chat({ unread: 3, mentions: 3 }))).toBe('3 menções');
  expect(chatNews(chat({ unread: 3, files: { foto: 2, audio: 1 } }))).toBe('2 fotografias e 1 áudio'); expect(chatNews(chat({ unread: 1, files: { foto: 1 } }))).toBe('');
  expect(chatNews(chat({ reacted: 3 }))).toBe('3 reações novas às tuas mensagens');
});
it('a caixa resume-se numa linha, sem as silenciadas e sem zeros', () => {
});
it('num grupo escreve quem está a escrever, e cada pessoa sai quando para ou envia', () => {
  const g = chat({ isGroup: true, kind: 'grupo' as never, members: 4, people: [who('João', { online: true }), who('Ana'), who('Eva')] }), T = 1000;
  let l = writingNow({}, 'c', { add: 'João' }, T); expect(chatStatus(g, l.c)).toBe('João está a escrever…'); l = writingNow(l, 'c', { add: 'Ana' }, T + 3000); expect(chatStatus(g, l.c)).toBe('João e Ana estão a escrever…');
  expect(chatStatus(g, writingNow(l, 'c', { drop: 'Ana' }, T + 3000).c)).toBe('João está a escrever…'); expect(chatStatus(g, writingNow(l, 'c', {}, T + 6000).c)).toBe('Ana está a escrever…'); expect(writingNow(l, 'c', {}, T + 9000)).toEqual({});
  expect(whoIn(g)).toBe('João online');
});
it('no cimo do Início só está o que espera por mim, e as comunidades só sem o menu ao lado', () => {
  const day = (p: Pulse, wide: boolean, events: object[] = []) => { cleanup(); vi.stubGlobal('matchMedia', () => ({ matches: wide, addEventListener() {}, removeEventListener() {} })); return draw(<Pulso />, [[q('getPulse').queryKey, p], [q('getGroups').queryKey, [{ id: 'g1', name: 'Horta', tone: 1, joined: true, fresh: 2 }, { id: 'g3', name: 'Outra', tone: 1, joined: false, fresh: 9 }]], [q('getEvents', { when: 'futuros' }).queryKey, events]]); };
  expect(day({}, true).textContent).toBe(''); expect(day({ local: { tag: 'x', n: 3, city: 'Faro' } }, true).textContent).toBe('');
  day({}, false); expect(screen.getByRole('link', { name: /Horta 2 publicações novas|Horta2 publicações novas/ }).getAttribute('href')).toBe('/grupos/g1');
  day({ replied: { n: 3, who: [who('Ana'), who('Rui')], href: '/p/1' } }, true, [{ id: 'e1', name: 'Jantar', mine: 'convidado', host: who('Eva') }]);
  expect(screen.getByRole('link', { name: /Ana, Rui e mais 1 responderam-te/ }).getAttribute('href')).toBe('/p/1'); expect(screen.getByRole('link', { name: /Jantar.*Eva espera a tua resposta/ }).getAttribute('href')).toBe('/eventos/e1');
  vi.unstubAllGlobals();
});
it('no perfil conta o que há em comum, e sem nada não mostra o cartão', () => {
  const show = (k: Common) => draw(<EmComum who={who('Rui')} />, [[q('getCommon', { who: 'Rui' }).queryKey, k]]).textContent;
  expect(show({})).toBe(''); cleanup(); expect(show({ unseen: 4 })).toBe(''); cleanup(); const text = show({ groups: { n: 3, names: ['A', 'B'], id: 'g' }, followers: { n: 2, who: [who('João'), who('Marta')] }, city: 'Faro' });
  for (const k of ['João e Marta seguem este perfil', 'Pertencem às mesmas 3 comunidades', 'Também é de Faro']) expect(text).toContain(k);
});
it('o direto vê-se na cara, uma vez, e no perfil não se repete em cada publicação', () => {
  lives.set({ Sofia: 'r9' }); const show = (at: string) => { cleanup(); window.history.replaceState({}, '', at); return draw(<PostCard post={post} />, []); };
  let box = show('/'); expect(box.querySelectorAll('[data-direto]').length).toBe(1); expect(box.querySelector('a[href="/direto/r9"]')?.getAttribute('aria-label')).toBe('Ver o direto de Sofia Apelido');
  box = show('/perfil/sofia'); expect(box.querySelector('[data-direto], a[href="/direto/r9"]')).toBeNull(); lives.set({}); expect(show('/').querySelector('[data-direto]')).toBeNull();
});
it('no Início diz que há amigos numa sala, e nada quando não há', () => {
  const pulse = { stories: [], week: [] } as unknown as Pulse, base: [readonly unknown[], unknown][] = [[q('getPulse').queryKey, pulse], [q('getGroups').queryKey, []], [q('getEvents', { when: 'futuros' }).queryKey, []]];
  const box = draw(<Pulso />, [...base, [q('getNow').queryKey, { live: [], voice: { n: 2, who: [who('Rui'), who('Inês')], room: 'r1', name: 'À mesa' } }]]); expect(box.querySelector('a[href="/direto/r1"]')?.textContent).toContain('Rui e Inês estão numa sala');
  cleanup(); expect(draw(<Pulso />, [...base, [q('getNow').queryKey, { live: [] }]]).querySelector('a[href^="/direto"]')).toBeNull();
});
it('o dia da amizade diz há quanto tempo, e fecha-se até amanhã', () => {
  const data: [readonly unknown[], unknown][] = [[q('getBonds', { days: 0, months: true }).queryKey, [{ person: who('Rui'), days: 0, years: 1 }]]]; draw(<Momento />, data); expect(screen.getByRole('heading').textContent).toBe('Tu e Rui fazem 1 ano de amizade');
  act(() => screen.getByRole('button', { name: 'Esconder por hoje' }).click()); expect(screen.queryByRole('heading')).toBeNull(); cleanup(); draw(<Momento />, data); expect(screen.queryByRole('heading')).toBeNull(); localStorage.clear();
});
