/** O que se guarda ao sair: a página, a altura, a publicação que estava à vista e a hora a que o feed se abriu. Nunca o que ela diz. */
export type Spot = { at: string; y: number; post?: string | undefined; top?: number; since?: string | undefined };
export const SPOT = 'largo:sitio', here = () => location.pathname + location.search + (history.state?.key ?? '');
/** Só existe quando a página foi recarregada, ou quando se volta de outro site, e até se chegar ao sítio. */
export const back: { to?: Spot | undefined } = {};
try {
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined, kept = JSON.parse(sessionStorage.getItem(SPOT) ?? 'null') as Spot | null;
  if (kept?.at === here() && nav && nav.type !== 'navigate') back.to = kept;
} catch { /* abre no topo */ }
