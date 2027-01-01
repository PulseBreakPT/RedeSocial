// @vitest-environment jsdom
import { act, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Person, Post } from '../../core/types';
import { rpc } from '../api/backend';
import { toast } from '../ui/toast';
import type { Item } from '../ui/Menu';
import { adjustItems, audienceItems } from './PostExtra';
import { clearDraftSession } from '../lib/sessionDrafts';

vi.mock('../api/backend', async original => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn() }));
vi.mock('../ui/toast', () => ({ toast: vi.fn() }));

afterEach(() => { vi.resetAllMocks(); });
const calls = () => vi.mocked(rpc).mock.calls.filter(([op]) => op === 'editPost');
const line = (list: ReturnType<typeof adjustItems>, label: string) => list.find((k): k is Item => !!k && k.label === label)!;
/** Entra em «Quem pode comentar» e devolve o que lá está. */
const comments = (post = example()) => { const more = line(adjustItems(post), 'Quem pode comentar').more as Item[]; return (label: string) => line(more, label).run!(); };
function example(id = 'publicacao-ficticia') {
  const author: Person = { id: 'eu', handle: 'eu', name: 'Pessoa fictícia', tone: 0, online: false, verified: false, bio: '', friendship: 'eu', following: false, followsMe: false, close: false };
  const post: Post = { id, author, co: [], at: Date.now(), edited: false, text: 'Publicação de teste', audience: 'amigos', status: 'publicado', media: [], question: false, short: false, reposts: 0, reposted: false, counts: {}, likes: 0, friendsWho: [], saved: false, commentCount: 0, top: [], canComment: true, ai: false, sensitive: false, pinned: false, views: 0, why: [], canModerate: false, coAsked: false, tagAsked: false, answered: false, seen: false, canDuet: false };
  return post;
}
it('os ajustes são linhas do menu, com a escolha de quem comenta num nível dele', () => {
  const list = adjustItems(example()).filter((k): k is Item => !!k); expect(list.map((k) => k.label)).toEqual(['Quem pode comentar', 'Esconder o número de reações', 'Esconder de…', 'Marcar pessoas', 'Ver como outra pessoa', 'Duplicar como rascunho']); expect(list.every((k) => k.icon && (k.run || k.more))).toBe(true);
});
it('quem pode ver mostra o que está escolhido e só guarda o que muda', async () => {
  vi.mocked(rpc).mockResolvedValue({} as never); const list = audienceItems(example()); expect(list.filter((k) => k && k.on)).toHaveLength(1); line(list, 'Amigos').run!(); expect(calls()).toHaveLength(0); line(list, 'Público').run!(); await waitFor(() => expect(toast).toHaveBeenCalledWith('Já mudámos quem pode ver.')); expect(calls()[0]![1]).toEqual({ id: 'publicacao-ficticia', audience: 'publico' });
});
it('um erro não se dá por guardado, e pode tentar-se outra vez', async () => {
  vi.mocked(rpc).mockRejectedValueOnce(new Error('Ligação interrompida.')).mockResolvedValueOnce({} as never); const pick = comments();
  pick('Amigos'); await waitFor(() => expect(toast).toHaveBeenCalledWith('Não foi possível confirmar a alteração. Verifica antes de tentar novamente.')); expect(toast).not.toHaveBeenCalledWith('Guardado.'); await act(async () => {});
  pick('Amigos'); await waitFor(() => expect(toast).toHaveBeenCalledWith('Guardado.')); expect(calls().map((k) => k[1])).toEqual([{ id: 'publicacao-ficticia', comments: 'amigos' }, { id: 'publicacao-ficticia', comments: 'amigos' }]);
});
it('enquanto um pedido não acaba não sai outro da mesma publicação, mesmo abrindo o menu de novo; outra publicação não fica à espera', async () => {
  let finish!: (value: unknown) => void; vi.mocked(rpc).mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }) as never).mockResolvedValue({} as never);
  comments()('Amigos'); comments()('Ninguém'); expect(calls()).toHaveLength(1); expect(toast).toHaveBeenCalledWith('A guardar…');
  comments(example('outra-publicacao'))('Ninguém'); expect(calls()).toHaveLength(2); await act(async () => finish({})); comments()('Ninguém'); expect(calls()).toHaveLength(3); await act(async () => {});
});
it('separa a gravação por sessão e não liberta a seguinte ao concluir a anterior', async () => {
  let first!: (value: unknown) => void, second!: (value: unknown) => void; vi.mocked(rpc).mockReturnValueOnce(new Promise((resolve) => { first = resolve; }) as never).mockReturnValueOnce(new Promise((resolve) => { second = resolve; }) as never).mockResolvedValue({} as never);
  const velho = comments(); velho('Amigos'); clearDraftSession(false); velho('Ninguém'); expect(calls()).toHaveLength(1); comments()('Ninguém'); expect(calls()).toHaveLength(2);
  await act(async () => first({})); expect(toast).not.toHaveBeenCalledWith('Guardado.'); comments()('Amigos'); expect(calls()).toHaveLength(2); await act(async () => second({})); expect(toast).toHaveBeenCalledWith('Guardado.'); comments()('Amigos'); expect(calls()).toHaveLength(3); await act(async () => {});
});
