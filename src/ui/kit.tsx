// Peças pequenas com que as páginas se montam: arrumação, texto, interruptores, menus e listas.
import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { Check, ChevronDown, EllipsisVertical, Search, X, type LucideIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { t } from '../lib/i18n';
import { bp, c, ease, font } from '../theme/tokens.stylex';
import { Button, fieldStyle, Go, Icon, IconButton, inputStyle } from './controls';

const pop = stylex.keyframes({ from: { opacity: 0, transform: 'scale(.82)' } });
// Dois iguais, com nomes diferentes: mudar de nome faz a animação recomeçar a cada toque.
const squashOn = stylex.keyframes({ '0%': { scale: '1 1' }, '30%': { scale: '1.42 .74' }, '62%': { scale: '.86 1.12' }, '82%': { scale: '1.06 .96' }, '100%': { scale: '1 1' } });
const squashOff = stylex.keyframes({ '0%': { scale: '1 1' }, '31%': { scale: '1.42 .74' }, '62%': { scale: '.86 1.12' }, '82%': { scale: '1.06 .96' }, '100%': { scale: '1 1' } });
const PAD = { default: 24, [bp.phone]: 16 } as const;
const fillRing = stylex.keyframes({ from: { strokeDashoffset: 1 } });
const s = stylex.create({
  ring: { rotate: '-90deg' }, ringBack: { stroke: c.hover }, ringOn: { stroke: c.solid, strokeDasharray: 1, transitionProperty: 'stroke-dashoffset', transitionDuration: '700ms', transitionTimingFunction: ease.out, animationName: fillRing, animationDuration: '900ms', animationTimingFunction: ease.out }, ringAt: (o: number) => ({ strokeDashoffset: o }),
  stack: { display: 'grid', alignContent: 'start' }, line: { display: 'flex', alignItems: 'center' }, wrap: { flexWrap: 'wrap' }, between: { justifyContent: 'space-between' }, end: { justifyContent: 'flex-end' }, top: { alignItems: 'flex-start' },
  gap: (n: number) => ({ gap: n }), grow: { flexGrow: 1 },
  muted: { color: c.muted, fontSize: 14, lineHeight: 1.45, textWrap: 'pretty' }, small: { color: c.muted, fontSize: 13, lineHeight: 1.4 }, strong: { fontWeight: 700, fontSize: 15, lineHeight: 1.35 }, body: { fontSize: 15, lineHeight: 1.5, whiteSpace: 'pre-line' }, big: { fontFamily: font.big, fontWeight: 800, fontSize: 30, lineHeight: 1.1, letterSpacing: '-.035em' }, error: { color: c.danger, fontSize: 14, fontWeight: 600 }, block: { display: 'block' },
  sr: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' },
  pad: { padding: PAD }, rule: { borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule },
  row: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px 14px', paddingBlock: 13, paddingInline: PAD, borderTopWidth: { default: 1, ':first-child': 0 }, borderTopStyle: 'solid', borderTopColor: c.rule }, rowText: { flexGrow: 1, flexBasis: 170, lineHeight: 1.4 }, flat: { paddingInline: 0 },
  hit: { width: '100%', textAlign: 'left', backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  switchRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, minHeight: 48, cursor: 'pointer' },
  switch: { appearance: 'none', position: 'relative', flexShrink: 0, width: 46, height: 28, margin: 0, borderRadius: 14, cursor: 'pointer', backgroundColor: { default: c.field, ':checked': c.solid }, transitionProperty: 'background-color', transitionDuration: '150ms', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2, opacity: { default: 1, ':disabled': 0.5 },
    '::after': { content: '""', position: 'absolute', top: 3, left: 3, width: 22, height: 22, borderRadius: '50%', backgroundColor: '#ffffff', transitionProperty: 'translate', transitionDuration: '260ms', transitionTimingFunction: ease.spring } },
  switchOn: { '::after': { translate: '18px 0' } },
  toOn: { '::after': { animationName: squashOn, animationDuration: '420ms', animationTimingFunction: 'ease-out' } }, toOff: { '::after': { animationName: squashOff, animationDuration: '420ms', animationTimingFunction: 'ease-out' } },
  check: { width: 20, height: 20, margin: 0, flexShrink: 0, accentColor: c.solid },
  selectBox: { position: 'relative', display: 'block' }, select: { appearance: 'none', paddingRight: 38, cursor: 'pointer' }, selectIcon: { position: 'absolute', right: 12, top: '50%', translate: '0 -50%', pointerEvents: 'none', color: c.muted }, compactSelect: { minHeight: 40, fontSize: 14, fontWeight: 600, paddingBlock: 6 },
  quick: { display: 'flex', gap: 2, padding: 4 }, quickOne: { display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: '50%', color: { default: c.second, ':hover': c.like }, backgroundColor: { default: 'transparent', ':hover': c.hover }, transitionProperty: 'scale', transitionDuration: '120ms', scale: { default: null, ':hover': 1.14 }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 }, quickOn: { color: c.like, backgroundColor: c.hover }, menu: { pointerEvents: 'auto', position: 'fixed', inset: 'auto', margin: 0, padding: 6, minWidth: 232, maxWidth: 'min(340px, calc(100vw - 16px))', maxHeight: 'min(70dvh, 560px)', overflowY: 'auto', borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, borderRadius: 14, backgroundColor: c.paper, color: c.ink, boxShadow: c.float, animationName: pop, animationDuration: '190ms', animationTimingFunction: ease.out },
  at: (left: number, top: number, transformOrigin: string) => ({ left, top, transformOrigin }),
  item: { display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 44, paddingInline: 12, borderRadius: 9, fontSize: 15, fontWeight: 550, textAlign: 'left', color: c.ink, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  asRow: { textAlign: 'left', minHeight: 44, borderRadius: 8, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link }, itemRed: { color: c.danger }, itemNote: { display: 'block', fontSize: 13, fontWeight: 400, color: c.muted, lineHeight: 1.35, paddingBottom: 3 },
  chips: { display: 'flex', flexWrap: 'wrap', gap: 8 }, chip: { display: 'inline-flex', alignItems: 'center', gap: 7, minHeight: { default: 34, '@media (pointer: coarse)': 42 }, paddingInline: 13, borderRadius: 20, borderWidth: 1, borderStyle: 'solid', borderColor: { default: c.edge, ':hover': c.field }, fontSize: 14, fontWeight: 600, color: c.second, backgroundColor: c.paper, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 }, chipOn: { backgroundColor: c.soft, color: c.link, borderColor: { default: c.link, ':hover': c.link } },
  tag: { display: 'inline-flex', alignItems: 'center', gap: 5, paddingBlock: 2, paddingInline: 8, borderRadius: 7, backgroundColor: c.hover, color: c.second, fontSize: 12, fontWeight: 650, whiteSpace: 'nowrap' }, tagBlue: { backgroundColor: c.soft, color: c.link },
  track: { display: 'block', width: '100%', height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: c.hover }, fill: (w: string) => ({ display: 'block', width: w, height: '100%', borderRadius: 4, backgroundColor: c.solid, transitionProperty: 'width', transitionDuration: '420ms', transitionTimingFunction: ease.spring }),
  searchBox: { display: 'block', position: 'relative', flexGrow: 1 }, searchIcon: { position: 'absolute', left: 14, top: 13, color: c.muted, pointerEvents: 'none' }, searchInput: { paddingLeft: 42 },
  range: { width: '100%', height: 28, margin: 0 }, grid: (min: string) => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(min(${min}, 100%), 1fr))`, gap: 14 }),
  box: { borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, borderRadius: 12, padding: 14 },
});

type Kids = { children?: ReactNode; style?: StyleXStyles };
export const Stack = ({ gap = 14, children, style }: Kids & { gap?: number }) => <div {...stylex.props(s.stack, s.gap(gap), style)}>{children}</div>;
export const Line = ({ gap = 10, wrap, between, end, top, children, style }: Kids & { gap?: number; wrap?: boolean; between?: boolean; end?: boolean; top?: boolean }) => <div {...stylex.props(s.line, s.gap(gap), wrap && s.wrap, between && s.between, end && s.end, top && s.top, style)}>{children}</div>;
export const Grow = ({ children }: Kids) => <div {...stylex.props(s.grow)}>{children}</div>;
export const Text = ({ as: As = 'p', kind = 'body', children, style }: Kids & { as?: 'p' | 'span' | 'strong' | 'h3'; kind?: 'muted' | 'small' | 'strong' | 'body' | 'big' }) => <As {...stylex.props(s[kind], As !== 'p' && As !== 'h3' && s.block, style)}>{children}</As>;
export const Wrong = ({ children }: Kids) => (children ? <p role="alert" {...stylex.props(s.error)}>{children}</p> : null);
export const Sr = ({ children }: Kids) => <span {...stylex.props(s.sr)}>{children}</span>;
export const Pad = ({ children, rule, style }: Kids & { rule?: boolean }) => <div {...stylex.props(s.pad, rule && s.rule, style)}>{children}</div>;
export const Box = ({ children, style }: Kids) => <div {...stylex.props(s.box, style)}>{children}</div>;
export const Grid = ({ min = '240px', children }: Kids & { min?: string }) => <div {...stylex.props(s.grid(min))}>{children}</div>;
export const srOnly = s.sr;

/** Linha de lista: imagem, título e subtítulo, ações à direita. */
export function Row({ lead, title, sub, children, to, onClick, flat, label }: { lead?: ReactNode; title: ReactNode; sub?: ReactNode; children?: ReactNode; to?: string; onClick?: () => void; flat?: boolean; label?: string }) {
  const inner = <>{lead}<span {...stylex.props(s.rowText)}><Text as="strong" kind="strong">{title}</Text>{sub && <Text as="span" kind="muted">{sub}</Text>}</span></>;
  if (to && !children) return <li><Go to={to} style={[s.row, s.hit, flat && s.flat]}>{inner}</Go></li>;
  if (onClick && !children) return <li><button type="button" aria-label={label} onClick={onClick} {...stylex.props(s.row, s.hit, flat && s.flat)}>{inner}</button></li>;
  return <li {...stylex.props(s.row, flat && s.flat)}>{to ? <Go to={to} style={[s.line, s.gap(14), s.grow]}>{inner}</Go> : onClick ? <button type="button" aria-label={label} onClick={onClick} {...stylex.props(s.line, s.gap(14), s.grow, s.asRow)}>{inner}</button> : inner}{children && <Line gap={8} wrap>{children}</Line>}</li>;
}
export function Switch({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  // Muda logo ao toque; se a alteração não for aceite, volta atrás sozinho.
  const [want, setWant] = useState<boolean>(), [touched, setTouched] = useState(false), on = want ?? checked;
  useEffect(() => { if (want === undefined) return; const k = setTimeout(() => setWant(undefined), want === checked ? 0 : 2500); return () => clearTimeout(k); }, [want, checked]);
  return <label {...stylex.props(s.switchRow)}><span><Text as="span" kind="strong">{label}</Text>{hint && <Text as="span" kind="muted">{hint}</Text>}</span><input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(e) => { setTouched(true); setWant(e.target.checked); onChange(e.target.checked); }} {...stylex.props(s.switch, on && s.switchOn, touched && (on ? s.toOn : s.toOff))} /></label>;
}
export const CheckRow = ({ label, hint, checked, onChange }: { label: ReactNode; hint?: string; checked: boolean; onChange: (v: boolean) => void }) => <label {...stylex.props(s.line, s.gap(12), s.switchRow, s.top)} style={{ justifyContent: 'flex-start', alignItems: 'center' }}><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} {...stylex.props(s.check)} /><span><Text as="span" kind="body">{label}</Text>{hint && <Text as="span" kind="small">{hint}</Text>}</span></label>;
export function Select<V extends string>({ label, value, options, onChange, compact, hint, ...rest }: { label: string; value: V; options: (readonly [V, string])[]; onChange: (v: V) => void; compact?: boolean; hint?: string } & Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value' | 'style'>) {
  const field = <span {...stylex.props(s.selectBox)}><select value={value} aria-label={compact ? label : undefined} onChange={(e) => onChange(e.target.value as V)} {...rest} {...stylex.props(inputStyle, s.select, compact && s.compactSelect)}>{options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select><Icon as={ChevronDown} size={18} style={s.selectIcon} /></span>;
  return compact ? field : <label {...stylex.props(fieldStyle)}><span className="flut"><span>{label}</span>{field}</span>{hint && <Text as="span" kind="small">{hint}</Text>}</label>;
}
export function Chips<V extends string>({ label, options, value, onChange }: { label: string; options: (readonly [V, string, LucideIcon?])[]; value: V | V[] | undefined; onChange: (v: V) => void }) {
  return <div role="group" data-escolhas aria-label={label} {...stylex.props(s.chips)}>{options.map(([v, text, icon]) => { const on = Array.isArray(value) ? value.includes(v) : v === value; return <button key={v} type="button" aria-pressed={on} onClick={() => onChange(v)} {...stylex.props(s.chip, on && s.chipOn)}>{icon && <Icon as={icon} size={16} />}{text}</button>; })}</div>;
}
export const Tag = ({ children, blue, icon }: { children: ReactNode; blue?: boolean; icon?: LucideIcon }) => <span {...stylex.props(s.tag, blue && s.tagBlue)}>{icon && <Icon as={icon} size={13} />}{children}</span>;
export const Progress = ({ value, label }: { value: number; label: string }) => <span role="progressbar" aria-label={label} aria-valuenow={Math.round(value * 100)} {...stylex.props(s.track)}><span {...stylex.props(s.fill(`${Math.round(Math.min(1, value) * 100)}%`))} /></span>;
/** Anel que se enche. Passado o limite fica cheio. */
export const Ring = ({ value, label, size = 40 }: { value: number; label: string; size?: number }) => <svg role="progressbar" aria-label={label} aria-valuenow={Math.round(value * 100)} width={size} height={size} viewBox="0 0 40 40" fill="none" strokeWidth={5} {...stylex.props(s.ring)}><circle cx={20} cy={20} r={17} {...stylex.props(s.ringBack)} /><circle cx={20} cy={20} r={17} pathLength={1} strokeLinecap="round" {...stylex.props(s.ringOn, s.ringAt(1 - Math.max(0, Math.min(1, value))))} /></svg>;
export const Range = ({ label, ...rest }: { label: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'style'>) => <input type="range" aria-label={label} {...rest} {...stylex.props(s.range)} />;
export function SearchField({ label, value, onChange, ...rest }: { label: string; value: string; onChange: (v: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'style'>) {
  return <label {...stylex.props(s.searchBox)}><Sr>{label}</Sr><Icon as={Search} size={19} style={s.searchIcon} /><input type="search" placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} {...rest} {...stylex.props(inputStyle, s.searchInput)} /></label>;
}
/** Etiquetas que se escrevem e se juntam com Enter ou vírgula. */
export function Words({ label, hint, value, onChange, max = 20, length = 40 }: { label: string; hint?: string; value: string[]; onChange: (v: string[]) => void; max?: number; length?: number }) {
  const [text, setText] = useState(''), id = useId(), add = () => { const v = text.trim().replace(/,$/, ''); if (v && !value.includes(v) && value.length < max) onChange([...value, v]); setText(''); };
  return (
    <div {...stylex.props(fieldStyle)}><label htmlFor={id}>{label}</label>
      <Line gap={8}><input id={id} value={text} maxLength={length} onChange={(e) => (e.target.value.endsWith(',') ? add() : setText(e.target.value))} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} {...stylex.props(inputStyle)} />{text.trim() && <Button onClick={add}>{t('Juntar')}</Button>}</Line>
      {hint && <Text as="span" kind="small">{hint}</Text>}
      {value.length > 0 && <div {...stylex.props(s.chips)}>{value.map((v) => <button key={v} type="button" aria-label={t('Retirar {v}', { v })} onClick={() => onChange(value.filter((x) => x !== v))} {...stylex.props(s.chip)}>{v}<Icon as={X} size={15} /></button>)}</div>}
    </div>
  );
}

export interface Item { label: string; icon?: LucideIcon; note?: string; run?: () => void; to?: string; danger?: boolean; on?: boolean }
export type Items = (Item | false | undefined | null | '' | 0)[];
/** Menu de ações. Cresce a partir do botão que o abriu e fecha com Esc, com um clique fora ou ao escolher. */
export function Menu({ label, icon = EllipsisVertical, items, quick, trigger, size, style }: { label: string; icon?: LucideIcon; items: Items | (() => Items); /** Só ícones, em fila, por cima do resto. */ quick?: { label: string; icon: LucideIcon; on: boolean; run: () => void }[] | false; trigger?: (open: () => void, on: boolean) => ReactNode; size?: number; style?: StyleXStyles }) {
  const [at, setAt] = useState<{ x: number; y: number; w: number; h: number }>(), anchor = useRef<HTMLSpanElement>(null), box = useRef<HTMLDivElement>(null), [pos, setPos] = useState<[number, number, string]>([-9999, 0, '0 0']);
  const open = () => { const r = anchor.current!.getBoundingClientRect(); setAt({ x: r.left, y: r.top, w: r.width, h: r.height }); }, close = () => { setAt(undefined); setPos([-9999, 0, '0 0']); };
  useEffect(() => { const el = box.current; if (!at || !el) return; el.showPopover?.(); const w = el.offsetWidth, h = el.offsetHeight, left = Math.max(8, Math.min(at.x + at.w - w, innerWidth - w - 8)), top = at.y + at.h + 4 + h > innerHeight - 8 ? Math.max(8, at.y - h - 4) : at.y + at.h + 4; setPos([left, top, `${at.x + at.w / 2 - left}px ${at.y + at.h / 2 - top}px`]); el.querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true }); }, [at]);
  const list = at ? (typeof items === 'function' ? items() : items).filter((i): i is Item => !!i) : [];
  const move = (e: React.KeyboardEvent) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const all = [...box.current!.querySelectorAll<HTMLElement>('button, a')], i = all.indexOf(document.activeElement as HTMLElement); all[(i + d + all.length) % all.length]?.focus(); };
  return (
    <span ref={anchor} style={{ display: 'inline-flex' }}>
      {trigger ? trigger(open, !!at) : <IconButton label={label} icon={icon} size={size} style={style} aria-haspopup="menu" aria-expanded={!!at} onClick={open} />}
      {at && (
        <div ref={box} popover="auto" role="menu" aria-label={label} onToggle={(e) => { if (e.newState === 'closed') close(); }} onKeyDown={move} {...stylex.props(s.menu, s.at(...pos))}>
          {quick && <div role="group" aria-label={t('Reagir')} {...stylex.props(s.quick)}>{quick.map((q) => <button key={q.label} type="button" role="menuitemradio" aria-checked={q.on} aria-label={q.label} title={q.label} onClick={() => { close(); q.run(); }} {...stylex.props(s.quickOne, q.on && s.quickOn)}><Icon as={q.icon} size={24} /></button>)}</div>}
          {list.map((i) => { const inner = <>{i.icon && <Icon as={i.icon} size={19} />}<span {...stylex.props(s.grow)}>{i.label}{i.note && <span {...stylex.props(s.itemNote)}>{i.note}</span>}</span>{i.on && <Icon as={Check} size={18} />}</>; return i.to ? <Go key={i.label} to={i.to} role="menuitem" onClick={close} style={s.item}>{inner}</Go> : <button key={i.label} type="button" role="menuitem" onClick={() => { close(); i.run?.(); }} {...stylex.props(s.item, i.danger && s.itemRed)}>{inner}</button>; })}
        </div>
      )}
    </span>
  );
}
