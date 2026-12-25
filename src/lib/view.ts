// O que se está a ver vive no endereço, e o que se está a escrever sobrevive a uma ida a outra página.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useSearchParams } from 'react-router';

/** Um separador ou filtro no endereço. Um valor que não exista conta como o de origem, que não ocupa lugar no endereço. */
export function useView<T extends string>(key: string, first: T, valid?: readonly T[]): [T, (v: T) => void] {
  const [params, setParams] = useSearchParams(), asked = params.get(key) as T | null, at = asked && (!valid || valid.includes(asked)) ? asked : first;
  return [at, (v) => setParams((old) => { const next = new URLSearchParams(old); if (v === first) next.delete(key); else next.set(key, v); return next; }, { replace: true, preventScrollReset: true })];
}
/** Formulários sensíveis ficam em memória, nunca no armazenamento partilhado do navegador. */
const formDrafts=new Map<string,Record<string,unknown>>();
export const kept={read:<T extends object>(key:string):Partial<T>=>(formDrafts.get(key)??{}) as Partial<T>,drop:(key:string)=>{formDrafts.delete(key);try{sessionStorage.removeItem(`largo:${key}`);}catch{/* sem armazenamento */}}};
export function useKeep(key:string,value:Record<string,unknown>){const data=JSON.stringify(value);useEffect(()=>{formDrafts.set(key,JSON.parse(data));try{sessionStorage.removeItem(`largo:${key}`);}catch{/* sem armazenamento */}},[key,data]);}
/** Uma escolha de aspeto que vale para as próximas visitas, neste aparelho. */
export function useHabit<T extends string>(key: string, first: T, valid: readonly T[]): [T, (v: T) => void] {
  const [v, set] = useState<T>(() => { try { const old = localStorage.getItem(`largo:${key}`) as T | null; return old && valid.includes(old) ? old : first; } catch { return first; } });
  return [v, (n) => { set(n); try { localStorage.setItem(`largo:${key}`, n); } catch { /* só nesta visita */ } }];
}

/** Se o ecrã tem pelo menos esta largura, e muda com ela. */
export function useWide(px: number) { const q = `(min-width: ${px}px)`; return useSyncExternalStore((on) => { const m = matchMedia(q); m.addEventListener('change', on); return () => m.removeEventListener('change', on); }, () => matchMedia(q).matches); }
