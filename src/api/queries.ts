import { infiniteQueryOptions, QueryCache, QueryClient, queryOptions, useInfiniteQuery, useMutation, useQuery, type InfiniteData } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { topicOf } from '../../core/topics';
import type { Page, Post, Topic } from '../../core/types';
import { back } from '../lib/back';
import { toast } from '../ui/toast';
import { auth, rpc, type AuthIn, type AuthOut, type In, type OpName, type Out } from './backend';
import type { AuthName } from '../../core/auth';

export type Failure = Error & { code?: string; offline?: boolean };
type Args<I> = I extends void ? [] : undefined extends I ? [I?] : [I];

const CLOSES = new Set<string>(['getPost', 'getComments', 'getThread'] satisfies OpName[]);
export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: (e, of) => {
    const { code } = e as Failure; if (code === 'entrar') void queryClient.invalidateQueries({ queryKey: ['auth'] });
    // O autor apagou ou fechou: a cópia que ainda estava em memória não fica no ecrã.
    if ((code === 'nada' || code === 'proibido') && CLOSES.has(of.queryKey[1] as string) && of.state.data !== undefined) of.setState({ ...of.state, data: undefined, dataUpdatedAt: 0 });
  } }),
  defaultOptions: { queries: { staleTime: 60_000, gcTime: 15 * 60_000, refetchOnWindowFocus: false, networkMode: 'always', retry: (n, e) => n < 2 && !!(e as Failure).offline }, mutations: { networkMode: 'always' } },
});

// ---------- leituras ----------
const key = (op: string, input?: unknown) => [topicOf(op), op, input ?? null] as const;
export const q = <K extends OpName>(op: K, ...input: Args<In<K>>) => queryOptions({ queryKey: key(op, input[0]), queryFn: () => rpc(op, ...input) as Promise<Out<K>> });
export const useGet = <K extends OpName>(op: K, ...input: Args<In<K>>) => useQuery(q(op, ...input));
/** Só pede quando `on` é verdade: caixas de diálogo, separadores e campos ainda vazios. */
export const useGetIf = <K extends OpName>(on: unknown, op: K, ...input: Args<In<K>>) => useQuery({ ...q(op, ...input), enabled: !!on });
/** Quem já apareceu numa lista, numa publicação ou num aviso já se conhece: a página dele abre logo com o nome e a cara, e o resto chega a seguir. */
export function met<T>(fits: (x: Record<string, unknown>) => boolean): T | undefined {
  const look = (d: unknown, deep: number): T | undefined => { if (!d || typeof d !== 'object' || deep > 6) return; if (!Array.isArray(d) && fits(d as Record<string, unknown>)) return d as T; for (const v of Object.values(d)) { const r = look(v, deep + 1); if (r) return r; } };
  for (const [, d] of queryClient.getQueriesData({})) { const r = look(d, 0); if (r) return r; }
}
type Paged = 'getFeed' | 'getPosts' | 'getShorts' | 'getFound' | 'getOutside';
/** Depois de recarregar, o «Para ti» vem pela mesma ordem: o que se viu há pouco não muda de sítio. */
const again = (op: string, i: object) => (op === 'getFeed' && (i as { scope?: string }).scope === 'paraTi' && back.to?.since ? `${back.to.since}~` : undefined);
export const pages = <K extends Paged>(op: K, input: Omit<In<K>, 'after'>) => infiniteQueryOptions({ queryKey: [...key(op, input), 'paginas'] as const, initialPageParam: undefined as string | undefined, queryFn: ({ pageParam }) => rpc(op, ...[{ ...input, after: pageParam ?? again(op, input) }] as unknown as Args<In<K>>) as Promise<Page<Post>>, getNextPageParam: (p: Page<Post>) => p.next });
export const usePages = <K extends Paged>(op: K, input: Omit<In<K>, 'after'>) => useInfiniteQuery(pages(op, input));

export const authQuery = queryOptions({ queryKey: ['auth'], queryFn: () => auth('state'), staleTime: 5 * 60_000 });
export const useAuth = () => useQuery(authQuery);
export const useMethods = () => useAuth().data!.methods;
/** Só dentro da moldura, onde a conta já está carregada. */
export const useMe = () => useGet('getMe').data!;

// ---------- escritas ----------
interface Then<I, O> { ok?: string; done?: (out: O, input: I) => void; quiet?: boolean; also?: Topic[] }
export const useDo = <K extends OpName>(op: K, o: Then<In<K>, Out<K>> = {}) => useMutation<Out<K>, Failure, In<K>>({
  mutationFn: (i) => rpc(op, ...[i] as unknown as Args<In<K>>),
  onSuccess: (out, input) => { touch(topicOf(op), ...o.also ?? []); if (o.ok) toast(o.ok); o.done?.(out, input); }, onError: (e) => { if (!o.quiet) toast(e.message); },
});
export const useAuthDo = <K extends AuthName>(op: K, o: Then<AuthIn<K>, AuthOut<K>> = {}) => useMutation<AuthOut<K>, Failure, AuthIn<K>>({
  mutationFn: (i) => auth(op, ...[i] as unknown as Args<AuthIn<K>>),
  onSuccess: (out, input) => { void queryClient.invalidateQueries({ queryKey: ['auth'] }); void queryClient.invalidateQueries({ queryKey: ['seguranca'] }); if (o.ok) toast(o.ok); o.done?.(out, input); }, onError: (e) => { if (!o.quiet) toast(e.message); },
});
/** Fora de um componente, ou quando o resultado não interessa. */
export const fire = <K extends OpName>(op: K, ...input: Args<In<K>>) => void send(op, input);
/** Mostra-se logo; se não resultar, `undo` põe tudo como estava e diz-se porquê. */
const send = <K extends OpName>(op: K, input: Args<In<K>>, undo?: () => void) => rpc(op, ...input).then((out) => { touch(topicOf(op)); return out; }, (e: Failure) => { undo?.(); if (undo || !e.offline) toast(e.message); });

// ---------- refrescar ----------
const waiting = new Set<Topic>(); let timer: ReturnType<typeof setTimeout> | undefined;
/** Junta pedidos próximos: um gesto e o aviso do servidor sobre esse gesto dão uma só leitura. */
export function touch(...topics: Topic[]) { topics.forEach((k) => waiting.add(k)); timer ??= setTimeout(() => { timer = undefined; const list = [...waiting]; waiting.clear(); for (const k of list) if (k === 'posts') void freshPosts(); else void queryClient.invalidateQueries({ queryKey: [k] }); }, import.meta.env.MODE === 'test' ? 0 : 90); }

// O que outras pessoas fizeram. Com o site fora da vista, só se atualiza já o que dá sinal cá fora; o resto espera que se volte.
const later = new Set<Topic>(), NOW: readonly Topic[] = ['notices', 'chats', 'me', 'rooms']; let waits = false;
const hidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';
/** Chegou uma mudança do servidor. */
export function heard(...topics: Topic[]) {
  if (!hidden()) { touch(...topics); return; }
  const soon = topics.filter((k) => NOW.includes(k)); if (soon.length) touch(...soon); topics.forEach((k) => { if (!NOW.includes(k)) later.add(k); });
  if (!waits && later.size) { waits = true; const on = () => { if (hidden()) return; document.removeEventListener('visibilitychange', on); waits = false; const all = [...later]; later.clear(); touch(...all); }; document.addEventListener('visibilitychange', on); }
}
const SHOWS_ONLINE = new Set<string>(['getPeople', 'getProfile', 'getChats', 'getChat'] satisfies OpName[]); let dots: ReturnType<typeof setTimeout> | undefined;
/** Alguém entrou ou saiu. Só muda a bolinha de quem está cá: aniversários, listas e sugestões ficam como estavam. */
export function presence() { dots ??= setTimeout(() => { dots = undefined; if (hidden()) { heard('people'); return; } void queryClient.invalidateQueries({ predicate: (x) => SHOWS_ONLINE.has(x.queryKey[1] as string) }); }, import.meta.env.MODE === 'test' ? 0 : 1500); }

type Pages = InfiniteData<Page<Post>, string | undefined>;
const steady = (k: readonly unknown[]) => k[1] === 'getFeed' || k[1] === 'getShorts';
/** O feed não muda de ordem debaixo dos olhos de quem lê: só se atualiza o que já lá está. */
async function freshPosts() {
  void queryClient.invalidateQueries({ queryKey: ['posts'], predicate: (x) => !steady(x.queryKey) }); void queryClient.invalidateQueries({ queryKey: ['search'] });
  const lists = queryClient.getQueriesData<Pages>({ queryKey: ['posts'], predicate: (x) => steady(x.queryKey) }), ids = [...new Set(lists.flatMap(([, d]) => d?.pages.flatMap((p) => p.items.map((i) => i.id)) ?? []))];
  for (let i = 0; i < ids.length; i += 60) { const part = ids.slice(i, i + 60), got = await rpc('getMany', { ids: part }).catch(() => undefined); if (!got) return; const now = new Map(part.map((id, k) => [id, got[k] ?? null])); mapPosts((p) => (now.has(p.id) ? now.get(p.id)! && { ...now.get(p.id)!, why: p.why, ...(p.part && { part: p.part }) } : p), steady); }
}
/** Aplica uma mudança a uma publicação onde quer que ela esteja em memória. Devolver nulo tira-a das listas. */
export function mapPosts(fn: (p: Post) => Post | null, which: (k: readonly unknown[]) => boolean = () => true) {
  const isPost = (v: object): v is Post => 'commentCount' in v && 'counts' in v;
  const walk = (v: unknown): unknown => { if (Array.isArray(v)) { let same = true; const out = v.map((x) => { const y = walk(x); if (y !== x) same = false; return y; }).filter((x) => x !== null || (same = false)); return same ? v : out; } if (typeof v !== 'object' || v === null) return v; if (isPost(v)) { const r = fn(v); if (r && r === v) { const quote = v.quote && walk(v.quote), repostOf = v.repostOf && walk(v.repostOf); return quote !== v.quote || repostOf !== v.repostOf ? { ...v, quote, repostOf } : v; } return r; } let out = v as Record<string, unknown>; for (const k of ['pages', 'items', 'posts'] as const) if (k in out) { const y = walk(out[k]); if (y !== out[k]) out = { ...out, [k]: y }; } return out; };
  queryClient.setQueriesData({ predicate: (x) => (x.queryKey[0] === 'posts' || x.queryKey[0] === 'search') && which(x.queryKey) }, walk);
}
const patch = (id: string, change: (p: Post) => Partial<Post>) => mapPosts((p) => (p.id === id ? { ...p, ...change(p) } : p));

export function keepPost(p: Post, on: boolean, box?: string) { patch(p.id, () => ({ saved: on })); void send('save', [{ id: p.id, on, ...(box && { box }) }], () => patch(p.id, () => ({ saved: p.saved }))).then((out) => { const fit = out?.fit; if (fit) toast(`Fica bem em «${fit.name}».`, { long: true, action: { label: 'Pôr lá', run: () => { keepPost(p, true, fit.id); toast(`Já está em «${fit.name}».`); } } }); }); if (!box) toast(on ? 'Guardado.' : 'Já não está nos guardados.', on ? { to: '/guardados' } : {}); }

// ---------- acontecimentos em direto ----------
let online = true; const ears = new Set<() => void>();
export const setOnline = (v: boolean) => { if (v !== online) { online = v; ears.forEach((l) => l()); } };
export const useOnline = () => useSyncExternalStore((l) => { ears.add(l); return () => ears.delete(l); }, () => online);
