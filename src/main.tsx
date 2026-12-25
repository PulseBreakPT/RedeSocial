import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider, type RouteObject } from 'react-router';
import { connect } from './api/backend';
import { queryClient } from './api/queries';
import { Shell } from './layout/Shell';
import { Crash, Splash } from './layout/Splash';
import { loadLang } from './lib/i18n';
import { shine } from './lib/largo';
import { applyPrefs, watchPrefs } from './lib/prefs';
import { restore, startPwa } from './lib/pwa';
import { appRoutes, entryRoute, openRoutes } from './routes';
import './theme/global.css';

if (import.meta.env.DEV) void import('virtual:stylex:runtime' as string);

applyPrefs(); watchPrefs(); startPwa(); shine();
addEventListener('visibilitychange', shine);
await Promise.all([loadLang(), connect().then(restore)]);

const router = createBrowserRouter([
  ...[entryRoute, ...openRoutes].map((r) => ({ ...r, HydrateFallback: Splash, ErrorBoundary: Crash }) as RouteObject),
  { path: '/', Component: Shell, HydrateFallback: Splash, ErrorBoundary: Crash, children: appRoutes },
], { basename: import.meta.env.BASE_URL });

// O gesto de voltar anda ao contrário: a página nova entra pela esquerda.
addEventListener('popstate', () => { const d = document.documentElement.dataset; d.volta = '1'; setTimeout(() => { delete d.volta; }, 500); });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>
  </StrictMode>,
);
