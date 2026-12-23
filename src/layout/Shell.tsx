import * as stylex from '@stylexjs/stylex';
import { useQuery } from '@tanstack/react-query';
import {
  Bell, Bookmark, House, LogOut, Menu, MessageCircle, Moon, Plus, Search, Settings, Sun, UserRound, UsersRound, UserRoundPlus, X, type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Navigate, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router';
import { q, useMe, useRealtime } from '../api/queries';
import { BRAND } from '../brand';
import { useOpenChats } from '../features/dock-state';
import { isDark, setTheme, useThemeChoice } from '../lib/theme';
import { firstName } from '../lib/util';
import { deckTheme } from '../theme/themes';
import { bp, c, ease, font } from '../theme/tokens.stylex';
import { Avatar, Count, Go, Icon, IconButton, iconLink } from '../ui/controls';
import { toast, useToast } from '../ui/toast';
import { openComposer, useComposer } from './composer-state';

// Só fazem falta quando se carrega num botão: ficam fora do arranque e chegam com o navegador parado.
const loadComposer = () => import('../features/Composer');
const loadDock = () => import('../features/ChatDock');
const loadSignOut = () => import('./SignOut');

/** Módulo pedido quando faz falta. Ao contrário de React.lazy, não atrasa a abertura se já cá estiver. */
function useOnDemand<T extends object>(load: () => Promise<T>, wanted: boolean) {
  const [module, setModule] = useState<T>();
  useEffect(() => {
    if (wanted && !module) load().then(setModule, () => toast('Sem ligação. Tenta outra vez daqui a pouco.'));
  }, [wanted, module, load]);
  return wanted ? module : undefined;
}

const rise = stylex.keyframes({ from: { opacity: 0, transform: 'translate(-50%, 10px)' } });
const slide = stylex.keyframes({ from: { transform: 'translateX(-100%)' } });
const wide = { default: 'flex', [bp.compact]: 'none' } as const;

const s = stylex.create({
  skip: { position: 'fixed', left: 16, top: { default: -160, ':focus': 16 }, zIndex: 50, padding: 12, borderRadius: 10, backgroundColor: c.deck3, color: '#ffffff', fontWeight: 600 },
  side: { position: 'fixed', insetBlock: 0, left: 0, zIndex: 6, width: 252, display: wide, flexDirection: 'column', overflowY: 'auto', scrollbarWidth: 'none', backgroundColor: c.deck, color: c.ink },
  brand: { display: 'flex', alignItems: 'center', gap: 12, minHeight: 64, paddingInline: 20 },
  mark: { width: 36, height: 36 },
  word: { fontFamily: font.big, fontWeight: 800, fontSize: 25, letterSpacing: '-.05em', lineHeight: 1 },
  nav: { flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 16, paddingInline: 12, paddingTop: 6 },
  group: { display: 'grid', gap: 2 },
  label: { paddingInline: 12, paddingBottom: 4, fontSize: 12, fontWeight: 550, color: c.muted },
  link: {
    display: 'flex', alignItems: 'center', gap: 12, minHeight: 42, paddingInline: 12, borderRadius: 10, fontSize: 15, fontWeight: 500,
    color: { default: c.muted, ':hover': '#ffffff' }, backgroundColor: { default: 'transparent', ':hover': c.deck2 },
    transitionProperty: 'background-color, color', transitionDuration: '150ms',
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: '#ffffff', outlineOffset: -2,
  },
  linkOn: { backgroundColor: c.deck2, color: '#ffffff', fontWeight: 650, boxShadow: 'inset 0 0 0 1px #ffffff14' },
  linkText: { flexGrow: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  pill: { minWidth: 24, paddingBlock: 2, paddingInline: 7, borderRadius: 20, backgroundColor: c.solid, color: c.onSolid, fontSize: 12, fontWeight: 700, textAlign: 'center' },
  lit: { color: c.link },
  utility: { position: 'sticky', bottom: 0, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginTop: 'auto', marginInline: -12, paddingBlock: 8, paddingInline: 12, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.deck3, backgroundColor: c.deck },
  utilityItem: { justifySelf: 'center', color: c.muted },
  main: { minHeight: '100dvh', display: 'flex', flexDirection: 'column', marginLeft: { default: 252, [bp.compact]: 0 } },
  mainFixed: { height: '100dvh', minHeight: 0, overflow: 'hidden' },
  bar: { position: 'sticky', top: 0, zIndex: 5, flexShrink: 0, paddingTop: 'env(safe-area-inset-top)', backgroundColor: c.deck, color: c.ink },
  barIn: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, width: '100%', maxWidth: 1480, minHeight: 64, marginInline: 'auto', paddingInline: { default: 40, [bp.phone]: 12 } },
  home: { display: { default: 'none', [bp.compact]: 'flex' }, alignItems: 'center', gap: 10 },
  search: {
    display: { default: 'flex', [bp.phone]: 'none' }, alignItems: 'center', gap: 10, width: 'clamp(210px, 34vw, 440px)', minHeight: 42, paddingInline: 13, borderRadius: 10,
    borderWidth: 1, borderStyle: 'solid', borderColor: { default: c.edge, ':hover': c.field }, backgroundColor: c.inset, color: c.muted, fontSize: 14,
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: '#ffffff', outlineOffset: 2,
  },
  searchText: { flexGrow: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'left' },
  kbd: { display: { default: 'inline', [bp.medium]: 'none' }, paddingBlock: 2, paddingInline: 6, borderRadius: 5, borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, fontFamily: font.body, fontSize: 12 },
  tools: { display: 'flex', alignItems: 'center', gap: { default: 4, [bp.phone]: 0 } },
  badge: { display: 'inline-flex', alignItems: 'center', minHeight: 30, paddingInline: 11, borderRadius: 20, backgroundColor: c.deck2, color: c.muted, fontSize: 12, fontWeight: 650, whiteSpace: 'nowrap' },
  phoneOnly: { display: { default: 'none', [bp.phone]: 'grid' } },
  me: { display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, marginLeft: 6, paddingBlock: 3, paddingInline: '4px 10px', borderRadius: 10, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: '#ffffff' },
  meName: { display: { default: 'inline', [bp.medium]: 'none' }, fontSize: 14, fontWeight: 650 },
  tabs: {
    position: 'fixed', insetInline: 0, bottom: 0, zIndex: 7, display: { default: 'none', [bp.compact]: 'grid' }, gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', alignItems: 'center',
    paddingInline: 6, paddingTop: 5, paddingBottom: 'calc(5px + env(safe-area-inset-bottom))', backgroundColor: c.deck, color: c.ink,
  },
  tabsHidden: { display: 'none' },
  tab: { position: 'relative', display: 'grid', justifyItems: 'center', alignContent: 'center', gap: 3, minHeight: 54, borderRadius: 10, fontSize: 12, fontWeight: 550, color: c.muted, textAlign: 'center' },
  tabOn: { color: '#ffffff', fontWeight: 700 },
  tabIcon: { position: 'relative', display: 'block' },
  tabDot: { position: 'absolute', top: -2, right: -5, width: 9, height: 9, borderRadius: '50%', backgroundColor: c.link, boxShadow: `0 0 0 2px ${c.deck}` },
  fab: { justifySelf: 'center', width: 52, height: 52, borderRadius: 16, backgroundColor: { default: c.solid, ':hover': c.solidHover }, color: c.onSolid },
  drawer: { height: '100dvh', maxHeight: 'none', width: 'min(300px, 86vw)', margin: 0, padding: 0, borderWidth: 0, backgroundColor: c.deck, color: c.ink, animationName: slide, animationDuration: '180ms', animationTimingFunction: ease.out, '::backdrop': { backgroundColor: '#1f1b1c99' } },
  drawerIn: { minHeight: '100%', display: 'flex', flexDirection: 'column' },
  drawerHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingRight: 10 },
  toast: {
    position: 'fixed', zIndex: 70, inset: 'auto', margin: 0, left: '50%', bottom: { default: 28, [bp.compact]: 'calc(88px + env(safe-area-inset-bottom))' }, transform: 'translate(-50%, 0)', width: 'max-content', maxWidth: 'min(480px, calc(100vw - 32px))',
    paddingBlock: 13, paddingInline: 20, borderRadius: 14, borderWidth: 1, borderStyle: 'solid', borderColor: c.deck3, backgroundColor: c.deck, color: '#ffffff', fontSize: 14, fontWeight: 550, boxShadow: c.float,
    animationName: rise, animationDuration: '200ms', animationTimingFunction: ease.out,
  },
});

const Mark = () => (
  <svg viewBox="0 0 64 64" aria-hidden {...stylex.props(s.mark)}><rect width="64" height="64" rx="16" fill="#fff" /><path d="M18 14h10v26h18v10H18z" fill="#1f1b1c" /><circle cx="43" cy="21" r="7" fill="#2a5bea" /></svg>
);

function NavLink({ to, icon, label, count = 0, lead }: { to: string; icon?: LucideIcon; label: string; count?: number; lead?: React.ReactNode }) {
  const { pathname } = useLocation();
  const current = to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`) && !lead && to !== '/grupos';
  return (
    <Go to={to} aria-current={current ? 'page' : undefined} style={[s.link, current && s.linkOn]}>
      {icon ? <Icon as={icon} style={current && s.lit} /> : lead}<span {...stylex.props(s.linkText)}>{label}</span>
      {count > 0 && <span {...stylex.props(s.pill)}><span aria-hidden>{count}</span><span hidden> por ver</span></span>}
    </Go>
  );
}

function useCounts() {
  const { data: chats } = useQuery(q.chats), { data: notices } = useQuery(q.notices), { data: people } = useQuery(q.people);
  return {
    messages: chats?.reduce((t, x) => t + x.unread, 0) ?? 0,
    notices: notices?.filter((n) => !n.read).length ?? 0,
    requests: people?.filter((p) => p.friendship === 'recebido').length ?? 0,
  };
}

function SideNav({ onSignOut }: { onSignOut: () => void }) {
  const me = useMe(), count = useCounts(), { data: groups } = useQuery(q.groups);
  const dark = isDark(useThemeChoice());
  const joined = groups?.filter((g) => g.joined) ?? [];
  return (
    <nav aria-label="Navegação principal" {...stylex.props(s.nav)}>
      <div {...stylex.props(s.group)}>
        <NavLink to="/" icon={House} label="Início" />
        <NavLink to="/mensagens" icon={MessageCircle} label="Mensagens" count={count.messages} />
        <NavLink to="/amigos" icon={UserRoundPlus} label="Amigos" count={count.requests} />
        <NavLink to="/grupos" icon={UsersRound} label="Grupos" />
        <NavLink to="/notificacoes" icon={Bell} label="Notificações" count={count.notices} />
      </div>
      <div {...stylex.props(s.group)}>
        <div {...stylex.props(s.label)}>Tu</div>
        <NavLink to={`/perfil/${me.id}`} icon={UserRound} label="Perfil" />
        <NavLink to="/guardados" icon={Bookmark} label="Guardados" />
      </div>
      {joined.length > 0 && (
        <div {...stylex.props(s.group)}>
          <div {...stylex.props(s.label)}>Os teus grupos</div>
          {joined.map((g) => <NavLink key={g.id} to={`/grupos/${g.id}`} label={g.name} lead={<Avatar who={g} size={24} square />} />)}
        </div>
      )}
      <div {...stylex.props(s.utility)}>
        <IconButton label={dark ? 'Mudar para tema claro' : 'Mudar para tema escuro'} icon={dark ? Sun : Moon} style={s.utilityItem} onClick={() => setTheme(dark ? 'light' : 'dark')} />
        <Go to="/definicoes" aria-label="Definições" title="Definições" style={[iconLink, s.utilityItem]}><Icon as={Settings} size={21} /></Go>
        <IconButton label="Sair" icon={LogOut} style={s.utilityItem} onClick={onSignOut} />
      </div>
    </nav>
  );
}

function Drawer({ onClose, onSignOut }: { onClose: () => void; onSignOut: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), { pathname } = useLocation(), first = useRef(pathname);
  useEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => { if (pathname !== first.current) onClose(); }, [pathname, onClose]);
  return (
    <dialog ref={ref} aria-label="Menu" onClose={onClose} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }} {...stylex.props(deckTheme, s.drawer)}>
      <div {...stylex.props(s.drawerIn)}>
        <div {...stylex.props(s.drawerHead)}><span {...stylex.props(s.brand)}><Mark /><span {...stylex.props(s.word)}>{BRAND}</span></span><IconButton label="Fechar menu" icon={X} onClick={onClose} /></div>
        <SideNav onSignOut={onSignOut} />
      </div>
    </dialog>
  );
}

function MobileTab({ to, icon, label, dot }: { to: string; icon: LucideIcon; label: string; dot?: boolean }) {
  const { pathname } = useLocation();
  const on = to === '/' ? pathname === '/' : pathname.startsWith(to);
  return (
    <Go to={to} aria-current={on ? 'page' : undefined} style={[s.tab, on && s.tabOn]}>
      <span {...stylex.props(s.tabIcon)}><Icon as={icon} size={22} style={on && s.lit} />{dot && <span {...stylex.props(s.tabDot)} />}</span>{label}
    </Go>
  );
}

/** Vai para a camada de topo, para se ver também por cima de uma caixa de diálogo aberta. */
function Toast({ text }: { text: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.showPopover?.(); }, []);
  return <div ref={ref} popover="manual" {...stylex.props(s.toast)}>{text}</div>;
}

export function Shell() {
  const { data: me } = useQuery(q.me), { pathname } = useLocation();
  return me ? <Workspace /> : <Navigate to="/entrar" replace state={{ from: pathname }} />;
}

function Workspace() {
  useRealtime();
  const me = useMe(), count = useCounts(), navigate = useNavigate(), { pathname } = useLocation();
  const [menu, setMenu] = useState(false), [leaving, setLeaving] = useState(false);
  const composer = useComposer(), note = useToast(), chats = useOpenChats();
  const messages = pathname.startsWith('/mensagens'), inThread = /^\/mensagens\/./.test(pathname);

  const dock = useOnDemand(loadDock, !messages && chats.length > 0), editor = useOnDemand(loadComposer, !!composer), exit = useOnDemand(loadSignOut, leaving);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); void navigate('/pesquisa'); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [navigate]);

  useEffect(() => {
    const later = setTimeout(() => { void loadComposer().catch(() => {}); void loadDock().catch(() => {}); }, 2500);
    return () => clearTimeout(later);
  }, []);

  const signOut = () => { setMenu(false); setLeaving(true); };
  return (
    <>
      <a href="#conteudo" {...stylex.props(s.skip)}>Saltar para o conteúdo</a>
      <aside {...stylex.props(deckTheme, s.side)}>
        <Go to="/" aria-label={`${BRAND}, início`} style={s.brand}><Mark /><span {...stylex.props(s.word)}>{BRAND}</span></Go>
        <SideNav onSignOut={signOut} />
      </aside>
      <div {...stylex.props(s.main, messages && s.mainFixed)}>
        <div {...stylex.props(deckTheme, s.bar)}>
          <div {...stylex.props(s.barIn)}>
            <Go to="/" aria-label={`${BRAND}, início`} style={s.home}><Mark /></Go>
            <Go to="/pesquisa" style={s.search}><Icon as={Search} size={19} /><span {...stylex.props(s.searchText)}>Pesquisar pessoas, grupos e publicações</span><kbd {...stylex.props(s.kbd)}>Ctrl K</kbd></Go>
            <div {...stylex.props(s.tools)}>
              <span title="Demonstração: as pessoas são fictícias e tudo fica guardado só neste navegador" {...stylex.props(s.badge)}>Dados fictícios</span>
              <Go to="/pesquisa" aria-label="Pesquisar" style={[iconLink, s.phoneOnly]}><Icon as={Search} size={21} /></Go>
              <Go to="/notificacoes" aria-label={`Notificações (${count.notices} por ver)`} title="Notificações" style={iconLink}><Icon as={Bell} size={22} /><Count n={count.notices} /></Go>
              <Go to={`/perfil/${me.id}`} aria-label="O teu perfil" style={s.me}><Avatar who={me} size={36} /><span {...stylex.props(s.meName)}>{firstName(me.name)}</span></Go>
            </div>
          </div>
        </div>
        <main id="conteudo" tabIndex={-1} style={{ display: 'contents' }}><Outlet /></main>
      </div>
      <nav aria-label="Acessos principais" {...stylex.props(deckTheme, s.tabs, inThread && s.tabsHidden)}>
        <MobileTab to="/" icon={House} label="Início" />
        <MobileTab to="/amigos" icon={UserRoundPlus} label="Amigos" dot={count.requests > 0} />
        <IconButton label="Criar publicação" icon={Plus} size={24} style={s.fab} onClick={() => openComposer()} />
        <MobileTab to="/mensagens" icon={MessageCircle} label="Mensagens" dot={count.messages > 0} />
        <button type="button" onClick={() => setMenu(true)} {...stylex.props(s.tab)}><Icon as={Menu} size={22} />Menu</button>
      </nav>
      {menu && <Drawer onClose={() => setMenu(false)} onSignOut={signOut} />}
      {dock && <dock.ChatDock ids={chats} />}
      {editor && composer && <editor.Composer groupId={composer.groupId} start={composer.start} />}
      {exit && <exit.SignOut onClose={() => setLeaving(false)} />}
      <div role="status" aria-live="polite">{note && <Toast key={note.key} text={note.text} />}</div>
      <ScrollRestoration />
    </>
  );
}
