import { encode } from 'uqr';
import { useMemo } from 'react';
/** Código QR em SVG: sempre escuro sobre branco, para qualquer câmara o ler. */
export function Qr({ text, label, size = 240 }: { text: string; label: string; size?: number }) {
  const { path, n } = useMemo(() => { const q = encode(text, { border: 2 }); let d = ''; q.data.forEach((r, y) => r.forEach((on, x) => { if (on) d += `M${x} ${y}h1v1h-1z`; })); return { path: d, n: q.size }; }, [text]);
  return <svg role="img" aria-label={label} viewBox={`0 0 ${n} ${n}`} width={size} height={size} shapeRendering="crispEdges" style={{ backgroundColor: '#fff', borderRadius: 16, maxWidth: '100%' }}><path d={path} fill="#1f1b1c" /></svg>;
}
