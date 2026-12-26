// Rever fotografias como um filme: escolhem-se, passam devagar e param quando se quiser. Sem movimento, passam só à mão.
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import type { MediaUse } from '../../core/types';
import { t } from '../lib/i18n';
import { feel } from '../lib/touch';
import { plural } from '../lib/util';
import { Button, Icon, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Line, Stack, Text } from '../ui/kit';
import { Photo } from '../ui/media';
import { show } from '../ui/modal';
import { still } from '../ui/motion';
import './filmstrip.css';
import '../ui/canto.css';

export interface Shot { media: MediaUse; by: string; at: number }
const LONG = 4600, day = (at: number) => new Intl.DateTimeFormat(document.documentElement.lang || 'pt-PT', { day: 'numeric', month: 'long', year: 'numeric' }).format(at);
/** Primeiro escolhe-se o que entra: já vem tudo marcado, da mais antiga para a mais recente. */
export const openFilm = (name: string, shots: Shot[]) => { show((close) => <Choose name={name} shots={[...shots].sort((a, b) => a.at - b.at).slice(0, 60)} onClose={close} />); };
function Choose({ name, shots, onClose }: { name: string; shots: Shot[]; onClose: () => void }) {
  const [on, setOn] = useState(() => new Set(shots.map((x) => x.media.id))), list = shots.filter((x) => on.has(x.media.id)), flip = (id: string) => { const next = new Set(on); if (!next.delete(id)) next.add(id); setOn(next); };
  return <Dialog title={t('Escolher fotografias')} onClose={onClose} foot={<Button variant="primary" icon={Play} disabled={!list.length} onClick={() => { onClose(); show((close) => <Film name={name} list={list} onClose={close} />); }}>{t('Ver {n}', { n: plural(list.length, 'fotografia', 'fotografias') })}</Button>}><Stack gap={16}>
    <Line between><Text as="span" kind="muted">{t('Passam da mais antiga para a mais recente.')}</Text><Button small variant="text" onClick={() => setOn(new Set(list.length === shots.length ? [] : shots.map((x) => x.media.id)))}>{list.length === shots.length ? t('Nenhuma') : t('Todas')}</Button></Line>
    <ul className="f-escolha">{shots.map((x) => <li key={x.media.id}><button type="button" aria-pressed={on.has(x.media.id)} aria-label={x.media.alt || t('Fotografia de {name}', { name: x.by })} onClick={() => flip(x.media.id)}><Photo id={x.media.id} filter={x.media.filter} /></button></li>)}</ul>
  </Stack></Dialog>;
}
function Film({ name, list, onClose }: { name: string; list: Shot[]; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), strip = useRef<HTMLDivElement>(null), [i, setI] = useState(0), [was, setWas] = useState<number>(), [on, setOn] = useState(!still() && list.length > 1), x0 = useRef<number>(undefined), shot = list[i]!, end = i === list.length - 1;
  const go = (k: number) => { if (k === i || !list[k]) return; setWas(i); setI(k); }, hand = (k: number) => { feel('passo'); go(k); };
  useLayoutEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => { if (!on) return; const k = setTimeout(() => (end ? setOn(false) : go(i + 1)), LONG); return () => clearTimeout(k); }, [on, i, end]);
  useEffect(() => { const box = strip.current, el = box?.children[i] as HTMLElement | undefined; if (box && el) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.offsetWidth / 2, behavior: still() ? 'auto' : 'smooth' }); }, [i]);
  const frame = (k: number, old?: boolean) => { const x = list[k]!; return <div key={x.media.id} className="f-quadro" data-sai={old || undefined} aria-hidden={old || undefined} style={{ '--x': `${[-2, 2, 0, 1][k % 4]}%`, '--y': `${[1, -1, 2, -2][k % 4]}%`, '--de': k % 2 ? 1.12 : 1.02, '--a': k % 2 ? 1.02 : 1.12 } as CSSProperties}><Photo id={x.media.id} alt={old ? '' : x.media.alt || t('Fotografia de {name}', { name: x.by })} filter={x.media.filter} whole lazy={false} /></div>; };
  return createPortal(<dialog ref={ref} className="f-ecra" aria-label={t('Filme de {name}', { name })} data-parado={!on || undefined} onClose={onClose} onKeyDown={(e) => { if (e.key === 'ArrowRight') hand(i + 1); if (e.key === 'ArrowLeft') hand(i - 1); if (e.key === ' ' && e.target === e.currentTarget) { e.preventDefault(); setOn(!on); } }}>
    <div className="f-palco" onPointerDown={(e) => { x0.current = e.clientX; }} onPointerUp={(e) => { const dx = e.clientX - (x0.current ?? e.clientX); x0.current = undefined; if (Math.abs(dx) > 50) hand(i + (dx < 0 ? 1 : -1)); else setOn(!on); }} onPointerCancel={() => { x0.current = undefined; }}>{was !== undefined && was !== i && frame(was, true)}{frame(i)}</div>
    <header className="f-topo"><span><b>{name}</b><small role="status">{shot.by}, {day(shot.at)}</small></span><IconButton label={t('Fechar')} icon={X} onClick={() => ref.current?.close()} /></header>
    <footer className="f-pe"><div className="f-botoes"><IconButton label={t('Anterior')} icon={ChevronLeft} disabled={!i} onClick={() => hand(i - 1)} /><button type="button" className="f-toca" aria-label={on ? t('Pausa') : t('Continuar')} onClick={() => { if (!on && end) go(0); setOn(!on); }}><Icon as={on ? Pause : Play} size={24} filled /></button><IconButton label={t('Seguinte')} icon={ChevronRight} disabled={end} onClick={() => hand(i + 1)} /></div>
      <div ref={strip} className="f-fita">{list.map((x, k) => <button key={x.media.id} type="button" aria-label={t('{n} de {total}', { n: k + 1, total: list.length })} aria-current={k === i || undefined} onClick={() => hand(k)}><Photo id={x.media.id} filter={x.media.filter} />{k === i && on && <i key={i} style={{ animationDuration: `${LONG}ms` }} />}</button>)}</div></footer>
  </dialog>, document.body);
}
