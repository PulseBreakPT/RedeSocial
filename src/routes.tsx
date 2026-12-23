// Cada página é um ficheiro à parte: o arranque traz só a moldura e o que se vê primeiro.
import type { ComponentType } from 'react';
import type { RouteObject } from 'react-router';
import { q, queryClient } from './api/queries';

type Loader = () => Promise<{ default: ComponentType }>;
interface Entry { path: string; load: Loader; data?: (id: string) => void }

// Código e dados pedidos ao mesmo tempo, como os "EntryPoints" do Facebook.
const get = queryClient;
const ENTRIES: Entry[] = [
  { path: '', load: () => import('./pages/Home') },
  { path: 'pesquisa', load: () => import('./pages/Search') },
  { path: 'amigos', load: () => import('./pages/Friends'), data: () => void get.prefetchQuery(q.people) },
  { path: 'grupos', load: () => import('./pages/Groups'), data: () => void get.prefetchQuery(q.groups) },
  { path: 'grupos/:id', load: () => import('./pages/GroupPage'), data: (group) => { void get.prefetchQuery(q.groups); void get.prefetchQuery(q.posts({ group })); } },
  { path: 'mensagens', load: () => import('./pages/Messages'), data: () => void get.prefetchQuery(q.chats) },
  { path: 'mensagens/:id', load: () => import('./pages/Messages'), data: (id) => void get.prefetchQuery(q.chat(id)) },
  { path: 'notificacoes', load: () => import('./pages/Notices'), data: () => void get.prefetchQuery(q.notices) },
  { path: 'guardados', load: () => import('./pages/Saved'), data: () => void get.prefetchQuery(q.posts({ saved: true })) },
  { path: 'perfil/:id', load: () => import('./pages/Profile'), data: (author) => { void get.prefetchQuery(q.person(author)); void get.prefetchQuery(q.posts({ author })); } },
  { path: 'publicacao/:id', load: () => import('./pages/PostPage'), data: (id) => void get.prefetchQuery(q.post(id)) },
  { path: 'definicoes', load: () => import('./pages/Settings') },
];

const lazy = (load: Loader) => async () => ({ Component: (await load()).default });

export const appRoutes: RouteObject[] = [
  ...ENTRIES.map((e): RouteObject => (e.path ? { path: e.path, lazy: lazy(e.load) } : { index: true, lazy: lazy(e.load) })),
  { path: '*', lazy: lazy(() => import('./pages/NotFound')) },
];
export const entryRoute: RouteObject = { path: 'entrar', lazy: lazy(() => import('./pages/Entry')) };

export function prefetch(to: string) {
  const [first = '', id] = to.replace(/^\//, '').split(/[/?#]/);
  const entry = ENTRIES.find((e) => e.path === (id ? `${first}/:id` : first));
  if (!entry) return;
  void entry.load().catch(() => {}); // se falhar, a navegação volta a tentar e mostra o erro
  if (id || !entry.path.includes(':')) entry.data?.(id ?? '');
}
