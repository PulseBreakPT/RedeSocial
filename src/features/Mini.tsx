import {localState} from '../lib/workspaceStorage';
// Janela pequena: o vídeo segue contigo pelo site. Arrasta-se e encaixa no canto mais próximo.
import * as stylex from '@stylexjs/stylex';
import { Maximize2, Pause, PictureInPicture2, Play, Volume2, VolumeX, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { setMuted, useMuted, useTrack } from '../lib/audio';
import { t } from '../lib/i18n';
import { caught, mini, phrase, resume } from '../lib/mini';
import { store } from '../lib/store';
import { bp } from '../theme/tokens.stylex';
import { IconButton } from '../ui/controls';
import { Follow, Video } from '../ui/media';
import { still } from '../ui/motion';
import { pace, spring, type Spring } from '../ui/motor/spring';
import { toast } from '../ui/toast';
import { Words } from './Words';

type Corner = [x: 0 | 1, y: 0 | 1];
const KEY = 'largo:mini', had = (() => { try { return JSON.parse((import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).getItem(KEY) ?? '{}') as { corner?: Corner; big?: boolean }; } catch { return {}; } })();
/** O canto e o tamanho ficam como se deixaram da última vez. */
const corner = store<Corner>(had.corner ?? [1, 1]), wide = store(!!had.big), GAP = 16;
const s = stylex.create({
  box: { position: 'fixed', zIndex: 8, left: 0, top: 0, width: { default: 184, [bp.phone]: 138 }, height: { default: 290, [bp.phone]: 218 }, overflow: 'hidden', borderRadius: 16, backgroundColor: '#0b0b0c', color: '#ffffff', boxShadow: '0 0 0 1px #ffffff26, 0 18px 50px #0b0b0ca6', touchAction: 'none', cursor: { default: 'grab', ':active': 'grabbing' }, outlineWidth: { default: 0, ':focus-visible': 3 }, outlineStyle: 'solid', outlineColor: '#9db5ff' },
  at: (x: number, y: number) => ({ translate: `${x}px ${y}px` }), line: { position: 'absolute', left: 0, bottom: 0, height: 3, backgroundColor: '#ffffff', pointerEvents: 'none' }, glide: { transitionProperty: 'translate', transitionDuration: '280ms', transitionTimingFunction: 'cubic-bezier(.3,1.25,.45,1)' }, fill: { width: '100%', height: '100%', pointerEvents: 'none' },
  bar: { position: 'absolute', insetInline: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 4 }, top: { top: 0, backgroundImage: 'linear-gradient(#0b0b0cb3, transparent)' }, bottom: { bottom: 0, backgroundImage: 'linear-gradient(transparent, #0b0b0ccc)' }, tool: { width: { default: 38, [bp.phone]: 42 }, height: { default: 38, [bp.phone]: 42 }, color: '#ffffff', backgroundColor: { default: 'transparent', ':hover': '#ffffff33' } },
});
const PHONE = bp.phone.replace('@media ', '');
export function Mini() {
  const show = mini.use(), muted = useMuted(), navigate = useNavigate(), { pathname } = useLocation(), [playing, setPlaying] = useState(true), [size, setSize] = useState([innerWidth, innerHeight] as const), [cx, cy] = corner.use(), big = wide.use(), [done, setDone] = useState(0), [drag, setDrag] = useState<{ x: number; y: number }>(), speed = useRef({ x: pace(), y: pace() }), toss = useRef<{ x: Spring; y: Spring }>(undefined), from = useRef<{ x: number; y: number; px: number; py: number }>(null), box = useRef<HTMLDivElement>(null);
  useTrack(show?.sound || show?.m ? undefined : show?.music, playing);
  useEffect(() => { const on = () => setSize([innerWidth, innerHeight]); addEventListener('resize', on); return () => removeEventListener('resize', on); }, []);
  useEffect(() => { setPlaying(true); setDone(0); }, [show?.id]);
  useEffect(() => { try { (import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).setItem(KEY, JSON.stringify({ corner: [cx, cy], big })); } catch { /* fica como estava */ } }, [cx, cy, big]);
  useEffect(() => { const v = box.current?.querySelector('video'); if (!v) return; const go = () => { const from = show?.m?.from ?? 0, end = show?.m?.to ?? v.duration; if (end > from) setDone(Math.min(1, Math.max(0, (v.currentTime - from) / (end - from)))); }; v.addEventListener('timeupdate', go); return () => v.removeEventListener('timeupdate', go); });
  // Dentro dos Vídeos já há um ecrã inteiro deles.
  if (!show || pathname.startsWith('/videos')) return null;
  const compact = size[0] <= 1000, k = big ? 1.42 : 1, [W, H] = (matchMedia(PHONE).matches ? [138, 218] : [184, 290]).map((n) => Math.round(n * k)) as [number, number], low = compact ? 86 : GAP, spot = ([a, b]: Corner) => ({ x: a ? size[0] - W - GAP : GAP + (compact ? 0 : document.querySelector('aside')?.offsetWidth ?? 0), y: b ? size[1] - H - low : 76 }), { x, y } = spot([cx, cy]), at = drag ?? { x, y };
  const down = (e: PointerEvent) => { if (e.button || (e.target as HTMLElement).closest('button')) return; box.current!.setPointerCapture(e.pointerId); const now = box.current!.getBoundingClientRect(); toss.current?.x.stop(); toss.current?.y.stop(); toss.current = undefined; speed.current = { x: pace(), y: pace() }; from.current = { x: now.left, y: now.top, px: e.clientX, py: e.clientY }; };
  const move = (e: PointerEvent) => { const f = from.current; if (f) { speed.current.x.add(e.clientX, e.timeStamp); speed.current.y.add(e.clientY, e.timeStamp); } if (f) setDrag({ x: Math.max(-W * 0.7, Math.min(size[0] - W * 0.3, f.x + e.clientX - f.px)), y: Math.max(4, Math.min(size[1] - H - 4, f.y + e.clientY - f.py)) }); };
  const up = (e: PointerEvent) => { if (!from.current) return; from.current = null; const vx = speed.current.x.speed(e.timeStamp), vy = speed.current.y.speed(e.timeStamp); if (drag && (drag.x < -W * 0.4 || drag.x > size[0] - W * 0.6)) { const was = show; mini.set(null); setDrag(undefined); return toast(t('Janela fechada.'), { action: { label: t('Voltar atrás'), run: () => mini.set(was) } }); } if (!drag) return; const to: Corner = [drag.x + vx * 200 + W / 2 > size[0] / 2 ? 1 : 0, drag.y + vy * 200 + H / 2 > size[1] / 2 ? 1 : 0], end = spot(to), here = { ...drag }; corner.set(to);
    // Sai da mão com a velocidade que levava e pousa no canto para onde ia.
    const step = () => setDrag({ ...here }); let left = 2; const done = () => { if (!--left) { toss.current = undefined; setDrag(undefined); } }, pull = { stiff: 260, damp: 26 }; toss.current = { x: spring(here.x, (n) => { here.x = n; step(); }, pull), y: spring(here.y, (n) => { here.y = n; step(); }, pull) }; toss.current.x.to(end.x, vx, done); toss.current?.y.to(end.y, vy, done); };
  const keys = (e: KeyboardEvent) => { if (e.target !== e.currentTarget) return; const to: Partial<Record<string, Corner>> = { ArrowLeft: [0, cy], ArrowRight: [1, cy], ArrowUp: [cx, 0], ArrowDown: [cx, 1] }, k = to[e.key]; if (k) { e.preventDefault(); corner.set(k); } if (e.key === 'Escape') mini.set(null); if (e.key === '+' || e.key === '-') wide.set(e.key === '+'); };
  const video = () => box.current?.querySelector('video'), out = async () => { try { await video()?.requestPictureInPicture(); } catch { /* o navegador não deixou */ } }, back = () => { const v = video(); resume.set({ id: show.id, at: v ? Math.max(0, v.currentTime - (show.m?.from ?? 0)) : phrase(box.current), left: Date.now() }); void navigate(show.to, { viewTransition: true }); if (!show.to.startsWith('/videos')) mini.set(null); };
  const look = stylex.props(s.box, s.at(at.x, at.y), !drag && !still() && s.glide);
  return (
    <div ref={box} role="group" tabIndex={0} aria-label={t('Vídeo de {name}, em janela pequena. As setas mudam-na de canto, mais e menos mudam o tamanho.', { name: show.name })} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys} onDoubleClick={(e) => { if (!(e.target as HTMLElement).closest('button')) wide.set(!big); }} className={look.className} style={{ ...look.style, viewTransitionName: 'filme', width: W, height: H }}>
      <div {...stylex.props(s.fill)}>{show.words ? <Words key={show.id} begin={show.at % show.words.lines.length} words={show.words} music={show.music} playing={playing} small bare /> : show.m && <Video key={show.id} m={show.m} auto={playing} loop ratio={false} start={caught(show)} poster={show.face} style={s.fill} />}{show.sound && <Follow m={show.sound} on={playing} />}</div>
      <div {...stylex.props(s.bar, s.top)}><IconButton label={t('Voltar ao vídeo')} icon={Maximize2} size={17} style={s.tool} onClick={back} /><IconButton label={big ? t('Tornar mais pequena') : t('Tornar maior')} icon={big ? ZoomOut : ZoomIn} size={17} style={s.tool} onClick={() => wide.set(!big)} /><IconButton label={t('Fechar a janela pequena')} icon={X} size={19} style={s.tool} onClick={() => mini.set(null)} /></div>
      <div {...stylex.props(s.bar, s.bottom)}><IconButton label={playing ? t('Pausa') : t('Reproduzir')} icon={playing ? Pause : Play} size={19} style={s.tool} onClick={() => { const v = video(); if (playing) v?.pause(); else void v?.play().catch(() => {}); setPlaying(!playing); }} />{show.m && document.pictureInPictureEnabled && <IconButton label={t('Pôr por cima das outras janelas')} icon={PictureInPicture2} size={18} style={s.tool} onClick={() => void out()} />}<IconButton label={muted ? t('Ligar o som') : t('Desligar o som')} icon={muted ? VolumeX : Volume2} size={18} style={s.tool} onClick={() => setMuted(!muted)} /></div>{done > 0 && <span aria-hidden {...stylex.props(s.line)} style={{ width: `${done * 100}%` }} />}
    </div>
  );
}
