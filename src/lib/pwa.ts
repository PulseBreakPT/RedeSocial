// Aplicação instalável: guarda o site para abrir sem rede, recebe avisos com ele fechado e lembra o que já se viu.
import { ownWorker } from './trusted';
import { auth, DEMO } from '../api/backend';
import { REVIEW_PREFIX_BUILD } from '../api/reviewScope';
import { authQuery, queryClient } from '../api/queries';
import { openIdb } from './idb';
import { watchLost } from './falhou';
import { store } from './store';
import { pruneStoryDrafts } from './storyDrafts';

interface Install extends Event { prompt(): Promise<void> }
/** O convite do navegador para instalar, quando existe. */
export const install = store<Install | null>(null);
export const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
/** Saiu uma versão nova enquanto a página estava aberta. */
export const newer = store(false);
/** O Vite produz uma única entrada index-[hash].js em assets, incluída em ficheiros.json. */
const releaseEntry = /^assets\/index-[A-Za-z0-9_-]+\.js$/;
let checking = false, retryOnReconnect = false, reconnect = 0, attempted = 0;
// O evento online é só um sinal; uma resposta válida continua indispensável.
function recoverCheck() { if (retryOnReconnect && attempted !== reconnect && document.visibilityState === 'visible') void check(); }
export async function check() {
  const src = document.querySelector<HTMLScriptElement>('script[type=module][src]')?.src;
  if (!src || checking || newer.get()) return;
  let current: string;
  try {
    const mine = new URL(src, location.href), base = new URL(import.meta.env.BASE_URL, location.origin);
    if (base.origin !== location.origin || mine.origin !== base.origin || !mine.pathname.startsWith(base.pathname)) return;
    current = mine.pathname.slice(base.pathname.length);
  } catch { return; }
  if (!releaseEntry.test(current)) return;
  attempted = reconnect;
  if (!navigator.onLine) { retryOnReconnect = true; return; }
  checking = true; retryOnReconnect = true;
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 8000);
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}ficheiros.json`, { cache: 'no-store', mode: 'same-origin', signal: controller.signal });
    if (!r.ok) return;
    const list: unknown = await r.json();
    // Um inventário parcial ou inválido é estado desconhecido. Não anuncia uma
    // atualização e deixa a próxima verificação recuperar de forma natural.
    if (!Array.isArray(list) || !list.every((f) => typeof f === 'string' && f.length > 0)) return;
    const entries = list.filter((f: string) => releaseEntry.test(f));
    if (entries.length === 1) { retryOnReconnect = false; if (entries[0] !== current) newer.set(true); }
  } catch { /* sem rede ou tempo esgotado: fica para a próxima */ }
  finally { clearTimeout(timer); checking = false; recoverCheck(); }
}
export function startPwa() {
  watchLost();
  if(REVIEW_PREFIX_BUILD)return; // Synthetic prefix build: no SW/install/push proof yet.
  if (import.meta.env.PROD) { let last = Date.now(); const look = () => { if (document.visibilityState === 'visible') { recoverCheck(); if (Date.now() - last > 10 * 6e4) { last = Date.now(); void check(); } } }; document.addEventListener('visibilitychange', look); setInterval(look, 30 * 6e4); addEventListener('vite:preloadError', () => void check()); addEventListener('online', () => { reconnect++; recoverCheck(); }); }
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install.set(e as Install); }); addEventListener('appinstalled', () => install.set(null));
  if (!REVIEW_PREFIX_BUILD && import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register(ownWorker(`${import.meta.env.BASE_URL}sw.js`)).catch(() => {});
}
const bytes = (k: string) => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), (x) => x.charCodeAt(0));
export const canPush = () => !REVIEW_PREFIX_BUILD && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && import.meta.env.PROD;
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
