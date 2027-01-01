// O que se vê quando um menu abre: as ações, a fila de ícones e o segundo nível. Fora do arranque.
import * as stylex from '@stylexjs/stylex';
import { ArrowLeft, Check, ChevronDown } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { fold } from '../../core/text';
import { t } from '../lib/i18n';
import { c } from '../theme/tokens.stylex';
import { Go, Icon } from './controls';
import { Drop } from './Drop';
import type { Item, Items, Quick, Seat } from './Menu';
import { Submenu } from './Submenu';

const s = stylex.create({
  quick: { display: 'flex', gap: 2, padding: 4 },
  quickOne: { display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: '50%', color: { default: c.second, ':hover': c.like }, backgroundColor: { default: 'transparent', ':hover': c.hover }, transitionProperty: 'scale', transitionDuration: '180ms', scale: { default: null, ':hover': 1.14 }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  quickOn: { color: c.like, backgroundColor: c.hover },
  item: { display: 'flex', alignItems: 'center', gap: 8, width: '100%', minHeight: 44, paddingInline: 12, borderRadius: 8, fontSize: 16, fontWeight: 500, textAlign: 'left', color: c.ink, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  aside: { transform: 'rotate(-90deg)', color: c.muted }, back: { color: c.muted, fontWeight: 600 },
  itemRed: { color: c.danger },
  itemNote: { display: 'block', fontSize: 13, fontWeight: 400, color: c.muted, lineHeight: 1.35, paddingBottom: 3 },
  grow: { flexGrow: 1 },
});

/** `pick`: em vez de ações, uma lista de onde se escolhe uma coisa. */
export function MenuBox({ at, label, items, quick, pick, onClose }: { at: Seat; label: string; items: Items | (() => Items); quick: Quick; pick?: boolean | undefined; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), typed = useRef({ text: '', at: 0 }), [deep, setDeep] = useState<Item>(), [fly, setFly] = useState<{ row: HTMLElement; of: Item }>(), leave = useCallback((focus?: boolean) => setFly((f) => { if (focus) f?.row.focus(); return undefined; }), []);
  const some = (l: Items) => l.filter((i): i is Item => !!i), all = some(typeof items === 'function' ? items() : items), list = deep ? some(deep.more ?? []) : all, big = list.filter((i) => i.tile), tiles = big.length > 2 ? big : [], rest = list.filter((i) => !tiles.includes(i));
  // Com rato abre ao lado; ao toque, o menu passa a mostrar o segundo nível no mesmo sítio.
  const dive = (i: Item, row: HTMLElement) => { if (matchMedia('(hover: hover) and (pointer: fine)').matches) setFly({ row, of: i }); else setDeep(i); };
  const move = (e: React.KeyboardEvent) => {
    const all = [...box.current!.querySelectorAll<HTMLElement>('button, a')], i = all.indexOf(document.activeElement as HTMLElement), d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], end = { Home: 0, End: all.length - 1 }[e.key];
    if (d || end !== undefined) { e.preventDefault(); all[end ?? (i + d! + all.length) % all.length]?.focus(); return; }
    // Numa lista, escrever as primeiras letras leva à linha que começa assim.
    if (!pick || e.key.length > 1 || e.key === ' ' && !typed.current.text || e.ctrlKey || e.metaKey) return;
    e.preventDefault(); const now = typed.current; now.text = e.timeStamp - now.at > 700 ? e.key : now.text + e.key; now.at = e.timeStamp; all.find((k) => fold(k.textContent ?? '').startsWith(fold(now.text)))?.focus();
  };
  return (
    <Drop at={at} label={label} role={pick ? 'listbox' : 'menu'} box={box} onClose={onClose} onKeyDown={move}>{(close, low) => <>
          {pick && low && <b className="n-nome">{label}</b>}
          {quick && <div role="group" aria-label={t('Reagir')} {...stylex.props(s.quick)}>{quick.map((q) => <button key={q.label} type="button" role="menuitemradio" aria-checked={q.on} aria-label={q.label} data-dica={q.label} onClick={() => { close(); q.run(); }} {...stylex.props(s.quickOne, q.on && s.quickOn)}><Icon as={q.icon} size={24} /></button>)}</div>}
          {deep && <button type="button" role="menuitem" onClick={() => setDeep(undefined)} {...stylex.props(s.item, s.back)}><Icon as={ArrowLeft} size={19} />{deep.label}</button>}
          {tiles.length > 0 && <div role="group" aria-label={t('Mais usadas')} className="n-grelha">{tiles.map((i) => <button key={i.label} type="button" role="menuitem" data-dica={i.note} data-on={i.on || undefined} onClick={() => { close(); i.run?.(); }}><i>{i.icon && <Icon as={i.icon} size={24} />}</i>{i.label}</button>)}</div>}
          {[rest.filter((i) => !i.danger), rest.filter((i) => i.danger)].map((l, k) => l.length > 0 && <div key={k} role="none" className="n-bloco">{l.map((i, n) => <Row key={pick ? n : i.label} i={i} pick={pick} close={close} dive={dive} open={fly?.of.label === i.label} />)}</div>)}
          {fly && <Submenu row={fly.row} label={fly.of.label} onLeave={leave}>{some(fly.of.more ?? []).map((i) => <Row key={i.label} i={i} close={close} dive={dive} />)}</Submenu>}
        </>}</Drop>
  );
}

function Row({ i, pick, close, dive, open }: { i: Item; pick?: boolean | undefined; close: () => void; dive: (i: Item, row: HTMLElement) => void; open?: boolean }) {
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined), inner = <>{i.icon && <Icon as={i.icon} size={19} />}<span {...stylex.props(s.grow)}>{i.label}{i.note && <span {...stylex.props(s.itemNote)}>{i.note}</span>}</span>{pick ? <i aria-hidden className="n-ponto">{i.on && <Icon as={Check} size={14} />}</i> : i.on && <Icon as={Check} size={18} />}{i.more && <Icon as={ChevronDown} size={18} style={s.aside} />}</>;
  if (i.to) return <Go to={i.to} role="menuitem" onClick={close} style={s.item}>{inner}</Go>;
  return <button type="button" role={pick ? 'option' : 'menuitem'} {...(pick && { 'aria-selected': !!i.on })} {...(i.more && { 'aria-haspopup': 'menu', 'aria-expanded': !!open, onPointerEnter: (e: React.PointerEvent<HTMLElement>) => { const row = e.currentTarget; if (e.pointerType === 'mouse' && matchMedia('(hover: hover) and (pointer: fine)').matches) wait.current = setTimeout(() => dive(i, row), 90); }, onPointerLeave: () => clearTimeout(wait.current), onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => { if (e.key === 'ArrowRight') { e.stopPropagation(); e.preventDefault(); dive(i, e.currentTarget); } } })} onClick={(e) => { if (i.more) return dive(i, e.currentTarget); close(); i.run?.(); }} {...stylex.props(s.item, i.danger && s.itemRed)}>{inner}</button>;
}
