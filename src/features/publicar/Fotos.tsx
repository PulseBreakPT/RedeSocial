// As fotografias e os vídeos enquanto se escreve: com a forma e a ordem com que vão sair. Arrastam-se pelo número, e as setas fazem o mesmo.
import { Check, Pencil, Plus, ScanText, X, type LucideIcon } from 'lucide-react';
import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import type { MediaUse } from '../../../core/types';
import { t } from '../../lib/i18n';
import { feel } from '../../lib/touch';
import { span } from '../../lib/util';
import { Button, Icon } from '../../ui/controls';
import { Progress } from '../../ui/kit';
import { Photo, Still } from '../../ui/media';
import { still } from '../../ui/motion';
import { OUT, TIME } from '../../ui/motor/spring';
import { INK } from '../ink';
import './compor.css';

export interface Piece { m?: MediaUse; key: string; part: number; name: string; /** Não chegou: fica aqui para se tentar outra vez. */ again?: () => void }
interface Drag { from: number; to: number; x: number; start: number; off: number; seats: { x: number; w: number }[] }
const GAP = 8, shape = (m?: MediaUse) => (m?.w && m.h ? Math.min(1.91, Math.max(0.6, m.w / m.h)) : 1);
const Round = ({ label, icon, high, onClick }: { label: string; icon: LucideIcon; high?: boolean; onClick: () => void }) => <button type="button" className="cp-redondo" data-alto={high || undefined} aria-label={label} data-dica={label} onClick={onClick}><Icon as={icon} size={17} /></button>;
export function Fotos({ items, canDrop, onMove, onDrop, onEdit, onDescribe, onAdd }: { items: Piece[]; canDrop: boolean; /** Leva a peça para o lugar `to`, contado entre as que aqui aparecem. */ onMove: (key: string, to: number) => void; onDrop: (key: string) => void; onEdit: (p: Piece) => void; onDescribe: (key: string) => void; onAdd?: (() => void) | undefined }) {
  const row = useRef<HTMLUListElement>(null), drag = useRef<Drag>(null), n = items.length, tiles = () => [...row.current!.children].slice(0, n) as HTMLElement[];
  const grab = (e: PointerEvent<HTMLElement>, i: number) => { if (e.button || n < 2) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.focus({ preventScroll: true }); drag.current = { from: i, to: i, x: e.clientX, off: 0, start: row.current!.scrollLeft, seats: tiles().map((k) => ({ x: k.offsetLeft, w: k.offsetWidth })) }; feel('agarra'); };
  const slide = (e: PointerEvent) => {
    const d = drag.current, el = row.current; if (!d || !el) return; const box = el.getBoundingClientRect();
    // Junto às pontas, a fila anda sozinha para se chegar ao que está fora da vista.
    if (e.clientX < box.left + 40) el.scrollLeft -= 12; else if (e.clientX > box.right - 40) el.scrollLeft += 12;
    const me = d.seats[d.from]!, dx = d.off = e.clientX - d.x + el.scrollLeft - d.start, mid = me.x + me.w / 2 + dx, half = (k: number) => d.seats[k]!.x + d.seats[k]!.w / 2; let to = d.from;
    while (to < n - 1 && mid > half(to + 1)) to++; while (to > 0 && mid < half(to - 1)) to--;
    if (to !== d.to) { d.to = to; feel('toque'); }
    tiles().forEach((k, i) => { if (i === d.from) Object.assign(k.style, { translate: `${dx}px 0`, zIndex: '2', transition: 'none', scale: '1.03' }); else Object.assign(k.style, { translate: `${i > d.from && i <= to ? -me.w - GAP : i < d.from && i >= to ? me.w + GAP : 0}px 0`, transition: still() ? 'none' : `translate ${TIME.curto}ms ${OUT}` }); });
  };
  const drop = () => {
    const d = drag.current; if (!d) return; drag.current = null; const el = tiles()[d.from]!, me = d.seats[d.from]!, goal = d.seats[d.to]!, x = d.to > d.from ? goal.x + goal.w - me.w : goal.x, off = me.x + d.off - x;
    for (const k of tiles()) k.style.translate = k.style.transition = k.style.zIndex = k.style.scale = ''; if (d.to !== d.from) onMove(items[d.from]!.key, d.to);
    if (off && !still()) el.animate([{ translate: `${off}px 0` }, { translate: '0 0' }], { duration: TIME.medio, easing: OUT });
  };
  const arrows = (e: KeyboardEvent, i: number) => { const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (!d) return; e.preventDefault(); if (i + d >= 0 && i + d < n) onMove(items[i]!.key, i + d); };
  return (
    <ul ref={row} className="cp-fotos" style={INK} aria-label={t('Fotografias e vídeos, pela ordem em que saem')}>
      {items.map((it, i) => <li key={it.key} data-video={it.m?.kind === 'video' || undefined} style={{ aspectRatio: shape(it.m) }}>
        {it.again ? <div className="cp-falhou" role="alert"><b>{t('Não chegou')}</b><Button small onClick={it.again}>{t('Tentar outra vez')}</Button></div> : !it.m ? <div className="cp-vai"><Progress value={it.part} label={t('A enviar {name}', { name: it.name })} /></div> : it.m.kind === 'video' ? <Still m={it.m} /> : <Photo id={it.m.id} alt={it.m.alt} filter={it.m.filter} lazy={false} />}
        {(n > 1 || !!it.m?.dur) && <span className="cp-alto">{n > 1 && <button type="button" className="cp-lugar" aria-label={t('{n} de {total}. Arrasta, ou usa as setas, para mudar de lugar', { n: i + 1, total: n })} onPointerDown={(e) => grab(e, i)} onPointerMove={slide} onPointerUp={drop} onPointerCancel={drop} onKeyDown={(e) => arrows(e, i)}>{i + 1}</button>}{!!it.m?.dur && <small>{span((it.m.to ?? it.m.dur) - (it.m.from ?? 0))}</small>}</span>}
        {canDrop && <Round label={it.m || it.again ? t('Tirar') : t('Cancelar o envio')} icon={X} high onClick={() => onDrop(it.key)} />}
        {it.m && <span className="cp-baixo"><button type="button" className="cp-diz" data-feito={!!it.m.alt?.trim() || undefined} onClick={() => onDescribe(it.key)}><Icon as={it.m.alt?.trim() ? Check : ScanText} size={16} />{it.m.alt?.trim() ? t('Descrita') : t('Descrever')}</button><Round label={t('Editar')} icon={Pencil} onClick={() => onEdit(it)} /></span>}
      </li>)}
      {onAdd && <li className="cp-mais"><button type="button" onClick={onAdd}><Icon as={Plus} size={24} />{t('Juntar')}</button></li>}
    </ul>
  );
}
