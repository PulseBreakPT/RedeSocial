import {localState} from './lib/workspaceStorage';
import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider, type RouteObject } from 'react-router';
import { connect } from './api/backend';
import { authQuery, q, queryClient } from './api/queries';
import { Shell } from './layout/Shell';
import { Crash, Splash } from './layout/Splash';
import { shine } from './lib/largo';
import { applyPrefs, watchPrefs } from './lib/prefs';
import { restore, startPwa } from './lib/pwa';
import { renew } from './lib/renew';
import { clearPrivateBrowserState } from './lib/privateBrowser';
import { appRoutes, entryRoute, openRoutes, prefetch } from './routes';
import './theme/global.css';

if (import.meta.env.DEV) void import('virtual:stylex:runtime' as string);

clearPrivateBrowserState(true); applyPrefs(); watchPrefs(); startPwa(); shine();
addEventListener('visibilitychange', shine);
// A página pede-se já, ao mesmo tempo que a sessão: uma depois da outra eram mais dois segundos numa rede fraca.
const initialPath = location.pathname.slice(import.meta.env.BASE_URL.length - 1);
const wasInside = document.documentElement.dataset.abre?.startsWith('dentro');
const plainEntry = initialPath === '/entrar' && !location.search && !location.hash;
prefetch(initialPath, !wasInside);
// /entrar é também o destino inicial da TWA. O histórico local só serve para
// adiantar código público; a sessão real continua a ser validada no servidor.
if (plainEntry) { try { if ((import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).getItem('largo:dentro')) prefetch('/'); } catch { /* sem armazenamento */ } }
const root = createRoot(document.getElementById('root')!);
await connect().then(restore).catch((e: unknown) => { root.render(<Splash {...(!renew(e) && { error: 'A página não abriu, desculpa. O que escreveste e guardaste não se perdeu.', retry: () => location.reload() })} />); throw e; });

// Sobrepõe a consulta do perfil confirmado ao carregamento da rota. Não lê
// dados privados antes da sessão, nem nas rotas legais ou de troca de conta.
if (queryClient.getQueryData(authQuery.queryKey)?.me && (plainEntry || (!openRoutes.some(r => r.path === initialPath.replace(/\/+$/, '')) && initialPath !== '/entrar'))) {
  if (plainEntry) prefetch('/');
  void queryClient.prefetchQuery(q('getMe'));
}

const router = createBrowserRouter([
  ...[entryRoute, ...openRoutes].map((r) => ({ ...r, HydrateFallback: Splash, ErrorBoundary: Crash }) as RouteObject),
  // Se uma página falhar, o menu continua lá para se ir a outra.
  { path: '/', Component: Shell, HydrateFallback: Splash, ErrorBoundary: Crash, children: [{ ErrorBoundary: Crash, children: appRoutes }] },
], { basename: import.meta.env.BASE_URL });

// O gesto de voltar anda ao contrário: a página nova entra pela esquerda.
addEventListener('popstate', () => { const d = document.documentElement.dataset; d.volta = '1'; setTimeout(() => { delete d.volta; }, 500); });

root.render(
  <StrictMode>
    <QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>
  </StrictMode>,
);
void import('./lib/place').then((m) => m.goBack()).catch(() => {});
const tips=()=>void import('./ui/tip').then(m=>m.startTips()).catch(()=>{});
if(!plainEntry||queryClient.getQueryData(authQuery.queryKey)?.me)tips();
else {const at=router.state.location.pathname,off=router.subscribe(s=>{if(s.location.pathname!==at){off();tips();}});}
void import('./ui/native').then((m) => m.startOwn()).catch(() => {});
