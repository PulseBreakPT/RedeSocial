import lua from '../art/marca/slogan-noite.svg';
import sol from '../art/marca/slogan-dia.svg';
import { saving, tone } from '../lib/prefs';
// Moldura das páginas que se abrem sem conta: textos legais e denúncia. Não depende do menu nem de quem entrou.
import { absolute } from '../lib/util';
import { INK } from '../features/ink';
import * as stylex from '@stylexjs/stylex';
import { ArrowLeft, ArrowUp, Check, ChevronRight, Cookie, Copyright, Flag, Handshake, HeartHandshake, House, LifeBuoy, Lock, Mail, Scale, ScrollText, Trash2, type LucideIcon, Link2 } from 'lucide-react';
import { useEffect, useRef, type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { BRAND } from '../brand';
import { LAW } from './links';
import { useHabit, useWide } from '../lib/view';
import { Leitura, SIZES } from './Leitura';
import { t } from '../lib/i18n';
import { deckTheme } from '../theme/themes';
import { bp, c, font } from '../theme/tokens.stylex';
import { Go, GoButton, Button, Icon } from '../ui/controls';
import { Mark, Wordmark } from '../ui/Mark';

const s = stylex.create({
  page: { minHeight: '100dvh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--m)' },
  stage: { paddingInline: { default: 32, [bp.phone]: 18 }, paddingTop: { default: 16, [bp.phone]: 12 }, paddingBottom: { default: 24, [bp.phone]: 16 }, backgroundColor: c.deck, backgroundImage: 'linear-gradient(var(--alvor), transparent 240px)', color: c.ink },
  wide: { width: '100%', maxWidth: { default: 1100, '@media (min-width: 1400px)': 1296 }, marginInline: 'auto' },
  bar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingBottom: { default: 24, [bp.phone]: 16 } },
  brand: { display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, borderRadius: 12, fontFamily: font.big, fontWeight: 700, fontSize: 25, letterSpacing: '-.05em', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 3 },
  h1: { fontSize: { default: 49, [bp.compact]: 39, [bp.phone]: 31 }, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-.06em', textWrap: 'balance' },
  lead: { marginTop: 8, maxWidth: '64ch', fontSize: 16, lineHeight: 1.5, color: c.second },
  sheet: { flexGrow: 1, paddingInline: { default: 32, [bp.phone]: 18 }, paddingTop: { default: 20, [bp.phone]: 18 }, paddingBottom: { default: 40, [bp.phone]: 16 }, borderRadius: '24px 24px 0 0', backgroundColor: 'var(--mesa)', color: c.ink },
  split: { display: 'grid', gridTemplateColumns: { default: '252px minmax(0, 820px)', [bp.compact]: 'minmax(0, 1fr)' }, alignItems: 'start', gap: { default: 12, [bp.compact]: 12 } },
  nav: { position: { default: 'sticky', [bp.compact]: 'relative' }, top: { default: 12, [bp.compact]: 0 }, display: 'flex', flexDirection: { default: 'column', [bp.compact]: 'row' }, gap: { default: 2, [bp.compact]: 8 }, overflowX: { default: null, [bp.compact]: 'auto' } },
  link: { display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, paddingInline: 14, borderRadius: 12, fontSize: 16, fontWeight: 500, flexShrink: 0, whiteSpace: 'nowrap', color: { default: c.muted, ':hover': c.ink }, backgroundColor: { default: 'transparent', [bp.compact]: c.inset }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link },
  on: { backgroundColor: 'var(--pick)', color: { default: 'var(--on-pick)', ':hover': 'var(--on-pick)' }, fontWeight: 600 },
});

const LOOK: Record<string, LucideIcon> = { '/sobre': House, '/ajuda': LifeBuoy, '/privacidade': Lock, '/apagar-conta': Trash2, '/termos': Handshake, '/regras': HeartHandshake, '/cookies': Cookie, '/direitos-de-autor': Copyright, '/contactos': Mail, '/aviso-legal': Scale, '/licencas': ScrollText, '/denunciar': Flag };
/** Copia o endereço da página, para o mandar a quem se quiser. */
function Send({ path }: { path: string }) {
  const [done, setDone] = useState(false), url = absolute(path);
  return <Button small icon={done ? Check : Link2} onClick={() => { void navigator.clipboard.writeText(url).then(() => setDone(true), () => {}); }}>{done ? t('Ligação copiada') : t('Copiar ligação')}</Button>;
}
export function Frame({ path, title, lead, facts = [], parts = [], find, children }: { /** O campo principal da página, no palco. */ find?: ReactNode; path: string; title: string; lead: string; /** O que convém saber antes de ler: tempo de leitura, data. */ facts?: string[]; /** O que há na página, para saltar logo para lá. */ parts?: { id: string; title: string }[]; children: ReactNode }) {
  const law = LAW(), i = law.findIndex(([to]) => to === path), next = [1, 2, 3].map((n) => law[(i + n) % law.length]!);
  const text = useRef<HTMLElement>(null), [size, setSize] = useHabit('leitura', 'normal', SIZES);
  const nav = useRef<HTMLElement>(null); useEffect(() => { const on = nav.current?.querySelector<HTMLElement>('[aria-current]'); if (on) nav.current!.scrollLeft = on.offsetLeft - 18; }, [path]);
  useEffect(() => { document.title = `${title} | ${BRAND}`; }, [title]);
  const wide = useWide(761), pages = <nav ref={nav} data-paginas aria-label={t('Informação e ajuda')} {...stylex.props(s.nav)}>{LAW().map(([to, name]) => <Go key={to} to={to} aria-current={to === path ? 'page' : undefined} style={[s.link, to === path && s.on]}><Icon as={LOOK[to]!} size={18} />{name}</Go>)}</nav>;
  return (
    <div {...stylex.props(s.page)}>
      <i aria-hidden className="x-lido" />
      <header data-moldura data-mar="capa" {...stylex.props(deckTheme, s.stage)}><div {...stylex.props(s.wide)}>
        <div {...stylex.props(s.bar)}><Link to="/" {...stylex.props(s.brand)}>{saving() ? <><Mark size={34} /><Wordmark /></> : <img alt="Lusorae. Uma conversa puxa outra." src={tone() === 'dark' ? lua : sol} width={164} height={48} style={{ maxWidth: '43vw', height: 'auto' }} />}</Link><GoButton small icon={ArrowLeft} to="/">{t('Voltar ao Lusorae')}</GoButton></div>
        <h1 {...stylex.props(s.h1)}>{title}</h1><p {...stylex.props(s.lead)}>{lead}</p>{find && <div className="lt-procura">{find}</div>}
        <div className="x-factos">{facts.length > 0 && <span data-longo={facts.length > 1 || undefined}>{facts.map((k, i) => (i ? k[0]!.toLowerCase() + k.slice(1) : k)).join(', ')}</span>}<Send path={path} /><Leitura key={path} voice={!['/denunciar', '/apagar-conta'].includes(path)} text={text} size={size} onSize={setSize} /></div>{!wide && pages}
      </div></header>
      <div {...stylex.props(s.sheet)}><div {...stylex.props(s.wide, s.split)}>
        {wide && pages}
        <main ref={text} className="x-texto" data-letra={size}>{parts.length > 2 && <nav className="x-indice" style={INK} aria-label={t('Nesta página')}>{parts.map((p) => <Link key={p.id} to={`#${p.id}`}>{p.title}</Link>)}</nav>}{children}
          <section className="x-seguinte" style={INK} data-calado><h2>{t('Continua por aqui')}</h2><ul>{next.map(([to, name]) => <li key={to}><Go to={to}><Icon as={LOOK[to]!} />{name}<Icon as={ChevronRight} size={18} /></Go></li>)}</ul><Button icon={ArrowUp} onClick={() => scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>{t('Voltar ao topo')}</Button></section>
        </main>
      </div></div>
    </div>
  );
}
