// Peças pequenas com que as páginas se montam: arrumação, texto, interruptores, menus e listas.
import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { ChevronDown, Search, type LucideIcon } from 'lucide-react';
import { useEffect, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { bp, c, ease, font } from '../theme/tokens.stylex';
import { Menu } from './Menu';
export { Menu, type Item, type Items } from './Menu';
import { fieldStyle, Go, Icon, inputStyle } from './controls';

const PAD = 16;
const fillRing = stylex.keyframes({ from: { strokeDashoffset: 1 } });
const s = stylex.create({
  ring: { rotate: '-90deg' }, ringBack: { stroke: c.hover }, ringOn: { stroke: c.solid, strokeDasharray: 1, transitionProperty: 'stroke-dashoffset', transitionDuration: '700ms', transitionTimingFunction: ease.out, animationName: fillRing, animationDuration: '900ms', animationTimingFunction: ease.out }, ringAt: (o: number) => ({ strokeDashoffset: o }),
  stack: { display: 'grid', alignContent: 'start' }, line: { display: 'flex', alignItems: 'center' }, wrap: { flexWrap: 'wrap' }, between: { justifyContent: 'space-between' }, end: { justifyContent: 'flex-end' }, top: { alignItems: 'flex-start' },
  gap: (n: number) => ({ gap: n }), grow: { flexGrow: 1 },
  muted: { color: c.muted, fontSize: 14, lineHeight: 1.35, textWrap: 'pretty' }, small: { color: c.muted, fontSize: 13, lineHeight: 1.4 }, strong: { fontWeight: 700, fontSize: 16, lineHeight: 1.35 }, body: { fontSize: 16, lineHeight: 1.4, whiteSpace: 'pre-line' }, big: { fontFamily: font.big, fontWeight: 700, fontSize: 39, lineHeight: 1.05, letterSpacing: '-.04em' }, error: { color: c.danger, fontSize: 14, fontWeight: 600 }, block: { display: 'block' },
  sr: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' },
  pad: { paddingBlock: 10, paddingInline: PAD }, rule: { borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule },
  row: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '12px 12px', paddingBlock: 10, paddingInline: PAD, borderTopWidth: { default: 1, ':first-child': 0 }, borderTopStyle: 'solid', borderTopColor: c.rule }, rowText: { flexGrow: 1, flexBasis: 170, lineHeight: 1.4 }, flat: { paddingInline: 0 },
  hit: { width: '100%', textAlign: 'left', backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  switchRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, minHeight: 48, cursor: 'pointer' },
  switch: { appearance: 'none', position: 'relative', flexShrink: 0, width: 46, height: 28, margin: 0, borderRadius: 99, cursor: 'pointer', backgroundColor: { default: c.field, ':checked': c.solid }, transitionProperty: 'background-color', transitionDuration: '220ms', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2, opacity: { default: 1, ':disabled': 0.5 },
    '::after': { content: '""', position: 'absolute', top: 3, left: 3, width: 22, height: 22, borderRadius: '50%', backgroundColor: '#ffffff', boxShadow: '0 1px 2px #0000004d, 0 2px 4px #00000026', transitionProperty: 'translate', transitionDuration: '400ms', transitionTimingFunction: ease.spring } },
  switchOn: { '::after': { translate: '18px 0' } },
  check: { appearance: 'none', width: 24, height: 24, margin: 0, flexShrink: 0, cursor: 'pointer', borderRadius: 8, borderWidth: 2, borderStyle: 'solid', borderColor: { default: c.field, ':checked': '#2a5cea' }, backgroundColor: { default: 'transparent', ':checked': '#2a5cea' }, backgroundImage: { default: 'none', ':checked': `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='white' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m4.5 10.5 3.5 3.5 7.5-8'/%3E%3C/svg%3E")` }, transitionProperty: 'background-color, border-color', transitionDuration: '240ms', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 },
  select: { position: 'relative', paddingRight: 38, textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }, selectIcon: { position: 'absolute', right: 12, top: '50%', translate: '0 -50%', pointerEvents: 'none', color: c.muted }, compactSelect: { borderRadius: 99, borderColor: { default: c.edge, ':hover': c.field, ':focus-visible': c.link }, minHeight: 40, fontSize: 14, fontWeight: 600, paddingBlock: 6 },
  asRow: { textAlign: 'left', minHeight: 44, borderRadius: 8, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link }, 
  chips: { display: 'flex', flexWrap: 'wrap', gap: 8 }, chipRow: { flexWrap: { default: 'wrap', [bp.phone]: 'nowrap' }, overflowX: 'auto', scrollbarWidth: 'none', marginInline: { default: 0, [bp.phone]: -16 }, paddingInline: { default: 0, [bp.phone]: 16 } }, whole: { flexShrink: 0 }, chip: { /* Ao toque responde em 44 pontos. */ position: 'relative', '::before': { content: '""', position: 'absolute', inset: '-4px 0' }, display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: { default: 32, '@media (pointer: coarse)': 36 }, paddingInline: 12, borderRadius: 99, borderWidth: 1, borderStyle: 'solid', borderColor: { default: c.edge, ':hover': c.field }, fontSize: 14, fontWeight: 600, color: c.second, backgroundColor: c.paper, boxShadow: 'var(--macio)', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 }, /* O azul pálido, e não o forte: esse fica para o que se faz, não para o que está escolhido. */ chipOn: { backgroundColor: 'var(--selo)', color: 'var(--selo-t)', borderColor: { default: 'transparent', ':hover': 'transparent' } },
  tag: { display: 'inline-flex', alignItems: 'center', gap: 4, paddingBlock: 2, paddingInline: 8, borderRadius: 8, backgroundColor: c.hover, color: c.second, fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' }, tagBlue: { backgroundColor: c.soft, color: c.link },
  track: { display: 'block', width: '100%', height: 8, borderRadius: 99, overflow: 'hidden', backgroundColor: c.hover, boxShadow: 'var(--cava)' }, fill: (w: string) => ({ display: 'block', height: '100%', borderRadius: 99, backgroundColor: c.solid, translate: `calc(${w} - 100%) 0`, transitionProperty: 'translate', transitionDuration: '440ms', transitionTimingFunction: ease.spring }),
  searchBox: { display: 'block', position: 'relative', flexGrow: 1 }, searchIcon: { position: 'absolute', left: 14, top: 13, color: c.muted, pointerEvents: 'none' }, searchInput: { paddingLeft: 42, borderRadius: 99, borderColor: { default: 'transparent', ':hover': c.field, ':focus-visible': c.link }, backgroundColor: c.hover },
  range: { width: '100%', height: 28, margin: 0 }, grid: (min: string) => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(min(${min}, 100%), 1fr))`, gap: 16 }),
  box: { borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, borderRadius: 12, padding: 16 },
});

type Kids = { children?: ReactNode; style?: StyleXStyles };
export const Stack = ({ gap = 12, children, style }: Kids & { gap?: number }) => <div {...stylex.props(s.stack, s.gap(gap), style)}>{children}</div>;
export const Line = ({ gap = 10, wrap, between, end, top, children, style }: Kids & { gap?: number; wrap?: boolean; between?: boolean; end?: boolean; top?: boolean }) => <div {...stylex.props(s.line, s.gap(gap), wrap && s.wrap, between && s.between, end && s.end, top && s.top, style)}>{children}</div>;
export const Grow = ({ children }: Kids) => <div {...stylex.props(s.grow)}>{children}</div>;
export const Text = ({ as: As = 'p', kind = 'body', children, style }: Kids & { as?: 'p' | 'span' | 'strong' | 'h3'; kind?: 'muted' | 'small' | 'strong' | 'body' | 'big' }) => <As {...stylex.props(s[kind], As !== 'p' && As !== 'h3' && s.block, style)}>{children}</As>;
export const Wrong = ({ children }: Kids) => (children ? <p role="alert" {...stylex.props(s.error)}>{children}</p> : null);
export const Sr = ({ children }: Kids) => <span {...stylex.props(s.sr)}>{children}</span>;
export const Pad = ({ children, rule, style }: Kids & { rule?: boolean }) => <div {...stylex.props(s.pad, rule && s.rule, style)}>{children}</div>;
export const Box = ({ children, style }: Kids) => <div {...stylex.props(s.box, style)}>{children}</div>;
export const Grid = ({ min = '240px', flow, children }: Kids & { min?: string; /** O que fica arruma-se com movimento quando a lista muda. */ flow?: boolean }) => <div data-fluxo={flow ? '' : undefined} {...stylex.props(s.grid(min))}>{children}</div>;
export const srOnly = s.sr;

/** Linha de lista: imagem, título e subtítulo, ações à direita. */
export function Row({ lead, title, sub, children, to, onClick, flat, label }: { lead?: ReactNode; title: ReactNode; sub?: ReactNode; children?: ReactNode; to?: string; onClick?: () => void; flat?: boolean; label?: string }) {
  const inner = <>{lead}<span {...stylex.props(s.rowText)}><Text as="strong" kind="strong">{title}</Text>{sub && <Text as="span" kind="muted">{sub}</Text>}</span></>;
  if (to && !children) return <li><Go to={to} style={[s.row, s.hit, flat && s.flat]}>{inner}</Go></li>;
  if (onClick && !children) return <li><button type="button" aria-label={label} onClick={onClick} {...stylex.props(s.row, s.hit, flat && s.flat)}>{inner}</button></li>;
  return <li {...stylex.props(s.row, flat && s.flat)}>{to ? <Go to={to} style={[s.line, s.gap(12), s.grow, s.rowText]}>{inner}</Go> : onClick ? <button type="button" aria-label={label} onClick={onClick} {...stylex.props(s.line, s.gap(12), s.grow, s.rowText, s.asRow)}>{inner}</button> : inner}{children && <Line gap={8} wrap>{children}</Line>}</li>;
}
export function Switch({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const hintId = useId();
  // Muda logo ao toque; se a alteração não for aceite, volta atrás sozinho.
  const [want, setWant] = useState<boolean>(), on = want ?? checked;
  useEffect(() => { if (want === undefined) return; const k = setTimeout(() => setWant(undefined), want === checked ? 0 : 2500); return () => clearTimeout(k); }, [want, checked]);
  return <label {...stylex.props(s.switchRow)}><span><Text as="span" kind="strong">{label}</Text>{hint && <span id={hintId} {...stylex.props(s.muted, s.block)}>{hint}</span>}</span><input type="checkbox" role="switch" aria-label={label} aria-describedby={hint ? hintId : undefined} checked={on} disabled={disabled} onChange={(e) => { setWant(e.target.checked); onChange(e.target.checked); }} {...stylex.props(s.switch, on && s.switchOn)} /></label>;
}
export const CheckRow = ({ label, hint, checked, onChange }: { label: ReactNode; hint?: string; checked: boolean; onChange: (v: boolean) => void }) => <label {...stylex.props(s.line, s.gap(12), s.switchRow, s.top)} style={{ justifyContent: 'flex-start', alignItems: 'center' }}><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} {...stylex.props(s.check)} /><span><Text as="span" kind="body">{label}</Text>{hint && <Text as="span" kind="small">{hint}</Text>}</span></label>;
/** Lista de escolha do próprio site. Nunca a do navegador, que no telemóvel abre um menu do sistema. */
export function Select<V extends string>({ label, value, options, onChange, compact, hint, disabled }: { label: string; value: V; options: (readonly [V, string])[]; onChange: (v: V) => void; compact?: boolean; hint?: string; disabled?: boolean }) {
  const hintId = useId();
  const field = <Menu pick label={label} items={() => options.map(([v, text]) => ({ label: text, on: v === value, run: () => v !== value && onChange(v) }))} trigger={(open, on) => <button data-ui-chrome type="button" role="combobox" aria-label={label} aria-describedby={!compact && hint ? hintId : undefined} aria-haspopup="listbox" aria-expanded={on} disabled={disabled} onClick={open} onKeyDown={(e) => { if (/^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); open(); } }} {...stylex.props(inputStyle, s.select, compact && s.compactSelect)}>{options.find(([v]) => v === value)?.[1]}<Icon as={ChevronDown} size={18} style={s.selectIcon} /></button>} />;
  return compact ? field : <div {...stylex.props(fieldStyle)}><div className="flut"><span>{label}</span>{field}</div>{hint && <span id={hintId} {...stylex.props(s.small, s.block)}>{hint}</span>}</div>;
}
export function Chips<V extends string>({ label, options, value, onChange, row, disabled }: { /** No telemóvel desliza numa fila só, em vez de ocupar várias linhas. Só dentro de um `Pad`. */ row?: boolean; label: string; options: (readonly [V, string, LucideIcon?])[]; value: V | V[] | undefined; onChange: (v: V) => void; disabled?: boolean }) {
  return <div role="group" data-escolhas aria-label={label} {...stylex.props(s.chips, row && s.chipRow)}>{options.map(([v, text, icon]) => { const on = Array.isArray(value) ? value.includes(v) : v === value; return <button key={v} type="button" aria-pressed={on} aria-disabled={disabled || undefined} onClick={() => { if (!disabled) onChange(v); }} {...stylex.props(s.chip, on && s.chipOn, row && s.whole)}>{icon && <Icon as={icon} size={16} />}{text}</button>; })}</div>;
}
export const Tag = ({ children, blue, icon }: { children: ReactNode; blue?: boolean; icon?: LucideIcon }) => <span {...stylex.props(s.tag, blue && s.tagBlue)}>{icon && <Icon as={icon} size={13} />}{children}</span>;
export const Progress = ({ value, label }: { value: number; label: string }) => <span role="progressbar" aria-label={label} aria-valuenow={Math.round(value * 100)} {...stylex.props(s.track)}><span data-enche {...stylex.props(s.fill(`${Math.round(Math.min(1, value) * 100)}%`))} /></span>;
/** Anel que se enche. Passado o limite fica cheio. */
export const Ring = ({ value, label, size = 40 }: { value: number; label: string; size?: number }) => <svg role="progressbar" aria-label={label} aria-valuenow={Math.round(value * 100)} width={size} height={size} viewBox="0 0 40 40" fill="none" strokeWidth={5} {...stylex.props(s.ring)}><circle cx={20} cy={20} r={17} {...stylex.props(s.ringBack)} /><circle cx={20} cy={20} r={17} pathLength={1} strokeLinecap="round" {...stylex.props(s.ringOn, s.ringAt(1 - Math.max(0, Math.min(1, value))))} /></svg>;
export const Range = ({ label, ...rest }: { label: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'style'>) => <input type="range" aria-label={label} {...rest} {...stylex.props(s.range)} />;
export function SearchField({ label, value, onChange, ...rest }: { label: string; value: string; onChange: (v: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'style'>) {
  return <label {...stylex.props(s.searchBox)}><Sr>{label}</Sr><Icon as={Search} size={19} style={s.searchIcon} /><input type="search" placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} {...rest} {...stylex.props(inputStyle, s.searchInput)} /></label>;
}
