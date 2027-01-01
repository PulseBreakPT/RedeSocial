// Ver em grande. A fotografia sai do sítio onde estava, aproxima-se com dois dedos e volta quando se arrasta.
import { ChevronLeft, ChevronRight, Download, ExternalLink, Info, Pencil, RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router';
import type { Post } from '../../core/types';
import { useGetIf, useMe } from '../api/queries';
import { PhotoBar, PhotoBy } from '../features/PhotoBar';
import { t } from '../lib/i18n';
import { fullDate } from '../lib/util';
import { feel } from '../lib/touch';
import { IconButton } from './controls';
import { Photo, Video, type Shown } from './media';
import { Menu } from './kit';
import { saveMedia } from './save-media';
import { toast } from './toast';
import { still } from './motion';
import { between, OUT, pace, rich, rubber, spring, TIME } from './motor/spring';
import { photoGeometry } from './lightbox-geometry';
import './lightbox.css';

const CLOSE = 2.5, MAX = 5;
const thumb = (id: string) => [...document.querySelectorAll<HTMLElement>(`[data-foto="${CSS.escape(id)}"]`)].find((x) => { if (x.closest('.l-ecra, .t-luz')) return false; const r = x.getBoundingClientRect(); return r.width > 0 && r.bottom > 60 && r.top < innerHeight - 20; });
/** Da miniatura para o lugar final, ou ao contrário. `now` é como a imagem está, se o dedo já a tinha levado. */
function fly(img: HTMLElement, from: HTMLElement, open: boolean, now: string, then: () => void) {
  const had = img.style.transform; img.style.transform = 'none'; const to = img.getBoundingClientRect(), r = from.getBoundingClientRect(); img.style.transform = had; if (!to.width) return then();
  const k = Math.max(r.width / to.width, r.height / to.height), x = Math.max(0, (to.width - r.width / k) / 2), y = Math.max(0, (to.height - r.height / k) / 2), round = parseFloat(getComputedStyle(from.closest('button') ?? from).borderTopLeftRadius) || 0;
  const small = { transform: `translate(${r.left + r.width / 2 - to.left - to.width / 2}px, ${r.top + r.height / 2 - to.top - to.height / 2}px) scale(${k})`, clipPath: `inset(${y}px ${x}px round ${round / k}px)` }, full = { transform: now, clipPath: 'inset(0px 0px round 0px)' };
  from.style.visibility = 'hidden'; const a = img.animate(open ? [small, full] : [full, small], { duration: open ? TIME.longo : TIME.medio, easing: OUT, fill: 'forwards' }); a.onfinish = a.oncancel = () => { from.style.visibility = ''; if (open) a.cancel(); then(); }; if (open) a.oncancel = null;
}

export function Lightbox({ media, start = 0, of: from, onClose }: { media: Shown[]; start?: number; /** A publicação de onde vem. */ of?: Post | undefined; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), stage = useRef<HTMLDivElement>(null), item = useRef<HTMLDivElement>(null), glow = useRef<HTMLCanvasElement>(null), [i, setI] = useState(start), [names, setNames] = useState(true), [near, setNear] = useState(false), m = media[i]!, film = m.kind === 'video', came = useRef(0), first = useRef(true), me: { id: string } | undefined = useMe(), out = useRef(false), [info, setInfo] = useState(false), turn = useRef(0);
  // A publicação está viva: um gosto dado aqui, ou por outra pessoa, vê-se logo.
  const of = useGetIf(from, 'getPost', { id: from?.id ?? '' }).data ?? from, talk = of?.status === 'publicado' ? of : undefined, { pathname } = useLocation(), here = useRef(pathname);
  useEffect(() => { if (pathname !== here.current) ref.current?.close(); }, [pathname]);
  const at = useRef({ x: 0, y: 0, z: 1 }), draw = () => { const { x, y, z } = at.current, el = item.current; if (!el) return; el.style.transform = `translate(${x}px, ${y}px) scale(${z * (z <= 1 ? 1 - Math.min(0.2, Math.abs(y) / 1600) : 1)})${turn.current ? ` rotate(${turn.current}deg) scale(${fit()})` : ''}`; ref.current?.style.setProperty('--fundo', String(z <= 1 ? 1 - Math.min(0.75, Math.abs(y) / 420) : 1)); };
  /** De lado, a fotografia encolhe até caber outra vez. */
  const geometry = (z:number) => { const img = item.current?.querySelector('img'), r = stage.current?.getBoundingClientRect(); return photoGeometry(img?.offsetWidth??0,img?.offsetHeight??0,r?.width??0,r?.height??0,turn.current,z); }, fit = () => geometry(1).fit, spin = () => { turn.current = (turn.current + 90) % 360; by.x.set(0); by.y.set(0); by.z.set(1); setNear(false); draw(); };
  const by = useMemo(() => ({ x: spring(0, (n) => { at.current.x = n; draw(); }), y: spring(0, (n) => { at.current.y = n; draw(); }), z: spring(1, (n) => { at.current.z = n; draw(); }) }), []);
  const go = (d: number) => { const k = i + d; if (k < 0 || k >= media.length) { by.x.to(0); return false; } came.current = d; turn.current = 0; by.y.set(0); by.z.set(1); by.x.set(0); setNear(false); setI(k); return true; };
  const leave = () => { if (out.current) return; out.current = true; const img = item.current?.querySelector<HTMLElement>('img'), from = img && !still() && !turn.current ? thumb(m.id) : undefined, end = () => ref.current?.close(), el = ref.current!; el.dataset.sai = ''; if (!img || !from) { if (still()) return end(); const a = item.current!.animate([{ opacity: 1 }, { opacity: 0, scale: 0.94 }], { duration: TIME.curto, easing: OUT, fill: 'forwards' }); a.onfinish = a.oncancel = end; return; }
    const { x, y, z } = at.current, now = `translate(${x}px, ${y}px) scale(${z})`; item.current!.style.transform = 'none'; fly(img, from, false, now, end); };
  useLayoutEffect(() => { ref.current?.showModal(); }, []);
  // A fotografia pode ainda não ter medidas: espera-se por elas antes de a pôr a voar.
  useLayoutEffect(() => {
    const box = item.current; if (!box) return; let live = true; const enter = () => {
      if (!live) return; paint(); const img = box.querySelector<HTMLElement>('img'); if (still()) return; if (first.current) { first.current = false; const from = img && thumb(m.id); if (img && from) return fly(img, from, true, 'none', () => {}); }
      box.animate([{ opacity: 0, translate: `${came.current * 110}px 0` }, { opacity: 1, translate: '0 0' }], { duration: TIME.medio, easing: OUT });
    }, img = box.querySelector('img');
    if (img && !img.complete) { img.addEventListener('load', enter, { once: true }); } else enter(); return () => { live = false; };
  }, [i]);
  /** A luz à volta é a própria imagem, em 24 pontos e desfocada: não se escolhe cor nenhuma. */
  const paint = () => { const g = glow.current, src = item.current?.querySelector<HTMLImageElement | HTMLVideoElement>('img, video'); if (!g || !src || !rich()) return; try { g.getContext('2d')!.drawImage(src, 0, 0, g.width, g.height); g.dataset.acesa = ''; } catch { /* a imagem ainda não chegou */ } };
  useEffect(() => { delete glow.current?.dataset.acesa; const k = film ? setInterval(paint, 500) : setTimeout(paint, 300); return () => clearInterval(k); }, [i, film]);

  // ---------- dedos ----------
  const g = useRef({ on: new Map<number, { x: number; y: number }>(), way: '' as '' | 'x' | 'y' | 'livre' | 'dois', x: 0, y: 0, z: 1, d: 1, mx: 0, my: 0, tap: 0, wait: undefined as ReturnType<typeof setTimeout> | undefined, vx: pace(), vy: pace() });
  const mid = () => { const [a, b] = [...g.current.on.values()] as [{ x: number; y: number }, { x: number; y: number }], r = stage.current!.getBoundingClientRect(); return { x: (a.x + b.x) / 2 - r.left - r.width / 2, y: (a.y + b.y) / 2 - r.top - r.height / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) }; };
  /** Até onde se pode arrastar sem deixar ver o vazio. */
  const room = geometry;
  const zoom = (z: number, px = 0, py = 0) => { z = film ? 1 : between(z, 1, MAX); const a = at.current, k = z / a.z, r = room(z); by.z.to(z); by.x.to(z === 1 ? 0 : between(px - (px - a.x) * k, -r.x, r.x)); by.y.to(z === 1 ? 0 : between(py - (py - a.y) * k, -r.y, r.y)); setNear(z > 1); };
  const pins = {
    onPointerDown: (e: PointerEvent) => { if (e.button || out.current || (e.target as Element).closest('button, a, input')) return; const s = g.current; s.on.set(e.pointerId, { x: e.clientX, y: e.clientY }); by.x.stop(); by.y.stop(); by.z.stop(); Object.assign(s, at.current); s.mx = e.clientX; s.my = e.clientY; s.vx = pace(); s.vy = pace(); s.way = ''; if (s.on.size === 2 && !film) { const c = mid(); s.way = 'dois'; s.d = c.d; s.mx = c.x; s.my = c.y; clearTimeout(s.wait); } },
    onPointerMove: (e: PointerEvent) => {
      const s = g.current; if (!s.on.has(e.pointerId)) return; s.on.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (s.way === 'dois') { if (s.on.size < 2) return; const c = mid(), z = between(s.z * (c.d / s.d), 0.6, MAX), k = z / s.z; by.z.set(z); by.x.set(c.x - (s.mx - s.x) * k); by.y.set(c.y - (s.my - s.y) * k); return; }
      const dx = e.clientX - s.mx, dy = e.clientY - s.my; if (!s.way) { if (Math.hypot(dx, dy) < 8) return; s.way = s.z > 1.02 ? 'livre' : Math.abs(dy) > Math.abs(dx) ? 'y' : 'x'; stage.current!.setPointerCapture(e.pointerId); }
      s.vx.add(e.clientX, e.timeStamp); s.vy.add(e.clientY, e.timeStamp); const r = room(s.z), hold = (n: number, max: number) => (Math.abs(n) > max ? Math.sign(n) * max + rubber(n - Math.sign(n) * max) : n);
      if (s.way === 'livre') { by.x.set(hold(s.x + dx, r.x)); by.y.set(hold(s.y + dy, r.y)); } else if (s.way === 'y') by.y.set(s.y + dy); else by.x.set(media[i + (dx < 0 ? 1 : -1)] ? s.x + dx : rubber(dx));
    },
    onPointerUp: (e: PointerEvent) => {
      const s = g.current; if (!s.on.delete(e.pointerId)) return; const vx = s.vx.speed(e.timeStamp), vy = s.vy.speed(e.timeStamp), a = at.current;
      if (s.way === 'dois') { if (s.on.size) { const [o] = s.on.values(); s.way = 'livre'; Object.assign(s, a); s.mx = o!.x; s.my = o!.y; } if (a.z <= 1) zoom(1); else { const r = room(a.z); by.x.to(between(a.x, -r.x, r.x)); by.y.to(between(a.y, -r.y, r.y)); setNear(true); } return; }
      if (s.way === 'livre') { const r = room(a.z); by.x.to(between(a.x + vx * 220, -r.x, r.x), vx); by.y.to(between(a.y + vy * 220, -r.y, r.y), vy); return; }
      if (s.way === 'y') { if (Math.abs(a.y + vy * 180) > 130 && e.type === 'pointerup') { feel('limite'); return leave(); } by.y.to(0, vy); return; }
      if (s.way === 'x') { const goal = a.x + vx * 180; if (e.type !== 'pointerup' || Math.abs(goal) < 70 || !go(goal < 0 ? 1 : -1)) by.x.to(0, vx); return; }
      if (e.type !== 'pointerup') return; const back = !(e.target as Element).closest('img, video'); if (film) { if (back) leave(); return; } const r = stage.current!.getBoundingClientRect(), px = e.clientX - r.left - r.width / 2, py = e.clientY - r.top - r.height / 2;
      if (e.timeStamp - s.tap < 300) { clearTimeout(s.wait); s.tap = 0; return zoom(a.z > 1.02 ? 1 : CLOSE, px, py); } s.tap = e.timeStamp; s.wait = setTimeout(() => (back ? leave() : setNames((n) => !n)), 300);
    },
  };
  useEffect(() => { const s = g.current; return () => { clearTimeout(s.wait); by.x.stop(); by.y.stop(); by.z.stop(); }; }, []);
  const wheel = (e: WheelEvent) => { const r = stage.current!.getBoundingClientRect(); zoom(at.current.z * Math.exp(-e.deltaY / (e.ctrlKey ? 90 : 320)), e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); };
  return createPortal(
    <dialog ref={ref} aria-label={t('Fotografia ampliada')} className="l-ecra" {...(m.guard && { onContextMenu: (e) => e.preventDefault(), style: { WebkitTouchCallout: 'none' } })} data-conversa={talk ? '' : undefined} onClose={onClose} onCancel={(e) => { e.preventDefault(); leave(); }} onKeyDown={(e) => { if ((e.target as Element).closest('input')) return; if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); if (e.key === '+') zoom(at.current.z * 1.5); if (e.key === '-') zoom(at.current.z / 1.5); if (e.key === '0') zoom(1); }}>
      <canvas ref={glow} aria-hidden className="l-luz" width={24} height={16} />
      <div ref={stage} className="l-palco" data-filme={film || undefined} {...pins} onPointerCancel={pins.onPointerUp} onWheel={wheel}><div ref={item} key={`${i}${m.id}`} className="l-peca">{film ? <Video m={m} auto whole /> : <Photo id={m.id} tom={m.tom} alt={m.alt||t('Fotografia sem descrição')} filter={m.filter} whole lazy={false} />}</div></div>
      <div className="l-barra">{talk && <PhotoBy post={talk} />}{media.length > 1 && <span role="status">{t('{n} de {total}', { n: i + 1, total: media.length })}</span>}{!film && <IconButton label={near ? t('Afastar') : t('Aproximar')} icon={near ? ZoomOut : ZoomIn} onClick={() => zoom(near ? 1 : CLOSE)} />}<Menu label={t('Mais opções')} items={() => [!film && { label: t('Rodar'), icon: RotateCw, run: spin }, !!m.act && { label: m.act.label, icon: Pencil, run: () => { const go = m.act!.run; ref.current?.close(); go(); } }, { label: info ? t('Esconder a informação') : t('Ver informação'), icon: Info, on: info, run: () => { setInfo(!info); setNames(true); } }, of && { label: t('Ir à publicação'), icon: ExternalLink, to: `/p/${of.id}`, run: () => ref.current?.close() }, of && of.author.id === me?.id && { label: t('Guardar no aparelho'), note: t('Só no que é teu'), icon: Download, run: () => void saveMedia(m.id).catch(() => toast(t('Não deu para guardar, desculpa.'))) }]} /><IconButton label={t('Fechar')} icon={X} onClick={leave} /></div>
      {i > 0 && <span className="l-lado"><IconButton label={t('Anterior')} icon={ChevronLeft} onClick={() => go(-1)} /></span>}{i < media.length - 1 && <span className="l-lado" data-direita><IconButton label={t('Seguinte')} icon={ChevronRight} onClick={() => go(1)} /></span>}
      {names && !near && (m.alt || !!m.people?.length || info) && <div className="l-texto">{info && <p>{[of && t('De {name}', { name: of.author.name }), of && fullDate(of.at), of?.place, m.w && m.h && `${m.w} × ${m.h}`, i + 1 + '/' + media.length].filter(Boolean).join(', ')}</p>}{m.alt && <p>{m.alt}</p>}{m.people?.map((p) => <Link key={p.person.id} to={`/perfil/${p.person.handle}`} onClick={() => ref.current?.close()}>@{p.person.handle} </Link>)}</div>}
      {talk && names && !near && <PhotoBar post={talk} />}
    </dialog>, document.body);
}
