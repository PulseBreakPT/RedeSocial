// Enquadrar a fotografia de perfil: arrasta-se, aproxima-se com dois dedos, com a roda ou com a barra, e sai já quadrada.
import * as stylex from '@stylexjs/stylex';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { t } from '../lib/i18n';
import { pick } from '../lib/media';
import { c } from '../theme/tokens.stylex';
import { Button } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Range, Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';

const SIDE = 280, OUT = 640, MAX = 4, between = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const s = stylex.create({
  stage: { position: 'relative', width: SIDE, height: SIDE, marginInline: 'auto', overflow: 'hidden', borderRadius: 24, backgroundColor: c.inset, touchAction: 'none', cursor: 'grab', userSelect: 'none', outlineWidth: { default: 0, ':focus-visible': 3 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 3 },
  img: { position: 'absolute', left: '50%', top: '50%', maxWidth: 'none', pointerEvents: 'none' },
  hole: { position: 'absolute', inset: 6, borderRadius: '50%', boxShadow: '0 0 0 200px #111111a6, inset 0 0 0 2px #ffffff', pointerEvents: 'none' },
});

function Crop({ img, onDone, onClose }: { img: HTMLImageElement; onDone: (file: File) => void; onClose: () => void }) {
  const w = img.naturalWidth, h = img.naturalHeight, fit = SIDE / Math.min(w, h), [at, setAt] = useState({ x: 0, y: 0, z: 1 }), fingers = useRef(new Map<number, { x: number; y: number }>()), [busy, setBusy] = useState(false);
  /** Nunca deixa ver o fundo: a fotografia tapa sempre o quadrado todo. */
  const hold = ({ x, y, z: raw }: typeof at) => { const z = between(raw, 1, MAX), mx = (w * fit * z - SIDE) / 2, my = (h * fit * z - SIDE) / 2; return { x: between(x, -mx, mx), y: between(y, -my, my), z }; };
  const zoom = (z: number) => setAt((o) => { const k = between(z, 1, MAX) / o.z; return hold({ x: o.x * k, y: o.y * k, z }); }), push = (x: number, y: number) => setAt((o) => hold({ ...o, x: o.x + x, y: o.y + y }));
  const move = (e: PointerEvent) => {
    const on = fingers.current, was = on.get(e.pointerId); if (!was) return; const gap = () => { const [a, b] = [...on.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; }, before = gap(); on.set(e.pointerId, { x: e.clientX, y: e.clientY }); const after = gap(), k = before && after ? after / before : 1;
    setAt((o) => hold({ x: o.x * k + (e.clientX - was.x) / on.size, y: o.y * k + (e.clientY - was.y) / on.size, z: o.z * k }));
  };
  const keys = (e: KeyboardEvent) => { const d = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key]; if (d) { e.preventDefault(); push(d[0]!, d[1]!); } if (e.key === '+') zoom(at.z * 1.15); if (e.key === '-') zoom(at.z / 1.15); };
  const drop = (e: PointerEvent) => { fingers.current.delete(e.pointerId); };
  const save = () => {
    setBusy(true); const cv = document.createElement('canvas'), side = SIDE / (fit * at.z); cv.width = cv.height = Math.min(OUT, Math.max(160, Math.round(side))); const g = cv.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.width);
    g.drawImage(img, w / 2 - side / 2 - at.x / (fit * at.z), h / 2 - side / 2 - at.y / (fit * at.z), side, side, 0, 0, cv.width, cv.width);
    cv.toBlob((blob) => { setBusy(false); if (!blob) return toast(t('Não deu para recortar, desculpa. Tenta outra vez.')); onDone(new File([blob], 'perfil.jpg', { type: 'image/jpeg' })); }, 'image/jpeg', 0.92);
  };
  return <Dialog title={t('Enquadrar')} onClose={onClose} foot={<><Button data-cancela onClick={onClose}>{t('Cancelar')}</Button><Button variant="primary" disabled={busy} onClick={save}>{t('Usar esta')}</Button></>}>
    <Stack gap={16}>
      <div role="group" tabIndex={0} aria-label={t('Fotografia. As setas movem-na, mais e menos aproximam e afastam.')} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onWheel={(e) => zoom(at.z * Math.exp(-e.deltaY / 400))} onKeyDown={keys} {...stylex.props(s.stage)}>
        <img src={img.src} alt="" draggable={false} {...stylex.props(s.img)} style={{ width: w * fit, height: h * fit, transform: `translate(calc(-50% + ${at.x}px), calc(-50% + ${at.y}px)) scale(${at.z})` }} /><span aria-hidden {...stylex.props(s.hole)} />
      </div>
      <Range label={t('Aproximar')} min={1} max={MAX} step={0.01} value={at.z} onChange={(e) => zoom(Number(e.target.value))} /><Text kind="muted">{t('Arrasta para escolheres o que fica dentro do círculo.')}</Text>
    </Stack>
  </Dialog>;
}
/** Escolhe uma fotografia e enquadra-a. Sem escolha, devolve nada. */
export async function pickFace(): Promise<File | undefined> {
  const [file] = await pick('image/*'); if (!file) return undefined; const url = URL.createObjectURL(file), img = new Image(); img.src = url;
  try { await img.decode(); } catch { URL.revokeObjectURL(url); toast(t('Não conseguimos abrir essa imagem. Experimenta outra.')); return undefined; }
  return new Promise((ok) => { show((close) => { const end = (out?: File) => { close(); URL.revokeObjectURL(url); ok(out); }; return <Crop img={img} onDone={end} onClose={() => end()} />; }); });
}
