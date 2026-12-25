// Moldura das páginas que se abrem sem conta: textos legais e denúncia. Não depende do menu nem de quem entrou.
import * as stylex from '@stylexjs/stylex';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import { BRAND } from '../brand';
import { LAW } from './links';
import { t } from '../lib/i18n';
import { deckTheme } from '../theme/themes';
import { bp, c, font } from '../theme/tokens.stylex';
import { Go, GoButton } from '../ui/controls';
import { Mark } from '../ui/Mark';

const s = stylex.create({
  page: { minHeight: '100dvh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--m)' },
  stage: { paddingInline: { default: 40, [bp.phone]: 18 }, paddingTop: { default: 24, [bp.phone]: 14 }, paddingBottom: { default: 56, [bp.phone]: 24 }, backgroundColor: c.deck, color: c.ink },
  wide: { width: '100%', maxWidth: 1100, marginInline: 'auto' },
  bar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingBottom: { default: 56, [bp.phone]: 24 } },
  brand: { display: 'flex', alignItems: 'center', gap: 12, minHeight: 44, borderRadius: 12, fontFamily: font.big, fontWeight: 700, fontSize: 25, letterSpacing: '-.05em', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 3 },
  h1: { fontSize: { default: 61, [bp.compact]: 49, [bp.phone]: 31 }, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-.05em', textWrap: 'balance' },
  lead: { marginTop: 12, maxWidth: '56ch', fontSize: { default: 20, [bp.phone]: 16 }, lineHeight: 1.5, color: c.second },
  sheet: { flexGrow: 1, paddingInline: { default: 40, [bp.phone]: 18 }, paddingTop: { default: 28, [bp.phone]: 18 }, paddingBottom: { default: 56, [bp.phone]: 24 }, borderRadius: '24px 24px 0 0', backgroundColor: c.wash, color: c.ink },
  split: { display: 'grid', gridTemplateColumns: { default: '236px minmax(0, 780px)', [bp.compact]: 'minmax(0, 1fr)' }, alignItems: 'start', gap: { default: 40, [bp.compact]: 24 } },
  nav: { position: { default: 'sticky', [bp.compact]: 'relative' }, top: { default: 12, [bp.compact]: 0 }, display: 'flex', flexDirection: { default: 'column', [bp.compact]: 'row' }, gap: { default: 2, [bp.compact]: 8 }, overflowX: { default: null, [bp.compact]: 'auto' } },
  link: { display: 'flex', alignItems: 'center', minHeight: 44, paddingInline: 14, borderRadius: 12, fontSize: 16, fontWeight: 500, flexShrink: 0, whiteSpace: 'nowrap', color: { default: c.muted, ':hover': c.ink }, backgroundColor: { default: 'transparent', [bp.compact]: c.inset }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link },
  on: { backgroundColor: 'var(--pick)', color: { default: 'var(--on-pick)', ':hover': 'var(--on-pick)' }, fontWeight: 600 },
});

export function Frame({ path, title, lead, children }: { path: string; title: string; lead: string; children: ReactNode }) {
  const nav = useRef<HTMLElement>(null); useEffect(() => { const on = nav.current?.querySelector<HTMLElement>('[aria-current]'); if (on) nav.current!.scrollLeft = on.offsetLeft - 18; }, [path]);
  useEffect(() => { document.title = `${title} · ${BRAND}`; }, [title]);
  return (
    <div {...stylex.props(s.page)}>
      <header data-moldura data-mar="capa" {...stylex.props(deckTheme, s.stage)}><div {...stylex.props(s.wide)}>
        <div {...stylex.props(s.bar)}><Link to="/" {...stylex.props(s.brand)}><Mark size={34} />{BRAND}</Link><GoButton small icon={ArrowLeft} to="/">{t('Voltar ao Largo')}</GoButton></div>
        <h1 {...stylex.props(s.h1)}>{title}</h1><p {...stylex.props(s.lead)}>{lead}</p>
      </div></header>
      <div {...stylex.props(s.sheet)}><div {...stylex.props(s.wide, s.split)}>
        <nav ref={nav} aria-label={t('Informação e ajuda')} {...stylex.props(s.nav)}>{LAW().map(([to, name]) => <Go key={to} to={to} aria-current={to === path ? 'page' : undefined} style={[s.link, to === path && s.on]}>{name}</Go>)}</nav>
        <main>{children}</main>
      </div></div>
    </div>
  );
}
