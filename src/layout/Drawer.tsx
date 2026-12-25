// O menu do telemóvel. Entra pela esquerda e empurra o ecrã, em vez de o tapar; arrasta-se de volta com o dedo.
import * as stylex from '@stylexjs/stylex';
import { X } from 'lucide-react';
import { useCallback, useEffect, useRef, type PointerEvent } from 'react';
import { useLocation } from 'react-router';
import { DEMO } from '../api/backend';
import { BRAND } from '../brand';
import { t } from '../lib/i18n';
import { deckTheme } from '../theme/themes';
import { c, ease, font } from '../theme/tokens.stylex';
import { IconButton } from '../ui/controls';
import { Mark } from '../ui/Mark';
import { still } from '../ui/motion';
import { Account, SideNav } from './Shell';

const slide = stylex.keyframes({ from: { transform: 'translateX(-100%)' } });
const dim = stylex.keyframes({ from: { opacity: 0 } });
const s = stylex.create({
  drawer: { height: '100dvh', maxHeight: 'none', width: 'min(300px, 86vw)', margin: 0, padding: 0, borderWidth: 0, touchAction: 'pan-y', backgroundColor: c.deck, color: c.ink, animationName: slide, animationDuration: '240ms', animationTimingFunction: ease.out, '::backdrop': { backgroundColor: '#131112a6', animationName: dim, animationDuration: '240ms' } },
  in: { minHeight: '100%', display: 'flex', flexDirection: 'column', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' },
  head: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingRight: 10 },
  brand: { display: 'flex', alignItems: 'center', gap: 12, minHeight: 64, paddingInline: 20 }, word: { fontFamily: font.big, fontWeight: 700, fontSize: 25, letterSpacing: '-.05em', lineHeight: 1 },
  demo: { paddingInline: 24, paddingBottom: 10, color: c.faint, fontSize: 13 },
});
export function Drawer({ onClose, onSignOut }: { onClose: () => void; onSignOut: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), { pathname } = useLocation(), first = useRef(pathname), drag = useRef<{ x: number; y: number; id: number; on: boolean; at: number }>(undefined);
  // O ecrã volta ao lugar ao mesmo tempo que o menu sai.
  const shut = useCallback((from = 0) => { const el = ref.current; if (!el || 'sai' in el.dataset) return; el.dataset.sai = ''; if (still()) return onClose(); const a = el.animate([{ transform: `translateX(${from}px)` }, { transform: 'translateX(-100%)' }], { duration: 200, easing: 'ease-out', fill: 'forwards' }); a.onfinish = a.oncancel = onClose; }, [onClose]);
  useEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => { if (pathname !== first.current) shut(); }, [pathname, shut]);
  const move = (e: PointerEvent<HTMLDialogElement>) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return; const dx = e.clientX - d.x, dy = Math.abs(e.clientY - d.y);
    if (!d.on) { if (dy > 10 && dy > Math.abs(dx)) { drag.current = undefined; return; } if (dx > -10) return; d.on = true; e.currentTarget.setPointerCapture(d.id); e.currentTarget.style.animationName = 'none'; document.documentElement.dataset.puxaMenu = ''; }
    const x = Math.min(0, dx); e.currentTarget.style.transform = `translateX(${x}px)`; document.documentElement.style.setProperty('--gaveta', `${Math.max(0, e.currentTarget.offsetWidth + x)}px`);
  };
  const up = (e: PointerEvent<HTMLDialogElement>) => { const d = drag.current; drag.current = undefined; if (!d?.on) return; const el = e.currentTarget, dx = e.clientX - d.x, fast = -dx / Math.max(1, e.timeStamp - d.at) > 0.5; delete document.documentElement.dataset.puxaMenu; document.documentElement.style.removeProperty('--gaveta'); if (e.type === 'pointerup' && (dx < -80 || fast)) return shut(Math.min(0, dx)); el.style.transform = ''; if (!still()) el.animate([{ transform: `translateX(${Math.min(0, dx)}px)` }, { transform: 'none' }], { duration: 220, easing: 'ease-out' }); };
  return (
    <dialog data-moldura ref={ref} data-gaveta aria-label={t('Menu')} onCancel={(e) => { e.preventDefault(); shut(); }} onClose={onClose} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onPointerDown={(e) => { if (e.target === e.currentTarget && e.clientX > e.currentTarget.offsetWidth) return shut(); if (e.pointerType === 'touch' && e.isPrimary) drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false, at: e.timeStamp }; }} {...stylex.props(deckTheme, s.drawer)}>
      <div {...stylex.props(s.in)}>
        <div {...stylex.props(s.head)}><span {...stylex.props(s.brand)}><Mark /><span {...stylex.props(s.word)}>{BRAND}</span></span><IconButton label={t('Fechar menu')} icon={X} onClick={() => shut()} /></div>
        <Account onSignOut={onSignOut} row />{DEMO && <p {...stylex.props(s.demo)}>{t('Demonstração: as pessoas são fictícias.')}</p>}
        <SideNav onSignOut={onSignOut} />
      </div>
    </dialog>
  );
}
