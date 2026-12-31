import {localState} from './workspaceStorage';
// O que se está a ver vive no endereço, e o que se está a escrever sobrevive a uma ida a outra página.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useSearchParams } from 'react-router';
import { kept } from './privateBrowser';

/** Um separador ou filtro no endereço. Um valor que não exista conta como o de origem, que não ocupa lugar no endereço. */
export function useView<T extends string>(key: string, first: T, valid?: readonly T[]): [T, (v: T) => void] {
  const [params, setParams] = useSearchParams(), asked = params.get(key) as T | null, at = asked && (!valid || valid.includes(asked)) ? asked : first;
  return [at, (v) => setParams((old) => { const next = new URLSearchParams(old); if (v === first) next.delete(key); else next.set(key, v); return next; }, { replace: true, preventScrollReset: true })];
}
/** Formulários sensíveis ficam em memória, nunca no armazenamento partilhado do navegador. */
export { kept };
export function useKeep(key:string,value:Record<string,unknown>,enabled=true){const data=JSON.stringify(value);useEffect(()=>{if(enabled)kept.write(key,JSON.parse(data));},[key,data,enabled]);}
/** Uma escolha de aspeto que vale para as próximas visitas, neste aparelho. */
export function useHabit<T extends string>(key: string, first: T, valid: readonly T[]): [T, (v: T) => void] {
  const [v, set] = useState<T>(() => { try { const old = (import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).getItem(`largo:${key}`) as T | null; return old && valid.includes(old) ? old : first; } catch { return first; } });
  return [v, (n) => { set(n); try { (import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).setItem(`largo:${key}`, n); } catch { /* só nesta visita */ } }];
}

/** Se o ecrã tem pelo menos esta largura, e muda com ela. */
export const useWide = (px: number) => useMatch(`(min-width: ${px}px)`);
export function useMatch(q: string) { return useSyncExternalStore((on) => { if (typeof matchMedia !== 'function') return () => {}; const m = matchMedia(q); m.addEventListener('change', on); return () => m.removeEventListener('change', on); }, () => typeof matchMedia === 'function' && matchMedia(q).matches); }
