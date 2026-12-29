import {sessionState} from './workspaceStorage';
// Quando sai uma versão nova, os ficheiros da anterior deixam de existir. Quem tinha o Largo aberto recebe a nova sem dar por isso.
const GONE = /dynamically imported|importing a module|preload CSS|module script/i;
export const isGone = (e: unknown) => e instanceof Error && GONE.test(e.message);
/** Recarrega uma vez, se foi isso que falhou. Nunca duas em meio minuto, para não ficar às voltas. */
export function renew(e: unknown): boolean {
  if (!isGone(e) || !navigator.onLine) return false;
  try { if (Date.now() - Number((import.meta.env.VITE_REVIEW_PREFIX==='1'?sessionState():sessionStorage).getItem('largo:renovado')) < 3e4) return false; (import.meta.env.VITE_REVIEW_PREFIX==='1'?sessionState():sessionStorage).setItem('largo:renovado', String(Date.now())); } catch { return false; }
  location.reload(); return true;
}
