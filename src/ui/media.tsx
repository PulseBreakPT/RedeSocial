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
import { toneImage } from '../lib/tone';
import { useMediaUrl, useVideoUrl } from './media-url';
import { show } from './modal';
import { toast } from './toast';

const s = stylex.create({
  haze: (backgroundImage: string) => ({ backgroundImage, backgroundSize: '100% 100%' }),
  img: { display: 'block', width: '100%', height: '100%', objectFit: 'cover', backgroundColor: c.inset }, whole: { objectFit: 'contain' }, filter: (f: string) => ({ filter: f }), ratio: (r: string) => ({ aspectRatio: r }), wait: { display: 'grid', placeItems: 'center', alignContent: 'center', gap: 8, minHeight: 90, padding: 8, color: c.muted, fontSize: 13, fontWeight: 600, textAlign: 'center' },
  box: { position: 'relative', overflow: 'hidden', backgroundColor: c.inset }, black: { backgroundColor: '#111111' },
  grid: { display: 'grid', gap: 4, marginTop: 14 }, two: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }, cell: { position: 'relative', overflow: 'hidden', padding: 0, outlineWidth: { default: 0, ':focus-visible': 3 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -3 }, tall: { gridRow: 'span 2' }, more: { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', backgroundColor: '#14171faa', color: '#ffffff', fontSize: 31, fontWeight: 700 },
  over: { position: 'absolute', zIndex: 2, display: 'flex', alignItems: 'center', gap: 8, color: '#ffffff' }, bottom: { insetInline: 0, bottom: 0, padding: 10, backgroundImage: 'linear-gradient(transparent, #111111b3)' }, plain: { color: '#ffffff', backgroundColor: { default: 'transparent', ':hover': '#ffffff2e' } },
  bigPlay: { position: 'absolute', inset: 0, margin: 'auto', width: 68, height: 68, display: 'grid', placeItems: 'center', borderRadius: '50%', backgroundColor: '#14171fd9', color: '#ffffff', outlineWidth: { default: 0, ':focus-visible': 3 }, outlineStyle: 'solid', outlineColor: '#ffffff' },
  bar: { flexGrow: 1, height: 24, margin: 0, accentColor: '#ffffff' }, time: { fontSize: 13, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', flexShrink: 0 },
  caption: { position: 'absolute', zIndex: 1, insetInline: 16, bottom: 60, textAlign: 'center', pointerEvents: 'none' }, captionText: { display: 'inline', paddingBlock: 4, paddingInline: 8, borderRadius: 6, backgroundColor: '#111111d9', color: '#ffffff', fontSize: 16, lineHeight: 1.6, boxDecorationBreak: 'clone' },
  audio: { display: 'flex', alignItems: 'center', gap: 12, minWidth: 210, paddingBlock: 6, paddingInline: '6px 14px' }, play: { width: 40, height: 40, flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: '50%', backgroundColor: 'color-mix(in srgb, currentColor 16%, transparent)', color: 'inherit', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: 'currentColor' }, wave: { flexGrow: 1, display: 'flex', alignItems: 'center', gap: 2, height: 30, minWidth: 96, cursor: 'pointer', position:'relative', outlineWidth: {default:0, ':focus-within':2}, outlineStyle:'solid', outlineColor:'currentColor' }, seek:{position:'absolute',inset:0,width:'100%',height:'100%',opacity:0,margin:0,cursor:'pointer'}, tick: (h: string, o: number) => ({ flexGrow: 1, height: h, borderRadius: 99, backgroundColor: 'currentColor', opacity: o }), speed: { fontSize: 12, fontWeight: 700, minWidth: 28, color: 'inherit' },
  file: { display: 'flex', alignItems: 'center', gap: 12, paddingBlock: 10, paddingInline: 12, borderRadius: 8, color: 'inherit', backgroundColor: { default: 'color-mix(in srgb, currentColor 7%, transparent)', ':hover': 'color-mix(in srgb, currentColor 12%, transparent)' } }, fileText: { flexGrow: 1, lineHeight: 1.35 }, fileName: { display: 'block', fontWeight: 600, fontSize: 16 }, fileSize: { display: 'block', fontSize: 13, opacity: 0.8 },
});

const photoLabel=(action:string,alt?:string)=>alt?`${action}: ${alt}`:action;
const wanted = store<ReadonlySet<string>>(new Set()), want = (id: string) => wanted.set((l) => new Set(l).add(id));
/** Com a poupança de dados, a fotografia espera por um toque (`tap`) ou fica só com o fundo. `lazy={false}` é o que se abriu de propósito. */
export function Photo({ id, tom, alt = '', filter, whole, style, lazy = true, tap }: { id: string; /** Doze cores para ver enquanto não chega. */ tom?: string | undefined; alt?: string; filter?: string; whole?: boolean; style?: StyleXStyles; lazy?: boolean; tap?: boolean | 'parent' }) {
  const wait = saving(usePrefs()) && lazy && !/^(blob|data):/.test(id), here = wanted.use().has(id), src = useMediaUrl(wait && !here ? undefined : id), haze = tom && toneImage(tom), veil = !!haze && s.haze(haze);
  if (tap && wait && !here) {
    const Tag=tap==='parent'?'span':'button',parent=Tag==='span';
    return <Tag {...(parent?{'aria-hidden':true}:{type:'button' as const,'aria-label':photoLabel(t('Carregar fotografia'),alt),onClick:()=>want(id)})} {...stylex.props(s.img,s.wait,!parent&&s.cell,style)}><Icon as={ImageDown} size={24}/>{alt||t('Toca para ver')}</Tag>;
  }
  return src ? <img src={src} alt={alt} loading={lazy ? 'lazy' : undefined} draggable={false} data-foto={id} {...stylex.props(s.img, whole && s.whole, veil, !!filter && s.filter(filterCss(filter)), style)} /> : <span {...(alt?{role:"img","aria-label":alt}:{"aria-hidden":true})} {...stylex.props(s.img, veil, style)} />;
}

/** O som de outro vídeo, por cima deste. */
export function Follow({ m, on }: { m: MediaUse; on: boolean }) {
  const ref = useRef<HTMLAudioElement>(null), src = useMediaUrl(m.id), muted = useMuted();
  useEffect(() => { const a = ref.current; if (!a) return; a.muted = muted; if (on && !muted) void a.play().catch(() => {}); else a.pause(); }, [on, muted, src]);
  return src ? <audio ref={ref} src={src} loop preload="none" hidden /> : null;
}
/** Vídeo com corte, filtro e legendas aplicados ao mostrar. Só toca quando está à vista. `onSmall` passa-o para a janela pequena. */
export function Video({ m, auto: wish = false, loop = false, whole, style, onEnd, captions = true, ratio, sound, start = 0, poster, onSmall }: { /** Última imagem de onde o vídeo vinha, para não haver preto entre os dois. */ poster?: string | undefined; m: MediaUse; auto?: boolean; loop?: boolean; whole?: boolean; style?: StyleXStyles; onEnd?: () => void; captions?: boolean; ratio?: boolean; sound?: MediaUse | undefined; start?: number; onSmall?: ((at: number, face?: string) => void) | undefined }) {
  const thrifty = saving(usePrefs()), auto = wish && !thrifty, ref = useRef<HTMLVideoElement>(null), src = useVideoUrl(m.id), muted = useMuted(), [on, setOn] = useState(false), [at, setAt] = useState(0), from = m.from ?? 0, to = m.to ?? m.dur ?? 0, len = Math.max(0.1, to - from);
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
      {ratio !== false && <div {...stylex.props(s.over, s.bottom)}><IconButton label={on ? t('Pausa') : t('Reproduzir')} icon={on ? Pause : Play} size={18} style={s.plain} onClick={toggle} /><input type="range" data-tempo aria-label={t('Posição')} min={0} max={len} step={0.1} value={Math.max(0, at)} onChange={(e) => { ref.current!.currentTime = from + Number(e.target.value); }} {...stylex.props(s.bar)} /><span {...stylex.props(s.time)}>{span(len - at)}</span><IconButton label={muted ? t('Ligar o som') : t('Desligar o som')} icon={muted ? VolumeX : Volume2} size={18} style={s.plain} onClick={() => setMuted(!muted)} />{onSmall && <IconButton label={t('Janela pequena')} icon={PictureInPicture2} size={18} style={s.plain} onClick={() => { ref.current?.pause(); onSmall(Math.max(0, at), lastFrame(ref.current)); }} />}</div>}
    </div>
  );
}

const bars = (seed: string) => { let h = 7; for (const k of seed) h = (h * 31 + k.charCodeAt(0)) >>> 0; return Array.from({ length: 28 }, (_, i) => { h = (h * 1103515245 + 12345) >>> 0; return 24 + (h % 70) * (0.6 + 0.4 * Math.sin(i / 3)); }); };
/** A velocidade escolhida vale para tudo o que se ouvir a seguir. */
let pace = 1;
export function Audio({ m, wave, auto }: { m: MediaUse; wave?: number[] | undefined; auto?: boolean }) {
  const thrift = saving(usePrefs()) && !auto && !/^(blob|data):/.test(m.id), ref = useRef<HTMLAudioElement>(null), src = useMediaUrl(m.id), [on, setOn] = useState(false), [at, setAt] = useState(0), [rate, setRate] = useState(pace),[duration,setDuration]=useState(0), len=Number.isFinite(duration)&&duration>0?duration:m.dur||1;

  return (
    <div {...stylex.props(s.audio)}>
      {src && <audio ref={ref} src={src} preload={thrift ? 'none' : 'metadata'} autoPlay={auto} onPlay={(e) => { setOn(true); setRate(pace); e.currentTarget.playbackRate = pace; }} onPause={() => setOn(false)} onLoadedMetadata={e=>{setDuration(e.currentTarget.duration||0);}} onEnded={() => setAt(0)} onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} />}
      <button type="button" data-toca aria-label={on ? t('Pausa') : t('Ouvir')} disabled={!src} onClick={() => { const a=ref.current; if(!a)return; if(on)return a.pause(); const source=a.src; void a.play().catch((error:unknown)=>{if(ref.current===a&&a.src===source&&(!(error instanceof DOMException)||error.name!=='AbortError'))toast('Não foi possível ouvir o áudio. Tenta novamente.');}); }} {...stylex.props(s.play)}><Icon as={on ? Pause : Play} size={18} filled /></button>
      <span {...stylex.props(s.wave)}><input type="range" data-tempo min={0} max={len} value={Math.min(at,len)} disabled={!src} aria-label={t('Posição do áudio')} aria-valuetext={span(at)+' / '+span(len)} onChange={e=>{if(ref.current)setAt(ref.current.currentTime=+e.target.value);}} {...stylex.props(s.seek)}/>{(wave ?? bars(m.id)).map((h,i)=><i aria-hidden key={i} {...stylex.props(s.tick(`${h}%`,i/28<at/len?1:0.38))}/>)}</span>
      <span {...stylex.props(s.time)}>{span(on || at ? at : len)}</span>
      <button type="button" aria-label={t('Velocidade')} onClick={() => { const n = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1; setRate(pace = n); if (ref.current) ref.current.playbackRate = n; }} {...stylex.props(s.speed)}>{rate}×</button>
    </div>
  );
}
export function FileRow({ m }: { m: MediaUse }) { const src = useMediaUrl(m.id); return <a href={src} download={m.name} {...stylex.props(s.file)}><Icon as={FileText} size={26} /><span {...stylex.props(s.fileText)}><span {...stylex.props(s.fileName)}>{m.name ?? t('Ficheiro')}</span><span {...stylex.props(s.fileSize)}>{m.size ? bytes(m.size) : ''}</span></span><Icon as={Download} size={19} /></a>; }

export type Shown = Post['media'][number] & { /** De uma conversa protegida: o navegador não oferece guardar. */ guard?: boolean; /** Um gesto a mais no menu da fotografia aberta. */ act?: { label: string; run: () => void } };
/** Abre as fotografias em grande, a partir da que se tocou. O visualizador só se descarrega aqui. */
export const openPhotos = (media: Shown[], start = 0, of?: Post) => { void import('./Lightbox').then(({ Lightbox }) => show((close) => <Lightbox media={media} start={start} of={of} onClose={close} />), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.'))); };
/** Grelha de fotografias e vídeos; o resto vem por baixo. */
export function Gallery({ media, of, auto, sound, onSmall }: { media: Shown[]; of?: Post; auto?: boolean | undefined; sound?: MediaUse | undefined; onSmall?: (at: number, face?: string) => void }) {
  const saver=saving(usePrefs()), loaded=wanted.use(), waits=(m:Shown)=>m.kind==='foto'&&saver&&!/^(blob|data):/.test(m.id)&&!loaded.has(m.id);
  const setOpen=(i:number)=>waits(looks[i]!)?want(looks[i]!.id):openPhotos(looks,i,of), looks = media.filter((m) => m.kind === 'foto' || m.kind === 'video'), rest = media.filter((m) => m.kind === 'audio' || m.kind === 'ficheiro'), shown = looks.slice(0, 4), one = looks[0];
  const tile=(m:Shown,i:number,single=false)=><button key={m.id} type="button" aria-label={photoLabel(single?t(waits(m)?'Carregar fotografia':'Ampliar fotografia'):t(waits(m)?'Carregar {n} de {total}':'Abrir {n} de {total}',{n:i+1,total:looks.length}),m.alt||(!single?t(m.kind==='video'?'Vídeo':'Fotografia sem descrição'):undefined))} data-media={single?'':undefined} onClick={()=>setOpen(i)} {...stylex.props(single&&s.grid,s.cell,single&&s.ratio(m.w&&m.h?`${Math.min(2.2,Math.max(0.8,m.w/m.h))}`:'4/3'),looks.length===3&&i===0&&s.tall)} style={single?{width:of?undefined:'100%'}:undefined}>{m.kind==='video'?<Still m={m}/>:<Photo id={m.id} tom={m.tom} alt={m.alt} filter={m.filter} tap="parent"/>}{i===3&&looks.length>4&&<span {...stylex.props(s.more)}>+{looks.length-4}</span>}</button>;
  return (
    <>
      {looks.length===1&&one&&(one.kind==='video'?<div data-media {...stylex.props(s.grid)}><Video m={one} auto={!!auto} sound={sound} onSmall={onSmall}/></div>:tile(one,0,true))}
      {looks.length>1&&<div data-media {...stylex.props(s.grid,s.two,s.ratio(looks.length===2?'2/1':'4/3'))}>{shown.map((m,i)=>tile(m,i))}</div>}
      {rest.length > 0 && <Rest>{rest.map((m) => (m.kind === 'audio' ? <Audio key={m.id} m={m} /> : <FileRow key={m.id} m={m} />))}</Rest>}
      
    </>
  );
}
const pad = stylex.create({ rest: { display: 'grid', gap: 8, paddingTop: 12, paddingInline: { default: 16, [bp.phone]: 16 } } });
const Rest = ({ children }: { children: ReactNode }) => <div {...stylex.props(pad.rest)}>{children}</div>;
/** Imagem parada de um vídeo, para miniaturas. */
export function Still({ m }: { m: MediaUse }) { const src = useVideoUrl(m.id), thrifty = saving(usePrefs()); return <><video src={src && `${src}#t=${m.cover ?? (m.from ?? 0) + 0.1}`} muted playsInline preload={thrifty ? 'none' : 'metadata'} tabIndex={-1} aria-hidden {...stylex.props(s.img, s.filter(filterCss(m.filter)))} /><span {...stylex.props(s.bigPlay)} style={{ width: 44, height: 44, pointerEvents: 'none' }}><Icon as={Play} size={20} filled /></span></>; }

