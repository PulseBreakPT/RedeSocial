// A mancha escura da entrada. Em ecrã largo fica atrás do painel e, ao mudar de conta nova para a de sempre, escorre até ao outro lado e troca-os.
// Ao telemóvel é a borda por cima da folha: uma onda corre do lado em que se tocou.
import { useLayoutEffect, useRef } from 'react';
import { bump, feito, molas, passo, repouso, traco, ALTO, type Lado } from './onda-contas';
import { still } from '../ui/motion';

export function Onda({ lado, onTapado }: { lado: Lado; /** O ecrã ficou todo coberto: é agora que se trocam os lados, sem que se veja. */ onTapado: (l: Lado) => void }) {
  const svg = useRef<SVGSVGElement>(null), path = useRef<SVGPathElement>(null), m = useRef(molas(repouso(lado, true))), before = useRef(lado), tell = useRef(onTapado), raf = useRef(0); tell.current = onTapado;
  useLayoutEffect(() => {
    const el = svg.current!, wide = matchMedia('(min-width: 761px)'), box = () => [el.clientWidth || innerWidth, wide.matches ? el.clientHeight || innerHeight : ALTO] as const, draw = () => path.current!.setAttribute('d', traco(m.current, ...box(), wide.matches));
    const rest = () => { cancelAnimationFrame(raf.current); m.current = molas(repouso(lado, wide.matches)); draw(); tell.current(lado); }, moved = before.current !== lado; before.current = lado;
    addEventListener('resize', rest);
    if (!moved || still()) rest();
    else {
      if (!wide.matches) { bump(m.current, lado); tell.current(lado); }
      const goal = repouso(lado, wide.matches); let last = performance.now(), told = !wide.matches, t = 0;
      const tick = (now: number) => { const dt = Math.min(.032, (now - last) / 1000); last = now; t += dt; if (passo(m.current, goal, dt, t, lado, wide.matches) && !told) { told = true; tell.current(lado); } draw(); if (told && feito(m.current, goal)) { m.current = molas(goal); draw(); } else raf.current = requestAnimationFrame(tick); };
      raf.current = requestAnimationFrame(tick);
    }
    return () => { cancelAnimationFrame(raf.current); removeEventListener('resize', rest); };
  }, [lado]);
  return <svg ref={svg} className="en-onda" aria-hidden="true"><path ref={path} /></svg>;
}
