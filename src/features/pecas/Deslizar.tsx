// Deslizar para confirmar: para o que se faz de uma vez e à frente de gente. Quem usa teclado ou leitor de ecrã carrega e pronto.
import { ArrowRight } from 'lucide-react';
import { useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { feel } from '../../lib/touch';
import { Icon } from '../../ui/controls';
import { INK } from '../ink';
import './pecas.css';

const ALMOST = 0.88;
export function Deslizar({ children, onDone }: { children: string; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null), from = useRef<{ x: number; moved: boolean }>(undefined), [x, setX] = useState(0), [done, setDone] = useState(false), [held, setHeld] = useState(false);
  const room = () => Math.max(1, (box.current?.clientWidth ?? 0) - 56);
  const end = () => { if (done) return; setDone(true); setX(room()); feel('agarra'); onDone(); };
  const down = (e: PointerEvent<HTMLButtonElement>) => { if (done || e.button) return; e.currentTarget.setPointerCapture?.(e.pointerId); from.current = { x: e.clientX - x, moved: false }; setHeld(true); };
  const move = (e: PointerEvent) => { const f = from.current; if (!f || done) return; const far = e.clientX - f.x; if (Math.abs(far) > 4) f.moved = true; setX(Math.max(0, Math.min(room(), far))); };
  const up = () => { if (!from.current) return; from.current = undefined; setHeld(false); if (x >= room() * ALMOST) end(); else setX(0); };
  // Só o teclado e as ajudas técnicas carregam sem ponteiro; um toque simples não confirma.
  const press = (e: MouseEvent) => { if (e.detail === 0) end(); };
  return <div ref={box} className="pc-desliza" style={INK} data-solto={!held || undefined} data-feito={done || undefined}><i aria-hidden style={{ width: x + 56 }} /><span aria-hidden style={{ opacity: 1 - Math.min(1, x / 120) }}>{children}</span>
    <button type="button" aria-label={children} disabled={done} style={{ translate: `${x}px 0` }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { from.current = undefined; setHeld(false); setX(0); }} onClick={press}><Icon as={ArrowRight} size={22} /></button></div>;
}
