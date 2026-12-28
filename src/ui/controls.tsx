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
import { magnet, useGlide } from './motion';

const TOUCH = '@media (pointer: coarse)';

const sweep = stylex.keyframes({ from: { transform: 'translateX(-100%)' }, to: { transform: 'translateX(300%)' } });
const draw = stylex.keyframes({ from: { strokeDashoffset: 1 } });
const s = stylex.create({
  drawn: { strokeDasharray: 1, strokeDashoffset: 0, animationName: draw, animationDuration: '280ms', animationTimingFunction: ease.out },
  roll: { display: 'inline-flex' }, wheel: { display: 'block', height: '1lh', overflow: 'hidden' }, strip: { display: 'grid', transitionProperty: 'translate', transitionDuration: '280ms', transitionTimingFunction: ease.spring }, digit: (y: string) => ({ translate: `0 ${y}` }),
  btn: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, maxWidth: '100%',
    paddingBlock: 8, paddingInline: 16, borderWidth: 1, borderStyle: 'solid', borderColor: 'transparent', borderRadius: 12,
    fontSize: 14, fontWeight: 600, lineHeight: 1.25, textAlign: 'center', whiteSpace: 'nowrap',
    transitionProperty: 'background-color, color, border-color, scale, translate, clip-path, background-position, box-shadow', transitionDuration: { default: '150ms, 150ms, 150ms, 280ms, 260ms, 280ms, 0ms, 200ms', ':hover': '150ms, 150ms, 150ms, 280ms, 260ms, 280ms, 700ms, 200ms', ':active': '150ms, 150ms, 150ms, 90ms, 260ms, 280ms, 700ms, 200ms' }, transitionTimingFunction: `${ease.out}, ${ease.out}, ${ease.out}, ${ease.spring}, ${ease.out}, ${ease.out}, ${ease.out}, ${ease.out}`,
    scale: { default: null, ':active:not(:disabled)': 0.95 },
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2,
  },
  primary: {
    // Um brilho atravessa o botão quando o rato entra.
    backgroundImage: { default: 'linear-gradient(105deg, transparent 42%, #ffffff40 50%, transparent 58%)', ':disabled': 'none' }, backgroundSize: '260% 100%', backgroundRepeat: 'no-repeat', backgroundPosition: { default: '130% 0', ':hover': '-60% 0' }, boxShadow: { default: 'inset 0 1px 0 #ffffff33, 0 1px 2px #1f1b1c4d', ':hover:not(:disabled)': 'inset 0 1px 0 #ffffff33, 0 10px 20px -10px #1f1b1ccc', ':disabled': 'none' },
    backgroundColor: { default: c.act, ':hover:not(:disabled)': c.actHover, ':disabled': c.hover },
    color: { default: c.onAct, ':disabled': c.muted },
  },
  secondary: {
    backgroundColor: { default: c.paper, ':hover:not(:disabled)': c.hover }, color: { default: c.ink, ':disabled': c.muted }, borderColor: { default: c.edge, ':hover': c.field }, boxShadow: '0 1px 2px #1f1b1c1f',
  },
  text: { backgroundColor: { default: 'transparent', ':hover': c.hover }, color: { default: c.muted, ':hover': c.ink }, paddingInline: 10 },
  tint: { color: c.link },
  // Sim e não: a forma do principal, em verde ou vermelho. `danger` é o vermelho suave, para o que vai repetido em listas.
  yes: { backgroundColor: { default: say.yes, ':hover:not(:disabled)': say.yesHover, ':disabled': c.hover }, color: { default: c.onSolid, ':disabled': c.muted } },
  no: { backgroundColor: { default: say.no, ':hover:not(:disabled)': say.noHover, ':disabled': c.hover }, color: { default: c.onSolid, ':disabled': c.muted } },
  danger: { backgroundColor: { default: say.noSoft, ':disabled': c.hover }, color: { default: c.danger, ':disabled': c.muted } },
  bad: { color: c.danger },
  small: { minHeight: { default: 36, [TOUCH]: 44 }, paddingBlock: 6, paddingInline: 12, fontSize: 13 },
  full: { width: '100%' },
  // O recorte encolhe o botão até ficar uma barra; em repouso é maior do que ele, para não cortar o foco.
  morph: { position: 'relative', clipPath: 'inset(-6px round 14px)' },
  bar: { backgroundImage: 'none', boxShadow: 'none', clipPath: 'inset(calc(50% - 5px) 0px round 5px)', color: { default: 'transparent', ':disabled': 'transparent' }, backgroundColor: { default: c.edge, ':hover': c.edge, ':disabled': c.edge }, cursor: 'progress' },
  barFill: { position: 'absolute', inset: 0, backgroundColor: c.solid, transformOrigin: 'left', transitionProperty: 'transform', transitionDuration: '220ms', transitionTimingFunction: ease.out },
  barAt: (scale: string) => ({ transform: scale }),
  barSweep: { right: 'auto', width: '34%', animationName: sweep, animationDuration: '1s', animationTimingFunction: 'ease-in-out', animationIterationCount: 'infinite' },
  icon: {
    position: 'relative', flexShrink: 0, display: 'grid', placeItems: 'center', width: 44, height: 44, /* Ao toque responde em 48 pontos, sem crescer no que se vê. */ '::before': { content: '""', position: 'absolute', inset: -2 }, borderRadius: 12, color: c.second,
    backgroundColor: { default: 'transparent', ':hover': c.hover },
    transitionProperty: 'background-color, color, scale', transitionDuration: { default: '150ms, 150ms, 280ms', ':active': '150ms, 150ms, 90ms' }, transitionTimingFunction: `${ease.out}, ${ease.out}, ${ease.spring}`, scale: { default: null, ':active:not(:disabled)': 0.88 },
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2,
  },
  count: {
    position: 'absolute', top: 3, right: 1, minWidth: 19, height: 19, paddingInline: 4, borderWidth: 2, borderStyle: 'solid', borderColor: c.deck,
    borderRadius: 99, backgroundColor: c.solid, color: c.onSolid, fontSize: 12, fontWeight: 700, lineHeight: '15px', display: 'grid', placeItems: 'center',
  },
  avatarBox: { position: 'relative', flexShrink: 0, display: 'block', width: 'fit-content' },
  avatar: {
    display: 'grid', placeItems: 'center', overflow: 'hidden', borderRadius: '50%', fontWeight: 700, letterSpacing: '-.04em', userSelect: 'none', color: '#ffffff',
    boxShadow: 'inset 0 0 0 1px #ffffff2e', objectFit: 'cover', fontFamily: font.big, backgroundImage: 'radial-gradient(110% 110% at 22% 6%, #ffffff24, transparent 58%), linear-gradient(165deg, transparent 45%, #13111247)',
  },
  square: { borderRadius: '28%' },
  size: (px: number) => ({ width: px, height: px, fontSize: Math.max(11, Math.round(px * 0.4)) }),
  dot: { borderRadius: '50%', backgroundColor: c.live },
  // Sem caixa: as secções assentam na folha e só um fio as separa.
  card: { borderTopWidth: { default: 1, ':first-child': 0 }, borderTopStyle: 'solid', borderTopColor: c.rule, borderImageSource: `linear-gradient(90deg, transparent 24px, ${c.rule} 24px calc(100% - 24px), transparent calc(100% - 24px))`, borderImageSlice: 1 },
  field: { display: 'grid', gap: 8, fontSize: 13, fontWeight: 600, lineHeight: 1.4, color: c.second },
  hint: { fontSize: 13, fontWeight: 400, color: c.muted },
  input: {
    width: '100%', minHeight: 44, paddingBlock: 10, paddingInline: 12, borderWidth: 1, borderStyle: 'solid', borderRadius: 12,
    borderColor: { default: c.field, ':hover': c.ink, ':focus-visible': c.link }, backgroundColor: c.paper, color: c.ink,
    fontSize: 16, fontWeight: 400, lineHeight: 1.45, outline: 'none', boxShadow: { default: `0 0 0 0 ${c.soft}`, ':focus-visible': `0 0 0 4px ${c.soft}` }, transitionProperty: 'border-color, box-shadow', transitionDuration: '200ms', transitionTimingFunction: ease.out,
    '::placeholder': { color: c.faint, opacity: 1 },
  },
  area: { resize: 'vertical', minHeight: 96 },
  segments: { position: 'relative', display: 'flex', gap: 4, padding: 4, borderRadius: 12, backgroundColor: c.hover, overflowX: 'auto', scrollbarWidth: 'none' },
  segment: {
    position: 'relative', flexGrow: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: { default: 40, [TOUCH]: 44 }, paddingInline: 12, borderRadius: 8,
    fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', color: { default: c.second, ':hover': c.ink },
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2,
  },
  segmentOn: { color: { default: 'var(--on-pick)', ':hover': 'var(--on-pick)' } }, segmentFree: { backgroundColor: { default: c.paper, ':hover': c.inset }, color: c.ink, boxShadow: '0 1px 2px #1f1b1c1f' },
  segmentPill: { position: 'absolute', left: 0, top: 0, opacity: 0, borderRadius: 8, backgroundColor: 'var(--pick)', boxShadow: '0 1px 3px #1f1b1c26', transitionProperty: 'translate, width', transitionDuration: '280ms', transitionTimingFunction: ease.spring },
  heading: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '4px 16px', minHeight: 32 },
  h2: { fontSize: 20, fontWeight: 700, lineHeight: 1.25, letterSpacing: '-.03em', color: c.ink },
  h2Small: { fontSize: 16, letterSpacing: '-.015em' },
  empty: { display: 'grid', justifyItems: 'center', gap: 8, paddingBlock: 48, paddingInline: 24, textAlign: 'center', color: c.muted, fontSize: 14 },
  emptyIcon: { display: 'grid', placeItems: 'center', width: 64, height: 64, marginBottom: 10, borderRadius: 16, color: c.ink, backgroundColor: c.paper, boxShadow: `0 0 0 1px ${c.edge}, 0 1px 2px #1f1b1c0a, 0 14px 28px -24px #1f1b1c40` },
  emptyText: { maxWidth: '44ch', textWrap: 'pretty' },
  emptyAction: { marginTop: 12 },
  figure: { fontFamily: font.figures, fontWeight: 600, fontVariantNumeric: 'tabular-nums' },
  swatches: { display: 'flex', flexWrap: 'wrap', gap: 2 },
  swatch: { width: 44, height: 44, display: 'grid', placeItems: 'center', borderRadius: '50%', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link },
  chip: { width: 28, height: 28, borderRadius: '50%', boxShadow: `0 0 0 1px ${c.edge}` },
  chipOn: { boxShadow: `0 0 0 2px ${c.paper}, 0 0 0 4px ${c.link}` },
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
const TONE_NAMES = ['Azul', 'Malva', 'Terracota', 'Areia', 'Salva', 'Petróleo'];

type Variant = 'primary' | 'secondary' | 'text' | 'danger' | 'yes' | 'no';
interface Look { variant?: Variant; small?: boolean; full?: boolean; icon?: LucideIcon; /** Só o ícone leva cor. */ tint?: boolean; /** O ícone passa a um visto que se desenha. */ done?: boolean; /** Transforma o botão numa barra: 0 a 1, ou `true` sem fim conhecido. `null` em repouso. */ progress?: number | true | null; style?: StyleXStyles; children?: ReactNode }

export function Icon({ as: As, size = 20, filled, style }: { as: LucideIcon; size?: number; filled?: boolean; style?: StyleXStyles | false }) {
  return <As aria-hidden size={size} strokeWidth={1.75} fill={filled ? 'currentColor' : 'none'} {...stylex.props(style)} />;
}

/** Visto que se desenha ao aparecer. */
export const Drawn = ({ size = 18 }: { size?: number }) => <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" pathLength={1} {...stylex.props(s.drawn)} /></svg>;
/** Conta-quilómetros: cada algarismo roda sozinho até ao novo valor. */
export function Roll({ n, max }: { n: number; max: number }) {
  if (n > max) return `${max}+`; const d = String(n);
  return <span {...stylex.props(s.roll)}>{[...d].map((k, i) => <span key={d.length - i} {...stylex.props(s.wheel)}><span {...stylex.props(s.strip, s.digit(`${-Number(k)}lh`))}>{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((x) => <span key={x}>{x}</span>)}</span></span>)}</span>;
}
export function Button({ variant = 'secondary', small, full, icon, tint, done, progress, style, children, type = 'button', ...rest }: Look & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'style'>) {
  return (
    <button type={type} {...(variant === 'primary' && !full && magnet)} {...rest} {...stylex.props(s.btn, (variant === 'yes' || variant === 'no') && s.primary, s[variant], small && s.small, full && s.full, progress !== undefined && s.morph, progress != null && s.bar, style)}>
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
    <Go to={to} {...(variant === 'primary' && !full && magnet)} style={[s.btn, (variant === 'yes' || variant === 'no') && s.primary, s[variant], small && s.small, full && s.full, style]}>
      {icon && <Icon as={icon} size={18} />}{children}
    </Go>
  );
}

export function IconButton({ label, icon, bad, filled, count = 0, size = 21, style, ...rest }:
  { label: string; icon: LucideIcon; /** Apaga ou tira. */ bad?: boolean; filled?: boolean; count?: number; size?: number; style?: StyleXStyles } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'style'>) {
  return (
    <button type="button" aria-label={count ? t('{label} ({n} por ver)', { label, n: count }) : label} data-dica={label} {...rest} {...stylex.props(s.icon, bad && s.bad, style)}>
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
  const here = presence && who.online && (!seal || shut), shape = stylex.props(s.avatar, FACES[who.tone] ?? FACES[0], square && s.square, s.size(size)), src = useMediaUrl(who.photo), big = size >= 48;
  // A cara abre-se à volta do que leva encostado: assenta bem em qualquer fundo, sem um anel a fingir a cor dele.
  const mark = { size, px, gap, square, up }, dot = { size, px: size / 4, gap: 2 }, cut = here ? dot : seal && !shut ? mark : undefined;
  const look = cut ? { ...shape, style: { ...shape.style, clipPath: bite(cut) } } : shape;
  return (
    <span data-cara {...stylex.props(s.avatarBox)}>
      {src ? <img src={src} alt="" loading="lazy" {...look} /> : <span aria-hidden data-mar={big ? 'pedra' : undefined} {...look} style={big ? { ...look.style, ...floor(floorOf(who), size / 128), '--mar': 0.17 } as CSSProperties : look.style}>{size < 28 ? initials(who.name)[0] : initials(who.name)}</span>}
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

export function Field({ label, hint, style, ...rest }: { label: string; hint?: string; style?: StyleXStyles } & Omit<InputHTMLAttributes<HTMLInputElement>, 'style'>) {
  return (
    <label {...stylex.props(s.field, style)}>
      <span className="flut"><span>{label}</span><input placeholder=" " {...rest} {...stylex.props(s.input)} /></span>
      {hint && <span {...stylex.props(s.hint)}>{hint}</span>}
    </label>
  );
}
export function Area({ label, hint, ...rest }: { label: string; hint?: string } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'style'>) {
  return <label {...stylex.props(s.field)}><span className="flut"><span>{label}</span><textarea placeholder=" " {...rest} {...stylex.props(s.input, s.area)} /></span>{hint && <span {...stylex.props(s.hint)}>{hint}</span>}</label>;
}
export const inputStyle = s.input;
export const fieldStyle = s.field;
export const FACE_TONES = FACES;

export function Segments<T extends string>({ label, value, options, answer, onChange }: { label: string; value: T; options: [T, string, LucideIcon?][]; /** Resposta a um convite: `vou` a verde, `nao` a vermelho. */ answer?: boolean; onChange: (v: T) => void }) {
  const pick = <K,>(v: T, yes: K, no: K) => (!answer ? undefined : v === 'vou' ? yes : v === 'nao' ? no : undefined), now = pick(value, say.yes, say.no);
  // Sem resposta dada, cada opção é um botão à espera; escolhida uma, as outras recuam.
  const { box, pill } = useGlide<HTMLDivElement>('[aria-pressed=true]'), free = !options.some(([v]) => v === value);
  return (
    <div ref={box} role="group" aria-label={label} {...stylex.props(s.segments)} {...(now && { style: { '--pick': now, '--on-pick': '#fff' } as CSSProperties })}>
      <span ref={pill} aria-hidden {...stylex.props(s.segmentPill)} />
      {options.map(([v, text, icon]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)} {...stylex.props(s.segment, v === value ? s.segmentOn : free && s.segmentFree)} style={v === value ? undefined : { color: pick<string>(v, 'light-dark(#017936, #6fd492)', c.danger) }}>
          {icon && <Icon as={icon} size={16} />}{text}
        </button>
      ))}
    </div>
  );
}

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

export function Swatches({ label, value, onChange, soft }: { label: string; value: number; onChange: (tone: number) => void; soft?: boolean }) {
  return (
    <div role="group" aria-label={label} {...stylex.props(s.swatches)}>
      {(soft ? FACES : PAPERS).map((tone, i) => (
        <button key={i} type="button" aria-label={t(TONE_NAMES[i]!)} aria-pressed={i === value} onClick={() => onChange(i)} {...stylex.props(s.swatch)}><span {...stylex.props(s.chip, tone, i === value && s.chipOn)} /></button>
      ))}
    </div>
  );
}
