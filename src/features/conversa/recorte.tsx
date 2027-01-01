// Fazer um autocolante a partir de uma fotografia: escolhe-se uma forma ou contorna-se à mão. Tudo neste aparelho; só sobe o que ficou recortado.
import './recorte.css';
import { Circle, PenLine, Square } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { MediaUse } from '../../../core/types';
import { backend, rpc } from '../../api/backend';
import { touch } from '../../api/queries';
import { t } from '../../lib/i18n';
import { pick, use } from '../../lib/media';
import { Button } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Chips, Stack, Switch, Text } from '../../ui/kit';
import { show } from '../../ui/modal';
import { toast } from '../../ui/toast';
import { caixa, contorno, encaixe, LADO, limita, type Ponto } from './recorte-contas';

type Forma = 'circulo' | 'quadrado' | 'mao';
const AJUDA: Record<Forma, string> = { circulo: 'Arrasta a fotografia até ficar no sítio.', quadrado: 'Arrasta a fotografia até ficar no sítio.', mao: 'Contorna com o dedo ou com o rato o que queres recortar. Se não ficar bem, contorna outra vez.' };
/** O caminho do recorte, em pontos da tela. */
function caminho(forma: Forma, mao: Ponto[]) {
  const p = new Path2D(), m = LADO * 0.06;
  if (forma === 'circulo') p.arc(LADO / 2, LADO / 2, LADO / 2 - m, 0, 7); else if (forma === 'quadrado') p.roundRect(m, m, LADO - 2 * m, LADO - 2 * m, LADO * 0.14);
  else { const l = contorno(mao); l.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); }
  return p;
}
function Recorte({ foto, onDone, onClose }: { foto: ImageBitmap; onDone: (m: MediaUse) => void; onClose: () => void }) {
  const tela = useRef<HTMLCanvasElement>(null), [forma, setForma] = useState<Forma>('circulo'), [zoom, setZoom] = useState(1), [pos, setPos] = useState<Ponto>([0, 0]), [mao, setMao] = useState<Ponto[]>([]), [borda, setBorda] = useState(true), [busy, setBusy] = useState(false), drag = useRef<{ id: number; x: number; y: number; de: Ponto } | undefined>(undefined);
  const pinta = (g: CanvasRenderingContext2D) => { const r = encaixe(foto, zoom, pos); g.drawImage(foto, r.x, r.y, r.w, r.h); }, feito = forma !== 'mao' || (!drag.current && !!caixa(mao));
  useEffect(() => {
    const g = tela.current?.getContext('2d'); if (!g) return; g.clearRect(0, 0, LADO, LADO); pinta(g);
    if (forma === 'mao' && !mao.length) return;
    const p = caminho(forma, mao), fora = new Path2D(); fora.rect(0, 0, LADO, LADO); fora.addPath(p); if (feito) { g.fillStyle = '#0f1117b8'; g.fill(fora, 'evenodd'); }
    g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(p);
  });
  const onde = (e: PointerEvent): Ponto => { const r = tela.current!.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * LADO, ((e.clientY - r.top) / r.height) * LADO]; }, anda = (p: Ponto) => setPos(limita(foto, zoom, p));
  const dedos = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => { if (e.button || drag.current) return; e.currentTarget.setPointerCapture(e.pointerId); const [x, y] = onde(e); drag.current = { id: e.pointerId, x, y, de: pos }; if (forma === 'mao') setMao([[x, y]]); },
    onPointerMove: (e: PointerEvent) => { const d = drag.current; if (d?.id !== e.pointerId) return; const [x, y] = onde(e); if (forma === 'mao') setMao((l) => [...l, [x, y] as Ponto].slice(0, 3000)); else anda([d.de[0] + x - d.x, d.de[1] + y - d.y]); },
    onPointerUp: (e: PointerEvent) => { if (drag.current?.id !== e.pointerId) return; drag.current = undefined; if (forma === 'mao') setMao((l) => (caixa(l) ? [...l] : [])); },
  };
  const teclas = (e: KeyboardEvent) => { const d = ({ ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] } as Record<string, Ponto>)[e.key]; if (!d || forma === 'mao') return; e.preventDefault(); anda([pos[0] + d[0], pos[1] + d[1]]); };
  const fazer = async () => {
    setBusy(true);
    try {
      const m = LADO * 0.06, r = forma === 'mao' ? caixa(mao)! : { x: m, y: m, w: LADO - 2 * m, h: LADO - 2 * m }, borda2 = borda ? 18 : 2, k = (LADO - 2 * borda2) / Math.max(r.w, r.h), cv = document.createElement('canvas'); cv.width = cv.height = LADO; const g = cv.getContext('2d')!;
      g.translate((LADO - r.w * k) / 2, (LADO - r.h * k) / 2); g.scale(k, k); g.translate(-r.x, -r.y); const p = caminho(forma, mao);
      if (borda) { g.lineJoin = 'round'; g.lineWidth = (2 * (borda2 - 2)) / k; g.strokeStyle = '#fff'; g.stroke(p); } g.clip(p); pinta(g);
      const blob = await new Promise<Blob | null>((ok) => cv.toBlob(ok, 'image/webp', 0.9)); if (!blob) throw new Error(t('Não deu para recortar. Experimenta outra fotografia.'));
      // Vai direto: o envio normal passa as fotografias a JPEG e perdia-se a transparência.
      const row = await backend().upload(blob, { name: 'autocolante', w: LADO, h: LADO }), media = await rpc('saveSticker', { id: row.id }); touch('me'); onClose(); onDone(media ?? use(row));
    } catch (e) { toast((e as Error).message); setBusy(false); }
  };
  return <Dialog title={t('Novo autocolante')} onClose={onClose} foot={<Button variant="primary" disabled={!feito || busy} onClick={() => void fazer()}>{busy ? t('A recortar…') : t('Guardar e enviar')}</Button>}><Stack>
    <Chips label={t('Recorte')} value={forma} onChange={(f) => { setForma(f); setMao([]); }} options={[['circulo', t('Círculo'), Circle], ['quadrado', t('Quadrado'), Square], ['mao', t('À mão'), PenLine]]} />
    <div className="r-tela" role="img" tabIndex={0} aria-label={t('Fotografia a recortar')} data-lapis={forma === 'mao' || undefined} {...dedos} onPointerCancel={dedos.onPointerUp} onKeyDown={teclas}><canvas ref={tela} width={LADO} height={LADO} /></div>
    <Text kind="muted">{t(AJUDA[forma])}</Text>
    <label className="r-zoom">{t('Aproximar')}<input type="range" min={1} max={4} step={0.05} value={zoom} onChange={(e) => { const z = Number(e.target.value); setZoom(z); setPos(limita(foto, z, pos)); setMao([]); }} /></label>
    <Switch label={t('Contorno branco')} checked={borda} onChange={setBorda} />
  </Stack></Dialog>;
}
/** Escolhe-se a fotografia e recorta-se. Fica guardado entre os meus e volta a quem o pediu. */
export async function novoAutocolante(onDone: (m: MediaUse) => void) {
  const [f] = await pick('image/*'); if (!f) return;
  const foto = await createImageBitmap(f).catch(() => undefined); if (!foto) return toast(t('Não conseguimos abrir essa imagem. Experimenta outra.'));
  show((close) => <Recorte foto={foto} onDone={onDone} onClose={close} />);
}
