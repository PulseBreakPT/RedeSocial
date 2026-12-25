// O que se está a ver vive no endereço, e o que se está a escrever sobrevive a uma ida a outra página.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';

/** Um separador ou filtro no endereço. Um valor que não exista conta como o de origem, que não ocupa lugar no endereço. */
export function useView<T extends string>(key: string, first: T, valid?: readonly T[]): [T, (v: T) => void] {
  const [params, setParams] = useSearchParams(), asked = params.get(key) as T | null, at = asked && (!valid || valid.includes(asked)) ? asked : first;
  return [at, (v) => setParams((old) => { const next = new URLSearchParams(old); if (v === first) next.delete(key); else next.set(key, v); return next; }, { replace: true, preventScrollReset: true })];
}
/** Guarda um rascunho só neste separador do navegador. Nunca lhe entregues palavras-passe nem códigos. */
export const kept = {
  read: <T extends object>(key: string): Partial<T> => { try { const v: unknown = JSON.parse(sessionStorage.getItem(`largo:${key}`) ?? '{}'); return v && typeof v === 'object' ? v as Partial<T> : {}; } catch { return {}; } },
  drop: (key: string) => { try { sessionStorage.removeItem(`largo:${key}`); } catch { /* não havia nada */ } },
};
export function useKeep(key: string, value: Record<string, unknown>) { const text = JSON.stringify(value); useEffect(() => { try { sessionStorage.setItem(`largo:${key}`, text); } catch { /* fica só nesta página */ } }, [key, text]); }
/** Uma escolha de aspeto que vale para as próximas visitas, neste aparelho. */
export function useHabit<T extends string>(key: string, first: T, valid: readonly T[]): [T, (v: T) => void] {
  const [v, set] = useState<T>(() => { try { const old = localStorage.getItem(`largo:${key}`) as T | null; return old && valid.includes(old) ? old : first; } catch { return first; } });
  return [v, (n) => { set(n); try { localStorage.setItem(`largo:${key}`, n); } catch { /* só nesta visita */ } }];
}
