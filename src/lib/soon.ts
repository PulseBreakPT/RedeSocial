import { useState } from 'react';
/** O valor muda logo no ecrã. Quando chega o verdadeiro, é esse que fica; se o pedido falhar, `drop` volta ao que estava. */
export function useSoon<T>(real: T): [now: T, wish: (v: T) => void, drop: () => void] {
  const [s, set] = useState<{ v: T; was: T }>();
  return [s && s.was === real ? s.v : real, (v) => set({ v, was: real }), () => set(undefined)];
}
