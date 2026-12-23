import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { q, queryClient } from './api/queries';
import { Shell } from './layout/Shell';
import { Crash, Splash } from './layout/Splash';
import { applyTheme } from './lib/theme';
import { appRoutes, entryRoute } from './routes';
import './theme/global.css';

if (import.meta.env.DEV) void import('virtual:stylex:runtime' as string);

applyTheme();
await queryClient.prefetchQuery(q.me);

const router = createBrowserRouter([
  { ...entryRoute, HydrateFallback: Splash, ErrorBoundary: Crash },
  { path: '/', Component: Shell, HydrateFallback: Splash, ErrorBoundary: Crash, children: appRoutes },
], { basename: import.meta.env.BASE_URL });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>
  </StrictMode>,
);
