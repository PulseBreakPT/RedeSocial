// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { Chat, Common, Me, Person, Post, Pulse, Signals } from '../../core/types';
import { q } from '../api/queries';
import { writingNow } from '../layout/live';
import { chatNews, chatStatus, inboxWords, whoIn } from './chat-lib';
import EmComum from './EmComum';
import { Pulso } from './Pulso';
import { freshWords, signalWords } from './signal-words';

vi.mock('../api/backend', async (original) => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn(() => new Promise(() => {})) }));
const who = (id: string, extra: Partial<Person> = {}): Person => ({ id, handle: id, name: `${id} Apelido`, tone: 0, online: false, verified: false, bio: '', friendship: 'amigo', following: false, followsMe: false, close: false, ...extra });
const me = { ...who('eu', { friendship: 'eu' }), minor: false, settings: {} } as unknown as Me;
const chat = (k: Partial<Chat> = {}) => ({ id: 'c', name: 'Ana Apelido', isGroup: false, kind: 'privada', people: [who('Ana')], nicks: {}, members: 2, unread: 0, mentioned: false, ...k }) as unknown as Chat;
function draw(node: ReactNode, data: [readonly unknown[], unknown][]) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } }); client.setQueryData(q('getMe').queryKey, me); for (const [k, v] of data) client.setQueryData(k, v);
  return render(<QueryClientProvider client={client}><MemoryRouter>{node}</MemoryRouter></QueryClientProvider>).container;
}
afterEach(cleanup);

it('numa publicação diz duas coisas no máximo, com o que me toca à frente, e nada quando não há nada', () => {
  const say = (signals?: Signals, poll?: object) => signalWords({ ...(signals && { signals }), ...(poll && { poll }) } as Post).map((k) => k.text);
  expect(say()).toEqual([]); expect(say({ since: 1, fresh: 3 })).toEqual([]);
  expect(say({ toMe: 2, talking: 4, hot: 32, spoke: true })).toEqual(['2 respostas novas para ti', '4 pessoas estão a comentar']);
  expect(say({ hot: 32, spoke: true })).toEqual(['32 reações na última hora', 'Já comentaste']); expect(say({ voted: 1 }, {})).toEqual(['1 amigo teu já votou']); expect(say({ voted: 1 })).toEqual([]);
  expect(freshWords({ signals: { fresh: 5 } } as Post)).toBe('5 novos'); expect(freshWords({} as Post)).toBe('');
});
it('numa conversa diz uma coisa de cada vez', () => {
  expect(chatNews(chat())).toBe(''); expect(chatNews(chat({ unread: 3, missed: 2, mentions: 3 }))).toBe('2 chamadas não atendidas'); expect(chatNews(chat({ unread: 3, mentions: 3 }))).toBe('3 menções');
  expect(chatNews(chat({ unread: 3, files: { foto: 2, audio: 1 } }))).toBe('2 fotografias e 1 áudio'); expect(chatNews(chat({ unread: 1, files: { foto: 1 } }))).toBe('');
  expect(chatNews(chat({ reacted: 3 }))).toBe('3 reações novas às tuas mensagens');
});
it('a caixa resume-se numa linha, sem as silenciadas e sem zeros', () => {
  expect(inboxWords([])).toBe(''); expect(inboxWords([chat({ unread: 9, muted: true })])).toBe(''); expect(inboxWords([chat({ unread: 2 })])).toBe('2 mensagens novas de Ana Apelido');
  expect(inboxWords([chat({ unread: 2, mentions: 3 }), chat({ unread: 10 }), chat({ owed: 1 })])).toBe('12 mensagens em 2 conversas · 3 menções · 1 por responder');
});
it('num grupo escreve quem está a escrever, e cada pessoa sai quando para ou envia', () => {
  const g = chat({ isGroup: true, kind: 'grupo' as never, members: 4, people: [who('João', { online: true }), who('Ana'), who('Eva')] }), T = 1000;
  let l = writingNow({}, 'c', { add: 'João' }, T); expect(chatStatus(g, l.c)).toBe('João está a escrever…'); l = writingNow(l, 'c', { add: 'Ana' }, T + 3000); expect(chatStatus(g, l.c)).toBe('João e Ana estão a escrever…');
  expect(chatStatus(g, writingNow(l, 'c', { drop: 'Ana' }, T + 3000).c)).toBe('João está a escrever…'); expect(chatStatus(g, writingNow(l, 'c', {}, T + 6000).c)).toBe('Ana está a escrever…'); expect(writingNow(l, 'c', {}, T + 9000)).toEqual({});
  expect(whoIn(g)).toBe('1 de 4 online · João, Ana, Eva e tu');
});
it('o resumo do dia só aparece com alguma coisa para contar', () => {
  const day = (p: Pulse, groups: object[] = []) => draw(<Pulso />, [[q('getPulse').queryKey, p], [q('getReels', {}).queryKey, []], [q('getGroups').queryKey, groups], [q('getEvents', { when: 'futuros' }).queryKey, []], [q('getBirthdays').queryKey, []]]);
  expect(day({}).textContent).toBe(''); cleanup();
  day({ replied: { n: 3, who: [who('Ana')] }, story: { views: 12, reactions: 3 } }, [{ id: 'g1', joined: true, fresh: 2 }, { id: 'g2', joined: true }, { id: 'g3', joined: false, fresh: 9 }]);
  expect(screen.getByRole('link', { name: /3 pessoas responderam-te hoje/ }).getAttribute('href')).toBe('/notificacoes'); expect(screen.getByRole('link', { name: /1 comunidade com novidades/ }).getAttribute('href')).toBe('/grupos/g1'); expect(screen.getByRole('button', { name: '12 pessoas viram a tua história · 3 reações' })).toBeTruthy();
});
it('no perfil conta o que há em comum, e sem nada não mostra o cartão', () => {
  const show = (k: Common) => draw(<EmComum who={who('Rui')} />, [[q('getCommon', { who: 'Rui' }).queryKey, k]]).textContent;
  expect(show({})).toBe(''); cleanup(); const text = show({ groups: { n: 3, names: ['A', 'B'], id: 'g' }, followers: { n: 2, who: [who('João'), who('Marta')] }, city: 'Faro', unseen: 1 });
  for (const k of ['João e Marta seguem este perfil', 'Pertencem às mesmas 3 comunidades', 'Também é de Faro', '1 publicação por ver']) expect(text).toContain(k);
});
