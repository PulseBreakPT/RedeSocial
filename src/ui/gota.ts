// Os avisos são gotas: o que tu fizeste sobe da barra de baixo, o que os outros fizeram cai do sino. Abrem-se no sítio deles e, ao sair, voltam para dentro de onde vieram. A matéria é a dos menus (`bloom.ts`).
import { bloom, type From } from './bloom';
import { still } from './motion';

const centro = (r: DOMRect, lado: number): From => ({ x: r.left + r.width / 2 - lado / 2, y: r.top + r.height / 2 - lado / 2, w: lado, h: lado });
const visto = (q: string) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r?.width && r.bottom > 0 && r.top < innerHeight ? r : undefined; };
/** De onde cai um aviso de alguém: do sino, ou do cimo do ecrã se ele não estiver à vista. */
export const doSino = (el: HTMLElement): From => { const r = visto('[data-sino]'); if (r) return centro(r, 32); const e = el.getBoundingClientRect(); return { x: e.left + e.width / 2 - 16, y: -32, w: 32, h: 32 }; };
/** De onde sobe o que tu fizeste: da barra de baixo, ou da margem do ecrã. Se o aviso estiver longe dela, nasce logo por baixo dele. */
export const daBarra = (el: HTMLElement): From => { const e = el.getBoundingClientRect(), r = visto('[data-abas]'), x = e.left + e.width / 2 - 20, y = r ? r.top + 8 : innerHeight + 4; return { x, y: y - e.bottom > 160 || y < e.top ? e.bottom + 24 : y, w: 40, h: 40 }; };
/** A água da barra sente a gota a sair e a voltar. */
const agita = (at: From, force: number) => document.querySelector('[data-abas]')?.dispatchEvent(new CustomEvent('pinga', { detail: { x: at.x + at.w / 2, force } }));

/** Para `ref`: a peça nasce como gota em `de` e, quando o React a tira da página, uma cópia volta para lá. */
export const pinga = (de: (el: HTMLElement) => From) => (el: HTMLElement | null) => {
  if (!el?.animate || still()) return;
  // A camada de topo só se abre depois de a peça estar na página: até ter medida, não se mostra.
  let tries = 0, frame = 0; const barra = de === daBarra; el.style.visibility = 'hidden';
  const nasce = () => { if (!el.getBoundingClientRect().width && ++tries < 6) { frame = requestAnimationFrame(nasce); return; } el.style.visibility = ''; const at = de(el); if (barra) agita(at, -80); bloom(el, at, true); }; frame = requestAnimationFrame(nasce);
  return () => {
    cancelAnimationFrame(frame); el.style.visibility = ''; if (!el.isConnected || document.hidden || still()) return; const r = el.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
    const copia = el.cloneNode(true) as HTMLElement; for (const k of ['id', 'role', 'aria-label']) copia.removeAttribute(k); copia.inert = true; copia.dataset.sai = ''; copia.setAttribute('aria-hidden', 'true');
    Object.assign(copia.style, { position: 'fixed', inset: 'auto', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: '0', zIndex: '80', pointerEvents: 'none', translate: 'none', scale: 'none', clipPath: '' }); document.body.append(copia);
    const at = de(el); bloom(copia, at, false, () => { copia.remove(); if (barra) agita(at, 70); });
  };
};
