// Escolher e ordenar os cartões da coluna da direita: arrasta-se pela pega, ou usa-se o menu ou as setas.
import * as stylex from '@stylexjs/stylex';
import { EllipsisVertical, GripVertical } from 'lucide-react';
import { useRef, type PointerEvent } from 'react';
import { t } from '../lib/i18n';
import { CARDS, setPrefs, usePrefs, type CardName } from '../lib/prefs';
import { c } from '../theme/tokens.stylex';
import { Button, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Menu, Stack, Switch, Text } from '../ui/kit';
import { still } from '../ui/motion';
import { NAMES } from './people';

const s = stylex.create({
  row: { position: 'relative', display: 'flex', alignItems: 'center', gap: 4, borderRadius: 10, backgroundColor: c.paper }, grow: { flexGrow: 1 },
  grip: { display: 'grid', placeItems: 'center', width: 36, height: 44, borderRadius: 8, color: c.muted, cursor: 'grab', touchAction: 'none', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link }, none: { width: 36 },
});
export function Customise({ onClose }: { onClose: () => void }) {
  const { cards } = usePrefs(), box = useRef<HTMLDivElement>(null), drag = useRef<{ k: CardName; y: number; to: number; h: number; from: number }>(null), order = [...cards, ...CARDS.filter((k) => !cards.includes(k))];
  const move = (k: CardName, to: number) => { const l = cards.filter((x) => x !== k); l.splice(Math.max(0, Math.min(l.length, to)), 0, k); setPrefs({ cards: l }); };
  const rows = () => [...box.current!.children] as HTMLElement[];
  const down = (k: CardName) => (e: PointerEvent<HTMLButtonElement>) => { if (e.button) return; const i = cards.indexOf(k), r = rows(); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { k, y: e.clientY, to: i, from: i, h: (r[1]?.offsetTop ?? 56) - (r[0]?.offsetTop ?? 0) }; };
  const slide = (e: PointerEvent) => {
    const d = drag.current; if (!d) return; const dy = Math.max(-d.from * d.h, Math.min((cards.length - 1 - d.from) * d.h, e.clientY - d.y)); const to = d.from + Math.round(dy / d.h); if (to !== d.to) { d.to = to; navigator.vibrate?.(8); }
    rows().forEach((el, i) => { if (i === d.from) Object.assign(el.style, { translate: `0 ${dy}px`, zIndex: '2', boxShadow: c.float, transition: 'none' }); else Object.assign(el.style, { translate: `0 ${i > d.from && i <= to ? -d.h : i < d.from && i >= to ? d.h : 0}px`, transition: still() ? 'none' : 'translate 200ms cubic-bezier(.2,.8,.2,1)' }); });
  };
  // Encaixa: vai do sítio onde o largaram até ao lugar mais próximo.
  const drop = () => { const d = drag.current; if (!d) return; drag.current = null; const el = rows()[d.from]!, off = parseFloat(el.style.translate.split(' ')[1] ?? '0') - (d.to - d.from) * d.h; rows().forEach((x) => { x.style.translate = x.style.transition = x.style.zIndex = x.style.boxShadow = ''; }); if (d.to !== d.from) move(d.k, d.to); if (off && !still()) el.animate([{ translate: `0 ${off}px` }, { translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.3,1.35,.45,1)' }); };
  return <Dialog title={t('Personalizar a coluna')} onClose={onClose} foot={<Button variant="primary" onClick={onClose}>{t('Feito')}</Button>}><Stack gap={8}><Text kind="muted">{t('Escolhe o que aparece e por que ordem. Vale só neste aparelho.')}</Text><div ref={box}>{order.map((k) => { const i = cards.indexOf(k), name = t(NAMES[k]); return <div key={k} {...stylex.props(s.row)}>{i >= 0 ? <button type="button" aria-label={t('Arrastar {name}', { name })} onPointerDown={down(k)} onPointerMove={slide} onPointerUp={drop} onPointerCancel={drop} onKeyDown={(e) => { const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0; if (d) { e.preventDefault(); move(k, i + d); } }} {...stylex.props(s.grip)}><Icon as={GripVertical} size={18} /></button> : <span {...stylex.props(s.none)} />}<div {...stylex.props(s.grow)}><Switch label={name} checked={i >= 0} onChange={(on) => setPrefs({ cards: on ? [...cards, k] : cards.filter((x) => x !== k) })} /></div>{i >= 0 && <Menu label={t('Mover {name}', { name })} icon={EllipsisVertical} items={[i > 0 && { label: t('Subir'), run: () => move(k, i - 1) }, i < cards.length - 1 && { label: t('Descer'), run: () => move(k, i + 1) }]} />}</div>; })}</div></Stack></Dialog>;
}
