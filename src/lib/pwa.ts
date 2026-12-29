// Aplicação instalável: guarda o site para abrir sem rede, recebe avisos com ele fechado e lembra o que já se viu.
import { auth, DEMO } from '../api/backend';
import { authQuery, queryClient } from '../api/queries';
import { openIdb } from './idb';
import { store } from './store';
import { pruneStoryDrafts } from './storyDrafts';

interface Install extends Event { prompt(): Promise<void> }
/** O convite do navegador para instalar, quando existe. */
export const install = store<Install | null>(null);
export const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
/** Saiu uma versão nova enquanto a página estava aberta. */
export const newer = store(false);
/** Compara o ficheiro que está a correr com os que o sítio tem agora: se já não consta, há versão nova. */
let checking = false;
export async function check() {
  const mine = document.querySelector<HTMLScriptElement>('script[type=module][src]')?.src; if (!mine || checking || newer.get() || !navigator.onLine) return;
  checking = true;
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 8000);
  try { const r = await fetch(`${import.meta.env.BASE_URL}ficheiros.json`, { cache: 'no-store', signal: controller.signal }); if (!r.ok) return; const list = await r.json() as string[]; if (Array.isArray(list) && list.length && !list.some((f) => mine.endsWith(f))) newer.set(true); } catch { /* sem rede ou tempo esgotado: fica para a próxima */ }
  finally { clearTimeout(timer); checking = false; }
}
export function startPwa() {
  if (import.meta.env.PROD) { let last = Date.now(); const look = () => { if (document.visibilityState === 'visible' && Date.now() - last > 10 * 6e4) { last = Date.now(); void check(); } }; addEventListener('visibilitychange', look); setInterval(look, 30 * 6e4); addEventListener('vite:preloadError', () => void check()); }
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install.set(e as Install); }); addEventListener('appinstalled', () => install.set(null));
  if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
}
const bytes = (k: string) => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), (x) => x.charCodeAt(0));
export const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && import.meta.env.PROD;
export const pushState = async () => {
  if(!canPush()||DEMO)return false;
  const sub=await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  return sub?(await auth('pushStatus',{endpoint:sub.endpoint})).on:false;
};
// ready não rejeita quando não existe um worker ativo. Limitar apenas a
// espera de prontidão (sem efeitos), nunca uma autorização ou alteração em curso.
async function readyForPush() {
  let timer: ReturnType<typeof setTimeout>;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Não foi possível preparar as notificações. Tenta novamente.')), 8000);
  });
  try { return await Promise.race([navigator.serviceWorker.ready, deadline]); }
  finally { clearTimeout(timer!); }
}
export async function setPush(on: boolean, key?: string) {
  if (!canPush() || !key || DEMO) return false;
  if (on && await Notification.requestPermission() !== 'granted') return false;
  const m = (await readyForPush()).pushManager, old = await m.getSubscription();
  if (!on) { if (old) { await auth('pushOff', { endpoint: old.endpoint }); await old.unsubscribe(); } return false; }
  await auth('pushOn', { sub: JSON.stringify(old ?? await m.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) })) }); return true;
}

// A aplicação pode abrir sem rede, mas nunca apresenta uma sessão antiga ou grava conteúdo privado em disco.
export async function restore() {
  pruneStoryDrafts();
  // As duas operações são independentes; a interface só abre depois de ambas.
  const session = queryClient.prefetchQuery({...authQuery,staleTime:0});
  if (!DEMO && typeof indexedDB !== 'undefined') {
    // Migração explícita da cache privada antiga. Não toca nos dados demo, chaves E2E ou rascunhos do servidor.
    try {const old=await openIdb('largo-visto',['visto']);await old.clear('visto');} catch { /* armazenamento indisponível */ }
  }
  await session;
}
