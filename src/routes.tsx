// Cada página é um ficheiro à parte: o arranque traz só a moldura e o que se vê primeiro.
import type { ComponentType } from 'react';
import type { RouteObject } from 'react-router';

type Loader = () => Promise<{ default: ComponentType }>;
const events = () => import('./pages/Events'), group = () => import('./pages/GroupPage'), live = () => import('./pages/Live'), market = () => import('./pages/Market'), messages = () => import('./pages/Messages'), settings = () => import('./pages/Settings');
const ENTRIES: [string, Loader][] = [
  ['', () => import('./pages/Home')], ['videos', () => import('./pages/Videos')], ['explorar', () => import('./pages/Explore')], ['pesquisa', () => import('./pages/Search')], ['etiqueta/:tag', () => import('./pages/Tag')], ['p/:id', () => import('./pages/PostPage')],
  ['perfil/:id', () => import('./pages/Profile')], ['amigos', () => import('./pages/Friends')], ['guardados', () => import('./pages/Saved')], ['memorias', () => import('./pages/Memories')], ['notificacoes', () => import('./pages/Notices')],
  ['grupos', () => import('./pages/Groups')], ['grupos/:id', group], ['grupos/:id/gestao', () => group().then((m) => ({ default: m.GroupManage }))], ['grupos/:id/canais/:chat', () => group().then((m) => ({ default: m.Channel }))],
  ['eventos', events], ['eventos/:id', () => events().then((m) => ({ default: m.EventPage }))], ['mensagens', messages], ['mensagens/:id', messages], ['convite/:code', () => import('./pages/Invite')], ['diretos', live], ['direto/:id', () => live().then((m) => ({ default: m.LiveRoom }))],
  ['mercado', market], ['mercado/encomendas', () => market().then((m) => ({ default: m.Orders }))], ['mercado/:id', () => market().then((m) => ({ default: m.ListingPage }))], ['carteira', () => import('./pages/Wallet')], ['moderacao', () => import('./pages/Moderation')], ['definicoes', settings], ['definicoes/:sec', settings],
];
const lazy = (load: Loader) => async () => ({ Component: (await load()).default });
export const appRoutes: RouteObject[] = [...ENTRIES.map(([path, load]): RouteObject => (path ? { path, lazy: lazy(load) } : { index: true, lazy: lazy(load) })), { path: '*', lazy: lazy(() => import('./pages/NotFound')) }];
export const entryRoute: RouteObject = { path: 'entrar', lazy: lazy(() => import('./pages/Entry')) };
/** Traz o código da página quando o rato passa pela ligação. Se falhar, a navegação volta a tentar. */
export function prefetch(to: string) {
  const parts = to.split(/[?#]/)[0]!.split('/').filter(Boolean), hit = ENTRIES.find(([p]) => { const k = p.split('/').filter(Boolean); return k.length === parts.length && k.every((x, i) => x[0] === ':' || x === parts[i]); });
  void hit?.[1]().catch(() => {});
}
