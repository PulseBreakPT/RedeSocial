import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router';
import { BRAND } from '../brand';
import { deckTheme } from '../theme/themes';
import { bp, c, ease, font } from '../theme/tokens.stylex';
import { t } from '../lib/i18n';
import { motor } from '../lib/motor';
import { Go, Icon, PAPERS, reach } from '../ui/controls';
import { Photo } from '../ui/media';
import { still, useGlide } from '../ui/motion';
import { Rich } from '../ui/Rich';
import './cover.css';
import '../pages/social.css';

/** Daqui para baixo, o nome e os botões de um perfil já não cabem na mesma linha. */
const SNUG = '@media (max-width: 900px)';
const PAD = 'clamp(16px, 4.6vw - 4px, 40px)', WIDE = { default: 1260, [bp.huge]: 1560 } as const;
const s = stylex.create({
  // Continua por trás da folha, para os cantos dela mostrarem a mesma moldura, sem emenda.
  frame: { flexShrink: 0, paddingBottom: { default: 24, [bp.phone]: 16 }, marginBottom: { default: -24, [bp.phone]: -16 }, backgroundColor: c.deck, color: c.ink },
  frameOff: { display: { default: 'block', [bp.compact]: 'none' } },
  head: { width: '100%', maxWidth: WIDE, color: c.ink, marginInline: 'auto', paddingInline: PAD, paddingTop: { default: 14, [bp.phone]: 6, [bp.short]: 0 }, paddingBottom: 'clamp(16px, 1.8vw, 22px)' },
  headTabs: { paddingBottom: 0 }, tabRow: { display: 'flex', alignItems: 'center', gap: 4 }, tabEnd: { flexShrink: 0, marginTop: { default: 8, [bp.phone]: 12, [bp.short]: 8 }, marginRight: { default: 0, [bp.phone]: -10 } },
  // O início cumprimenta em voz mais baixa no telemóvel, para as histórias subirem.
  // No telemóvel, o que se diz por baixo do nome passa para o lado: o feed sobe uma linha.
  leanWords: { display: { default: 'block', [bp.phone]: 'flex' }, flexGrow: 1, alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  lean: { minHeight: { default: 52, [bp.phone]: 0, [bp.short]: 0 } }, leanH1: { fontSize: { default: 39, [bp.compact]: 31, [bp.phone]: 25, [bp.short]: 25 } },
  // Quando o título e os botões não cabem lado a lado, os botões descem inteiros.
  top: { display: 'flex', flexWrap: { default: 'nowrap', [bp.phone]: 'wrap' }, alignItems: 'center', justifyContent: 'space-between', gap: { default: 16, [bp.phone]: 12 }, minHeight: { default: 48, [bp.phone]: 44, [bp.short]: 44 } },
  // Com avatar (perfis e grupos), em ecrã estreito os botões passam para baixo do nome.
  topLead: { rowGap: 16 },
  // Capa: a cara assenta sobre ela e o nome fica logo por baixo.
  cover: { position: 'relative', display: 'flex', alignItems: 'center', minHeight: { default: 236, [bp.phone]: 172, [bp.short]: 120 }, overflow: 'hidden', borderRadius: { default: 24, [bp.phone]: 0 }, marginInline: { default: 0, [bp.phone]: `calc(${PAD} * -1)` }, marginTop: { default: 0, [bp.phone]: -6 }, backgroundColor: c.deck2, backgroundImage: 'radial-gradient(75% 120% at 88% -12%, #ffffff33, transparent 62%), linear-gradient(transparent 30%, #14171fb3)', boxShadow: { default: 'inset 0 0 0 1px #ffffff14', [bp.phone]: 'none' }, paddingInline: { default: 32, [bp.phone]: PAD }, maskImage: { default: 'none', [bp.phone]: 'linear-gradient(#000 48%, transparent)' }, paddingTop: { default: 28, [bp.phone]: 18, [bp.short]: 14 }, paddingBottom: { default: 76, [bp.phone]: 68, [bp.short]: 60 } }, coverPhoto: { position: 'absolute', inset: 0 },
  coverSay: { position: 'relative', zIndex: 1, maxWidth: '26ch', color: '#ffffff', fontFamily: font.big, fontSize: { default: 31, [bp.phone]: 20 }, fontWeight: 700, lineHeight: 1.2, letterSpacing: '-.045em', textWrap: 'balance', overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical', overflow: 'hidden', paddingBottom: '.14em', whiteSpace: 'pre-line' }, coverLong: { maxWidth: '56ch', fontSize: { default: 20, [bp.phone]: 16 }, fontWeight: 600, lineHeight: 1.35, letterSpacing: '-.02em' },
  coverTop: { alignItems: 'flex-start', flexWrap: { default: 'nowrap', [SNUG]: 'wrap' } }, coverTitle: { flexBasis: { default: 'auto', [SNUG]: '100%' }, alignItems: 'flex-start', gap: { default: 24, [bp.phone]: 12 }, flexDirection: { default: 'row', [bp.phone]: 'column' }, paddingLeft: { default: 24, [bp.phone]: 0 } }, coverLead: { position: 'relative', zIndex: 1, marginTop: { default: -56, [bp.phone]: -68 }, marginLeft: { default: 0, [bp.phone]: -4 }, padding: 4, backgroundColor: c.deck }, round: { borderRadius: '50%' }, square: { borderRadius: 24 }, coverText: { flexGrow: 1, width: { default: 'auto', [bp.phone]: '100%' }, paddingTop: { default: 14, [bp.phone]: 0 } }, coverActions: { paddingTop: { default: 18, [SNUG]: 0 }, marginLeft: { default: 0, [SNUG]: 178, [bp.phone]: 0 }, width: { default: 'auto', [bp.phone]: '100%' } },
  title: { display: 'flex', alignItems: 'center', gap: 24, flexGrow: 1, flexBasis: { default: 0, [bp.phone]: 'auto' }, minWidth: 0 }, words: { minWidth: 0 }, wordsRow: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12 }, subBeside: { fontSize: 14 },
  titleLead: { flexBasis: { default: 'auto', [bp.phone]: '100%' } },
  trail: { display: 'flex', flexWrap: 'wrap', marginBottom: 4 }, crumb: { display: 'flex', alignItems: 'center', gap: 8, paddingRight: 6, color: c.muted, fontSize: 14 }, crumbLink: { fontWeight: 600, textDecorationLine: { default: 'none', ':hover': 'underline' }, color: { default: c.muted, ':hover': c.ink } },
  h1: { fontSize: { default: 25, [bp.compact]: 25, [bp.phone]: 25, [bp.short]: 25 }, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-.05em', textWrap: 'balance', overflowWrap: 'break-word' },
  sub: { marginTop: { default: 6, [bp.phone]: 4 }, color: c.muted, fontSize: { default: 16, [bp.phone]: 14 }, textWrap: 'pretty', maxWidth: '64ch' },
  quiet: { color: c.faint, display: 'inline-block' }, actions: { display: 'flex', flexShrink: 0, flexWrap: 'wrap', maxWidth: '100%', alignItems: 'center', gap: 8 },
  tabs: { position: 'relative', flexGrow: 1, display: 'flex', gap: 2, marginTop: { default: 8, [bp.phone]: 12, [bp.short]: 8 }, marginInline: { default: -12, [bp.phone]: -16 }, paddingInline: { default: 12, [bp.phone]: 16 }, overflowX: 'auto', scrollbarWidth: 'none', paddingBottom: 2, marginBottom: -2 },
  tabsCut: { minWidth: 0, marginRight: 0, paddingRight: 0, maskImage: 'linear-gradient(90deg, #000 calc(100% - 28px), transparent)' },
  tab: {
    position: 'relative', flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 44, paddingInline: { default: 16, [bp.phone]: 12 },
    borderRadius: '12px 12px 0 0', fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap', transitionProperty: 'color', transitionDuration: '260ms',
    color: { default: c.muted, ':hover': c.ink }, backgroundColor: { default: 'transparent', ':hover': c.deck2 },
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.ink, outlineOffset: -4,
  },
  count: { minWidth: 20, paddingBlock: 4, paddingInline: 6, borderRadius: 99, fontSize: 12, fontWeight: 700, lineHeight: 1, textAlign: 'center', backgroundColor: c.deck3, color: c.ink },
  sheet: { flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column', backgroundColor: c.wash, color: c.ink },
  under: { position: 'relative', flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }, alone: { backgroundColor: 'var(--m)' },
  inner: {
    display: 'flex', flexDirection: 'column', flexGrow: 1, width: '100%', maxWidth: WIDE, marginInline: 'auto', paddingInline: { default: 16, [bp.phone]: 0 }, paddingTop: { default: 14, [bp.phone]: 4 },
    paddingBottom: { default: 56, [bp.compact]: 'calc(112px + env(safe-area-inset-bottom))' },
  },
});
const on = stylex.create({
  tab: { backgroundColor: { default: 'transparent', ':hover': 'transparent' }, fontWeight: 700 },
  pill: {
    position: 'absolute', left: 0, top: 0, opacity: 0, pointerEvents: 'none',
    transitionProperty: 'translate, width', transitionDuration: '240ms', transitionTimingFunction: ease.out,
    '::after': { content: '""', position: 'absolute', bottom: 0, insetInline: 12, height: 3, backgroundColor: c.link, borderRadius: 99 },
  },
  count: { backgroundColor: c.solid, color: c.onSolid },
  icon: { color: 'light-dark(#2a5cea, #a0b6f6)' },
});

export interface Tab<T extends string> { id: T; label: string; icon?: LucideIcon; count?: number }
interface PageProps<T extends string> {
  title: string; /** O que se lê no topo, se não for o nome da página: a parte forte e a parte calma. */ say?: [string, string]; /** Caminho até aqui, do mais geral para o mais próximo. */ trail?: [string, string][]; sub?: ReactNode; /** Com capa: o que fica logo por baixo do nome, e ao lado da cara no telemóvel. */ beside?: ReactNode; lead?: ReactNode; /** Capa larga no topo, com `lead` por cima dela. */ cover?: ReactNode; square?: boolean; actions?: ReactNode; above?: ReactNode; children: ReactNode; style?: StyleXStyles;
  /** Com capa: a cara pequena que fica na faixa quando o nome sai por cima. */ mini?: ReactNode; /** O gesto principal, sempre à mão nessa faixa. */ miniAct?: ReactNode; /** A cor de quem é, em luz na moldura. */ tint?: number; tabs?: Tab<T>[]; tab?: T; onTab?: (id: T) => void;
  /** No telemóvel o título é mais pequeno, para o que vem em `above` subir. */ lean?: boolean; /** À direita dos separadores. */ tabEnd?: ReactNode;
  /** Em ecrãs pequenos esconde o título, para o conteúdo ocupar tudo (uma conversa aberta). */
  hideHead?: boolean; /** No computador não há título por cima: a página traz o seu, dentro da coluna. */ bare?: boolean;
}

/** A imagem escolhida pela pessoa tem prioridade sobre a ilustração e o desenho. */
export const Cover = ({ photo, say, tone, backdrop, children }: { backdrop?: CSSProperties | undefined; photo?: string | undefined; say?: string | undefined; tone: number; children?: ReactNode }) => <div data-cobre data-desenho={backdrop && '--chao' in backdrop ? '' : undefined} {...(!photo && { 'data-mar': 'capa', style: backdrop })} {...stylex.props(s.cover, !photo && PAPERS[tone])}>{photo ? <div data-capa {...stylex.props(s.coverPhoto)}><Photo id={photo} lazy={false} /></div> : say ? <p {...stylex.props(s.coverSay, say.length > 90 && s.coverLong)}><Rich text={say} /></p> : children}</div>;
const cls = (name: string, p: { className?: string }) => ({ ...p, className: `${name} ${p.className ?? ''}`.trim() });
const HUES = [258, 325, 32, 75, 155, 210];
/** Página: título e separadores na moldura, trabalho na folha encostada a ela, um tom acima. */
export function Page<T extends string = string>({ title, say, trail, sub, beside, lead, cover, square, actions, above, children, tabs, tab, onTab, tabEnd, style, lean, hideHead, bare, mini, miniAct, tint }: PageProps<T>) {
  const body = useRef<HTMLDivElement>(null), turn = (id: T) => { const el = body.current, i = (k?: T) => tabs?.findIndex((x) => x.id === k) ?? 0; if (motor.swap && el && id !== tab) motor.swap(el, i(id) - i(tab), () => onTab?.(id)); else onTab?.(id); };
  const under = sub && !lead && !lean && title.length < 18;
  const [, at = '', deep] = useLocation().pathname.split('/'), flat = !cover && !lead && !lean && !deep && !hideHead;
  // No telemóvel, as páginas principais não gastam uma linha com o nome: ele e os botões sobem para a barra.
  const [bar, setBar] = useState<[Element, Element | null]>();
  useLayoutEffect(() => { const phone = matchMedia('(max-width: 640px)'), put = () => { const a = document.getElementById('topo-nome'), b = document.getElementById('topo-gestos'); setBar((flat || lean) && phone.matches && a && (b || lean) ? [a, b] : undefined); }; put(); phone.addEventListener('change', put); return () => phone.removeEventListener('change', put); }, [flat, lean, at]);
  useEffect(() => { document.title = `${title} | ${BRAND}`; }, [title]);
  // No Início, no telemóvel, os separadores sobem para a barra: a primeira publicação aparece mais cedo.
  const row = tabs && <TabRow now={tab} label={t('Vistas de {title}', { title })} cut={!!tabEnd}>
              {tabs.map((t) => {
                const current = t.id === tab;
                return (
                  <TabButton key={t.id} current={current} onClick={() => turn(t.id)}>
                    {t.icon && <Icon as={t.icon} size={18} style={current && on.icon} />}{t.label}
                    {!!t.count && <span {...stylex.props(s.count, current && on.count)}>{t.count}</span>}
                  </TabButton>
                );
              })}
            </TabRow>;
  return (
    <>
      {cover && <div data-compacta hidden><button type="button" aria-label={`${title}, ${t('voltar ao topo')}`} onClick={() => scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' })}>{mini}<b>{title}</b></button>{miniAct && <span className="c-faz">{miniAct}</span>}</div>}
      {bar && lean && createPortal(row, bar[0])}{bar && !lean && createPortal(<><h1 data-ui-chrome className="c-h1"><span>{title}</span></h1>{sub && <div className="c-sub">{sub}</div>}</>, bar[0])}{bar?.[1] && actions && createPortal(<div className="c-gestos">{actions}</div>, bar[1])}
      <header data-moldura data-area={at} data-inicio={lean ? '' : undefined} data-rasa={bar && !lean ? '' : undefined} data-recolhe={bare ? '' : undefined} style={cover ? tint === undefined ? undefined : { '--ceu': `oklch(.66 .13 ${HUES[tint]})` } as CSSProperties : undefined} {...stylex.props(deckTheme, s.frame, hideHead && s.frameOff)}>
        <div {...stylex.props(s.head, tabs && s.headTabs)}>
          {cover}
          {(!bar || lean) && <div data-cabecalho {...stylex.props(!!cover && deckTheme, s.top, !!lead && s.topLead, !!cover && s.coverTop, lean && s.lean)}>
            <div data-ficha={cover ? '' : undefined} {...stylex.props(s.title, !!lead && s.titleLead, !!cover && s.coverTitle)}>
              {lead && <span data-lead style={{ viewTransitionName: 'cara', display: 'block', flexShrink: 0 }} {...stylex.props(!!cover && [s.coverLead, square ? s.square : s.round])}>{lead}</span>}
              <div {...cls(cover ? 'c-diz' : '', stylex.props(s.words, !!cover && s.coverText, lean && s.leanWords, !!under && s.wordsRow))}>{trail && <nav aria-label={t('Caminho')}><ol {...stylex.props(s.trail)}>{trail.map(([name, to]) => <li key={to} {...stylex.props(s.crumb)}><Go to={to} style={[s.crumbLink, reach]}>{name}</Go><Icon as={ChevronRight} size={14} /></li>)}</ol></nav>}<h1 data-ui-chrome={flat || lean && !deep && !cover && !lead ? '' : undefined} {...stylex.props(s.h1, lean && s.leanH1)}>{say ? <>{say[0]} <span {...stylex.props(s.quiet)}>{say[1]}</span></>: cover ? <span className="m-titulo"><span>{title}</span></span> : title}</h1>{beside && <div className="c-lado" style={{ '--c-calma': c.muted } as CSSProperties}>{beside}</div>}{sub && <div {...stylex.props(s.sub, !!under && s.subBeside)}>{sub}</div>}</div>
            </div>
            {actions && <div data-dividir={cover ? '' : undefined} {...stylex.props(s.actions, !!cover && s.coverActions)}>{actions}</div>}
          </div>}
          {above}
          {tabs && (<div data-vistas {...stylex.props(s.tabRow)}>
            {!(bar && lean) && row}{tabEnd && <div {...stylex.props(s.tabEnd)}>{tabEnd}</div>}</div>
          )}
        </div>
      </header>
      <div {...stylex.props(s.under, (hideHead || bare) && s.alone)}><div data-mesa {...stylex.props(s.sheet)}><div ref={body} data-corpo {...stylex.props(s.inner, style)}>{children}</div></div></div>
    </>
  );
}

/** Botão que no telemóvel mostra só o ícone; o nome continua lá para quem ouve. */
export const tight = stylex.create({ on: { fontSize: { default: 14, [bp.phone]: 0 }, gap: { default: 8, [bp.phone]: 0 }, paddingInline: { default: 16, [bp.phone]: 12 } } }).on;
const sheetInk = stylex.create({ on: { color: { default: 'light-dark(#14171f, #f4f6f9)', ':hover': 'light-dark(#14171f, #f4f6f9)' } } });
function TabRow({ label, cut, now, children }: { label: string; cut: boolean; now: string | undefined; children: ReactNode }) {
  const { box, pill } = useGlide<HTMLDivElement>('[aria-pressed=true]');
  // Quando não cabem todos, o escolhido fica ao centro, longe da margem que esbate.
  const was = useRef(now); useEffect(() => { const el = box.current, on = el?.querySelector<HTMLElement>('[aria-pressed=true]'); if (el && on && el.scrollWidth > el.clientWidth) el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2, behavior: was.current === now || still() ? 'auto' : 'smooth' }); was.current = now; }, [box, now]);
  return <div ref={box} role="group" data-separadores aria-label={label} {...stylex.props(s.tabs, cut && s.tabsCut)}><span ref={pill} data-dia aria-hidden {...stylex.props(deckTheme, on.pill)} />{children}</div>;
}
function TabButton({ current, onClick, children }: { current: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" data-dia={current || undefined} aria-pressed={current} onClick={onClick} {...stylex.props(current && deckTheme, s.tab, current && on.tab, current && sheetInk.on)}>{children}</button>;
}
/** Enquanto não chega: a mesma capa e a mesma altura, para a página não saltar quando chegar. */
export const Opening = ({ title, size = 128, square, children }: { title: string; size?: number; square?: boolean; children: ReactNode }) => <Page title={title} square={square} cover={<Cover tone={0} />} lead={<div style={{ width: size, height: size }} />} sub=" " actions={<div style={{ height: 44 }} />}>{children}</Page>;
