// O lugar da água. Abre logo com as cores da hora, só em CSS; a água a mexer chega depois da página.
import { useEffect, useRef } from 'react';
import { saving } from '../lib/prefs';

/** `news`: quantas novidades há por ver. Quando cresce, cai uma gota do lado do sino. */
export function Agua({ news = 0 }: { news?: number }) {
  const box = useRef<HTMLDivElement>(null), water = useRef<ReturnType<typeof import('./mar').sea>>(undefined), had = useRef(news);
  useEffect(() => {
    if (saving() || typeof ResizeObserver === 'undefined') return;
    let on = true; const later = setTimeout(() => void import('./mar').then((m) => { if (on && box.current) water.current = m.sea(box.current); }, () => {}), 300);
    return () => { on = false; clearTimeout(later); water.current?.stop(); water.current = undefined; };
  }, []);
  useEffect(() => { if (news > had.current && box.current) water.current?.ripple(box.current.clientWidth * .86, 32, 1.4); had.current = news; }, [news]);
  return <div ref={box} data-agua-viva aria-hidden />;
}
