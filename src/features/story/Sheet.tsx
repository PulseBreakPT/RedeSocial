// Folha das histórias. No telemóvel sobe de baixo; com espaço, encosta-se ao lado da tela e não a tapa.
import { X } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { t } from '../../lib/i18n';
import { Icon } from '../../ui/controls';

/** Espaço que o teclado do telemóvel rouba por baixo. */
export function useKeyboard() {
  const [h, set] = useState(0);
  useEffect(() => { const v = window.visualViewport; if (!v) return; const go = () => set(Math.max(0, Math.round(innerHeight - v.height - v.offsetTop))); go(); v.addEventListener('resize', go); v.addEventListener('scroll', go); return () => { v.removeEventListener('resize', go); v.removeEventListener('scroll', go); }; }, []);
  return h;
}
/** Fecha ao carregar fora, ao puxar para baixo ou com Esc. `over` é para perguntas: fica sempre por cima da tela. */
export function Sheet({ title, onClose, children, low, over }: { title: string; onClose: () => void; children: ReactNode; low?: boolean; over?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), y0 = useRef(0), [y, setY] = useState(0), key = useKeyboard(); useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  return <div className="h-folha-fora" data-por-cima={over || undefined} style={{ '--teclado': `${key}px` } as CSSProperties} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div ref={ref} role="dialog" aria-label={title} tabIndex={-1} className="h-folha" data-baixa={low || undefined} style={{ translate: `0 ${y}px`, ...(y && { transition: 'none' }) }} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); } }}>
      <button type="button" className="h-puxador" aria-label={t('Fechar')} onClick={() => { if (!y) onClose(); }} onPointerDown={(e) => { y0.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (e.buttons) setY(Math.max(0, e.clientY - y0.current)); }} onPointerUp={() => { if (y > 90) onClose(); setTimeout(() => setY(0)); }}><i /></button>
      {!over && <header className="h-cabeca"><strong>{title}</strong><button type="button" aria-label={t('Fechar {name}', { name: title })} onClick={onClose}><Icon as={X} size={20} /></button></header>}
      {children}
    </div>
  </div>;
}
