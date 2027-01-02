import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { ArrowLeft, type LucideIcon } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router';
import { BRAND } from '../brand';
import { deckTheme } from '../theme/themes';
import { bp, c } from '../theme/tokens.stylex';
import { t } from '../lib/i18n';
import { motor } from '../lib/motor';
import { Go, Icon, PAPERS } from '../ui/controls';
import { Photo } from '../ui/media';
import { still, useGlide, useMark } from '../ui/motion';
import './cover.css';
import '../pages/social.css';

const PAD = 'var(--margem)', WIDE = { default: 1260, [bp.huge]: 1560 } as const;
const s = stylex.create({
  frame: { flexShrink: 0, color: c.ink },
  frameOff: { display: { default: 'block', [bp.compact]: 'none' } },
  head: { width: '100%', maxWidth: WIDE, color: c.ink, marginInline: 'auto', paddingInline: PAD, paddingTop: { default: 12, [bp.phone]: 4, [bp.short]: 0 }, paddingBottom: 12 },
  headTabs: { paddingBottom: 0 }, tabRow: { display: 'flex', alignItems: 'center', gap: 4 }, tabEnd: { flexShrink: 0, marginRight: { default: 0, [bp.phone]: -12 }, paddingBottom: { default: 8, [bp.phone]: 8 } },
  // Quando o título e os botões não cabem lado a lado, os botões descem inteiros.
  top: { display: 'flex', flexWrap: { default: 'nowrap', [bp.phone]: 'wrap' }, alignItems: 'center', justifyContent: 'space-between', gap: { default: 12, [bp.phone]: 8 }, minHeight: { default: 40, [bp.phone]: 40, [bp.short]: 40 } },
  // Capa: ocupa a entrada toda, por trás da barra. O resto está em entrada.css, que só chega com as páginas que a têm.
  cover: { position: 'absolute', inset: 0, overflow: 'hidden', backgroundColor: c.deck2 }, coverPhoto: { position: 'absolute', inset: 0 }, coverText: { flexGrow: 1 },
  title: { display: 'flex', alignItems: 'center', gap: 16, flexGrow: 1, flexBasis: { default: 0, [bp.phone]: 'auto' }, minWidth: 0 }, words: { minWidth: 0 }, wordsRow: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 }, subBeside: { fontSize: 14 },
  titleLead: { flexBasis: { default: 'auto', [bp.phone]: '100%' } },
  // No telemóvel, a seta de voltar já diz de onde se veio.
  trail: { display: { default: 'block', [bp.phone]: 'none' }, flexShrink: 0, marginRight: -8 }, back: { display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: 99, color: c.ink, backgroundColor: { default: 'var(--veu1)', ':hover': 'var(--veu2)' } },
  h1: { fontSize: { default: 31, [bp.compact]: 25, [bp.short]: 25 }, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-.05em', textWrap: 'balance', overflowWrap: 'break-word' },
  sub: { marginTop: { default: 4, [bp.phone]: 4 }, color: c.muted, fontSize: { default: 16, [bp.phone]: 14 }, textWrap: 'pretty', maxWidth: '64ch' },
  quiet: { color: c.faint, display: 'inline-block' }, actions: { display: 'flex', flexShrink: 0, flexWrap: 'wrap', maxWidth: '100%', alignItems: 'center', gap: 8 },
  tabs: { position: 'relative', flexGrow: 1, display: 'flex', gap: 4, marginInline: { default: 0, [bp.phone]: -16 }, paddingInline: { default: 0, [bp.phone]: 16 }, overflowX: 'auto', scrollbarWidth: 'none', paddingBlock: { default: '4px 12px', [bp.phone]: '4px 8px' } },
  tabsCut: { minWidth: 0, marginRight: 0, paddingRight: 0, maskImage: 'linear-gradient(90deg, #000 calc(100% - 28px), transparent)' },
  tab: {
    position: 'relative', flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 36, paddingInline: 12,
    borderRadius: 99, fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap', transitionProperty: 'color', transitionDuration: '260ms',
    color: { default: c.muted, ':hover': c.ink }, backgroundColor: { default: 'transparent', ':hover': c.deck2 },
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.ink, outlineOffset: -4,
    '::after': { content: '""', position: 'absolute', insetInline: 0, insetBlock: -4 },
  },
  count: { minWidth: 20, paddingBlock: 4, paddingInline: 8, borderRadius: 99, fontSize: 12, fontWeight: 700, lineHeight: 1, textAlign: 'center', backgroundColor: c.deck3, color: c.ink },
  sheet: { flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'clip', borderRadius: '24px 24px 0 0', backgroundColor: 'var(--mesa)', boxShadow: 'inset 0 1px var(--borda), 0 0 0 1px var(--risca), 0 -12px 32px -20px var(--s3)', color: c.ink },
  under: { position: 'relative', flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column' },
  inner: {
    display: 'flex', flexDirection: 'column', gap: 'var(--vao)', flexGrow: 1, width: '100%', maxWidth: WIDE, marginInline: 'auto', paddingInline: { default: PAD, [bp.phone]: 0 }, paddingTop: { default: 8, [bp.phone]: 0 },
    paddingBottom: { default: 40, [bp.compact]: 'calc(112px + env(safe-area-inset-bottom))' },
  },
});
const on = stylex.create({
  tab: { backgroundColor: { default: 'transparent', ':hover': 'transparent' }, color: { default: '#ffffff', ':hover': '#ffffff' }, fontWeight: 700 },
  pill: {
    position: 'absolute', left: 0, top: 0, opacity: 0, pointerEvents: 'none',
    '::after': { content: '""', position: 'absolute', inset: 0, backgroundColor: c.solid, backgroundImage: 'linear-gradient(#ffffff2e, #ffffff00 56%)', boxShadow: 'inset 0 1px #ffffff38', borderRadius: 99 },
  },
  count: { backgroundColor: '#ffffff33', color: '#ffffff' },
});

export interface Tab<T extends string> { id: T; label: string; icon?: LucideIcon; count?: number }
interface PageProps<T extends string> {
  title: string; /** O que se lê no topo, se não for o nome da página: a parte forte e a parte calma. */ say?: [string, string]; /** Caminho até aqui, do mais geral para o mais próximo. */ trail?: [string, string][]; sub?: ReactNode; /** Com capa: o que fica logo por baixo do nome, e ao lado da cara no telemóvel. */ beside?: ReactNode; lead?: ReactNode; /** Capa larga no topo, com `lead` por cima dela. */ cover?: ReactNode; actions?: ReactNode; above?: ReactNode; children: ReactNode; style?: StyleXStyles;
  /** Com capa: a cara pequena que fica na faixa quando o nome sai por cima. */ mini?: ReactNode; /** O gesto principal, sempre à mão nessa faixa. */ miniAct?: ReactNode; /** A cor de quem é, em luz na moldura. */ tint?: number; tabs?: Tab<T>[]; tab?: T; onTab?: (id: T) => void;
  /** No telemóvel o título é mais pequeno, para o que vem em `above` subir. */ lean?: boolean; /** À direita dos separadores. */ tabEnd?: ReactNode;
  /** Em ecrãs pequenos esconde o título, para o conteúdo ocupar tudo (uma conversa aberta). */
  hideHead?: boolean; /** No computador não há título por cima: a página traz o seu, dentro da coluna. */ bare?: boolean;
}

/** A imagem escolhida pela pessoa tem prioridade sobre a ilustração e o desenho. */
export function Cover({ photo, tone, backdrop }: { backdrop?: CSSProperties | undefined; photo?: string | undefined; tone: number }) {
  useMark('data-capa-foto', !!photo);
  return <div data-cobre data-desenho={backdrop && '--chao' in backdrop ? '' : undefined} {...(!photo && { 'data-mar': 'capa', style: backdrop })} {...stylex.props(s.cover, !photo && PAPERS[tone])}>{photo ? <div data-capa {...stylex.props(s.coverPhoto)}><Photo id={photo} lazy={false} /></div> : null}</div>;
}
const cls = (name: string, p: { className?: string }) => ({ ...p, className: `${name} ${p.className ?? ''}`.trim() });
/** Um subtítulo cortado a meio não diz nada: ou cabe na barra, ou sai. */
const fits = (el: HTMLElement | null) => { if (!el || typeof ResizeObserver === 'undefined') return; const look = () => { const all = document.createRange(); all.selectNodeContents(el); el.dataset.corta = ''; /* ao meio píxel: arredondado, uma letra a menos passava */ if (el.scrollWidth <= el.clientWidth && all.getBoundingClientRect().right <= el.getBoundingClientRect().right + .1) delete el.dataset.corta; }, eye = new ResizeObserver(look), words = new MutationObserver(look); look(); eye.observe(el); if (el.parentElement) eye.observe(el.parentElement); void document.fonts?.ready.then(look); words.observe(el, { childList: true, characterData: true, subtree: true }); return () => { eye.disconnect(); words.disconnect(); }; };
const HUES = [258, 325, 32, 75, 155, 210];
/** Página: título e separadores na moldura, trabalho na folha encostada a ela, um tom acima. */
export function Page<T extends string = string>({ title, say, trail, sub, beside, lead, cover, actions, above, children, tabs, tab, onTab, tabEnd, style, lean, hideHead, bare, mini, miniAct, tint }: PageProps<T>) {
  const body = useRef<HTMLDivElement>(null), turn = (id: T) => { const el = body.current, i = (k?: T) => tabs?.findIndex((x) => x.id === k) ?? 0; if (motor.swap && el && id !== tab) motor.swap(el, i(id) - i(tab), () => onTab?.(id)); else onTab?.(id); };
  const under = sub && !lead && !lean && title.length < 18;
  const [, at = '', deep] = useLocation().pathname.split('/'), inside = at === 'definicoes' && !!deep, flat = !cover && !lead && !lean && (!deep || inside) && !hideHead;
  // No telemóvel, as páginas principais não gastam uma linha com o nome: ele e os botões sobem para a barra.
  const [bar, setBar] = useState<[Element, Element | null]>();
  useLayoutEffect(() => { const phone = matchMedia('(max-width: 640px)'), put = () => { const a = document.getElementById('topo-nome'), b = document.getElementById('topo-gestos'); setBar((flat || lean) && phone.matches && a && (b || lean || inside) ? [a, b] : undefined); }; put(); phone.addEventListener('change', put); return () => phone.removeEventListener('change', put); }, [flat, lean, at, inside]);
  useEffect(() => { document.title = `${title} | ${BRAND}`; }, [title]); useMark('data-com-entrada', !!cover);
  // No Início, no telemóvel, os separadores sobem para a barra: a primeira publicação aparece mais cedo.
  const row = tabs && <TabRow now={tab} label={t('Vistas de {title}', { title })} cut={!!tabEnd}>
              {tabs.map((t) => {
                const current = t.id === tab;
                return (
                  <TabButton key={t.id} current={current} onClick={() => turn(t.id)}>
                    {t.icon && <Icon as={t.icon} size={18} />}{t.label}
                    {!!t.count && <span {...stylex.props(s.count, current && on.count)}>{t.count}</span>}
                  </TabButton>
                );
              })}
            </TabRow>;
  return (
    <>
      {cover && <div data-compacta hidden><button type="button" aria-label={`${title}, ${t('voltar ao topo')}`} onClick={() => scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' })}>{mini}<b>{title}</b></button>{miniAct && <span className="c-faz">{miniAct}</span>}</div>}
      {bar && lean && createPortal(row, bar[0])}{bar && !lean && createPortal(<><h1 data-ui-chrome className="c-h1"><span className="m-nome">{title}</span></h1>{sub && <div className="c-sub" ref={fits}>{sub}</div>}</>, bar[0])}{bar?.[1] && actions && createPortal(<div className="c-gestos">{actions}</div>, bar[1])}
      <header data-moldura data-area={at} data-inicio={lean ? '' : undefined} data-dentro={cover && tabs && tab !== tabs[0]?.id ? '' : undefined} data-entrada={cover ? '' : undefined} data-rasa={bar && !lean ? '' : undefined} data-recolhe={bare ? '' : undefined} style={cover ? tint === undefined ? undefined : { '--ceu': `oklch(.66 .13 ${HUES[tint]})` } as CSSProperties : undefined} {...stylex.props(deckTheme, s.frame, hideHead && s.frameOff)}>
        <div {...stylex.props(s.head, tabs && s.headTabs)}>
          {cover}
          {(!bar || lean) && <div data-cabecalho {...stylex.props(s.top)}>
            <div data-ficha={cover ? '' : undefined} {...stylex.props(s.title, !!lead && s.titleLead)}>
              {trail && <nav aria-label={t('Caminho')} {...stylex.props(s.trail)}><Go to={trail.at(-1)![1]} aria-label={t('Voltar a {name}', { name: trail.at(-1)![0] })} style={s.back}><Icon as={ArrowLeft} size={22} /></Go></nav>}
              {lead && <span data-lead style={{ viewTransitionName: 'cara', display: 'block', flexShrink: 0 }} >{lead}</span>}
              <div {...cls(cover ? 'c-diz' : '', stylex.props(s.words, !!cover && s.coverText, !!under && s.wordsRow))}><h1 data-ui-chrome={flat || lean && !deep && !cover && !lead ? '' : undefined} {...stylex.props(s.h1)}>{say ? <>{say[0]} <span {...stylex.props(s.quiet)}>{say[1]}</span></>: cover ? <span className="m-titulo"><span className="m-nome">{title}</span></span> : title}</h1>{beside && <div className="c-lado" style={{ '--c-calma': c.muted } as CSSProperties}>{beside}</div>}{sub && <div {...stylex.props(s.sub, !!under && s.subBeside)}>{sub}</div>}</div>
            </div>
            {actions && <div data-dividir={cover ? '' : undefined} {...stylex.props(s.actions)}>{actions}</div>}
          </div>}
          {above}
          {tabs && (<div data-vistas {...stylex.props(s.tabRow)}>
            {!(bar && lean) && row}{tabEnd && <div {...stylex.props(s.tabEnd)}>{tabEnd}</div>}</div>
          )}
        </div>
      </header>
      <div {...stylex.props(s.under)}><div data-mesa {...stylex.props(s.sheet)}><div ref={body} data-corpo {...stylex.props(s.inner, style)}>{children}</div></div></div>
    </>
  );
}

/** Botão que no telemóvel mostra só o ícone; o nome continua lá para quem ouve. */
export const tight = stylex.create({ on: { fontSize: { default: 14, [bp.phone]: 0 }, gap: { default: 8, [bp.phone]: 0 }, paddingInline: { default: 16, [bp.phone]: 12 } } }).on;
function TabRow({ label, cut, now, children }: { label: string; cut: boolean; now: string | undefined; children: ReactNode }) {
  const { box, pill } = useGlide<HTMLDivElement>('[aria-pressed=true]');
  // Quando não cabem todos, o escolhido fica ao centro, longe da margem que esbate.
  const was = useRef(now); useEffect(() => { const el = box.current, on = el?.querySelector<HTMLElement>('[aria-pressed=true]'); if (el && on && el.scrollWidth > el.clientWidth) el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2, behavior: was.current === now || still() ? 'auto' : 'smooth' }); was.current = now; }, [box, now]);
  return <div ref={box} role="group" data-separadores aria-label={label} {...stylex.props(s.tabs, cut && s.tabsCut)}><span ref={pill} data-dia aria-hidden {...stylex.props(on.pill)} />{children}</div>;
}
function TabButton({ current, onClick, children }: { current: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" data-dia={current || undefined} aria-pressed={current} onClick={onClick} {...stylex.props(s.tab, current && on.tab)}>{children}</button>;
}
/** Enquanto não chega: a mesma capa e a mesma altura, para a página não saltar quando chegar. */
export const opening = ({ title, tone, cover, lead, beside, sub = ' ' }: { title: string; tone?: number | undefined; cover?: ReactNode; lead?: ReactNode; beside?: ReactNode; sub?: ReactNode }, body: ReactNode) => <Page title={title} tint={tone} cover={cover ?? <Cover tone={tone ?? 0} />} lead={lead ?? <div style={{ width: 128, height: 128 }} />} beside={beside} sub={sub} actions={<div style={{ height: 44 }} />}>{body}</Page>;
