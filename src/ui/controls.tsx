import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import type { LucideIcon } from 'lucide-react';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import { Link, type LinkProps } from 'react-router';
import { prefetch } from '../routes';
import { bp, c, ease, font } from '../theme/tokens.stylex';
import { initials } from '../lib/util';
import type { Person } from '../../core/types';
import { t } from '../lib/i18n';
import { useMediaUrl } from './media-url';
import { magnet, useGlide } from './motion';

const TOUCH = '@media (pointer: coarse)';

const sweep = stylex.keyframes({ from: { transform: 'translateX(-100%)' }, to: { transform: 'translateX(300%)' } });
const s = stylex.create({
  btn: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, maxWidth: '100%',
    paddingBlock: 9, paddingInline: 16, borderWidth: 1, borderStyle: 'solid', borderColor: 'transparent', borderRadius: 10,
    fontSize: 14, fontWeight: 650, lineHeight: 1.25, textAlign: 'center', whiteSpace: 'nowrap',
    transitionProperty: 'background-color, color, border-color, scale, translate, clip-path', transitionDuration: '150ms, 150ms, 150ms, 150ms, 260ms, 300ms', transitionTimingFunction: ease.out,
    scale: { default: null, ':active:not(:disabled)': 0.97 },
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2,
  },
  primary: {
    backgroundColor: { default: c.solid, ':hover': c.solidHover, ':disabled': c.hover },
    color: { default: c.onSolid, ':disabled': c.muted },
  },
  secondary: {
    backgroundColor: { default: c.paper, ':hover': c.hover }, color: { default: c.ink, ':disabled': c.muted }, borderColor: c.edge,
  },
  text: { backgroundColor: { default: 'transparent', ':hover': c.hover }, color: c.link, paddingInline: 10 },
  tint: { color: c.link },
  danger: { backgroundColor: { default: 'transparent', ':hover': c.hover }, color: c.danger, paddingInline: 10 },
  small: { minHeight: { default: 36, [TOUCH]: 44 }, paddingBlock: 6, paddingInline: 13, fontSize: 13 },
  full: { width: '100%' },
  // O recorte encolhe o botão até ficar uma barra; em repouso é maior do que ele, para não cortar o foco.
  morph: { position: 'relative', clipPath: 'inset(-6px round 14px)' },
  bar: { clipPath: 'inset(calc(50% - 5px) 0px round 5px)', color: { default: 'transparent', ':disabled': 'transparent' }, backgroundColor: { default: c.edge, ':hover': c.edge, ':disabled': c.edge }, cursor: 'progress' },
  barFill: { position: 'absolute', inset: 0, backgroundColor: c.solid, transformOrigin: 'left', transitionProperty: 'transform', transitionDuration: '220ms', transitionTimingFunction: ease.out },
  barAt: (scale: string) => ({ transform: scale }),
  barSweep: { right: 'auto', width: '34%', animationName: sweep, animationDuration: '1s', animationTimingFunction: 'ease-in-out', animationIterationCount: 'infinite' },
  icon: {
    position: 'relative', flexShrink: 0, display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: 10, color: c.second,
    backgroundColor: { default: 'transparent', ':hover': c.hover },
    transitionProperty: 'background-color, color', transitionDuration: '150ms',
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2,
  },
  count: {
    position: 'absolute', top: 3, right: 1, minWidth: 19, height: 19, paddingInline: 4, borderWidth: 2, borderStyle: 'solid', borderColor: c.deck,
    borderRadius: 20, backgroundColor: c.solid, color: c.onSolid, fontSize: 11, fontWeight: 750, lineHeight: '15px', textAlign: 'center',
  },
  avatarBox: { position: 'relative', flexShrink: 0, display: 'block', width: 'fit-content' },
  avatar: {
    display: 'grid', placeItems: 'center', overflow: 'hidden', borderRadius: '50%', fontWeight: 700, letterSpacing: '.01em', userSelect: 'none',
    boxShadow: 'inset 0 0 0 1px #7f787b3d', objectFit: 'cover',
  },
  square: { borderRadius: '28%' },
  size: (px: number) => ({ width: px, height: px, fontSize: Math.max(11, Math.round(px * 0.33)) }),
  dot: {
    position: 'absolute', right: -1, bottom: -1, width: 13, height: 13, borderRadius: '50%', backgroundColor: c.live,
    borderWidth: 2.5, borderStyle: 'solid', borderColor: c.paper,
  },
  card: { backgroundColor: c.paper, borderRadius: 14, boxShadow: c.rest },
  field: { display: 'grid', gap: 6, fontSize: 13, fontWeight: 600, lineHeight: 1.4, color: c.second },
  hint: { fontSize: 13, fontWeight: 400, color: c.muted },
  input: {
    width: '100%', minHeight: 46, paddingBlock: 10, paddingInline: 13, borderWidth: 1, borderStyle: 'solid', borderRadius: 10,
    borderColor: { default: c.field, ':hover': c.ink, ':focus-visible': c.link }, backgroundColor: c.paper, color: c.ink,
    fontSize: 16, fontWeight: 400, lineHeight: 1.45, outline: 'none', boxShadow: { default: 'none', ':focus-visible': `0 0 0 1px ${c.link}` },
    '::placeholder': { color: c.faint, opacity: 1 },
  },
  area: { resize: 'vertical', minHeight: 96 },
  segments: { position: 'relative', display: 'flex', gap: 4, padding: 4, borderRadius: 10, backgroundColor: c.hover, overflowX: 'auto', scrollbarWidth: 'none' },
  segment: {
    position: 'relative', flexGrow: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: { default: 38, [TOUCH]: 44 }, paddingInline: 13, borderRadius: 7,
    fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', color: { default: c.muted, ':hover': c.ink },
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2,
  },
  segmentOn: { color: c.ink },
  segmentPill: { position: 'absolute', left: 0, top: 0, opacity: 0, borderRadius: 7, backgroundColor: c.paper, boxShadow: '0 1px 3px #1f1b1c26', transitionProperty: 'translate, width', transitionDuration: '320ms', transitionTimingFunction: ease.spring },
  heading: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '4px 16px', minHeight: 32 },
  h2: { fontSize: 18, fontWeight: 750, lineHeight: 1.3, letterSpacing: '-.02em', color: c.ink },
  empty: { display: 'grid', justifyItems: 'center', gap: 6, paddingBlock: 48, paddingInline: 24, textAlign: 'center', color: c.muted, fontSize: 14 },
  emptyIcon: { display: 'grid', placeItems: 'center', width: 56, height: 56, marginBottom: 8, borderRadius: 14, backgroundColor: c.hover, color: c.second },
  emptyText: { maxWidth: '44ch', textWrap: 'pretty' },
  emptyAction: { marginTop: 12 },
  figure: { fontFamily: font.figures, fontWeight: 600, fontVariantNumeric: 'tabular-nums' },
  swatches: { display: 'flex', flexWrap: 'wrap', gap: 2 },
  swatch: { width: 44, height: 44, display: 'grid', placeItems: 'center', borderRadius: '50%', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link },
  chip: { width: 28, height: 28, borderRadius: '50%', boxShadow: `0 0 0 1px ${c.edge}` },
  chipOn: { boxShadow: `0 0 0 2px ${c.paper}, 0 0 0 4px ${c.link}` },
  hideOnPhone: { display: { default: 'inline-flex', [bp.phone]: 'none' } },
});

// Cor de identidade: seis matizes com a mesma claridade e a mesma saturação, baixa. Ajuda a
// reconhecer cada pessoa de relance sem competir com o azul, que é a única cor forte.
const faces = stylex.create({
  t0: { backgroundColor: 'oklch(0.87 0.045 255)', color: 'oklch(0.34 0.07 255)' },
  t1: { backgroundColor: 'oklch(0.87 0.045 320)', color: 'oklch(0.34 0.07 320)' },
  t2: { backgroundColor: 'oklch(0.87 0.045 25)', color: 'oklch(0.34 0.07 25)' },
  t3: { backgroundColor: 'oklch(0.87 0.045 80)', color: 'oklch(0.34 0.07 80)' },
  t4: { backgroundColor: 'oklch(0.87 0.045 150)', color: 'oklch(0.34 0.07 150)' },
  t5: { backgroundColor: 'oklch(0.87 0.045 205)', color: 'oklch(0.34 0.07 205)' },
});
// Os mesmos matizes, fundos: servem de papel às histórias.
const papers = stylex.create({
  t0: { backgroundColor: 'oklch(0.36 0.07 255)', color: '#ffffff' },
  t1: { backgroundColor: 'oklch(0.36 0.07 320)', color: '#ffffff' },
  t2: { backgroundColor: 'oklch(0.36 0.07 25)', color: '#ffffff' },
  t3: { backgroundColor: 'oklch(0.36 0.06 80)', color: '#ffffff' },
  t4: { backgroundColor: 'oklch(0.36 0.06 150)', color: '#ffffff' },
  t5: { backgroundColor: 'oklch(0.36 0.06 205)', color: '#ffffff' },
});
const FACES = [faces.t0, faces.t1, faces.t2, faces.t3, faces.t4, faces.t5] as const;
export const PAPERS = [papers.t0, papers.t1, papers.t2, papers.t3, papers.t4, papers.t5] as const;
const TONE_NAMES = ['Azul', 'Malva', 'Terracota', 'Areia', 'Salva', 'Petróleo'];

type Variant = 'primary' | 'secondary' | 'text' | 'danger';
interface Look { variant?: Variant; small?: boolean; full?: boolean; icon?: LucideIcon; /** Só o ícone leva cor. */ tint?: boolean; /** Transforma o botão numa barra: 0 a 1, ou `true` sem fim conhecido. `null` em repouso. */ progress?: number | true | null; style?: StyleXStyles; children?: ReactNode }

export function Icon({ as: As, size = 20, filled, style }: { as: LucideIcon; size?: number; filled?: boolean; style?: StyleXStyles | false }) {
  return <As aria-hidden size={size} strokeWidth={1.75} fill={filled ? 'currentColor' : 'none'} {...stylex.props(style)} />;
}

export function Button({ variant = 'secondary', small, full, icon, tint, progress, style, children, type = 'button', ...rest }: Look & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'style'>) {
  return (
    <button type={type} {...(variant === 'primary' && !full && magnet)} {...rest} {...stylex.props(s.btn, s[variant], small && s.small, full && s.full, progress !== undefined && s.morph, progress != null && s.bar, style)}>
      {icon && <Icon as={icon} size={18} style={tint && s.tint} />}{children}
      {progress != null && <span role="progressbar" aria-label={t('Progresso')} {...(progress !== true && { 'aria-valuenow': Math.round(progress * 100) })} {...stylex.props(s.barFill, progress === true ? s.barSweep : s.barAt(`scaleX(${progress})`))} />}
    </button>
  );
}

/** Ligação que prepara o código e os dados do destino quando se aponta ou carrega nela. */
export function Go({ to, style, ...rest }: Omit<LinkProps, 'style' | 'to'> & { to: string; style?: StyleXStyles }) {
  const ready = () => prefetch(to);
  // Trocar de conversa com a lista ao lado não é mudar de página.
  const same = to.startsWith('/mensagens/') && matchMedia('(min-width: 1001px)').matches;
  return <Link to={to} viewTransition={!same} onPointerEnter={ready} onPointerDown={ready} onFocus={ready} {...rest} {...stylex.props(style)} />;
}
export function GoButton({ variant = 'secondary', small, full, icon, style, children, to }: Look & { to: string }) {
  return (
    <Go to={to} {...(variant === 'primary' && !full && magnet)} style={[s.btn, s[variant], small && s.small, full && s.full, style]}>
      {icon && <Icon as={icon} size={18} />}{children}
    </Go>
  );
}

export function IconButton({ label, icon, filled, count = 0, size = 21, style, ...rest }:
  { label: string; icon: LucideIcon; filled?: boolean; count?: number; size?: number; style?: StyleXStyles } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'style'>) {
  return (
    <button type="button" aria-label={count ? t('{label} ({n} por ver)', { label, n: count }) : label} title={label} {...rest} {...stylex.props(s.icon, style)}>
      <Icon as={icon} size={size} filled={filled} />
      {count > 0 && <span aria-hidden {...stylex.props(s.count)}>{count > 9 ? '9+' : count}</span>}
    </button>
  );
}
export const iconLink = s.icon;
export const Count = ({ n }: { n: number }) => (n > 0 ? <span aria-hidden {...stylex.props(s.count)}>{n > 9 ? '9+' : n}</span> : null);

export type Face = Pick<Person, 'name' | 'tone' | 'photo'> & { online?: boolean };
export function Avatar({ who, size = 40, square, presence }: { who: Face; size?: number; square?: boolean; presence?: boolean }) {
  const look = stylex.props(s.avatar, FACES[who.tone] ?? FACES[0], square && s.square, s.size(size)), src = useMediaUrl(who.photo);
  return (
    <span {...stylex.props(s.avatarBox)}>
      {src ? <img src={src} alt="" loading="lazy" {...look} /> : <span aria-hidden {...look}>{initials(who.name)}</span>}
      {presence && who.online && <span title={t('Online')} {...stylex.props(s.dot)} />}
    </span>
  );
}

export function Card({ as: As = 'section', style, children, label }: { as?: 'section' | 'article' | 'div'; style?: StyleXStyles; children: ReactNode; label?: string }) {
  return <As aria-label={label} {...stylex.props(s.card, style)}>{children}</As>;
}
export function Heading({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div {...stylex.props(s.heading)}><h2 {...stylex.props(s.h2)}>{children}</h2>{action}</div>;
}

export function Field({ label, hint, style, ...rest }: { label: string; hint?: string; style?: StyleXStyles } & Omit<InputHTMLAttributes<HTMLInputElement>, 'style'>) {
  return (
    <label {...stylex.props(s.field, style)}>{label}
      <input {...rest} {...stylex.props(s.input)} />
      {hint && <span {...stylex.props(s.hint)}>{hint}</span>}
    </label>
  );
}
export function Area({ label, hint, ...rest }: { label: string; hint?: string } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'style'>) {
  return <label {...stylex.props(s.field)}>{label}<textarea {...rest} {...stylex.props(s.input, s.area)} />{hint && <span {...stylex.props(s.hint)}>{hint}</span>}</label>;
}
export const inputStyle = s.input;
export const fieldStyle = s.field;
export const FACE_TONES = FACES;

export function Segments<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string, LucideIcon?][]; onChange: (v: T) => void }) {
  const { box, pill } = useGlide<HTMLDivElement>('[aria-pressed=true]');
  return (
    <div ref={box} role="group" aria-label={label} {...stylex.props(s.segments)}>
      <span ref={pill} aria-hidden {...stylex.props(s.segmentPill)} />
      {options.map(([v, text, icon]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)} {...stylex.props(s.segment, v === value && s.segmentOn)}>
          {icon && <Icon as={icon} size={16} />}{text}
        </button>
      ))}
    </div>
  );
}

export function Empty({ icon, title, children, action }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div {...stylex.props(s.empty)}>
      <span {...stylex.props(s.emptyIcon)}><Icon as={icon} size={26} /></span>
      <h2 {...stylex.props(s.h2)}>{title}</h2>
      {children && <p {...stylex.props(s.emptyText)}>{children}</p>}
      {action && <div {...stylex.props(s.emptyAction)}>{action}</div>}
    </div>
  );
}
export const Figure = ({ children, style }: { children: ReactNode; style?: StyleXStyles }) => <span {...stylex.props(s.figure, style)}>{children}</span>;
export const hideOnPhone = s.hideOnPhone;

export function Swatches({ label, value, onChange, soft }: { label: string; value: number; onChange: (tone: number) => void; soft?: boolean }) {
  return (
    <div role="group" aria-label={label} {...stylex.props(s.swatches)}>
      {(soft ? FACES : PAPERS).map((tone, i) => (
        <button key={i} type="button" aria-label={t(TONE_NAMES[i]!)} aria-pressed={i === value} onClick={() => onChange(i)} {...stylex.props(s.swatch)}><span {...stylex.props(s.chip, tone, i === value && s.chipOn)} /></button>
      ))}
    </div>
  );
}
