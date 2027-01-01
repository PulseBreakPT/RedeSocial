// A tela 9:16 de uma história: fundo, desenho e peças, sempre nas mesmas proporções.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Frame, MediaUse, Stroke } from '../../../core/types';
import { t } from '../../lib/i18n';
import { PAPERS } from '../../ui/controls';
import * as stylex from '@stylexjs/stylex';
import { useMuted } from '../../lib/audio';
import { filterCss } from '../../lib/media';
import { useVideoUrl } from '../../ui/media-url';
import { Photo } from '../../ui/media';
import { cover, frameLook, ground, paint, ratioOf } from './looks';
import './story.css';

/** O desenho. Redesenha-se à medida do ecrã, por isso nunca fica com degraus. */
export function Ink({ strokes }: { strokes: Stroke[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!, c = cv.getContext('2d'); if (!c) return;
    const draw = () => { const k = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * k), h = Math.round(cv.clientHeight * k); if (!w) return; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } else c.clearRect(0, 0, w, h); for (const s of strokes) paint(c, s, w); };
    draw(); const eye = new ResizeObserver(draw); eye.observe(cv); return () => eye.disconnect();
  }, [strokes]);
  return <canvas ref={ref} aria-hidden className="h-tinta" />;
}
/** O vídeo de uma história. O das publicações pára quando se vê menos de metade, e aqui uma imagem aumentada passa muito para fora da tela. */
function Clip({ m, playing, loop }: { m: MediaUse; playing: boolean; loop: boolean }) {
  const ref = useRef<HTMLVideoElement>(null), src = useVideoUrl(m.id), muted = useMuted(), [at, setAt] = useState(0), from = m.from ?? 0, line = m.captions?.find((k) => at >= k.at && at < k.to);
  useEffect(() => { const v = ref.current; if (!v || !src) return; if (!playing) return v.pause(); v.muted = muted; v.play().catch(() => { v.muted = true; void v.play().catch(() => {}); }); }, [src, playing, muted]);
  return <><video ref={ref} src={src} muted={muted} playsInline loop={loop && !m.to} preload="auto" aria-label={m.alt || t('Vídeo')} style={{ filter: filterCss(m.filter) }} onLoadedMetadata={(e) => { if (from) e.currentTarget.currentTime = from; }} onTimeUpdate={(e) => { const v = e.currentTarget; if (m.to && v.currentTime >= m.to) { if (loop) v.currentTime = from; else v.pause(); } setAt(v.currentTime); }} />{line && <p className="h-fala"><span>{line.text}</span></p>}</>;
}
export interface Base { media?: MediaUse | undefined; frame?: Frame | undefined; back?: string[] | undefined; tone: number; ink?: Stroke[] | undefined }
/** Já se vê, ainda vem a caminho (ou parou a meio à espera da rede), ou não abre. */
export type MediaHow = 'pronta' | 'espera' | 'falhou';
/** `playing` pára e retoma o vídeo onde ia. */
export function Scene({ media: m, frame, back, tone, ink, playing = true, children, loop, onMedia }: Base & { playing?: boolean; loop?: boolean; children?: ReactNode; /** Diz como vai a fotografia ou o vídeo, para quem conta o tempo não correr sem ela. */ onMedia?: (how: MediaHow) => void }) {
  const look = frame && m ? frameLook(frame, ratioOf(m)) : undefined;
  // Quando a fotografia não tapa a tela, o que sobra leva a mesma imagem desfocada.
  const loose = m?.kind === 'foto' && frame && (frame.size < cover(ratioOf(m)) * 0.999 || !!frame.turn || frame.x !== 0.5 || frame.y !== 0.5);
  return <>
    {m && <div className="h-fundo" style={{ backgroundImage: back ? `linear-gradient(${back[0]}, ${back[1]})` : 'linear-gradient(#23262f, #0f1117)' }} />}
    {m && loose && <div aria-hidden className="h-nevoa"><Photo id={m.id} filter={m.filter} lazy={false} /></div>}
    {!m && <Ground tone={tone} />}
    {m && <div className="h-base" data-solta={!look || undefined} style={look} {...(onMedia && { onLoadCapture: () => onMedia('pronta'), onLoadedDataCapture: () => onMedia('pronta'), onPlayingCapture: () => onMedia('pronta'), onWaitingCapture: () => onMedia('espera'), onErrorCapture: () => onMedia('falhou') })}>{m.kind === 'video' ? <Clip m={m} playing={playing} loop={!!loop} /> : <Photo id={m.id} alt={m.alt ?? ''} filter={m.filter} lazy={false} />}</div>}
    {!!ink?.length && <Ink strokes={ink} />}
    {children}
  </>;
}
const Ground = ({ tone }: Pick<Base, 'tone'>) => { const p = stylex.props(PAPERS[tone] ?? PAPERS[0]); return <div data-mar="capa" className={`h-fundo ${p.className ?? ''}`} style={{ ...p.style, ...ground(tone) } as CSSProperties} />; };
