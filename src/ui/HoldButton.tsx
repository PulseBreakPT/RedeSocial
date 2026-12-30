// Manter premido para confirmar: para o que não se desfaz. Funciona com rato, toque, Enter e Espaço.
import * as stylex from '@stylexjs/stylex';
import { useEffect, useRef } from 'react';
import { t } from '../lib/i18n';
import { c, say } from '../theme/tokens.stylex';
import { Button } from './controls';
import { still } from './motion';
import { feel } from '../lib/touch';

const TIME = 850;
const s = stylex.create({
  btn: { position: 'relative', overflow: 'hidden', paddingInline: 18, touchAction: 'none', userSelect: 'none', WebkitTouchCallout: 'none' },
  fill: { position: 'absolute', inset: -1, display: 'grid', placeItems: 'center', backgroundColor: say.no, color: c.onSolid, clipPath: 'inset(0 100% 0 0)', transitionProperty: 'clip-path', transitionDuration: '220ms', transitionTimingFunction: 'ease-out' },
});
export function HoldButton({ children, onDone }: { children: string; onDone: () => void }) {
  const fill = useRef<HTMLSpanElement>(null), frame = useRef(0), start = useRef(0), done = useRef(false);
  const finish = () => { if (done.current) return; done.current = true; feel('agarra'); onDone(); };
  const stop = () => { cancelAnimationFrame(frame.current); start.current = 0; const el = fill.current; if (el && !done.current) { el.style.transition = ''; el.style.clipPath = ''; } };
  const hold = () => {
    if (start.current || done.current || document.hidden) return; start.current = performance.now(); fill.current!.style.transition = 'none';
    const step = () => { if (!start.current || document.hidden) return stop(); const part = Math.min(1, (performance.now() - start.current) / TIME); fill.current!.style.clipPath = `inset(0 ${100 - part * 100}% 0 0)`; if (part === 1) finish(); else frame.current = requestAnimationFrame(step); };
    step();
  };
  useEffect(() => {
    const hidden=()=>{if(document.hidden)stop();};
    document.addEventListener('visibilitychange',hidden); window.addEventListener('blur',stop);
    return ()=>{document.removeEventListener('visibilitychange',hidden);window.removeEventListener('blur',stop);cancelAnimationFrame(frame.current);};
  }, []);
  // Com menos movimento, ou quando um leitor de ecrã aciona o botão, um toque chega.
  if (still()) return <Button variant="no" onClick={finish}>{children}</Button>;
  const key = (e: React.KeyboardEvent) => e.key === 'Enter' || e.key === ' ';
  return (
    <Button variant="danger" style={s.btn} aria-description={t('Fica a carregar para confirmares')} onPointerDown={(e) => { if (e.button === 0) hold(); }} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onBlur={stop} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (key(e)) { e.preventDefault(); if(!e.repeat)hold(); } }} onKeyUp={(e) => { if (key(e)) { e.preventDefault(); stop(); } }} onClick={(e) => { if (e.detail === 0) finish(); }}>
      {children}<span ref={fill} aria-hidden {...stylex.props(s.fill)}>{children}</span>
    </Button>
  );
}
