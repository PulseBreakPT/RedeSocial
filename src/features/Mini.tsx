// Janela pequena: o vídeo segue contigo pelo site. Arrasta-se e encaixa no canto mais próximo.
import * as stylex from '@stylexjs/stylex';
import { Maximize2, Pause, PictureInPicture2, Play, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { setMuted, useMuted, useTrack } from '../lib/audio';
import { t } from '../lib/i18n';
import { mini } from '../lib/mini';
import { store } from '../lib/store';
import { bp } from '../theme/tokens.stylex';
import { IconButton } from '../ui/controls';
import { Follow, Video } from '../ui/media';
import { still } from '../ui/motion';
import { Words } from './Words';

type Corner = [x: 0 | 1, y: 0 | 1];
const corner = store<Corner>([1, 1]), GAP = 16;
const s = stylex.create({
  box: { position: 'fixed', zIndex: 8, left: 0, top: 0, width: { default: 184, [bp.phone]: 138 }, height: { default: 290, [bp.phone]: 218 }, overflow: 'hidden', borderRadius: 18, backgroundColor: '#131112', color: '#ffffff', boxShadow: '0 0 0 1px #ffffff26, 0 18px 50px #131112a6', touchAction: 'none', cursor: { default: 'grab', ':active': 'grabbing' }, outlineWidth: { default: 0, ':focus-visible': 3 }, outlineStyle: 'solid', outlineColor: '#9db5ff' },
  at: (x: number, y: number) => ({ translate: `${x}px ${y}px` }), glide: { transitionProperty: 'translate', transitionDuration: '320ms', transitionTimingFunction: 'cubic-bezier(.3,1.25,.45,1)' }, fill: { width: '100%', height: '100%', pointerEvents: 'none' },
  bar: { position: 'absolute', insetInline: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 4 }, top: { top: 0, backgroundImage: 'linear-gradient(#131112b3, transparent)' }, bottom: { bottom: 0, backgroundImage: 'linear-gradient(transparent, #131112cc)' }, tool: { width: { default: 38, [bp.phone]: 42 }, height: { default: 38, [bp.phone]: 42 }, color: '#ffffff', backgroundColor: { default: 'transparent', ':hover': '#ffffff33' } },
});
const PHONE = bp.phone.replace('@media ', '');
export function Mini() {
  const show = mini.use(), muted = useMuted(), navigate = useNavigate(), { pathname } = useLocation(), [playing, setPlaying] = useState(true), [size, setSize] = useState([innerWidth, innerHeight] as const), [cx, cy] = corner.use(), [drag, setDrag] = useState<{ x: number; y: number }>(), from = useRef<{ x: number; y: number; px: number; py: number }>(null), box = useRef<HTMLDivElement>(null);
  useTrack(show?.sound || show?.m ? undefined : show?.music, playing);
  useEffect(() => { const on = () => setSize([innerWidth, innerHeight]); addEventListener('resize', on); return () => removeEventListener('resize', on); }, []);
  useEffect(() => setPlaying(true), [show?.id]);
  // Dentro dos Vídeos já há um ecrã inteiro deles.
  if (!show || pathname.startsWith('/videos')) return null;
  const compact = size[0] <= 1000, [W, H] = matchMedia(PHONE).matches ? [138, 218] : [184, 290], low = compact ? 86 : GAP, x = cx ? size[0] - W - GAP : GAP + (compact ? 0 : document.querySelector('aside')?.offsetWidth ?? 0), y = cy ? size[1] - H - low : 76, at = drag ?? { x, y };
  const down = (e: PointerEvent) => { if (e.button || (e.target as HTMLElement).closest('button')) return; box.current!.setPointerCapture(e.pointerId); from.current = { x, y, px: e.clientX, py: e.clientY }; };
  const move = (e: PointerEvent) => { const f = from.current; if (f) setDrag({ x: Math.max(4, Math.min(size[0] - W - 4, f.x + e.clientX - f.px)), y: Math.max(4, Math.min(size[1] - H - 4, f.y + e.clientY - f.py)) }); };
  const up = () => { if (!from.current) return; from.current = null; if (drag) corner.set([drag.x + W / 2 > size[0] / 2 ? 1 : 0, drag.y + H / 2 > size[1] / 2 ? 1 : 0]); setDrag(undefined); };
  const keys = (e: KeyboardEvent) => { if (e.target !== e.currentTarget) return; const to: Partial<Record<string, Corner>> = { ArrowLeft: [0, cy], ArrowRight: [1, cy], ArrowUp: [cx, 0], ArrowDown: [cx, 1] }, k = to[e.key]; if (k) { e.preventDefault(); corner.set(k); } if (e.key === 'Escape') mini.set(null); };
  const video = () => box.current?.querySelector('video'), out = async () => { try { await video()?.requestPictureInPicture(); } catch { /* o navegador não deixou */ } }, back = () => { const to = show.to; mini.set(null); void navigate(to, { viewTransition: true }); };
  return (
    <div ref={box} role="group" tabIndex={0} aria-label={t('Vídeo de {name}, em janela pequena. As setas mudam-na de canto.', { name: show.name })} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys} {...stylex.props(s.box, s.at(at.x, at.y), !drag && !still() && s.glide)}>
      <div {...stylex.props(s.fill)}>{show.words ? <Words words={show.words} music={show.music} playing={playing} small bare /> : show.m && <Video key={`${show.id}${playing}`} m={show.m} auto={playing} loop ratio={false} start={show.at} style={s.fill} />}{show.sound && <Follow m={show.sound} on={playing} />}</div>
      <div {...stylex.props(s.bar, s.top)}><IconButton label={t('Voltar ao vídeo')} icon={Maximize2} size={17} style={s.tool} onClick={back} /><IconButton label={t('Fechar a janela pequena')} icon={X} size={19} style={s.tool} onClick={() => mini.set(null)} /></div>
      <div {...stylex.props(s.bar, s.bottom)}><IconButton label={playing ? t('Pausa') : t('Reproduzir')} icon={playing ? Pause : Play} size={19} style={s.tool} onClick={() => setPlaying(!playing)} />{show.m && document.pictureInPictureEnabled && <IconButton label={t('Pôr por cima das outras janelas')} icon={PictureInPicture2} size={18} style={s.tool} onClick={() => void out()} />}<IconButton label={muted ? t('Ligar o som') : t('Desligar o som')} icon={muted ? VolumeX : Volume2} size={18} style={s.tool} onClick={() => setMuted(!muted)} /></div>
    </div>
  );
}
