import { useEffect, type RefObject } from 'react';
import { rpc } from '../api/backend';
// Conta o que ficou mesmo à vista e envia em grupo, para não fazer um pedido por publicação.
const list = new Map<string, number>(), visible = new Set<() => void>(); let timer: ReturnType<typeof setTimeout> | undefined;
/** Envia já o que falta contar. */
export const flushSeen = async () => { clearTimeout(timer); timer = undefined; const out = [...list].slice(0, 50).map(([id, ms]) => ({ id, ms: Math.min(600_000, Math.round(ms)) })); list.clear(); if (out.length) await rpc('seen', { list: out }).catch(() => {}); };
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { visible.forEach(change => change()); if (document.visibilityState === 'hidden') void flushSeen(); });
export function markSeen(id: string, ms: number) { list.set(id, (list.get(id) ?? 0) + ms); timer ??= setTimeout(() => void flushSeen(), 6000); }
export function useSeen(ref: RefObject<HTMLElement | null>, id: string, on = true) {
  useEffect(() => {
    const el = ref.current; if (!el || !on) return; let since: number | undefined, eye: IntersectionObserver | undefined;
    // Um elemento sem caixa própria (display: contents) nunca se cruza com nada: conta o que tem dentro.
    const box = getComputedStyle(el).display === 'contents' ? el.firstElementChild ?? el : el;
    const finish = () => { if (since !== undefined) { const ms = performance.now() - since; since = undefined; if (ms > 700) markSeen(id, ms); } };
    const stop = () => { eye?.disconnect(); eye = undefined; };
    // O cruzamento não prova que o separador está visível. Reobservar ao regressar,
    // ignorando callbacks que possam estar na fila do observador anterior.
    const change = () => {
      if (document.visibilityState !== 'visible') { finish(); stop(); return; }
      if (eye) return;
      const fresh = new IntersectionObserver((all) => {
        if (fresh !== eye || document.visibilityState !== 'visible') return;
        const e = all.at(-1); if (!e) return;
        // Um cartão mais alto do que o ecrã nunca mostra 40% de si: basta encher 40% do ecrã.
        const up = e.isIntersecting && (e.intersectionRatio >= 0.4 || e.intersectionRect.height >= 0.4 * (e.rootBounds?.height ?? innerHeight));
        if (up) since ??= performance.now(); else finish();
      }, { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5] }); eye = fresh; eye.observe(box);
    };
    visible.add(change);change();
    return () => { visible.delete(change); stop(); if (document.visibilityState === 'visible') finish(); };
  }, [ref, id, on]);
}
