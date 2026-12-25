// Fotografias, vídeos, áudio e ficheiros, onde quer que apareçam.
import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { Download, FileText, ImageDown, Pause, PictureInPicture2, Play, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { MediaUse, Post } from '../../core/types';
import { setMuted, useMuted } from '../lib/audio';
import { t } from '../lib/i18n';
import { filterCss } from '../lib/media';
import { saving, usePrefs } from '../lib/prefs';
import { still as lastFrame } from '../lib/mini';
import { store } from '../lib/store';
import { bytes, span } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { Icon, IconButton } from './controls';
import { useMediaUrl } from './media-url';
import { show } from './modal';
import { toast } from './toast';

const s = stylex.create({
  img: { display: 'block', width: '100%', height: '100%', objectFit: 'cover', backgroundColor: c.inset }, whole: { objectFit: 'contain' }, filter: (f: string) => ({ filter: f }), ratio: (r: string) => ({ aspectRatio: r }), wait: { display: 'grid', placeItems: 'center', alignContent: 'center', gap: 8, minHeight: 90, padding: 8, color: c.muted, fontSize: 13, fontWeight: 600, textAlign: 'center' },
  box: { position: 'relative', overflow: 'hidden', backgroundColor: c.inset }, black: { backgroundColor: '#131112' },
  grid: { display: 'grid', gap: 4, marginTop: 14 }, two: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }, cell: { position: 'relative', overflow: 'hidden', padding: 0, outlineWidth: { default: 0, ':focus-visible': 3 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -3 }, tall: { gridRow: 'span 2' }, more: { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', backgroundColor: '#1f1b1caa', color: '#ffffff', fontSize: 31, fontWeight: 700 },
  over: { position: 'absolute', zIndex: 2, display: 'flex', alignItems: 'center', gap: 8, color: '#ffffff' }, bottom: { insetInline: 0, bottom: 0, padding: 10, backgroundImage: 'linear-gradient(transparent, #131112b3)' }, plain: { color: '#ffffff', backgroundColor: { default: 'transparent', ':hover': '#ffffff2e' } },
  bigPlay: { position: 'absolute', inset: 0, margin: 'auto', width: 68, height: 68, display: 'grid', placeItems: 'center', borderRadius: '50%', backgroundColor: '#1f1b1cd9', color: '#ffffff', outlineWidth: { default: 0, ':focus-visible': 3 }, outlineStyle: 'solid', outlineColor: '#ffffff' },
  bar: { flexGrow: 1, height: 24, margin: 0, accentColor: '#ffffff' }, time: { fontSize: 13, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', flexShrink: 0 },
  caption: { position: 'absolute', zIndex: 1, insetInline: 16, bottom: 60, textAlign: 'center', pointerEvents: 'none' }, captionText: { display: 'inline', paddingBlock: 4, paddingInline: 8, borderRadius: 6, backgroundColor: '#131112d9', color: '#ffffff', fontSize: 16, lineHeight: 1.6, boxDecorationBreak: 'clone' },
  audio: { display: 'flex', alignItems: 'center', gap: 12, minWidth: 210, paddingBlock: 6, paddingInline: '6px 14px' }, play: { width: 40, height: 40, flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: '50%', backgroundColor: 'color-mix(in srgb, currentColor 16%, transparent)', color: 'inherit', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: 'currentColor' }, wave: { flexGrow: 1, display: 'flex', alignItems: 'center', gap: 2, height: 30, minWidth: 96, cursor: 'pointer' }, tick: (h: string, o: number) => ({ flexGrow: 1, height: h, borderRadius: 99, backgroundColor: 'currentColor', opacity: o }), speed: { fontSize: 12, fontWeight: 700, minWidth: 28, color: 'inherit' },
  file: { display: 'flex', alignItems: 'center', gap: 12, paddingBlock: 10, paddingInline: 12, borderRadius: 8, color: 'inherit', backgroundColor: { default: 'color-mix(in srgb, currentColor 7%, transparent)', ':hover': 'color-mix(in srgb, currentColor 12%, transparent)' } }, fileText: { flexGrow: 1, lineHeight: 1.35 }, fileName: { display: 'block', fontWeight: 600, fontSize: 16 }, fileSize: { display: 'block', fontSize: 13, opacity: 0.8 },
});

const wanted = store<ReadonlySet<string>>(new Set()), want = (id: string) => wanted.set((l) => new Set(l).add(id));
/** Com a poupança de dados, a fotografia espera por um toque (`tap`) ou fica só com o fundo. `lazy={false}` é o que se abriu de propósito. */
export function Photo({ id, alt = '', filter, whole, style, lazy = true, tap, preview }: { id: string; alt?: string; filter?: string; whole?: boolean; style?: StyleXStyles; lazy?: boolean; tap?: boolean; preview?:string }) {
  const wait = saving(usePrefs()) && lazy && !/^(blob|data):/.test(id), here = wanted.use().has(id), src = useMediaUrl(wait && !here ? undefined : id);
  const [blur,setBlur]=useState<{hash:string;url:string}>(),[loaded,setLoaded]=useState('');
  useEffect(()=>{if(!preview||wait)return;let live=true;void import('../lib/photo-preview').then(m=>{const url=m.previewUrl(preview);if(live&&url)setBlur({hash:preview,url});},()=>{});return()=>{live=false;};},[preview,wait]);
  const placeholder=preview&&blur?.hash===preview&&loaded!==src&&!wait?blur.url:undefined;
  if (tap && wait && !here) return <span role="img" aria-label={alt} onClick={(e) => { e.preventDefault(); e.stopPropagation(); want(id); }} {...stylex.props(s.img, s.wait, style)}><Icon as={ImageDown} size={24} />{alt || t('Toca para ver')}</span>;
  const props=stylex.props(s.img,whole&&s.whole,!!filter&&s.filter(filterCss(filter)),style),look=placeholder?{...props.style,backgroundImage:`url(${placeholder})`,backgroundSize:whole?'contain':'cover',backgroundPosition:'center',backgroundRepeat:'no-repeat'}:props.style;
  return src ? <img src={src} alt={alt} loading={lazy ? 'lazy' : undefined} draggable={false} data-foto={id} onLoad={()=>setLoaded(src)} {...props} style={look} /> : <span role="img" aria-label={alt} {...props} style={look} />;
}

/** O som de outro vídeo, por cima deste. */
export function Follow({ m, on }: { m: MediaUse; on: boolean }) {
  const ref = useRef<HTMLAudioElement>(null), src = useMediaUrl(m.id), muted = useMuted();
  useEffect(() => { const a = ref.current; if (!a) return; a.muted = muted; if (on && !muted) void a.play().catch(() => {}); else a.pause(); }, [on, muted, src]);
  return src ? <audio ref={ref} src={src} loop preload="none" hidden /> : null;
}
/** Vídeo com corte, filtro e legendas aplicados ao mostrar. Só toca quando está à vista. `onSmall` passa-o para a janela pequena. */
export function Video({ m, auto: wish = false, loop = false, whole, style, onEnd, captions = true, ratio, sound, start = 0, poster, onSmall }: { /** Última imagem de onde o vídeo vinha, para não haver preto entre os dois. */ poster?: string | undefined; m: MediaUse; auto?: boolean; loop?: boolean; whole?: boolean; style?: StyleXStyles; onEnd?: () => void; captions?: boolean; ratio?: boolean; sound?: MediaUse | undefined; start?: number; onSmall?: ((at: number, face?: string) => void) | undefined }) {
  const thrifty = saving(usePrefs()), auto = wish && !thrifty, ref = useRef<HTMLVideoElement>(null), src = useMediaUrl(m.id), muted = useMuted(), [on, setOn] = useState(false), [at, setAt] = useState(0), from = m.from ?? 0, to = m.to ?? m.dur ?? 0, len = Math.max(0.1, to - from);
  useEffect(() => { const v = ref.current; if (!v || !src) return; const eye = new IntersectionObserver(([e]) => { if (!e!.isIntersecting) v.pause(); else if (auto) void v.play().catch(() => {}); }, { threshold: 0.55 }); eye.observe(v); return () => eye.disconnect(); }, [auto, src]);
  useEffect(() => { if (ref.current) ref.current.muted = muted || !!sound; }, [muted, src, sound]);
  const toggle = () => { const v = ref.current!; if (!v.paused) return v.pause(); if (to && v.currentTime >= to - 0.05) v.currentTime = from; if (!auto) setMuted(false); void v.play().catch(() => {}); };
  const move = () => { const v = ref.current!; if (v.currentTime < from - 0.3) v.currentTime = from; if (to && v.currentTime >= to) { if (loop) v.currentTime = from; else v.pause(); onEnd?.(); } setAt(v.currentTime - from); };
  const line = captions && m.captions?.find((k) => at + from >= k.at && at + from < k.to);
  return (
    <div {...stylex.props(s.box, s.black, ratio !== false && s.ratio(m.w && m.h ? `${Math.max(m.w / m.h, 0.8)}` : '16/9'), style)}>
      {src && <video ref={ref} src={src} muted={muted || !!sound} playsInline poster={poster} preload={thrifty ? 'none' : 'metadata'} loop={loop && !m.to} aria-label={m.alt || t('Vídeo')} onLoadedMetadata={(e) => { if (from + start) e.currentTarget.currentTime = from + start; }} onPlay={() => setOn(true)} onPause={() => setOn(false)} onTimeUpdate={move} onEnded={onEnd} onClick={toggle} {...stylex.props(s.img, s.black, whole && s.whole, !!m.filter && s.filter(filterCss(m.filter)))} />}
      {sound && <Follow m={sound} on={on} />}
      {!on && <button type="button" aria-label={t('Reproduzir')} onClick={toggle} {...stylex.props(s.bigPlay)}><Icon as={Play} size={30} filled /></button>}
      {line && <p {...stylex.props(s.caption)}><span {...stylex.props(s.captionText)}>{line.text}</span></p>}
      {ratio !== false && <div {...stylex.props(s.over, s.bottom)}><IconButton label={on ? t('Pausa') : t('Reproduzir')} icon={on ? Pause : Play} size={18} style={s.plain} onClick={toggle} /><input type="range" aria-label={t('Posição')} min={0} max={len} step={0.1} value={Math.max(0, at)} onChange={(e) => { ref.current!.currentTime = from + Number(e.target.value); }} {...stylex.props(s.bar)} /><span {...stylex.props(s.time)}>{span(len - at)}</span><IconButton label={muted ? t('Ligar o som') : t('Desligar o som')} icon={muted ? VolumeX : Volume2} size={18} style={s.plain} onClick={() => setMuted(!muted)} />{onSmall && <IconButton label={t('Janela pequena')} icon={PictureInPicture2} size={18} style={s.plain} onClick={() => { ref.current?.pause(); onSmall(Math.max(0, at), lastFrame(ref.current)); }} />}</div>}
    </div>
  );
}

const bars = (seed: string) => { let h = 7; for (const k of seed) h = (h * 31 + k.charCodeAt(0)) >>> 0; return Array.from({ length: 28 }, (_, i) => { h = (h * 1103515245 + 12345) >>> 0; return 24 + (h % 70) * (0.6 + 0.4 * Math.sin(i / 3)); }); };
/** A velocidade escolhida vale para tudo o que se ouvir a seguir. */
let pace = 1;
export function Audio({ m, wave, auto }: { m: MediaUse; wave?: number[] | undefined; auto?: boolean }) {
  const ref = useRef<HTMLAudioElement>(null), src = useMediaUrl(m.id), [on, setOn] = useState(false), [at, setAt] = useState(0), [rate, setRate] = useState(pace), len = m.dur || 1;
  return (
    <div {...stylex.props(s.audio)}>
      {src && <audio ref={ref} src={src} preload="metadata" autoPlay={auto} onPlay={(e) => { setOn(true); setRate(pace); e.currentTarget.playbackRate = pace; }} onPause={() => setOn(false)} onEnded={() => setAt(0)} onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} />}
      <button type="button" aria-label={on ? t('Pausa') : t('Ouvir')} onClick={() => (on ? ref.current?.pause() : void ref.current?.play())} {...stylex.props(s.play)}><Icon as={on ? Pause : Play} size={18} filled /></button>
      <span aria-hidden onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); if (ref.current) ref.current.currentTime = ((e.clientX - r.left) / r.width) * len; }} {...stylex.props(s.wave)}>{(wave ?? bars(m.id)).map((h, i) => <i key={i} {...stylex.props(s.tick(`${h}%`, i / 28 < at / len ? 1 : 0.38))} />)}</span>
      <span {...stylex.props(s.time)}>{span(on || at ? at : len)}</span>
      <button type="button" aria-label={t('Velocidade')} onClick={() => { const n = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1; setRate(pace = n); if (ref.current) ref.current.playbackRate = n; }} {...stylex.props(s.speed)}>{rate}×</button>
    </div>
  );
}
export function FileRow({ m }: { m: MediaUse }) { const src = useMediaUrl(m.id); return <a href={src} download={m.name} {...stylex.props(s.file)}><Icon as={FileText} size={26} /><span {...stylex.props(s.fileText)}><span {...stylex.props(s.fileName)}>{m.name ?? t('Ficheiro')}</span><span {...stylex.props(s.fileSize)}>{m.size ? bytes(m.size) : ''}</span></span><Icon as={Download} size={19} /></a>; }

export type Shown = Post['media'][number];
/** Abre as fotografias em grande, a partir da que se tocou. O visualizador só se descarrega aqui. */
export const openPhotos = (media: Shown[], start = 0, of?: Post) => { void import('./Lightbox').then(({ Lightbox }) => show((close) => <Lightbox media={media} start={start} of={of} onClose={close} />), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.'))); };
/** Grelha de fotografias e vídeos; o resto vem por baixo. */
export function Gallery({ media, of, auto, sound, onSmall }: { media: Shown[]; of?: Post; auto?: boolean | undefined; sound?: MediaUse | undefined; onSmall?: (at: number, face?: string) => void }) {
  const setOpen = (i: number) => openPhotos(looks, i, of), looks = media.filter((m) => m.kind === 'foto' || m.kind === 'video'), rest = media.filter((m) => m.kind === 'audio' || m.kind === 'ficheiro'), shown = looks.slice(0, 4), one = looks[0];
  return (
    <>
      {looks.length === 1 && one && (one.kind === 'video' ? <div {...stylex.props(s.grid)}><Video m={one} auto={!!auto} sound={sound} onSmall={onSmall} /></div> : <button type="button" aria-label={one.alt ? t('Ampliar: {alt}', { alt: one.alt }) : t('Ampliar fotografia')} onClick={() => setOpen(0)} {...stylex.props(s.grid, s.cell, s.ratio(one.w && one.h ? `${Math.min(2.2, Math.max(0.8, one.w / one.h))}` : '4/3'))} style={{ width: '100%' }}><Photo id={one.id} alt={one.alt} filter={one.filter} preview={one.preview} tap /></button>)}
      {looks.length > 1 && <div {...stylex.props(s.grid, s.two, s.ratio(looks.length === 2 ? '2/1' : '4/3'))}>{shown.map((m, i) => <button key={m.id} type="button" aria-label={t('Abrir {n} de {total}', { n: i + 1, total: looks.length })} onClick={() => setOpen(i)} {...stylex.props(s.cell, looks.length === 3 && i === 0 && s.tall)}>{m.kind === 'video' ? <Still m={m} /> : <Photo id={m.id} alt={m.alt} filter={m.filter} preview={m.preview} tap />}{i === 3 && looks.length > 4 && <span {...stylex.props(s.more)}>+{looks.length - 4}</span>}</button>)}</div>}
      {rest.length > 0 && <Rest>{rest.map((m) => (m.kind === 'audio' ? <Audio key={m.id} m={m} /> : <FileRow key={m.id} m={m} />))}</Rest>}
      
    </>
  );
}
const pad = stylex.create({ rest: { display: 'grid', gap: 8, paddingTop: 14, paddingInline: { default: 24, [bp.phone]: 16 } } });
const Rest = ({ children }: { children: ReactNode }) => <div {...stylex.props(pad.rest)}>{children}</div>;
/** Imagem parada de um vídeo, para miniaturas. */
export function Still({ m }: { m: MediaUse }) { const src = useMediaUrl(m.id), thrifty = saving(usePrefs()); return <><video src={src && `${src}#t=${m.cover ?? (m.from ?? 0) + 0.1}`} muted playsInline preload={thrifty ? 'none' : 'metadata'} tabIndex={-1} aria-hidden {...stylex.props(s.img, s.filter(filterCss(m.filter)))} /><span {...stylex.props(s.bigPlay)} style={{ width: 44, height: 44, pointerEvents: 'none' }}><Icon as={Play} size={20} filled /></span></>; }

