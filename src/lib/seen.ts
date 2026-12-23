import { useEffect, type RefObject } from 'react';
import { rpc } from '../api/backend';
// Conta o que ficou mesmo à vista e envia em grupo, para não fazer um pedido por publicação.
const list = new Map<string, number>(); let timer: ReturnType<typeof setTimeout> | undefined;
const flush = () => { timer = undefined; const out = [...list].slice(0, 50).map(([id, ms]) => ({ id, ms: Math.min(600_000, Math.round(ms)) })); list.clear(); if (out.length) void rpc('seen', { list: out }).catch(() => {}); };
export function markSeen(id: string, ms: number) { list.set(id, (list.get(id) ?? 0) + ms); timer ??= setTimeout(flush, 6000); }
export function useSeen(ref: RefObject<HTMLElement | null>, id: string, on = true) {
  useEffect(() => { const el = ref.current; if (!el || !on) return; let since = 0; const eye = new IntersectionObserver(([e]) => { if (e?.isIntersecting) since = performance.now(); else if (since) { const ms = performance.now() - since; since = 0; if (ms > 700) markSeen(id, ms); } }, { threshold: 0.4 }); eye.observe(el); return () => { eye.disconnect(); if (since) { const ms = performance.now() - since; if (ms > 700) markSeen(id, ms); } }; }, [ref, id, on]);
}
