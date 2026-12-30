// O lugar dos cafés em aberto. O cartão só se carrega quando há algum: na maior parte dos dias não há.
import { lazy, Suspense } from 'react';
import { useGet } from '../api/queries';

const Cafes = lazy(() => import('./Cafe'));
export function CafeSlot() {
  const { data } = useGet('getCafes');
  return data && (data.mine || data.asked.length || data.going.length) ? <Suspense fallback={null}><Cafes /></Suspense> : null;
}
