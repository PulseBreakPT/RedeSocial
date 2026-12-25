// Puxar para atualizar: só por toque, com a página no topo. O gesto do navegador, que recarrega tudo, fica desligado.
import * as stylex from '@stylexjs/stylex';
import { RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { queryClient } from '../api/queries';
import { t } from '../lib/i18n';
import { bp, c } from '../theme/tokens.stylex';
import { Icon } from '../ui/controls';
import { Sr } from '../ui/kit';
import { feel } from '../lib/touch';

const FAR = 72, turn = stylex.keyframes({ to: { transform: 'rotate(360deg)' } });
const s = stylex.create({
  disc: { position: 'fixed', zIndex: 8, top: 'calc(64px + env(safe-area-inset-top))', left: { default: 'calc(50% + 126px)', [bp.compact]: '50%' }, display: 'grid', placeItems: 'center', width: 42, height: 42, marginLeft: -21, borderRadius: '50%', backgroundColor: c.paper, color: c.link, boxShadow: c.float, opacity: 0, pointerEvents: 'none', transitionProperty: 'translate, opacity', transitionDuration: '220ms' },
  spin: { animationName: turn, animationDuration: '800ms', animationTimingFunction: 'linear', animationIterationCount: 'infinite' },
});
/** Alguma caixa entre o dedo e a página já rolou, ou o gesto pertence a um controlo. */
const taken = (el: Element | null): boolean => { if (el?.closest('dialog, input[type=range], [popover]')) return true; for (let e = el; e && e !== document.body; e = e.parentElement) if (e.scrollTop > 0) return true; return false; };
export function Pull({ off }: { off: boolean }) {
  const disc = useRef<HTMLDivElement>(null), [busy, setBusy] = useState(false), lock = useRef(false);
  useEffect(() => {
    if (off) return; let y = 0, x = 0, on = false, live = false, far = 0; const put = (px: number) => { const el = disc.current; if (!el) return; el.style.opacity = String(Math.min(1, px / 40)); el.style.translate = `0 ${px - 30}px`; el.style.rotate = lock.current ? '' : `${px * 3}deg`; };
    const free = () => { const el = disc.current; if (el) { el.style.transition = ''; el.style.opacity = ''; el.style.translate = ''; el.style.rotate = ''; } };
    const start = (e: TouchEvent) => { live = e.touches.length === 1 && scrollY <= 0 && !lock.current && !taken(e.target as Element); on = false; far = 0; y = e.touches[0]!.clientY; x = e.touches[0]!.clientX; };
    const move = (e: TouchEvent) => {
      if (!live) return; if (e.touches.length > 1 || scrollY > 0) { live = false; if (on) free(); return; } const dy = e.touches[0]!.clientY - y, dx = Math.abs(e.touches[0]!.clientX - x);
      if (!on) { if (dy < 8 && dx < 8) return; if (dy < 8 || dx > dy) { live = false; return; } on = true; if (disc.current) disc.current.style.transition = 'none'; }
      if (e.cancelable) e.preventDefault(); const was = far; far = Math.max(0, Math.min(110, (dy - 8) * 0.5)); if (was < FAR && far >= FAR) feel('limite'); put(far);
    };
    const end = () => {
      if (!on) return; on = live = false; if (far < FAR) { free(); return; }
      lock.current = true; setBusy(true); if (disc.current) disc.current.style.transition = ''; put(FAR);
      void Promise.all([queryClient.refetchQueries({ type: 'active' }), new Promise((r) => setTimeout(r, 600))]).finally(() => { lock.current = false; setBusy(false); free(); });
    };
    document.addEventListener('touchstart', start, { passive: true }); document.addEventListener('touchmove', move, { passive: false }); document.addEventListener('touchend', end); document.addEventListener('touchcancel', end);
    return () => { free(); document.removeEventListener('touchstart', start); document.removeEventListener('touchmove', move); document.removeEventListener('touchend', end); document.removeEventListener('touchcancel', end); };
  }, [off]);
  return <><div ref={disc} aria-hidden {...stylex.props(s.disc)}><Icon as={RefreshCw} size={20} style={busy && s.spin} /></div><div role="status">{busy && <Sr>{t('A atualizar')}</Sr>}</div></>;
}
