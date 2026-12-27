// Cada página é um ficheiro à parte: o arranque traz só a moldura e o que se vê primeiro.
import type { ComponentType } from 'react';
import { LAW } from './legal/links';
import type { RouteObject } from 'react-router';

type Loader = () => Promise<{ default: ComponentType }>;
const events = () => import('./pages/Events'), group = () => import('./pages/GroupPage'), live = () => import('./pages/Live'), messages = () => import('./pages/Messages'), settings = () => import('./pages/Settings');
const ENTRIES: [string, Loader][] = [
  ['', () => import('./pages/Home')], ['videos', () => import('./pages/Videos')], ['explorar', () => import('./pages/Explore')], ['pesquisa', () => import('./pages/Search')], ['etiqueta/:tag', () => import('./pages/Tag')], ['p/:id', () => import('./pages/PostPage')], ['som/:id', () => import('./pages/Sound')], ['atividade', () => import('./pages/Activity')], ['nos/:id', () => import('./pages/Us')], ['chamada/:code', () => import('./pages/CallLink')],
  ['perfil/:id', () => import('./pages/Profile')], ['amigos', () => import('./pages/Friends')], ['aniversarios', () => import('./pages/Birthdays')], ['guardados', () => import('./pages/Saved')], ['memorias', () => import('./pages/Memories')], ['arquivo', () => import('./pages/StoryArchive')], ['pergunta', () => import('./pages/Question')], ['notificacoes', () => import('./pages/Notices')],
  ['grupos', () => import('./pages/Groups')], ['grupos/:id', group], ['grupos/:id/gestao', () => group().then((m) => ({ default: m.GroupManage }))], ['grupos/:id/canais/:chat', () => group().then((m) => ({ default: m.Channel }))],
  ['eventos', events], ['eventos/:id', () => events().then((m) => ({ default: m.EventPage }))], ['mensagens', messages], ['mensagens/:id', messages], ['convite/:code', () => import('./pages/Invite')], ['diretos', live], ['direto/:id', () => live().then((m) => ({ default: m.LiveRoom }))],
  ['moderacao', () => import('./pages/Moderation')], ['administracao', () => import('./pages/Admin')], ['definicoes', settings], ['definicoes/:sec', settings],
];
const lazy = (load: Loader) => async () => ({ Component: (await load()).default });
export const appRoutes: RouteObject[] = [...ENTRIES.map(([path, load]): RouteObject => (path ? { path, lazy: lazy(load) } : { index: true, lazy: lazy(load) })), { path: '*', lazy: lazy(() => import('./pages/NotFound')) }];
const entry = () => import('./pages/Entry'), legal = () => import('./pages/Legal');
export const entryRoute: RouteObject = { path: 'entrar', lazy: lazy(entry) };
/** Abrem-se sem conta: textos legais e denúncia. */
// Denúncias, ajuda e licenças não carregam todos os textos legais nem as outras ferramentas.
const publicLoaders: Record<string, Loader> = {
  '/denunciar': () => import('./pages/Denounce'), '/ajuda': () => import('./pages/Help'), '/licencas': () => import('./pages/Licences'),
};
const openLoader = (path: string) => publicLoaders[path] ?? legal;
export const openRoutes: RouteObject[] = LAW().map(([path]) => ({ path, lazy: lazy(openLoader(path)) }));
/** Traz o código da página quando o rato passa pela ligação. Se falhar, a navegação volta a tentar. `out`: ainda ninguém entrou, por isso vai dar à entrada. */
export function prefetch(to: string, out = false) {
  if (out) { const path = to.split(/[?#]/)[0]!.replace(/\/+$/, ''); void (LAW().some(([p]) => p === path) ? openLoader(path) : entry)().catch(() => {}); return; }
  const parts = to.split(/[?#]/)[0]!.split('/').filter(Boolean), hit = ENTRIES.find(([p]) => { const k = p.split('/').filter(Boolean); return k.length === parts.length && k.every((x, i) => x[0] === ':' || x === parts[i]); });
  void hit?.[1]().catch(() => {});
}
