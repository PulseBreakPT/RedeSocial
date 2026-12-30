// Os lugares do que só às vezes aparece. O cartão carrega-se quando há o que mostrar: na maior parte dos dias não há.
import { lazy, Suspense } from 'react';
import { useGet } from '../api/queries';

const Cafes = lazy(() => import('./Cafe')), Shots = lazy(() => import('./Shots').then((m) => ({ default: m.Shots })));
export function CafeSlot() {
  const { data } = useGet('getCafes');
  return data?.mine || data?.asked?.length || data?.going?.length ? <Suspense fallback={null}><Cafes /></Suspense> : null;
}
/** Com menos de três fotografias a fila não aparece, por isso nem se carrega. */
export function ShotsSlot() {
  const { data } = useGet('getShots');
  return data && data.length > 2 ? <Suspense fallback={null}><Shots /></Suspense> : null;
}
