// Manter o dedo numa mensagem abre-a em foco ainda com o dedo em baixo. O que se abre só se descarrega quando se toca pela primeira vez.
import type { MouseEvent, PointerEvent } from 'react';
import { feel } from '../../lib/touch';

const DEPOIS = 380;
/** `abrir` recebe o ponto em que se manteve o dedo, ou em que se carregou com o botão direito, que aqui não chama o menu do navegador. */
export function manter(abrir: (x: number, y: number) => void) {
  let x = 0, y = 0, espera: ReturnType<typeof setTimeout> | undefined, aberto = false, peca: HTMLElement | undefined;
  const larga = () => { clearTimeout(espera); espera = undefined; if (peca) peca.style.scale = ''; };
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      larga(); aberto = false; if (e.pointerType !== 'touch' || !e.isPrimary || (e.target as Element).closest('input, video, audio, [role=slider]')) return;
      const el = peca = e.currentTarget; x = e.clientX; y = e.clientY; void import('./foco').catch(() => {});
      el.style.transition = 'scale 340ms cubic-bezier(.3,.3,.1,1)'; el.style.scale = '.98';
      espera = setTimeout(() => { larga(); if (!el.isConnected) return; aberto = true; feel('agarra'); abrir(x, y); }, DEPOIS);
    },
    // Com a mensagem já em foco, o mesmo dedo não pode também puxá-la para responder.
    onPointerMove: (e: PointerEvent<HTMLElement>) => { if (aberto) return e.stopPropagation(); if (espera && Math.hypot(e.clientX - x, e.clientY - y) > 8) larga(); },
    onPointerUp: (e: PointerEvent<HTMLElement>) => { larga(); if (aberto) e.stopPropagation(); },
    onPointerCancel: larga,
    onContextMenu: (e: MouseEvent<HTMLElement>) => {
      if (espera || aberto) return e.preventDefault();
      // Numa ligação, numa fotografia ou em texto escolhido, o botão direito continua a servir para copiar e guardar.
      const de = (e.nativeEvent as globalThis.PointerEvent).pointerType; if ((de && de !== 'mouse') || (e.target as Element).closest('a, img, video, input, textarea') || String(getSelection() ?? '')) return;
      e.preventDefault(); abrir(e.clientX, e.clientY);
    },
    onClickCapture: (e: MouseEvent) => { if (aberto) { aberto = false; e.preventDefault(); e.stopPropagation(); } },
  };
}
