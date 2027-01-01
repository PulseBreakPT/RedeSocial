import { useSyncExternalStore } from 'react';
/** Estado pequeno partilhado entre peças distantes. */
export function store<V>(start: V) {
  let v = start; const ears = new Set<() => void>();
  return { get: () => v, set(next: V | ((old: V) => V)) { v = typeof next === 'function' ? (next as (o: V) => V)(v) : next; ears.forEach((l) => l()); }, use: () => useSyncExternalStore((l) => { ears.add(l); return () => ears.delete(l); }, () => v, () => v) };
}
