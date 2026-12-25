import * as stylex from '@stylexjs/stylex';
import {
  ArrowLeft, LifeBuoy, Bell, Bookmark, CalendarDays, ChevronsUpDown, Clapperboard, Compass, History, House, LogOut, MessageCircle, Moon, Plus, Search, Settings, Gauge, ShieldCheck, Sun, UserRound, UserRoundPlus, UsersRound, X, Radio, type LucideIcon, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Navigate, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router';
import { DEMO } from '../api/backend';
import { useAuth, useAuthDo, useGet, useGetIf, useMe, useOnline } from '../api/queries';
import { BRAND } from '../brand';
import { Mark } from '../ui/Mark';
import { joined, ringing, wish } from '../features/call-state';
import { useOpenChats } from '../features/dock-state';
import { t } from '../lib/i18n';
import { mini } from '../lib/mini';
import { isDark, saving, setPrefs, usePrefs } from '../lib/prefs';
import { firstName } from '../lib/util';
import { prefetch } from '../routes';
import { useGlide } from '../ui/motion';
import { deckTheme } from '../theme/themes';
import { bp, c, ease, font } from '../theme/tokens.stylex';
import { flushOutbox } from '../lib/outbox';
import { Guard } from '../ui/Guard';
import { ModalHost } from '../ui/modal';
import { Avatar, Count, Go, Icon, IconButton, iconLink, Roll } from '../ui/controls';
import { Menu } from '../ui/Menu';
import { toast, useToasts } from '../ui/toast';
import { closeComposer, openComposer, useComposer } from './composer-state';
import { useLive, useUsage } from './live';
import { Splash } from './Splash';
import { Strips } from './Strips';

// Só fazem falta quando se carrega num botão: ficam fora do arranque e chegam com o navegador parado.
const loadComposer = () => import('../features/Composer');
const loadDock = () => import('../features/ChatDock');
const loadToasts = () => import('./Toasts');
const loadAsks = () => import('../ui/AskHost');
const loadPull = () => import('./Pull');
const loadCalls = () => import('../features/Calls');
const loadMini = () => import('../features/Mini');
const loadRest = () => import('./Wellbeing');
const loadLocked = () => import('../features/Legacy');

/** Módulo pedido quando faz falta. Ao contrário de React.lazy, não atrasa a abertura se já cá estiver. */
function useOnDemand<T extends object>(load: () => Promise<T>, wanted: boolean) {
  const [module, setModule] = useState<T>();
  useEffect(() => {
    if (wanted && !module) load().then(setModule, () => toast('Estás sem rede. Tenta outra vez daqui a pouco.'));
  }, [wanted, module, load]);
  return wanted ? module : undefined;
}

const slide = stylex.keyframes({ from: { transform: 'translateX(-100%)' } });
const wide = { default: 'flex', [bp.compact]: 'none' } as const;

const s = stylex.create({
  skip: { position: 'fixed', left: 16, top: { default: -160, ':focus': 16 }, zIndex: 50, padding: 12, borderRadius: 12, backgroundColor: c.deck3, color: '#ffffff', fontWeight: 600 },
  side: { viewTransitionName: 'lado', position: 'fixed', insetBlock: 0, left: 0, zIndex: 6, width: 252, transitionProperty: 'width', transitionDuration: '300ms', transitionTimingFunction: ease.out, display: wide, flexDirection: 'column', overflowX: 'hidden', overflowY: 'auto', scrollbarWidth: 'none', backgroundColor: c.deck, color: c.ink },
  brand: { display: 'flex', alignItems: 'center', gap: 12, minHeight: 64, paddingInline: 20 },
  word: { fontFamily: font.big, fontWeight: 800, fontSize: 24, letterSpacing: '-.05em', lineHeight: 1 },
  nav: { position: 'relative', flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 16, paddingInline: 12, paddingTop: 6 },
  group: { display: 'grid', gap: 2 },
  label: { paddingInline: 12, paddingBottom: 4, fontSize: 12, fontWeight: 550, color: c.muted },
  link: {
    position: 'relative', display: 'flex', alignItems: 'center', gap: 12, minHeight: 44, paddingInline: 12, borderRadius: 12, fontSize: 15, fontWeight: 500,
    color: { default: c.muted, ':hover': '#ffffff' }, backgroundColor: { default: 'transparent', ':hover': c.deck2 },
    transitionProperty: 'background-color, color', transitionDuration: '150ms',
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: '#ffffff', outlineOffset: -2,
  },
  linkOn: { backgroundColor: { default: 'transparent', ':hover': 'transparent' }, color: '#ffffff', fontWeight: 650 },
  glide: { position: 'absolute', left: 0, top: 0, opacity: 0, borderRadius: 12, backgroundColor: c.deck2, boxShadow: 'inset 0 0 0 1px #ffffff14', transitionProperty: 'translate, width', transitionDuration: '320ms', transitionTimingFunction: ease.spring },
  linkText: { flexGrow: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  pill: { minWidth: 20, color: c.link, fontSize: 14, fontWeight: 750, textAlign: 'center', fontVariantNumeric: 'tabular-nums' },
  lit: { color: c.link },
  utility: { position: 'sticky', bottom: 0, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginTop: 'auto', marginInline: -12, paddingBlock: 8, paddingInline: 12, backgroundColor: c.deck, '::before': { content: '""', position: 'absolute', insetInline: 0, bottom: '100%', height: 36, pointerEvents: 'none', backgroundImage: `linear-gradient(transparent, ${c.deck})` } },
  utilityItem: { justifySelf: 'center', color: c.muted },
  main: { minHeight: '100dvh', display: 'flex', flexDirection: 'column', marginLeft: { default: 252, [bp.compact]: 0 }, transitionProperty: 'margin-left', transitionDuration: '300ms', transitionTimingFunction: ease.out },
  railSide: { width: 72 }, railMain: { marginLeft: { default: 72, [bp.compact]: 0 } }, faded: { opacity: 0, whiteSpace: 'nowrap' }, fade: { transitionProperty: 'opacity', transitionDuration: '180ms' }, railPill: { position: 'absolute', right: 2, top: 0, minWidth: 0, fontSize: 11 }, utilityRail: { gridTemplateColumns: '1fr' }, utilityFour: { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }, away: { opacity: 0, translate: '-6px 0' },
  mainFixed: { height: '100dvh', minHeight: 0, overflow: 'hidden' },
  // Uma conversa aberta no telemóvel fica com o ecrã todo; volta-se atrás pela seta dela.
  barAway: { display: { default: 'block', [bp.phone]: 'none' } }, mainTalk: { paddingTop: { default: 0, [bp.phone]: 'env(safe-area-inset-top)' } },
  bar: { viewTransitionName: 'barra', position: 'sticky', top: 0, zIndex: 5, flexShrink: 0, paddingTop: 'env(safe-area-inset-top)', backgroundColor: c.deck, color: c.ink },
  barIn: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, width: '100%', maxWidth: { default: 1260, [bp.huge]: 1560 }, minHeight: { default: 64, [bp.phone]: 58, [bp.short]: 52 }, marginInline: 'auto', paddingInline: { default: 'clamp(16px, 4.6vw - 4px, 40px)', [bp.phone]: 12 } },
  home: { display: { default: 'none', [bp.compact]: 'flex' }, alignItems: 'center', gap: 12, minHeight: 44, minWidth: 44 },
  backWord: { fontSize: 20, lineHeight: 1.2, whiteSpace: 'nowrap' },
  search: {
    display: 'flex', alignItems: 'center', gap: 12, width: { default: 'clamp(210px, 24vw, 290px)', [bp.phone]: 44 }, minHeight: 44, flexGrow: { default: 0, [bp.phone]: 0.0001 }, marginLeft: { default: 0, [bp.phone]: 'auto' }, paddingInline: { default: 12, [bp.phone]: 12 }, overflow: 'hidden', cursor: 'text', transitionProperty: 'width, flex-grow, background-color, border-color', transitionDuration: '300ms', transitionTimingFunction: ease.out, borderRadius: 12,
    borderWidth: 1, borderStyle: 'solid', borderColor: { default: c.edge, ':hover': c.field, [bp.phone]: 'transparent' }, backgroundColor: { default: c.inset, [bp.phone]: 'transparent' }, color: c.muted, fontSize: 14,
  },
  searchOpen: { width: { default: 'clamp(300px, 46vw, 560px)', [bp.phone]: 44 }, flexGrow: { default: 0, [bp.phone]: 1 }, marginLeft: 0, borderColor: c.link, backgroundColor: c.inset, boxShadow: `0 0 0 1px ${c.link}` },
  searchAway: { visibility: 'hidden' },
  searchInput: { flexGrow: 1, width: 0, minHeight: 40, padding: 0, borderWidth: 0, outline: 'none', backgroundColor: 'transparent', color: c.ink, fontSize: { default: 14, [bp.phone]: 16 }, '::placeholder': { color: c.muted, opacity: 1 } },
  toolsAway: { display: { default: 'flex', [bp.phone]: 'none' } },
  kbd: { display: { default: 'inline', [bp.medium]: 'none' }, paddingBlock: 2, paddingInline: 6, borderRadius: 99, borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, fontFamily: font.body, fontSize: 12 },
  tools: { display: 'flex', alignItems: 'center', gap: { default: 4, [bp.phone]: 0 } },
  // No telemóvel a conta vive no menu de baixo, como o resto do que é teu.
  mePhone: { display: { default: 'flex', [bp.phone]: 'none' } }, homeWord: { display: { default: 'none', [bp.phone]: 'inline' }, fontSize: 24 }, meRow: { width: 'calc(100% - 24px)', minHeight: 60, marginInline: 12, marginBottom: 6, paddingInline: 10, backgroundColor: { default: c.deck2, ':hover': c.deck3 }, textAlign: 'left' }, meWide: { flexGrow: 1, fontSize: 16, fontWeight: 700, lineHeight: 1.3 }, meNote: { display: 'block', color: c.muted, fontSize: 13, fontWeight: 500 }, demo: { paddingInline: 24, paddingBottom: 10, color: c.faint, fontSize: 13 }, badge: { display: { default: 'inline', [bp.phone]: 'none' }, paddingInline: 8, color: c.faint, fontSize: 13, whiteSpace: 'nowrap' },
  me: { display: 'flex', alignItems: 'center', gap: 12, minHeight: 44, marginLeft: 6, paddingBlock: 3, paddingInline: '4px 10px', borderRadius: 12, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: '#ffffff' },
  meName: { display: { default: 'inline', [bp.medium]: 'none' }, fontSize: 14, fontWeight: 650 },
  tabs: {
    viewTransitionName: 'abas', position: 'fixed', insetInline: 0, bottom: 'calc(10px + env(safe-area-inset-bottom))', zIndex: 7, width: 'calc(100% - 24px)', maxWidth: 460, marginInline: 'auto', borderRadius: 24, display: { default: 'none', [bp.compact]: 'grid' }, gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', alignItems: 'center',
    paddingInline: 6, paddingBlock: 4, backgroundColor: 'light-dark(#1f1b1ceb, #2a2526e6)', backdropFilter: 'blur(18px) saturate(1.6)', boxShadow: 'inset 0 0 0 1px #ffffff1f, 0 18px 36px -12px #1f1b1c99', color: c.ink,
  },
  tabsHidden: { display: 'none' },
  tab: { position: 'relative', display: 'grid', justifyItems: 'center', alignContent: 'center', gap: { default: 4, [bp.short]: 0 }, minHeight: { default: 52, [bp.short]: 44 }, borderRadius: 12, fontSize: { default: 12, '@media (max-width: 350px)': 11, [bp.short]: 0 }, fontWeight: 550, color: c.muted, textAlign: 'center' },
  tabOn: { color: '#ffffff', fontWeight: 700 },
  tabIcon: { position: 'relative', display: 'block' },
  tabDot: { position: 'absolute', top: -2, right: -5, width: 9, height: 9, borderRadius: '50%', backgroundColor: c.link, boxShadow: `0 0 0 2px ${c.deck}` },
  fab: { justifySelf: 'center', width: { default: 52, [bp.short]: 44 }, height: { default: 52, [bp.short]: 44 }, borderRadius: 16, backgroundColor: { default: c.solid, ':hover': c.solidHover }, backgroundImage: 'linear-gradient(#ffffff2e, transparent 60%)', boxShadow: 'inset 0 1px 0 #ffffff4d, 0 8px 18px -8px #3a66f0', color: c.onSolid },
  drawer: { height: '100dvh', maxHeight: 'none', width: 'min(300px, 86vw)', margin: 0, padding: 0, borderWidth: 0, backgroundColor: c.deck, color: c.ink, animationName: slide, animationDuration: '180ms', animationTimingFunction: ease.out, '::backdrop': { backgroundColor: '#1f1b1c99' } },
  drawerIn: { minHeight: '100%', display: 'flex', flexDirection: 'column' },
  drawerHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingRight: 10 },
});


const KEYS: Record<string, string> = { '/': 'H', '/notificacoes': 'A', '/mensagens': 'M' };
function NavLink({ to, icon, label, count = 0, lead, rail }: { to: string; icon?: LucideIcon; label: string; count?: number; lead?: React.ReactNode; rail?: boolean | undefined }) {
  const { pathname } = useLocation(), current = to === '/' ? pathname === '/' : pathname === to || (pathname.startsWith(`${to}/`) && !(to === '/grupos' && pathname.length > 8));
  return (
    <Go data-nav to={to} {...(rail && { 'data-dica': label, 'data-tecla': KEYS[to], 'data-lado': 'direita' })} aria-current={current ? 'page' : undefined} style={[s.link, current && s.linkOn]}>
      {icon ? <Icon as={icon} style={current && s.lit} /> : lead}<span {...stylex.props(s.linkText, s.fade, rail && s.faded)}>{label}</span>
      {count > 0 && <span {...stylex.props(s.pill, rail && s.railPill)}><span aria-hidden><Roll n={count} max={99} /></span><span hidden> {t('por ver')}</span></span>}
    </Go>
  );
}

export function useCounts() {
  const { data: chats } = useGet('getChats'), { data: notices } = useGet('getNotices'), { data: people } = useGet('getPeople');
  return { messages: chats?.reduce((n, x) => n + (x.muted || x.archived ? 0 : x.unread), 0) ?? 0, notices: notices?.filter((n) => !n.read).length ?? 0, requests: people?.filter((p) => p.friendship === 'recebido').length ?? 0 };
}

const find = () => document.querySelector<HTMLInputElement>('main [role=search] input, #pesquisa-topo')?.focus();
/** Pesquisa da barra de cima: estreita em repouso (só a lupa no telemóvel), abre ao receber o foco. */
function TopSearch({ open, onOpen, away }: { open: boolean; onOpen: (v: boolean) => void; away: boolean }) {
  const [text, setText] = useState(''), navigate = useNavigate(), q = text.trim();
  return (
    <form role="search" inert={away} onSubmit={(e) => { e.preventDefault(); setText(''); (document.activeElement as HTMLElement).blur(); void navigate(q ? `/pesquisa?q=${encodeURIComponent(q)}` : '/pesquisa', { viewTransition: true }); }} style={{ display: 'contents' }}>
      <label {...stylex.props(s.search, open && s.searchOpen, away && s.searchAway)}>
        <Icon as={Search} size={19} />
        <input id="pesquisa-topo" type="search" enterKeyHint="search" aria-label={t('Pesquisar ou perguntar')} placeholder={t('Pesquisar')} maxLength={80} value={text} onChange={(e) => setText(e.target.value)} onFocus={() => { onOpen(true); prefetch('/pesquisa'); }} onBlur={() => onOpen(false)} onKeyDown={(e) => { if (e.key === 'Escape') e.currentTarget.blur(); }} {...stylex.props(s.searchInput)} />
        {!open && <kbd {...stylex.props(s.kbd)}>Ctrl K</kbd>}
      </label>
    </form>
  );
}

/** Páginas de dentro: sem a barra do lado, mostram para onde se volta, em vez da marca. */
const INNER: Record<string, string> = { p: 'Publicação', grupos: 'Comunidade', eventos: 'Encontro', perfil: 'Perfil', etiqueta: 'Etiqueta', som: 'Som', nos: 'Nós os dois', definicoes: 'Definições' };
const UP: Record<string, string> = { grupos: '/grupos', eventos: '/eventos', perfil: '/amigos', definicoes: '/definicoes' };
function Back({ at }: { at: string }) {
  const navigate = useNavigate();
  return <button type="button" aria-label={`${t('Voltar atrás')} · ${t(INNER[at]!)}`} onClick={() => void (history.state?.idx > 0 ? navigate(-1) : navigate(UP[at] ?? '/'))} {...stylex.props(s.home)}><Icon as={ArrowLeft} size={22} /><span {...stylex.props(s.word, s.backWord)}>{t(INNER[at]!)}</span></button>;
}

function SideNav({ onSignOut, rail, fold }: { onSignOut: () => void; rail?: boolean; /** Só no menu fixo: encolher e abrir. */ fold?: boolean }) {
  const me = useMe(), count = useCounts(), { data: groups } = useGet('getGroups'), dark = isDark(usePrefs()), joinedGroups = groups?.filter((g) => g.joined).slice(0, 12) ?? [];
  const { box, pill } = useGlide<HTMLElement>('[data-nav][aria-current]');
  return (
    <nav ref={box} aria-label={t('Navegação principal')} {...stylex.props(s.nav)}>
      <span ref={pill} aria-hidden {...stylex.props(s.glide)} />
      <div {...stylex.props(s.group)}>
        <NavLink to="/" icon={House} label={t('Início')} rail={rail} />
        <NavLink to="/notificacoes" icon={Bell} label={t('Notificações')} count={count.notices} rail={rail} />
        <NavLink to="/mensagens" icon={MessageCircle} label={t('Mensagens')} count={count.messages} rail={rail} />
        <NavLink to="/amigos" icon={UserRoundPlus} label={t('Amigos')} count={count.requests} rail={rail} />
        <NavLink to="/grupos" icon={UsersRound} label={t('Comunidades')} rail={rail} />
        <NavLink to="/eventos" icon={CalendarDays} label={t('Eventos')} rail={rail} />
        <NavLink to="/videos" icon={Clapperboard} label={t('Vídeos')} rail={rail} />
        <NavLink to="/explorar" icon={Compass} label={t('Explorar')} rail={rail} />
        <NavLink to="/diretos" icon={Radio} label={t('Diretos')} rail={rail} />
      </div>
      <div {...stylex.props(s.group)}>
        <div {...stylex.props(s.label, s.fade, rail && s.faded)}>{t('Tu')}</div>
        <NavLink to={`/perfil/${me.handle}`} icon={UserRound} label={t('Perfil')} rail={rail} />
        <NavLink to="/guardados" icon={Bookmark} label={t('Guardados')} rail={rail} />
        <NavLink to="/atividade" icon={History} label={t('Atividade')} rail={rail} />
        {me.role !== 'pessoa' && <><NavLink to="/moderacao" icon={ShieldCheck} label={t('Moderação')} rail={rail} /><NavLink to="/administracao" icon={Gauge} label={t('Administração')} rail={rail} /></>}
      </div>
      {joinedGroups.length > 0 && (
        <div {...stylex.props(s.group)}>
          <div {...stylex.props(s.label, s.fade, rail && s.faded)}>{t('As tuas comunidades')}</div>
          {joinedGroups.map((g) => <NavLink key={g.id} to={`/grupos/${g.id}`} label={g.name} lead={<Avatar who={g} size={24} square />} rail={rail} />)}
        </div>
      )}
      <div {...stylex.props(s.utility, fold && s.utilityFour, rail && s.utilityRail)}>
        {fold && <IconButton label={rail ? t('Alargar o menu') : t('Encolher o menu')} icon={rail ? PanelLeftOpen : PanelLeftClose} style={s.utilityItem} onClick={() => setPrefs({ rail: !rail })} />}
        <IconButton label={dark ? t('Mudar para tema claro') : t('Mudar para tema escuro')} icon={dark ? Sun : Moon} style={s.utilityItem} onClick={() => setPrefs({ theme: dark ? 'light' : 'dark' })} />
        <Go to="/definicoes" aria-label={t('Definições')} data-dica={t('Definições')} style={[iconLink, s.utilityItem]}><Icon as={Settings} size={21} /></Go>
        <IconButton label={t('Sair')} icon={LogOut} style={s.utilityItem} onClick={onSignOut} />
      </div>
    </nav>
  );
}

function Drawer({ onClose, onSignOut }: { onClose: () => void; onSignOut: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), { pathname } = useLocation(), first = useRef(pathname);
  useEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => { if (pathname !== first.current) onClose(); }, [pathname, onClose]);
  return (
    <dialog ref={ref} aria-label={t('Menu')} onClose={onClose} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }} {...stylex.props(deckTheme, s.drawer)}>
      <div {...stylex.props(s.drawerIn)}>
        <div {...stylex.props(s.drawerHead)}><span {...stylex.props(s.brand)}><Mark /><span {...stylex.props(s.word)}>{BRAND}</span></span><IconButton label={t('Fechar menu')} icon={X} onClick={onClose} /></div>
        <Account onSignOut={onSignOut} row />{DEMO && <p {...stylex.props(s.demo)}>{t('Demonstração: as pessoas são fictícias.')}</p>}
        <SideNav onSignOut={onSignOut} />
      </div>
    </dialog>
  );
}

function MobileTab({ to, icon, label, dot }: { to: string; icon: LucideIcon; label: string; dot?: boolean }) {
  const { pathname } = useLocation(), on = to === '/' ? pathname === '/' : pathname.startsWith(to);
  return <Go to={to} aria-current={on ? 'page' : undefined} style={[s.tab, on && s.tabOn]}><span {...stylex.props(s.tabIcon)}><Icon as={icon} size={22} style={on && s.lit} />{dot && <span data-pulso {...stylex.props(s.tabDot)} />}</span>{label}</Go>;
}

/** Contas neste dispositivo: trocar, juntar outra e sair. */
function Account({ onSignOut, row }: { onSignOut: () => void; /** Largo, no menu do telemóvel. */ row?: boolean }) {
  const me = useMe(), { data } = useAuth(), go = useAuthDo('switchTo', { done: () => location.assign(import.meta.env.BASE_URL) });
  return (
    <Menu label={t('Conta')} items={() => [
      { label: me.name, note: `@${me.handle}`, icon: UserRound, to: `/perfil/${me.handle}` }, { label: t('Definições'), icon: Settings, to: '/definicoes' },
      ...data?.accounts.filter((a) => !a.current).map((a) => ({ label: a.name, note: t('Mudar para @{handle}', { handle: a.handle }), icon: UsersRound, run: () => go.mutate({ user: a.id }) })) ?? [],
      { label: t('Ajuda'), icon: LifeBuoy, to: '/ajuda' }, { label: t('Termos e privacidade'), icon: ShieldCheck, to: '/privacidade' }, { label: t('Juntar outra conta'), icon: UserRoundPlus, to: '/entrar?outra=1' }, { label: t('Sair'), icon: LogOut, run: onSignOut },
    ]} trigger={(open, on) => <button type="button" aria-label={t('A tua conta')} aria-haspopup="menu" aria-expanded={on} onClick={open} {...stylex.props(s.me, row ? s.meRow : s.mePhone)}><Avatar who={me} size={row ? 40 : 40} />{row ? <><span {...stylex.props(s.meWide)}>{me.name}<span {...stylex.props(s.meNote)}>@{me.handle}</span></span><Icon as={ChevronsUpDown} size={18} /></> : <span {...stylex.props(s.meName)}>{firstName(me.name)}</span>}</button>} />
  );
}

export function Shell() {
  const { data: auth } = useAuth(), { data: me, error, refetch } = useGetMe(!!auth?.me), { pathname, search } = useLocation();
  if (auth && !auth.me) return <Navigate to="/entrar" replace state={{ from: pathname + search }} />;
  if (me?.memorial) return <Locked />;
  if (me) return <Workspace />;
  return <Splash error={error?.message} retry={() => void refetch()} />;
}

/** Conta em memória: ninguém a usa. Só se pode dizer que foi engano. */
function Locked() { const m = useOnDemand(loadLocked, true); return m ? <m.Locked /> : <Splash />; }
let alive = false;
function Workspace() {
  const navigate = useNavigate(); useLive(); useUsage(); const me = useMe(); useEffect(() => { void flushOutbox(me.id); }, [me.id]);
  // Atalho "Publicar" do ícone da aplicação, e o que outra aplicação partilha para aqui.
  useEffect(() => { const k = new URLSearchParams(search), text = ['titulo', 'texto', 'ligacao'].map((n) => k.get(n)).filter(Boolean).join('\n'); if (text || k.get('publicar')) { void navigate('/', { replace: true }); openComposer('texto', text ? { text } : {}); } }, []);
  const count = useCounts(), { pathname, search } = useLocation(), online = useOnline();
  const [menu, setMenu] = useState(false), [finding, setFinding] = useState(false), composer = useComposer(), notes = useToasts(), { rail } = usePrefs(), chats = useOpenChats(), ring = ringing.use(), room = joined.use(), want = wish.use(), small = mini.use();
  const [, zone = '', deep] = pathname.split('/'), panel = zone === 'administracao', inner = deep && zone in INNER ? zone : '', films = zone === 'videos', messages = pathname.startsWith('/mensagens'), fixed = messages || films || /^\/grupos\/[^/]+\/canais/.test(pathname), inThread = /^\/(mensagens|direto|grupos\/[^/]+\/canais)\/./.test(pathname), talking = inThread && !pathname.startsWith('/direto');
  const pull = useOnDemand(loadPull, true), toasts = useOnDemand(loadToasts, true), asks = useOnDemand(loadAsks, true), rest = useOnDemand(loadRest, true), dock = useOnDemand(loadDock, !messages && !panel && chats.length > 0), editor = useOnDemand(loadComposer, !!composer), calls = useOnDemand(loadCalls, !!(ring || room || want)), tiny = useOnDemand(loadMini, !!small);
  const out = useAuthDo('logout', { done: () => location.assign(import.meta.env.BASE_URL) });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]'), k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === 'k') { e.preventDefault(); find(); }
      if (typing || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
      if (k === 'n') { e.preventDefault(); openComposer(); } if (k === '/') { e.preventDefault(); find(); } if (k === 'm') void navigate('/mensagens'); if (k === 'h') void navigate('/'); if (k === 'a') void navigate('/notificacoes'); if (k === '?') void import('../features/care-extras').then((m) => m.openShortcuts());
      if (!e.repeat && 'jklcs'.includes(k) || k === 'enter') void import('../lib/keys').then((m) => m.press(k));
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [navigate]);
  useEffect(() => { if (saving()) return; const later = setTimeout(() => { void loadComposer().catch(() => {}); void loadDock().catch(() => {}); }, 2500); return () => clearTimeout(later); }, []);
  useEffect(() => { void import('../ui/life').then((m) => { if (!alive) { alive = true; m.startLife(); } }).catch(() => {}); }, []);
  const badge = count.messages + count.notices;
  useEffect(() => { void (badge ? navigator.setAppBadge?.(badge) : navigator.clearAppBadge?.())?.catch(() => {}); }, [badge]);

  const strips = <Strips online={online} />, signOut = () => { setMenu(false); out.mutate({}); };
  return (
    <>
      <a href="#conteudo" {...stylex.props(s.skip)}>{t('Saltar para o conteúdo')}</a>
      {/* O painel da equipa é uma página à parte: traz o seu próprio topo e menu. */}
      {!panel && <aside {...stylex.props(deckTheme, s.side, rail && s.railSide)}>
        <Go to="/" aria-label={t('{brand}, início', { brand: BRAND })} style={s.brand}><Mark /><span {...stylex.props(s.word, s.fade, rail && s.away)}>{BRAND}</span></Go>
        <SideNav onSignOut={signOut} rail={rail} fold />
      </aside>}
      <div {...stylex.props(!panel && s.main, fixed && s.mainFixed, rail && !panel && s.railMain, talking && s.mainTalk)}>
        {!panel && <><header data-barra {...stylex.props(deckTheme, s.bar, (talking || films) && s.barAway)}>
          <div {...stylex.props(s.barIn)}>
            {inner ? !finding && <Back at={inner} /> : <Go to="/" aria-label={t('{brand}, início', { brand: BRAND })} style={s.home}><Mark />{!finding && <span {...stylex.props(s.word, s.homeWord)}>{BRAND}</span>}</Go>}
            <TopSearch open={finding} onOpen={setFinding} away={pathname === '/pesquisa'} />
            <div {...stylex.props(s.tools, finding && s.toolsAway)}>
              {DEMO && <span data-dica={t('Fica tudo neste navegador')} {...stylex.props(s.badge)}>{t('Dados fictícios')}</span>}
              <Go to="/notificacoes" aria-label={t('Notificações ({n} por ver)', { n: count.notices })} data-dica={t('Notificações')} data-tecla="A" style={iconLink}><Icon as={Bell} size={22} /><Count n={count.notices} /></Go>
              <Account onSignOut={signOut} />
            </div>
          </div>
        </header>
        {strips}</>}
        <main id="conteudo" tabIndex={-1} style={{ display: 'contents' }}><Outlet context={strips} /></main>
      </div>
      {!panel && <nav aria-label={t('Acessos principais')} {...stylex.props(deckTheme, s.tabs, inThread && s.tabsHidden)}>
        <MobileTab to="/" icon={House} label={t('Início')} />
        <MobileTab to="/videos" icon={Clapperboard} label={t('Vídeos')} />
        <IconButton label={t('Criar publicação')} icon={Plus} size={24} style={s.fab} onClick={() => openComposer()} />
        <MobileTab to="/mensagens" icon={MessageCircle} label={t('Mensagens')} dot={count.messages > 0} />
        <button type="button" onClick={() => setMenu(true)} {...stylex.props(s.tab)}><span {...stylex.props(s.tabIcon)}><Avatar who={me} size={24} />{count.requests > 0 && <span data-pulso {...stylex.props(s.tabDot)} />}</span>{t('Menu')}</button>
      </nav>}
      {menu && <Drawer onClose={() => setMenu(false)} onSignOut={signOut} />}
      {dock && <Guard><dock.ChatDock ids={chats} /></Guard>}
      {editor && composer && <Guard onFail={closeComposer}><editor.Composer {...composer} /></Guard>}
      {calls && <Guard><calls.Calls /></Guard>}{tiny && <Guard onFail={() => mini.set(null)}><tiny.Mini /></Guard>}
      {rest && <rest.Wellbeing />}<ModalHost />{asks && <asks.AskHost />}
      <div role="status" aria-live="polite">{toasts && <toasts.Toasts notes={notes} />}</div>
      {pull && <pull.Pull off={fixed} />}
      <ScrollRestoration />
    </>
  );
}
/** A conta só se pede depois de se saber que há sessão. */
const useGetMe = (on: boolean) => useGetIf(on, 'getMe');
