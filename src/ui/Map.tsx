import * as stylex from '@stylexjs/stylex';
import { Minus, Plus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { t } from '../lib/i18n';
import { c } from '../theme/tokens.stylex';
import { IconButton } from './controls';

export interface Spot { id: string; lat: number; lng: number; label: string; draw: ReactNode; onClick?: () => void }
const T = 256, X = (lng: number, z: number) => ((lng + 180) / 360) * T * 2 ** z, Y = (lat: number, z: number) => { const r = (Math.max(-85.05112878,Math.min(85.05112878,lat))*Math.PI) / 180; return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * T * 2 ** z; };
const s = stylex.create({
  box: { position: 'relative', overflow: 'hidden', width: '100%', borderRadius: 16, backgroundColor: c.inset, touchAction: 'none', cursor: { default: 'grab', ':active': 'grabbing' }, userSelect: 'none' }, tall: (h: string) => ({ height: h }), tile: { position: 'absolute', width: T, height: T, maxWidth: 'none', filter: 'grayscale(.75) contrast(.94)' }, dark: { filter: 'grayscale(1) invert(.9) contrast(.85)' },
  at: (x: string, y: string) => ({ left: x, top: y }), pin: { position: 'absolute', zIndex: 2, translate: '-50% -50%', borderRadius: '50%', boxShadow: `0 0 0 3px ${c.paper}, 0 4px 14px #0f111759`, outlineWidth: { default: 0, ':focus-visible': 3 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 3 },
  zoom: { position: 'absolute', zIndex: 3, right: 10, top: 10, display: 'grid', borderRadius: 12, backgroundColor: c.paper, boxShadow: c.float }, by: { position: 'absolute', zIndex: 3, right: 0, bottom: 0, paddingBlock: 2, paddingInline: 8, backgroundColor: c.paper, color: c.muted, fontSize: 12, borderTopLeftRadius: 6 },
});
/** Mapa pequeno com mosaicos do OpenStreetMap. Arrasta-se e aproxima-se sem bibliotecas. */
export function MapView({ spots, height = '60dvh', zoom = 15, maxZoom=19, onPick }: { /** Tocar num ponto do mapa marca-o. */ onPick?: (lat: number, lng: number) => void; spots: Spot[]; height?: string; zoom?: number; maxZoom?:number }) {
  const ref = useRef<HTMLDivElement>(null), [size, setSize] = useState<[number, number]>([600, 400]), drag = useRef<{ x: number; y: number; cx: number; cy: number }>(undefined), dark = getComputedStyle(document.documentElement).colorScheme === 'dark';
  const start = useMemo(() => { if (!spots.length) return { lat: 39.6, lng: -8, z: 6 }; const la = spots.map((p) => p.lat), ln = spots.map((p) => p.lng), lat = (Math.min(...la) + Math.max(...la)) / 2, lng = (Math.min(...ln) + Math.max(...ln)) / 2; let z = Math.min(zoom,maxZoom); while (z > 2 && (X(Math.max(...ln), z) - X(Math.min(...ln), z) > size[0] * 0.75 || Y(Math.min(...la), z) - Y(Math.max(...la), z) > size[1] * 0.7)) z--; return { lat, lng, z }; }, [spots.length, size[0], size[1], zoom, maxZoom]);
  const [view, setView] = useState<{ x: number; y: number; z: number }>(), v = view ?? { x: X(start.lng, start.z), y: Y(start.lat, start.z), z: start.z };
  useEffect(() => { const el = ref.current; if (!el) return; const fit = () => { if (el.clientWidth) setSize([el.clientWidth, el.clientHeight]); }; fit(); if (typeof ResizeObserver === 'undefined') return; const o = new ResizeObserver(fit); o.observe(el); return () => o.disconnect(); }, []);
  const to = (d: number) => { const z = Math.max(2, Math.min(maxZoom, v.z + d)), k = 2 ** (z - v.z); setView({ x: v.x * k, y: v.y * k, z }); }, [w, h] = size, left = v.x - w / 2, top = v.y - h / 2, n = 2 ** v.z, tiles: [number, number][] = [];
  for (let x = Math.floor(left / T); x * T < left + w; x++) for (let y = Math.max(0, Math.floor(top / T)); y * T < top + h && y < n; y++) tiles.push([x, y]);
  return (
    <div ref={ref} role="application" aria-label={t('Mapa')} tabIndex={0} onKeyDown={(e) => { const m = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key]; if (m) { e.preventDefault(); setView({ ...v, x: v.x + m[0]!, y: v.y + m[1]! }); } if (e.key === '+') to(1); if (e.key === '-') to(-1); }} onDoubleClick={() => { if (!onPick) to(1); }}
      onPointerDown={(e) => { if ((e.target as HTMLElement).closest('button')) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, cx: v.x, cy: v.y }; }} onPointerMove={(e) => { const d = drag.current; if (d) setView({ z: v.z, x: d.cx - (e.clientX - d.x), y: d.cy - (e.clientY - d.y) }); }} onPointerUp={(e) => { const d = drag.current; drag.current = undefined; if (!d || !onPick || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return; const r = e.currentTarget.getBoundingClientRect(), all = T * 2 ** v.z, x = v.x - w / 2 + e.clientX - r.left, y = v.y - h / 2 + e.clientY - r.top; setView(v); onPick((Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / all))) * 180) / Math.PI, (((x / all) % 1 + 1) % 1) * 360 - 180); }} onPointerCancel={() => { drag.current = undefined; }} {...stylex.props(s.box, s.tall(height))}>
      {tiles.map(([x, y]) => <img key={`${v.z}/${x}/${y}`} alt="" draggable={false} src={`https://tile.openstreetmap.org/${v.z}/${((x % n) + n) % n}/${y}.png`} {...stylex.props(s.tile, dark && s.dark, s.at(`${x * T - left}px`, `${y * T - top}px`))} />)}
      {spots.map((p) => <button key={p.id} type="button" aria-label={p.label} data-dica={p.label} onClick={p.onClick} {...stylex.props(s.pin, s.at(`${X(p.lng, v.z) - left}px`, `${Y(p.lat, v.z) - top}px`))}>{p.draw}</button>)}
      <span {...stylex.props(s.zoom)}><IconButton label={t('Aproximar')} icon={Plus} onClick={() => to(1)} /><IconButton label={t('Afastar')} icon={Minus} onClick={() => to(-1)} /></span>
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" {...stylex.props(s.by)}>© OpenStreetMap</a>
    </div>
  );
}
