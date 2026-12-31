// Várias fotografias e vídeos numa fila que se passa com o dedo. Cada uma fica com a sua forma, em vez de cortada para caber numa grelha.
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Post } from '../../../core/types';
import { t } from '../../lib/i18n';
import { saving, usePrefs } from '../../lib/prefs';
import { calm } from '../../lib/util';
import { Icon } from '../../ui/controls';
import { openPhotos, Photo, Still, type Shown } from '../../ui/media';
import './fita.css';

/** Formas fora disto (um panorama, uma captura de ecrã inteiro) cortam-se um pouco na fila e veem-se inteiras ao abrir. */
const shape = (m: Shown) => (m.w && m.h ? Math.min(1.91, Math.max(0.6, m.w / m.h)) : 1);
export default function Fita({ media, of }: { media: Shown[]; of?: Post }) {
  const row = useRef<HTMLUListElement>(null), [at, setAt] = useState(0), [rolls, setRolls] = useState(false), thrifty = saving(usePrefs()), [asked, ask] = useState<string[]>([]), n = media.length;
  const waits = (m: Shown) => thrifty && m.kind === 'foto' && !/^(blob|data):/.test(m.id) && !asked.includes(m.id);
  const seats = () => [...row.current!.children] as HTMLElement[], pad = () => parseFloat(getComputedStyle(row.current!).scrollPaddingLeft) || 0;
  const look = () => { const el = row.current; if (!el) return; setRolls(el.scrollWidth > el.clientWidth + 4); const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4, x = el.scrollLeft + pad(); setAt(end && el.scrollLeft > 4 ? n - 1 : seats().reduce((best, k, i, all) => (Math.abs(k.offsetLeft - x) < Math.abs(all[best]!.offsetLeft - x) ? i : best), 0)); };
  useEffect(() => { const el = row.current!, eye = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(look); eye?.observe(el); return () => eye?.disconnect(); }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (i: number, focus = false) => { const el = seats()[Math.max(0, Math.min(n - 1, i))]!; row.current!.scrollTo({ left: el.offsetLeft - pad(), behavior: calm() ? 'auto' : 'smooth' }); if (focus) el.querySelector('button')?.focus({ preventScroll: true }); };
  const key = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); go(seats().findIndex((k) => k.contains(e.target as Node)) + d, true); };
  return (
    <div className="ft" data-fica>
      <ul ref={row} className="ft-fila" aria-label={t('{n} fotografias e vídeos', { n })} onScroll={look} onKeyDown={key}>
        {media.map((m, i) => {
          const wait = waits(m), what = t(wait ? 'Carregar {n} de {total}' : 'Abrir {n} de {total}', { n: i + 1, total: n }), say = m.alt || t(m.kind === 'video' ? 'Vídeo' : 'Fotografia sem descrição');
          return <li key={m.id} style={{ aspectRatio: shape(m) }}><button type="button" aria-label={`${what}: ${say}`} onClick={() => (wait ? ask((l) => [...l, m.id]) : openPhotos(media, i, of))}>{m.kind === 'video' ? <Still m={m} /> : <Photo id={m.id} tom={m.tom} alt={m.alt} filter={m.filter} tap="parent" lazy={!asked.includes(m.id)} />}</button><span className="ft-conta" aria-hidden>{i + 1}/{n}</span></li>;
        })}
      </ul>
      {rolls && <><button type="button" className="ft-seta" aria-label={t('Fotografia anterior')} disabled={!at} tabIndex={-1} onClick={() => go(at - 1)}><Icon as={ChevronLeft} size={20} /></button><button type="button" className="ft-seta" data-d aria-label={t('Fotografia seguinte')} disabled={at >= n - 1} tabIndex={-1} onClick={() => go(at + 1)}><Icon as={ChevronRight} size={20} /></button></>}
    </div>
  );
}
