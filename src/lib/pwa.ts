// Aplicação instalável: guarda o site para abrir sem rede, recebe avisos com ele fechado e lembra o que já se viu.
import { dehydrate, hydrate, type DehydratedState } from '@tanstack/react-query';
import { auth, DEMO } from '../api/backend';
import { authQuery, queryClient } from '../api/queries';
import { openIdb, type Idb } from './idb';
import { store } from './store';

interface Install extends Event { prompt(): Promise<void> }
/** O convite do navegador para instalar, quando existe. */
export const install = store<Install | null>(null);
export const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
/** Saiu uma versão nova enquanto a página estava aberta. */
export const newer = store(false);
/** Compara o ficheiro que está a correr com os que o sítio tem agora: se já não consta, há versão nova. */
async function check() {
  const mine = document.querySelector<HTMLScriptElement>('script[type=module][src]')?.src; if (!mine || newer.get() || !navigator.onLine) return;
  try { const r = await fetch(`${import.meta.env.BASE_URL}ficheiros.json`, { cache: 'no-store' }); if (!r.ok) return; const list = await r.json() as string[]; if (Array.isArray(list) && list.length && !list.some((f) => mine.endsWith(f))) newer.set(true); } catch { /* sem rede: fica para a próxima */ }
}
export function startPwa() {
  if (import.meta.env.PROD) { let last = Date.now(); const look = () => { if (document.visibilityState === 'visible' && Date.now() - last > 10 * 6e4) { last = Date.now(); void check(); } }; addEventListener('visibilitychange', look); setInterval(look, 30 * 6e4); addEventListener('vite:preloadError', () => void check()); }
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install.set(e as Install); }); addEventListener('appinstalled', () => install.set(null));
  if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
}
const bytes = (k: string) => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), (x) => x.charCodeAt(0));
export const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && import.meta.env.PROD;
export const pushState = async () => (canPush() ? !!await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() : false);
export async function setPush(on: boolean, key?: string) {
  if (on && await Notification.requestPermission() !== 'granted') return false;
  if (!canPush() || !key) return on; const m = (await navigator.serviceWorker.ready).pushManager, old = await m.getSubscription();
  if (!on) { if (old) { await auth('pushOff', { endpoint: old.endpoint }); await old.unsubscribe(); } return false; }
  await auth('pushOn', { sub: JSON.stringify(old ?? await m.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) })) }); return true;
}

// ---------- o que já se viu fica disponível sem rede ----------
const SKIP = new Set(['seguranca', 'mod', 'search']);
export async function restore() {
  if (DEMO || typeof indexedDB === 'undefined') return void await queryClient.prefetchQuery(authQuery);
  let db: Idb | undefined; try { db = await openIdb('largo-visto', ['visto']); } catch { /* navegação privada */ }
  const saved = await db?.get<{ user: string; state: DehydratedState }>('visto', 'tudo').catch(() => undefined);
  if (saved) { hydrate(queryClient, saved.state); void queryClient.invalidateQueries({ refetchType: 'none' }); }
  await queryClient.fetchQuery({ ...authQuery, staleTime: 0 }).catch(() => {});
  const me = queryClient.getQueryData(authQuery.queryKey)?.me; if (saved && saved.user !== me) queryClient.removeQueries({ predicate: (k) => k.queryKey[0] !== 'auth' });
  if (!me) return void await db?.clear('visto'); let timer = 0;
  const save = () => { timer = 0; const state = dehydrate(queryClient, { shouldDehydrateQuery: (k) => k.state.status === 'success' && !SKIP.has(String(k.queryKey[0])) }); void db?.write('visto', [['tudo', { user: me, state }]]).catch(() => {}); };
  queryClient.getQueryCache().subscribe((e) => { if (e.type === 'updated' && e.action.type === 'success') timer ||= window.setTimeout(save, 4000); });
}
