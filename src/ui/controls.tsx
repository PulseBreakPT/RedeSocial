import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import type { LucideIcon } from 'lucide-react';
import type { ButtonHTMLAttributes, CSSProperties, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import { Link, type LinkProps } from 'react-router';
import { prefetch } from '../routes';
import { bp, c, ease, font, say } from '../theme/tokens.stylex';
import { initials } from '../lib/util';
import type { Person } from '../../core/types';
import { t } from '../lib/i18n';
import { floor, floorOf } from './floor';
import { useMediaUrl } from './media-url';
import { bite, spot } from './cut';
import { magnet } from './motion';

const TOUCH = '@media (pointer: coarse)';

const sweep = stylex.keyframes({ from: { transform: 'translateX(-100%)' }, to: { transform: 'translateX(300%)' } });
const draw = stylex.keyframes({ from: { strokeDashoffset: 1 } });
const s = stylex.create({
  drawn: { strokeDasharray: 1, strokeDashoffset: 0, animationName: draw, animationDuration: '280ms', animationTimingFunction: ease.out },
  btn: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, maxWidth: '100%',
    paddingBlock: 8, paddingInline: 16, borderWidth: 1, borderStyle: 'solid', borderColor: 'transparent', borderRadius: 'var(--vez)', cornerShape: 'bevel',
    fontSize: 14, fontWeight: 700, lineHeight: 1.25, textAlign: 'center', whiteSpace: 'nowrap',
    transitionProperty: 'background-color, color, border-color, scale', transitionDuration: 'var(--mudar), var(--mudar), var(--mudar), var(--toque)', transitionTimingFunction: ease.out,
    scale: { default: null, ':active:not(:disabled)': 0.95 },
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2,
  },
  primary: {
    backgroundColor: { default: c.act, ':hover:not(:disabled)': c.actHover, ':disabled': c.hover },
    color: { default: c.onAct, ':disabled': c.muted },
    // O filete da placa: um fio por dentro, a acompanhar o canto.
    outlineWidth: { default: 1, ':focus-visible': 2, ':disabled': 0 }, outlineColor: { default: 'var(--filete)', ':focus-visible': c.link }, outlineOffset: { default: -4, ':focus-visible': 2 },
  },
  secondary: {
    backgroundColor: { default: c.paper, ':hover:not(:disabled)': c.hover }, color: { default: c.ink, ':disabled': c.muted }, borderColor: { default: c.edge, ':hover': c.ink },
  },
  text: { backgroundColor: { default: 'transparent', ':hover': c.hover }, color: { default: c.muted, ':hover': c.ink }, paddingInline: 10 },
  tint: { color: c.link },
  // Sim e não: a forma do principal, em verde ou vermelho. `danger` é o vermelho suave, para o que vai repetido em listas.
  yes: { backgroundColor: { default: c.act, ':hover:not(:disabled)': c.actHover, ':disabled': c.hover }, color: { default: c.onAct, ':disabled': c.muted } },
  no: { backgroundColor: { default: say.no, ':hover:not(:disabled)': say.noHover, ':disabled': c.hover }, color: { default: '#ffffff', ':disabled': c.muted } },
  danger: { backgroundColor: { default: say.noSoft, ':disabled': c.hover }, color: { default: c.danger, ':disabled': c.muted } },
  bad: { color: c.danger },
  small: { minHeight: { default: 36, [TOUCH]: 44 }, paddingBlock: 6, paddingInline: 12, fontSize: 13 },
  full: { width: '100%' },
  // O recorte encolhe o botão até ficar uma barra; em repouso é maior do que ele, para não cortar o foco.
  morph: { position: 'relative', clipPath: 'inset(-6px round 14px)' },
  bar: { outlineWidth: 0, backgroundImage: 'none', boxShadow: 'none', clipPath: 'inset(calc(50% - 5px) 0px round 5px)', color: { default: 'transparent', ':disabled': 'transparent' }, backgroundColor: { default: c.edge, ':hover': c.edge, ':disabled': c.edge }, cursor: 'progress' },
  barFill: { position: 'absolute', inset: 0, backgroundColor: c.solid, transformOrigin: 'left', transitionProperty: 'transform', transitionDuration: '220ms', transitionTimingFunction: ease.out },
  barAt: (scale: string) => ({ transform: scale }),
  barSweep: { right: 'auto', width: '34%', animationName: sweep, animationDuration: '1s', animationTimingFunction: 'ease-in-out', animationIterationCount: 'infinite' },
  icon: {
    position: 'relative', flexShrink: 0, display: 'grid', placeItems: 'center', width: 44, height: 44, /* Ao toque responde em 48 pontos, sem crescer no que se vê. */ '::before': { content: '""', position: 'absolute', inset: -2 }, borderRadius: 'var(--vez)', cornerShape: 'bevel', color: c.second,
    backgroundColor: { default: 'transparent', ':hover': c.hover },
    transitionProperty: 'background-color, color, scale', transitionDuration: { default: '150ms, 150ms, 280ms', ':active': '150ms, 150ms, 90ms' }, transitionTimingFunction: `${ease.out}, ${ease.out}, ${ease.spring}`, scale: { default: null, ':active:not(:disabled)': 0.88 },
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2,
  },
  count: {
    position: 'absolute', top: 3, right: 1, minWidth: 19, height: 19, paddingInline: 4, borderWidth: 2, borderStyle: 'solid', borderColor: c.deck,
    borderRadius: 6, backgroundColor: c.solid, color: c.onSolid, fontSize: 12, fontWeight: 700, lineHeight: '15px', display: 'grid', placeItems: 'center',
  },
  avatarBox: { position: 'relative', flexShrink: 0, display: 'block', width: 'fit-content' },
  avatar: {
    display: 'grid', placeItems: 'center', overflow: 'hidden', borderRadius: '50%', fontWeight: 700, letterSpacing: '-.02em', userSelect: 'none', color: '#ffffff',
    boxShadow: 'inset 0 0 0 1px #ffffff2e', objectFit: 'cover', fontFamily: font.big, backgroundImage: 'radial-gradient(110% 110% at 22% 6%, #ffffff24, transparent 58%), linear-gradient(165deg, transparent 45%, #0b0b0c47)',
  },
  square: { borderRadius: '18%', cornerShape: 'bevel' },
  size: (px: number) => ({ width: px, height: px, fontSize: Math.max(11, Math.round(px * 0.4)) }),
  dot: { borderRadius: '50%', backgroundColor: c.live },
  // Papel branco em cima do chão da página.
  card: { marginTop: { default: 12, ':first-child': 0 }, backgroundColor: c.paper, borderRadius: 'var(--carta)' },
  field: { display: 'grid', gap: 8, fontSize: 13, fontWeight: 600, lineHeight: 1.4, color: c.second },
  hint: { fontSize: 13, fontWeight: 400, color: c.muted },
  input: {
    width: '100%', minHeight: 44, paddingBlock: 10, paddingInline: 14, borderWidth: 1, borderStyle: 'solid', borderRadius: 'var(--vez)', cornerShape: 'bevel',
    borderColor: { default: c.field, ':hover': c.ink, ':focus-visible': c.link }, backgroundColor: c.paper, color: c.ink,
    fontSize: 16, fontWeight: 400, lineHeight: 1.45, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -5, outlineWidth: { default: 0, ':focus-visible': 1 }, transitionProperty: 'border-color', transitionDuration: '200ms', transitionTimingFunction: ease.out,
    '::placeholder': { color: c.faint, opacity: 1 },
  },
  area: { resize: 'vertical', minHeight: 96 },
  heading: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '4px 16px', minHeight: 32 },
  h2: { fontSize: 20, fontWeight: 700, lineHeight: 1.25, letterSpacing: '-.01em', color: c.ink },
  h2Small: { fontSize: 16, letterSpacing: '-.015em' },
  empty: { display: 'grid', justifyItems: 'center', gap: 8, paddingBlock: 32, paddingInline: 24, textAlign: 'center', color: c.muted, fontSize: 14 },
  emptyIcon: { display: 'grid', placeItems: 'center', width: 64, height: 64, borderRadius: 12, cornerShape: 'bevel', backgroundColor: c.act, color: c.onAct, outline: '1px solid var(--filete)', outlineOffset: -5 },
  emptyText: { maxWidth: '44ch', textWrap: 'pretty' },
  emptyAction: { marginTop: 12 },
  figure: { fontFamily: font.figures, fontWeight: 600, fontVariantNumeric: 'tabular-nums' },
  hideOnPhone: { display: { default: 'inline-flex', [bp.phone]: 'none' } },
});

// Cor de identidade: seis tons calmos, com luz de cima e a letra no mesmo matiz. Reconhece-se cada pessoa sem encher a página de cor.
const faces = stylex.create({
  t0: { backgroundColor: 'oklch(0.5 0.105 258)' },
  t1: { backgroundColor: 'oklch(0.48 0.09 325)' },
  t2: { backgroundColor: 'oklch(0.53 0.1 32)' },
  t3: { backgroundColor: 'oklch(0.52 0.085 75)' },
  t4: { backgroundColor: 'oklch(0.48 0.075 155)' },
  t5: { backgroundColor: 'oklch(0.49 0.075 210)' },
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

type Variant = 'primary' | 'secondary' | 'text' | 'danger' | 'yes' | 'no';
interface Look { variant?: Variant; small?: boolean; full?: boolean; icon?: LucideIcon; /** Só o ícone leva cor. */ tint?: boolean; /** O ícone passa a um visto que se desenha. */ done?: boolean; /** Transforma o botão numa barra: 0 a 1, ou `true` sem fim conhecido. `null` em repouso. */ progress?: number | true | null; style?: StyleXStyles; children?: ReactNode }

export function Icon({ as: As, size = 20, filled, style }: { as: LucideIcon; size?: number; filled?: boolean; style?: StyleXStyles | false }) {
  return <As aria-hidden size={size} strokeWidth={1.75} fill={filled ? 'currentColor' : 'none'} {...stylex.props(style)} />;
}

/** Visto que se desenha ao aparecer. */
export const Drawn = ({ size = 18 }: { size?: number }) => <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" pathLength={1} {...stylex.props(s.drawn)} /></svg>;
/** Só o número apresentado entra na árvore do documento. */
export function Roll({ n, max }: { n: number; max: number }) {
  return n > max ? `${max}+` : String(n);
}
export function Button({ variant = 'secondary', small, full, icon, tint, done, progress, style, children, type = 'button', ...rest }: Look & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'style'>) {
  return (
    <button data-ui-chrome type={type} {...(variant === 'primary' && !full && magnet)} {...rest} {...stylex.props(s.btn, (variant === 'yes' || variant === 'no') && s.primary, s[variant], small && s.small, full && s.full, progress !== undefined && s.morph, progress != null && s.bar, style)}>
      {done ? <Drawn /> : icon && <Icon as={icon} size={18} style={tint && s.tint} />}{children}
      {progress != null && <span role="progressbar" aria-label={t('Progresso')} {...(progress !== true && { 'aria-valuenow': Math.round(progress * 100) })} {...stylex.props(s.barFill, progress === true ? s.barSweep : s.barAt(`scaleX(${progress})`))} />}
    </button>
  );
}

/** Ligação que prepara o código e os dados do destino quando se aponta ou carrega nela. */
export function Go({ to, style, ground, ...rest }: Omit<LinkProps, 'style' | 'to'> & { to: string; style?: StyleXStyles; /** Chão de calçada, com `data-mar`. */ ground?: CSSProperties | undefined }) {
  const ready = () => prefetch(to);
  // Trocar de conversa com a lista ao lado não é mudar de página.
  const same = to.startsWith('/mensagens/') && matchMedia('(min-width: 1001px)').matches;
  return <Link to={to} viewTransition={!same} onPointerEnter={ready} onPointerDown={ready} onFocus={ready} {...rest} {...stylex.props(style)} {...(ground && { style: ground })} />;
}
export function GoButton({ variant = 'secondary', small, full, icon, style, children, to }: Look & { to: string }) {
  return (
    <Go data-ui-chrome to={to} {...(variant === 'primary' && !full && magnet)} style={[s.btn, (variant === 'yes' || variant === 'no') && s.primary, s[variant], small && s.small, full && s.full, style]}>
      {icon && <Icon as={icon} size={18} />}{children}
    </Go>
  );
}

export function IconButton({ label, icon, bad, filled, count = 0, size = 21, style, ...rest }:
  { label: string; icon: LucideIcon; /** Apaga ou tira. */ bad?: boolean; filled?: boolean; count?: number; size?: number; style?: StyleXStyles } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'style'>) {
  return (
    <button data-ui-chrome type="button" aria-label={count ? t('{label} ({n} por ver)', { label, n: count }) : label} data-dica={label} {...rest} {...stylex.props(s.icon, bad && s.bad, style)}>
      <Icon as={icon} size={size} filled={filled} />
      {count > 0 && <span aria-hidden {...stylex.props(s.count)}><Roll n={count} max={9} /></span>}
    </button>
  );
}
export const iconLink = s.icon;
export const Count = ({ n }: { n: number }) => (n > 0 ? <span aria-hidden {...stylex.props(s.count)}><Roll n={n} max={9} /></span> : null);

export type Face = Pick<Person, 'name' | 'tone' | 'photo' | 'floor'> & { online?: boolean };
/** Os seis tamanhos de uma cara. O maior é o das capas: perfil, comunidade, nós dois. */
export type FaceSize = 24 | 32 | 40 | 48 | 64 | 96 | 128;
export function Avatar({ who, size = 40, square, presence, seal, px = 22, gap = 3, up, shut }: { who: Face; size?: FaceSize; square?: boolean; presence?: boolean; /** O que se encosta à borda, com `px` de diâmetro. */ seal?: ReactNode; px?: number; gap?: number; up?: boolean; /** O selo está escondido: a cara fica inteira. */ shut?: boolean }) {
  const here = presence && who.online && (!seal || shut), shape = stylex.props(s.avatar, FACES[who.tone] ?? FACES[0], square && s.square, s.size(size)), src = useMediaUrl(who.photo), big = size >= 48 && who.floor != null;
  // A cara abre-se à volta do que leva encostado: assenta bem em qualquer fundo, sem um anel a fingir a cor dele.
  const mark = { size, px, gap, square, up }, dot = { size, px: size / 4, gap: 2 }, cut = here ? dot : seal && !shut ? mark : undefined;
  const look = cut ? { ...shape, style: { ...shape.style, clipPath: bite(cut) } } : shape;
  return (
    <span data-cara {...stylex.props(s.avatarBox)}>
      {src ? <img src={src} alt="" loading="lazy" {...look} /> : <span aria-hidden data-mar={big ? 'pedra' : undefined} {...look} style={big ? { ...look.style, ...floor(floorOf(who), size / 128), '--mar': 0.17 } as CSSProperties : look.style} data-iniciais={size < 28 ? initials(who.name)[0] : initials(who.name)} />}
      {here && <span data-dica={t('Por cá agora')} {...stylex.props(s.dot)} style={spot(dot)} />}{seal && <span data-selo style={spot(mark)}>{seal}</span>}
    </span>
  );
}

export function Card({ as: As = 'section', style, children, label, ...rest }: { as?: 'section' | 'article' | 'div'; style?: StyleXStyles; children: ReactNode; label?: string; 'data-ficha'?: string; 'data-tres'?: string | undefined }) {
  return <As aria-label={label} {...rest} {...stylex.props(s.card, style)}>{children}</As>;
}
export function Heading({ children, action, small }: { children: ReactNode; action?: ReactNode; small?: boolean }) {
  return <div {...stylex.props(s.heading)}><h2 {...stylex.props(s.h2, small && s.h2Small)}>{children}</h2>{action}</div>;
}

export function Field({ label, hint, hintId, style, ...rest }: { label: string; hint?: string; hintId?: string; style?: StyleXStyles } & Omit<InputHTMLAttributes<HTMLInputElement>, 'style'>) {
  return (
    <label {...stylex.props(s.field, style)}>
      <span className="flut"><span>{label}</span><input placeholder=" " {...rest} {...stylex.props(s.input)} /></span>
      {hint && <span id={hintId} {...stylex.props(s.hint)}>{hint}</span>}
    </label>
  );
}
export function Area({ label, hint, ...rest }: { label: string; hint?: string } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'style'>) {
  return <label {...stylex.props(s.field)}><span className="flut"><span>{label}</span><textarea placeholder=" " {...rest} {...stylex.props(s.input, s.area)} /></span>{hint && <span {...stylex.props(s.hint)}>{hint}</span>}</label>;
}
export const inputStyle = s.input;
export const fieldStyle = s.field;
export const FACE_TONES = FACES;

export function Empty({ icon, title, children, action, image }: { image?: string | undefined; icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div data-mar="vazio" {...stylex.props(s.empty)}>
      {image ? <img src={image} alt="" width={100} height={100} loading="lazy" decoding="async" /> : <span {...stylex.props(s.emptyIcon)}><Icon as={icon} size={26} /></span>}
      <h2 {...stylex.props(s.h2)}>{title}</h2>
      {children && <p {...stylex.props(s.emptyText)}>{children}</p>}
      {action && <div {...stylex.props(s.emptyAction)}>{action}</div>}
    </div>
  );
}
export const Figure = ({ children, style }: { children: ReactNode; style?: StyleXStyles }) => <span {...stylex.props(s.figure, style)}>{children}</span>;
export const hideOnPhone = s.hideOnPhone;
/** Alarga a zona de toque de uma ligação pequena sem mexer no que se vê. */
export const reach = stylex.create({ on: { position: 'relative', '::after': { content: '""', position: 'absolute', inset: '-9px -7px' } } }).on;
