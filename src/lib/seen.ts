import { useEffect, type RefObject } from 'react';
import { rpc } from '../api/backend';
// Conta o que ficou mesmo à vista e envia em grupo, para não fazer um pedido por publicação.
const list = new Map<string, number>(); let timer: ReturnType<typeof setTimeout> | undefined;
/** Envia já o que falta contar. */
export const flushSeen = async () => { clearTimeout(timer); timer = undefined; const out = [...list].slice(0, 50).map(([id, ms]) => ({ id, ms: Math.min(600_000, Math.round(ms)) })); list.clear(); if (out.length) await rpc('seen', { list: out }).catch(() => {}); };
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void flushSeen(); });
export function markSeen(id: string, ms: number) { list.set(id, (list.get(id) ?? 0) + ms); timer ??= setTimeout(() => void flushSeen(), 6000); }
export function useSeen(ref: RefObject<HTMLElement | null>, id: string, on = true) {
  useEffect(() => { const el = ref.current; if (!el || !on) return; let since = 0;
    // Um elemento sem caixa própria (display: contents) nunca se cruza com nada: conta o que tem dentro.
    const box = getComputedStyle(el).display === 'contents' ? el.firstElementChild ?? el : el;
    // Um cartão mais alto do que o ecrã nunca mostra 40% de si: basta encher 40% do ecrã.
    const eye = new IntersectionObserver((all) => { const e = all.at(-1)!, up = e.isIntersecting && (e.intersectionRatio >= 0.4 || e.intersectionRect.height >= 0.4 * (e.rootBounds?.height ?? innerHeight)); if (up) since ||= performance.now(); else if (since) { const ms = performance.now() - since; since = 0; if (ms > 700) markSeen(id, ms); } }, { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5] }); eye.observe(box); return () => { eye.disconnect(); if (since) { const ms = performance.now() - since; if (ms > 700) markSeen(id, ms); } }; }, [ref, id, on]);
}
