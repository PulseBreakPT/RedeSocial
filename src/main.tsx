import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider, type RouteObject } from 'react-router';
import { connect } from './api/backend';
import { queryClient } from './api/queries';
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
prefetch(location.pathname.slice(import.meta.env.BASE_URL.length - 1), !document.documentElement.dataset.abre?.startsWith('dentro'));
const root = createRoot(document.getElementById('root')!);
await connect().then(restore).catch((e: unknown) => { root.render(<Splash {...(!renew(e) && { error: 'A página não abriu, desculpa. O que escreveste e guardaste não se perdeu.', retry: () => location.reload() })} />); throw e; });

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
void import('./ui/tip').then((m) => m.startTips()).catch(() => {});
void import('./ui/native').then((m) => m.startOwn()).catch(() => {});
