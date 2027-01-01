import * as stylex from '@stylexjs/stylex';
import './vazio.css';
import type { StyleXStyles } from '@stylexjs/stylex';
import type { LucideIcon } from 'lucide-react';
import type { ButtonHTMLAttributes, CSSProperties, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import { Link, type LinkProps } from 'react-router';
import { prefetch } from '../routes';
import { bp, c, ease, font, say } from '../theme/tokens.stylex';
import { deckTheme } from '../theme/themes';
import { initials } from '../lib/util';
import type { Person } from '../../core/types';
import { HatGlasses } from 'lucide-react';
import { ANON, NO_PAGE } from '../lib/anon';
import { lives } from '../lib/lives';
import { t } from '../lib/i18n';
import { useMediaUrl } from './media-url';
import { bite, spot } from './cut';
import { magnet } from './motion';

const TOUCH = '@media (pointer: coarse)';

const sweep = stylex.keyframes({ from: { transform: 'translateX(-100%)' }, to: { transform: 'translateX(300%)' } });
const draw = stylex.keyframes({ from: { strokeDashoffset: 1 } });
const s = stylex.create({
  drawn: { strokeDasharray: 1, strokeDashoffset: 0, animationName: draw, animationDuration: '440ms', animationTimingFunction: ease.out },
  btn: {
    /* Mais baixo no que se vê; ao toque responde na mesma em 44 pontos. */ position: 'relative', '::before': { content: '""', position: 'absolute', inset: '-4px 0' },
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 40, maxWidth: '100%',
    paddingBlock: 8, paddingInline: 16, borderWidth: 1, borderStyle: 'solid', borderColor: 'transparent', borderRadius: 99,
    fontSize: 14, fontWeight: 600, lineHeight: 1.25, textAlign: 'center', whiteSpace: 'nowrap',
    transitionProperty: 'background-color, color, border-color, scale', transitionDuration: 'var(--mudar), var(--mudar), var(--mudar), var(--toque)', transitionTimingFunction: ease.out,
    scale: { default: null, ':active:not(:disabled)': 0.97 },
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2,
  },
  // O botão cheio devolve a luz em cima e faz sombra por baixo. Carregado, desce: a sombra passa para dentro.
  primary: {
    backgroundImage: { default: 'linear-gradient(#ffffff2e, #ffffff00 56%)', ':disabled': 'none' }, boxShadow: { default: 'var(--brilho)', ':active': 'inset 0 1px 3px #0005', ':disabled': 'none' },
    backgroundColor: { default: c.act, ':hover:not(:disabled)': c.actHover, ':disabled': c.hover },
    color: { default: c.onAct, ':disabled': c.muted },
  },
  secondary: {
    boxShadow: { default: 'var(--macio)', ':active': 'var(--cava)', ':disabled': 'none' },
    backgroundColor: { default: c.hover, ':hover:not(:disabled)': c.edge }, color: { default: c.ink, ':disabled': c.muted },
  },
  text: { backgroundColor: { default: 'transparent', ':hover': c.hover }, color: { default: c.muted, ':hover': c.ink }, paddingInline: 10 },
  /** O principal quando se repete em cada linha: azul, mas baixo, para o azul forte continuar a ser um só. */
  soft: { boxShadow: { default: 'var(--macio)', ':active': 'var(--cava)', ':disabled': 'none' }, backgroundColor: { default: c.soft, ':hover:not(:disabled)': c.edge, ':disabled': c.hover }, color: { default: c.link, ':disabled': c.muted } },
  tint: { color: c.link },
  // Principal a azul, secundário cinzento, sim a verde e não a vermelho. `danger` é o vermelho suave, para o que vai repetido em listas.
  yes: { backgroundImage: { default: 'linear-gradient(#ffffff24, #ffffff00 56%)', ':disabled': 'none' }, boxShadow: { default: 'var(--brilho)', ':active': 'inset 0 1px 3px #0005', ':disabled': 'none' }, backgroundColor: { default: say.yes, ':hover:not(:disabled)': say.yesHover, ':disabled': c.hover }, color: { default: c.onSolid, ':disabled': c.muted } },
  no: { backgroundImage: { default: 'linear-gradient(#ffffff24, #ffffff00 56%)', ':disabled': 'none' }, boxShadow: { default: 'var(--brilho)', ':active': 'inset 0 1px 3px #0005', ':disabled': 'none' }, backgroundColor: { default: say.no, ':hover:not(:disabled)': say.noHover, ':disabled': c.hover }, color: { default: c.onSolid, ':disabled': c.muted } },
  danger: { backgroundColor: { default: say.noSoft, ':disabled': c.hover }, color: { default: c.danger, ':disabled': c.muted } },
  bad: { color: c.danger },
  small: { minHeight: { default: 32, [TOUCH]: 36 }, paddingBlock: 6, paddingInline: 12, fontSize: 13 },
  full: { width: '100%' },
  // O recorte encolhe o botão até ficar uma barra; em repouso é maior do que ele, para não cortar o foco.
  morph: { position: 'relative', clipPath: 'inset(-6px round 99px)' },
  bar: { backgroundImage: 'none', boxShadow: 'none', clipPath: 'inset(calc(50% - 5px) 0px round 5px)', color: { default: 'transparent', ':disabled': 'transparent' }, backgroundColor: { default: c.edge, ':hover': c.edge, ':disabled': c.edge }, cursor: 'progress' },
  barFill: { position: 'absolute', inset: 0, backgroundColor: c.solid, transformOrigin: 'left', transitionProperty: 'transform', transitionDuration: '340ms', transitionTimingFunction: ease.out },
  barAt: (scale: string) => ({ transform: scale }),
  barSweep: { right: 'auto', width: '34%', animationName: sweep, animationDuration: '1s', animationTimingFunction: 'ease-in-out', animationIterationCount: 'infinite' },
  icon: {
    justifyContent: 'center',
    position: 'relative', flexShrink: 0, display: 'grid', placeItems: 'center', width: 40, height: 40, /* Ao toque responde em 48 pontos, sem crescer no que se vê. */ '::before': { content: '""', position: 'absolute', inset: -4 }, borderRadius: '50%', color: c.second,
    backgroundColor: { default: 'transparent', ':hover': c.hover },
    transitionProperty: 'background-color, color, scale', transitionDuration: { default: '220ms, 220ms, 440ms', ':active': '220ms, 220ms, 140ms' }, transitionTimingFunction: `${ease.out}, ${ease.out}, ${ease.spring}`, scale: { default: null, ':active:not(:disabled)': 0.92 },
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2,
  },
  count: {
    position: 'absolute', top: 3, right: 1, minWidth: 19, height: 19, paddingInline: 4, borderWidth: 2, borderStyle: 'solid', borderColor: c.deck,
    borderRadius: 99, backgroundColor: c.solid, color: c.onSolid, fontSize: 12, fontWeight: 700, lineHeight: '15px', display: 'grid', placeItems: 'center',
  },
  avatarBox: { position: 'relative', flexShrink: 0, display: 'block', width: 'fit-content' },
  avatar: {
    display: 'grid', placeItems: 'center', overflow: 'hidden', borderRadius: '50%', fontWeight: 700, letterSpacing: '-.04em', userSelect: 'none',
    objectFit: 'cover', fontFamily: font.big, backgroundImage: 'linear-gradient(160deg, light-dark(#ffffff8c, #ffffff1f), transparent 64%)', boxShadow: 'inset 0 1px 1px light-dark(#ffffffb3, #ffffff3d), inset 0 -2px 4px #0000001a',
  },
  square: { borderRadius: '28%' },
  size: (px: number) => ({ width: px, height: px, fontSize: Math.max(11, Math.round(px * 0.4)) }),
  dot: { borderRadius: '50%', backgroundColor: c.live },
  // Em direto: um aro à volta da cara e, quando ela é grande que chegue, a palavra por baixo.
  air: { outlineWidth: 2, outlineStyle: 'solid', outlineColor: 'light-dark(#c8203a, #ff6b7f)', outlineOffset: 2 },
  airWord: { position: 'absolute', zIndex: 1, left: '50%', bottom: -8, translate: '-50% 0', paddingInline: 6, borderRadius: 99, backgroundColor: '#c8203a', color: '#ffffff', fontSize: 12, fontWeight: 700, lineHeight: '16px', letterSpacing: 0, whiteSpace: 'nowrap' },
  // Cada secção é um cartão pousado na mesa.
  card: { borderRadius: 16, backgroundColor: 'var(--folha)', backgroundImage: 'var(--reflexo)', boxShadow: 'var(--pousa)' },
  field: { display: 'grid', gap: 8, fontSize: 13, fontWeight: 600, lineHeight: 1.4, color: c.second },
  hint: { fontSize: 13, fontWeight: 400, color: c.muted },
  input: {
    width: '100%', minHeight: 44, paddingBlock: 10, paddingInline: 12, borderWidth: 1, borderStyle: 'solid', borderRadius: 16,
    borderColor: { default: c.rule, ':hover': c.field, ':focus-visible': c.link }, backgroundColor: { default: c.hover, ':focus-visible': c.paper }, color: c.ink,
    fontSize: 16, fontWeight: 400, lineHeight: 1.45, outline: 'none', boxShadow: { default: 'var(--cava)', ':focus-visible': `0 0 0 4px ${c.soft}` }, transitionProperty: 'border-color, box-shadow', transitionDuration: '320ms', transitionTimingFunction: ease.out,
    '::placeholder': { color: c.faint, opacity: 1 },
  },
  area: { resize: 'vertical', minHeight: 96 },
  heading: { display: 'flex', /* O atalho fica na linha do título, mesmo com letra grande. */ flexWrap: { default: 'wrap', [bp.phone]: 'nowrap' }, alignItems: 'center', justifyContent: 'space-between', gap: '4px 12px', minHeight: 28 },
  h2: { fontSize: { default: 25, [bp.phone]: 20 }, minWidth: 0, fontWeight: 700, lineHeight: 1.16, letterSpacing: '-.033em', color: c.ink },
  h2Small: { fontSize: 20, letterSpacing: '-.025em' },
  empty: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16, paddingBlock: 24, paddingInline: 24, color: c.muted, fontSize: 16, lineHeight: 1.45 },
  emptyText: { maxWidth: '44ch', textWrap: 'pretty' },
  emptyAction: { flexShrink: 0 },
  figure: { fontFamily: font.figures, fontWeight: 600, fontVariantNumeric: 'tabular-nums' },
  hideOnPhone: { display: { default: 'inline-flex', [bp.phone]: 'none' } },
});

// Cor de identidade: seis tons claros, com a letra funda no mesmo matiz; à noite, o contrário. Reconhece-se cada pessoa sem pesar na página.
const faces = stylex.create({
  t0: { backgroundColor: 'light-dark(oklch(0.9 0.055 262), oklch(0.37 0.08 262))', color: 'light-dark(oklch(0.4 0.14 262), oklch(0.92 0.05 262))', '--letra': 'light-dark(oklch(0.4 0.14 262), oklch(0.92 0.05 262))' },
  t1: { backgroundColor: 'light-dark(oklch(0.9 0.055 300), oklch(0.37 0.08 300))', color: 'light-dark(oklch(0.4 0.14 300), oklch(0.92 0.05 300))', '--letra': 'light-dark(oklch(0.4 0.14 300), oklch(0.92 0.05 300))' },
  t2: { backgroundColor: 'light-dark(oklch(0.9 0.055 8), oklch(0.37 0.08 8))', color: 'light-dark(oklch(0.4 0.14 8), oklch(0.92 0.05 8))', '--letra': 'light-dark(oklch(0.4 0.14 8), oklch(0.92 0.05 8))' },
  t3: { backgroundColor: 'light-dark(oklch(0.9 0.055 52), oklch(0.37 0.08 52))', color: 'light-dark(oklch(0.4 0.13 52), oklch(0.92 0.05 52))', '--letra': 'light-dark(oklch(0.4 0.13 52), oklch(0.92 0.05 52))' },
  t4: { backgroundColor: 'light-dark(oklch(0.9 0.055 160), oklch(0.37 0.065 160))', color: 'light-dark(oklch(0.4 0.1 160), oklch(0.92 0.05 160))', '--letra': 'light-dark(oklch(0.4 0.1 160), oklch(0.92 0.05 160))' },
  t5: { backgroundColor: 'light-dark(oklch(0.9 0.055 222), oklch(0.37 0.065 222))', color: 'light-dark(oklch(0.4 0.1 222), oklch(0.92 0.05 222))', '--letra': 'light-dark(oklch(0.4 0.1 222), oklch(0.92 0.05 222))' },
});
/** Os mesmos matizes, cheios: servem de papel às histórias e às capas. O branco lê-se bem em todos. */
const papers = stylex.create({
  t0: { backgroundColor: 'light-dark(oklch(0.52 0.17 262), oklch(0.38 0.11 262))', color: '#ffffff' },
  t1: { backgroundColor: 'light-dark(oklch(0.52 0.16 300), oklch(0.38 0.1 300))', color: '#ffffff' },
  t2: { backgroundColor: 'light-dark(oklch(0.52 0.16 8), oklch(0.38 0.1 8))', color: '#ffffff' },
  t3: { backgroundColor: 'light-dark(oklch(0.52 0.13 52), oklch(0.38 0.08 52))', color: '#ffffff' },
  t4: { backgroundColor: 'light-dark(oklch(0.52 0.1 160), oklch(0.38 0.06 160))', color: '#ffffff' },
  t5: { backgroundColor: 'light-dark(oklch(0.52 0.1 222), oklch(0.38 0.06 222))', color: '#ffffff' },
});
const FACES = [faces.t0, faces.t1, faces.t2, faces.t3, faces.t4, faces.t5] as const;
export const PAPERS = [papers.t0, papers.t1, papers.t2, papers.t3, papers.t4, papers.t5] as const;

type Variant = 'primary' | 'soft' | 'secondary' | 'text' | 'danger' | 'yes' | 'no';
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
      {done ? <Drawn /> : icon && <Icon as={icon} size={18} style={tint && s.tint} />}{variant === 'primary' && !full ? <span data-rotulo-solto>{children}</span> : children}
      {progress != null && <span role="progressbar" aria-label={t('Progresso')} {...(progress !== true && { 'aria-valuenow': Math.round(progress * 100) })} {...stylex.props(s.barFill, progress === true ? s.barSweep : s.barAt(`scaleX(${progress})`))} />}
    </button>
  );
}

/** Ligação que prepara o código e os dados do destino quando se aponta ou carrega nela. */
export function Go({ to, style, ground, ...rest }: Omit<LinkProps, 'style' | 'to'> & { to: string; style?: StyleXStyles; /** Desenho da capa, com `data-mar`. */ ground?: CSSProperties | undefined }) {
  // Quem publicou sem nome não tem página: fica o texto, sem ligação.
  if (to === NO_PAGE) return <span {...stylex.props(style)} {...(ground && { style: ground })}>{rest.children}</span>;
  const ready = () => prefetch(to);
  // Trocar de conversa com a lista ao lado não é mudar de página.
  const same = to.startsWith('/mensagens/') && matchMedia('(min-width: 761px)').matches;
  return <Link to={to} viewTransition={!same} onPointerEnter={ready} onPointerDown={ready} onFocus={ready} {...rest} {...stylex.props(style)} {...(ground && { style: ground })} />;
}
export function GoButton({ variant = 'secondary', small, full, icon, style, children, to }: Look & { to: string }) {
  return (
    <Go data-ui-chrome to={to} {...(variant === 'primary' && !full && magnet)} style={[s.btn, (variant === 'yes' || variant === 'no') && s.primary, s[variant], small && s.small, full && s.full, style]}>
      {icon && <Icon as={icon} size={18} />}{variant === 'primary' && !full ? <span data-rotulo-solto>{children}</span> : children}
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

export type Face = Pick<Person, 'name' | 'tone' | 'photo' | 'floor'> & { id?: string; online?: boolean };
/** Os seis tamanhos de uma cara. O maior é o das capas: perfil, comunidade, nós dois. */
export type FaceSize = 24 | 28 | 32 | 40 | 48 | 60 | 64 | 80 | 96 | 128;
export function Avatar({ who, size = 40, square, presence, seal, px = 22, gap = 3, up, shut }: { who: Face; size?: FaceSize; square?: boolean; presence?: boolean; /** O que se encosta à borda, com `px` de diâmetro. */ seal?: ReactNode; px?: number; gap?: number; up?: boolean; /** O selo está escondido: a cara fica inteira. */ shut?: boolean }) {
  const lit = lives.use(), /* Só onde se diria que está cá, e em grande que chegue: numa pilha de caras, o aro tapava as vizinhas. */ air = !!presence && size > 39 && !square && !seal && !!lit[who.id ?? ''], here = !air && presence && who.online && (!seal || shut), shape = stylex.props(s.avatar, FACES[who.tone] ?? FACES[0], square && s.square, s.size(size), air && s.air), src = useMediaUrl(who.photo);
  // A cara abre-se à volta do que leva encostado: assenta bem em qualquer fundo, sem um anel a fingir a cor dele.
  const mark = { size, px, gap, square, up }, dot = { size, px: size / 4, gap: 2 }, cut = here ? dot : seal && !shut ? mark : undefined;
  const look = cut ? { ...shape, style: { ...shape.style, clipPath: bite(cut) } } : shape;
  return (
    <span data-cara {...stylex.props(s.avatarBox)}>
      {who.id === ANON ? <span aria-hidden {...look}><Icon as={HatGlasses} size={size * 0.6} /></span> : src ? <img src={src} alt="" loading="lazy" {...look} /> : <span aria-hidden {...look} data-iniciais={size < 28 ? initials(who.name)[0] : initials(who.name)} />}
      {here && <span data-dica={t('Por cá agora')} {...stylex.props(s.dot)} style={spot(dot)} />}{seal && <span data-selo style={spot(mark)}>{seal}</span>}{air && <b data-direto data-dica={t('Em direto')} {...stylex.props(s.airWord)}>{t('Direto')}</b>}
    </span>
  );
}

export function Card({ as: As = 'section', style, children, label, ...rest }: { as?: 'section' | 'article' | 'div'; style?: StyleXStyles; children: ReactNode; label?: string; 'data-ficha'?: string; 'data-tres'?: string | undefined; /** O desenho próprio deste cartão, em palco.css ou no ficheiro da página. */ 'data-peca'?: string | undefined }) {
  return <As aria-label={label} {...rest} {...stylex.props(rest['data-peca']?.includes('preto') && deckTheme, s.card, style)}>{children}</As>;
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
      {image ? <img src={image} alt="" width={100} height={100} loading="lazy" decoding="async" /> : <span aria-hidden className="vz-sinal"><Icon as={icon} size={28} /></span>}
      <div className="vz-diz"><h2 {...stylex.props(s.h2)}>{title}</h2>
        {children && <p {...stylex.props(s.emptyText)}>{children}</p>}</div>
      {action && <div {...stylex.props(s.emptyAction)}>{action}</div>}
    </div>
  );
}
export const Figure = ({ children, style }: { children: ReactNode; style?: StyleXStyles }) => <span {...stylex.props(s.figure, style)}>{children}</span>;
export const hideOnPhone = s.hideOnPhone;
/** Alarga a zona de toque de uma ligação pequena sem mexer no que se vê. */
export const reach = stylex.create({ on: { position: 'relative', '::after': { content: '""', position: 'absolute', inset: '-9px -7px' } } }).on;
