// O que se vê sem bolha: um recado em vídeo, redondo, e um autocolante recortado de uma fotografia.
import './recado.css';
import { Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { MediaUse } from '../../../core/types';
import { t } from '../../lib/i18n';
import { saving, usePrefs } from '../../lib/prefs';
import { span } from '../../lib/util';
import { Icon } from '../../ui/controls';
import { useMediaUrl, useVideoUrl } from '../../ui/media-url';

/** Toca com som ao primeiro toque, pára ao segundo e quando sai do ecrã. */
export function Recado({ m, de }: { m: MediaUse; de: string }) {
  const ref = useRef<HTMLVideoElement>(null), src = useVideoUrl(m.id), thrifty = saving(usePrefs()), [on, setOn] = useState(false), [at, setAt] = useState(0), len = m.dur || 1;
  useEffect(() => { const v = ref.current; if (!v || typeof IntersectionObserver === 'undefined') return; const eye = new IntersectionObserver(([e]) => { if (!e!.isIntersecting) v.pause(); }); eye.observe(v); return () => eye.disconnect(); }, [src]);
  const flip = () => { const v = ref.current; if (!v) return; if (!v.paused) v.pause(); else void v.play().catch(() => {}); };
  return <button type="button" className="b-recado" aria-label={on ? t('Parar o recado') : t('Ver o recado em vídeo de {name}, {time}', { name: de, time: span(len) })} onClick={flip}>
    {src && <video ref={ref} src={`${src}#t=0.1`} playsInline preload={thrifty ? 'none' : 'metadata'} tabIndex={-1} aria-hidden onPlay={() => setOn(true)} onPause={() => setOn(false)} onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} onEnded={(e) => { e.currentTarget.currentTime = 0; setAt(0); }} />}
    <svg className="b-volta" viewBox="0 0 100 100" aria-hidden><circle cx="50" cy="50" r="49" />{at > 0.2 && <circle cx="50" cy="50" r="49" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - Math.min(1, at / len)} />}</svg>
    {!on && <i aria-hidden><Icon as={Play} size={24} filled /></i>}<small aria-hidden>{span(Math.max(0, len - (at > 0.2 ? at : 0)))}</small>
  </button>;
}
export function Colado({ m, de }: { m: MediaUse; de: string }) { const src = useMediaUrl(m.id); return src ? <img className="b-colado" src={src} alt={m.alt || t('Autocolante de {name}', { name: de })} draggable={false} loading="lazy" /> : <span className="b-colado" />; }
