// Ligação entre a interface e o servidor: cache, atualizações otimistas e tempo real.
import {
  infiniteQueryOptions, QueryClient, queryOptions, useMutation, useQuery, useQueryClient, type InfiniteData,
} from '@tanstack/react-query';
import { useEffect } from 'react';
import { toast } from '../ui/toast';
import * as api from './server';
import type { Comment, FeedScope, Friendship, Page, Person, Post } from './types';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: false },
    mutations: { onError: (e) => toast(e.message) },
  },
});

export const q = {
  me: queryOptions({ queryKey: ['me'], queryFn: api.getMe, staleTime: Infinity }),
  feed: (scope: FeedScope) => infiniteQueryOptions({
    queryKey: ['posts', 'feed', scope], queryFn: ({ pageParam }) => api.getFeed(scope, pageParam),
    initialPageParam: 0, getNextPageParam: (last) => last.next,
  }),
  posts: (filter: { author?: string; group?: string; saved?: boolean }) =>
    queryOptions({ queryKey: ['posts', 'list', filter], queryFn: () => api.getPostsBy(filter) }),
  post: (id: string) => queryOptions({ queryKey: ['posts', 'one', id], queryFn: async () => [await api.getPost(id)] }),
  reels: queryOptions({ queryKey: ['reels'], queryFn: api.getReels }),
  people: queryOptions({ queryKey: ['people'], queryFn: api.getPeople }),
  person: (id: string) => queryOptions({ queryKey: ['people', id], queryFn: () => api.getPerson(id) }),
  groups: queryOptions({ queryKey: ['groups'], queryFn: api.getGroups }),
  chats: queryOptions({ queryKey: ['chats'], queryFn: api.getChats }),
  chat: (id: string) => queryOptions({ queryKey: ['chats', id], queryFn: () => api.getChat(id) }),
  notices: queryOptions({ queryKey: ['notices'], queryFn: api.getNotices }),
  search: (text: string) => queryOptions({ queryKey: ['posts', 'search', text], queryFn: () => api.search(text) }),
};

/** A pessoa com sessão iniciada. Só se usa dentro da aplicação, onde existe sempre. */
export const useMe = (): Person => useQuery(q.me).data!;

type Cached = InfiniteData<Page<Post>> | Post[] | { posts: Post[] } | undefined;

/** Altera uma publicação em todas as listas em cache onde ela apareça. */
export function patchPost(client: QueryClient, id: string, fn: (p: Post) => Post) {
  const each = (list: Post[]) => list.map((p) => (p.id === id ? fn(p) : p));
  client.setQueriesData<Cached>({ queryKey: ['posts'] }, (data) => {
    if (!data) return data;
    if (Array.isArray(data)) return each(data);
    if ('pages' in data) return { ...data, pages: data.pages.map((pg) => ({ ...pg, items: each(pg.items) })) };
    return { ...data, posts: each(data.posts) };
  });
}

/** Mostra já o resultado e, se o servidor recusar, volta a ler a verdade. */
function useOptimisticPost<V extends { id: string }>(send: (v: V) => Promise<unknown>, apply: (p: Post, v: V) => Post) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: send,
    onMutate: async (v: V) => {
      await client.cancelQueries({ queryKey: ['posts'] });
      patchPost(client, v.id, (p) => apply(p, v));
    },
    onError: (e: Error) => { toast(e.message); void client.invalidateQueries({ queryKey: ['posts'] }); },
  });
}

export const useLike = () => useOptimisticPost(
  ({ id, on }: { id: string; on: boolean }) => api.setLike(id, on),
  (p, { on }) => (p.liked === on ? p : { ...p, liked: on, likes: p.likes + (on ? 1 : -1) }));

export const useSave = () => {
  const client = useQueryClient();
  const m = useOptimisticPost(({ id, on }: { id: string; on: boolean }) => api.setSaved(id, on), (p, { on }) => ({ ...p, saved: on }));
  return (id: string, on: boolean) => m.mutate({ id, on }, {
    onSuccess: () => {
      toast(on ? 'Guardada. Encontras em Guardados.' : 'Retirada dos guardados.');
      void client.invalidateQueries({ queryKey: ['posts', 'list', { saved: true }] });
    },
  });
};

export const useVote = () => useOptimisticPost(
  ({ id, option }: { id: string; option: string }) => api.vote(id, option),
  (p, { option }) => p.poll ? {
    ...p, poll: { mine: option, options: p.poll.options.map((o) => ({ ...o, votes: o.votes + Number(o.id === option) - Number(o.id === p.poll!.mine) })) },
  } : p);

export const useCommentLike = () => useOptimisticPost(
  ({ id, comment, on }: { id: string; comment: string; on: boolean }) => api.setCommentLike(id, comment, on),
  (p, { comment, on }) => ({ ...p, comments: p.comments.map((x) => (x.id === comment ? { ...x, liked: on, likes: x.likes + (on ? 1 : -1) } : x)) }));

export function useAddComment(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (text: string) => api.addComment(id, text),
    onSuccess: (c: Comment) => patchPost(client, id, (p) => ({ ...p, comments: [...p.comments, c] })),
  });
}

/** Mutação simples que, no fim, volta a ler as listas indicadas. */
export function useSend<V, R>(send: (v: V) => Promise<R>, ...keys: string[]) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: () => Promise.all(keys.map((k) => client.invalidateQueries({ queryKey: [k] }))),
  });
}

export function useFriendship() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => api.setFriendship(id, on),
    onMutate: ({ id, on }) => {
      const next = (p: Person): Person => p.id !== id ? p : { ...p, friendship: (!on ? 'nenhum' : p.friendship === 'recebido' ? 'amigo' : 'enviado') as Friendship };
      client.setQueryData(q.people.queryKey, (list) => list?.map(next));
      client.setQueryData(q.person(id).queryKey, (p) => p && next(p));
    },
    onSettled: () => { void client.invalidateQueries({ queryKey: ['posts'] }); void client.invalidateQueries({ queryKey: ['people'] }); },
  });
}

/** Liga os eventos do servidor à cache. */
export function useRealtime() {
  const client = useQueryClient();
  useEffect(() => api.onEvent((topic) => void client.invalidateQueries(topic === 'all' ? {} : { queryKey: [topic] })), [client]);
}
