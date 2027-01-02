import {localState} from '../lib/workspaceStorage';
import * as stylex from '@stylexjs/stylex';
import { ArrowLeft, Ellipsis, Bell, Compass, House, MessageCircle, Plus, Search, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type HTMLAttributes, type MouseEvent } from 'react';
import { Navigate, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router';
import { DEMO } from '../api/backend';
import { outbox } from '../lib/outboxState';
import { usePending } from '../ui/ask';
import type { Chat, Person } from '../../core/types';
import { useAuth, useAuthDo, useGet, useGetIf, useMe, useOnline } from '../api/queries';
import { BRAND } from '../brand';
import { Agua } from '../ui/Agua';
import { Mark, Wordmark } from '../ui/Mark';
import { joined, ringing, wish } from '../features/call-state';
import { docks, useOpenChats } from '../features/dock-state';
import { t } from '../lib/i18n';
import { mini } from '../lib/mini';
import { saving } from '../lib/prefs';
import { prefetch } from '../routes';
import { useGlide } from '../ui/motion';
import { deckTheme, night } from '../theme/themes';
import { bp, c, ease, font } from '../theme/tokens.stylex';
import { counting } from '../lib/titulo';
import { calm } from '../lib/util';
import { Guard } from '../ui/Guard';
import { ModalHost } from '../ui/modal';
import { Avatar, Button, Count, Go, Icon, IconButton, iconLink, Roll } from '../ui/controls';
import { Menu, type Seat } from '../ui/Menu';
import { toast, useToasts } from '../ui/toast';
import { closeComposer, openComposer, useComposer } from './composer-state';
import { useComposerModule } from './composer-loading';
import { fresh, useLive, useUsage } from './live';
import { Splash } from './Splash';
import { Strips } from './Strips';

// Só fazem falta quando se carrega num botão: ficam fora do arranque e chegam com o navegador parado.
const loadComposer = () => import('../features/Composer');
const loadDock = () => import('../features/ChatDock');
const loadToasts = () => import('./Toasts');
const loadAsks = () => import('../ui/AskHost');
const loadPull = () => import('./Pull');
const loadCalls = () => import('../features/Calls');
const loadTudo = () => import('./Tudo');
const loadFind = () => import('./Find');
const palette = () => void import('./Command').then((m) => m.openCommand(), () => find());
const loadMini = () => import('../features/Mini');
const loadTalk = () => import('../features/Talk');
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

const wide = { default: 'flex', [bp.compact]: 'none' } as const;

/** Com o telemóvel deitado, o recorte do ecrã fica do lado do menu. */
const NOTCH = 'env(safe-area-inset-left)', RAIL = 'calc(72px + env(safe-area-inset-left))';
const s = stylex.create({
  skip: { position: 'fixed', left: 16, top: { default: -160, ':focus': 16 }, zIndex: 50, padding: 12, borderRadius: 12, backgroundColor: c.act, color: c.onAct, fontWeight: 600 },
  side: { viewTransitionName: 'lado', position: 'fixed', insetBlock: 0, left: 0, zIndex: 6, boxSizing: 'border-box', width: RAIL, paddingLeft: NOTCH, paddingTop: 'env(safe-area-inset-top)', display: wide, flexDirection: 'column', overflowX: 'hidden', overflowY: 'auto', scrollbarWidth: 'none', color: c.ink },
  brand: { display: 'grid', placeItems: 'center', flexShrink: 0, minHeight: { default: 72, [bp.short]: 56 } },
  word: { fontFamily: font.big, fontWeight: 700, fontSize: 25, letterSpacing: '-.05em', lineHeight: 1 },
  nav: { position: 'relative', flexGrow: 1, display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 12, paddingInline: 4, paddingBottom: 12 },
  group: { display: 'grid', gap: 4 },
  make: { display: 'grid', placeItems: 'center', alignSelf: 'center', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.ink, outlineOffset: 2 },
  link: {
    position: 'relative', display: 'grid', justifyItems: 'center', alignContent: 'center', gap: 4, minHeight: 56, borderRadius: 12, fontSize: 12, fontWeight: 500, textAlign: 'center',
    color: { default: c.muted, ':hover': c.ink }, backgroundColor: { default: 'transparent', ':hover': c.deck2 },
    transitionProperty: 'background-color, color', transitionDuration: '220ms',
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.ink, outlineOffset: -2,
  },
  linkOn: { backgroundColor: { default: 'transparent', ':hover': 'transparent' }, color: { default: c.ink, ':hover': c.ink }, fontWeight: 700 },
  /** O botão do menu: a peça mais escura, sempre no fundo. */ whole: { marginTop: 'auto', color: c.ink, backgroundColor: { default: c.deck2, ':hover': c.hover } },
  nome: { whiteSpace: 'nowrap', letterSpacing: '-.03em' },
  glide: { position: 'absolute', left: 0, top: 0, opacity: 0, borderRadius: 12, backgroundColor: c.deck2 },
  utilityItem: { justifySelf: 'center', color: c.muted },
  main: { minHeight: '100dvh', display: 'flex', flexDirection: 'column', marginLeft: { default: RAIL, [bp.compact]: 0 } },
  mainFixed: { height: '100dvh', minHeight: 0, overflow: 'hidden' },
  // Uma conversa aberta no telemóvel fica com o ecrã todo; volta-se atrás pela seta dela.
  barAway: { display: { default: 'block', [bp.phone]: 'none' } }, mainTalk: { paddingTop: { default: 0, [bp.phone]: 'env(safe-area-inset-top)' } },
  bar: { viewTransitionName: 'barra', position: 'sticky', top: 0, zIndex: 5, flexShrink: 0, paddingTop: 'env(safe-area-inset-top)', color: c.ink },
  barIn: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: { default: 12, '@media (max-width: 350px)': 4 }, width: '100%', maxWidth: { default: 1260, [bp.huge]: 1560 }, minHeight: { default: 64, [bp.phone]: 58, [bp.short]: 52 }, marginInline: 'auto', paddingInline: { default: 'var(--margem)', [bp.phone]: 12, '@media (max-width: 350px)': 8 } },
  home: { display: { default: 'none', [bp.compact]: 'flex' }, alignItems: 'center', gap: 12, minHeight: 44, minWidth: 44 },
  homeOff: { display: { default: 'none', [bp.compact]: 'flex', [bp.phone]: 'none' } },
  backWord: { fontSize: 20, lineHeight: 1.2, whiteSpace: 'nowrap' },
  search: {
    display: 'flex', alignItems: 'center', gap: 12, width: { default: 'clamp(230px, 32vw, 420px)', [bp.phone]: 44 }, minHeight: 44, flexGrow: { default: 0, [bp.phone]: 0.0001 }, marginLeft: { default: 0, [bp.phone]: 'auto' }, paddingInline: { default: 12, [bp.phone]: 12 }, overflow: 'hidden', cursor: 'text', transitionProperty: 'background-color, border-color', transitionDuration: '220ms', transitionTimingFunction: ease.out, borderRadius: 99,
    borderWidth: 1, borderStyle: 'solid', borderColor: { default: c.edge, ':hover': c.field, [bp.phone]: 'transparent' }, backgroundColor: { default: c.inset, [bp.phone]: 'transparent' }, color: c.muted, fontSize: 14,
  },
  searchOpen: { width: { default: 'clamp(300px, 46vw, 560px)', [bp.phone]: 44 }, flexGrow: { default: 0, [bp.phone]: 1 }, marginLeft: 0, borderColor: c.link, backgroundColor: c.inset, boxShadow: `0 0 0 1px ${c.link}` },
  searchAway: { visibility: 'hidden' },
  searchInput: { flexGrow: 1, width: 0, minHeight: 40, padding: 0, borderWidth: 0, outline: 'none', backgroundColor: 'transparent', color: c.ink, fontSize: { default: 14, [bp.phone]: 16 }, '::placeholder': { color: c.muted, opacity: 1 } },
  only: { display: { default: 'none', [bp.compact]: 'inline', [bp.phone]: 'none' } }, toolsAway: { display: { default: 'flex', [bp.phone]: 'none' } },
  kbd: { display: { default: 'inline', [bp.medium]: 'none' }, paddingBlock: 2, paddingInline: 8, borderRadius: 6, borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, fontFamily: font.body, fontSize: 12 },
  tools: { display: 'flex', alignItems: 'center', gap: { default: 4, [bp.phone]: 0 } },
  homeWord: { display: { default: 'none', [bp.phone]: 'inline' }, fontSize: 25 }, meNote: { display: 'block', color: c.muted, fontSize: 13, fontWeight: 500 }, badge: { display: { default: 'inline', [bp.phone]: 'none' }, paddingInline: 8, color: c.faint, fontSize: 13, whiteSpace: 'nowrap' },
  me: { display: 'flex', alignItems: 'center', minHeight: 44, padding: 4, borderRadius: 12, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.ink },
  tabs: {
    position: 'fixed', insetInline: 0, bottom: 'calc(10px + env(safe-area-inset-bottom))', zIndex: 7, width: 'calc(100% - 32px)', maxWidth: 420, marginInline: 'auto', display: { default: 'none', [bp.compact]: 'grid' }, gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', alignItems: 'center', padding: 4, color: c.ink,
    // O fundo é uma peça à parte, para poder encolher sem apertar o que leva dentro.
    // O vidro fica quieto e a água pinta-se por cima, numa tela só dela (`ui/motor/mare.ts`): recortá-lo em cada imagem obrigava o navegador a refazer a página toda.
    '::after': { content: '""', position: 'absolute', inset: 0, zIndex: -2, borderRadius: 99, pointerEvents: 'none', boxShadow: '0 2px 4px var(--s1), var(--lado) 12px 24px -8px var(--s2), calc(var(--lado) * 2) 28px 48px -20px var(--s3)' },
  },
  /* A água, com 14 pontos a mais para onde ela pode subir. `color` é o corpo, `outline-color` o risco da margem. */ sea: { position: 'absolute', insetInline: 0, bottom: 0, top: -14, zIndex: -1, width: '100%', height: 'calc(100% + 14px)', color: 'light-dark(#ffffffdb, #12151edb)', outlineWidth: 0, outlineStyle: 'solid', outlineColor: 'var(--risca)', pointerEvents: 'none' },
  glass: { position: 'absolute', inset: 0, zIndex: -1, borderRadius: 99, pointerEvents: 'none', backgroundColor: 'light-dark(#ffffffdb, #12151edb)', backdropFilter: 'var(--lente, blur(18px) saturate(1.7))' },
  tabsHidden: { display: 'none' },
  tab: { position: 'relative', display: 'grid', justifyItems: 'center', alignContent: 'center', gap: { default: 4, [bp.short]: 0 }, minHeight: { default: 52, [bp.short]: 44 }, borderRadius: 12, /* A barra é estreita: com a letra maior, o nome cresce só até onde cabe numa linha. */ fontSize: { default: 'min(0.75rem, 3.1vw, 14px)', '@media (max-width: 350px)': 0, [bp.short]: 0 }, whiteSpace: 'nowrap', fontWeight: 500, color: c.muted, textAlign: 'center' },
  drop: { position: 'absolute', left: 0, top: 0, zIndex: -1, opacity: 0, borderRadius: 99, backgroundColor: 'light-dark(#2a5cea1f, #8fa9ff2b)', pointerEvents: 'none' },
  tabOn: { color: c.link, fontWeight: 600 },
  tabIcon: { position: 'relative', display: 'block' },
  // O ícone abre-se à volta do ponto, tal como as caras.
  quietPill: { backgroundColor: c.hover, color: c.second }, tabFace: { marginBlock: -1 }, tabCount: { position: 'absolute', /* Fica sempre dentro da barra: com um menu aberto por cima, o que saísse era cortado. */ top: -2, left: 16, minWidth: 18, height: 18, paddingInline: 4, borderRadius: 99, backgroundColor: c.solid, color: c.onSolid, fontSize: 12, fontWeight: 700, lineHeight: '18px', textAlign: 'center', fontVariantNumeric: 'tabular-nums' },
  tabDot: { position: 'absolute', top: -2, right: -4, width: 10, height: 10, borderRadius: '50%', backgroundColor: c.link }, tabCut: { maskImage: 'radial-gradient(circle 7px at 25px 3px, #0000 calc(100% - .5px), #000)' }, newsDot: { flexShrink: 0, width: 8, height: 8, marginRight: 8, borderRadius: '50%', backgroundColor: c.link }, newsRail: { position: 'absolute', right: 6, top: 8, marginRight: 0 }, dot: { display: 'block', width: '100%', height: '100%', borderRadius: '50%', backgroundColor: c.link },
  fabDrop: { width: 48, height: 48, borderRadius: 24, boxShadow: 'var(--brilho)' },
  fab: { justifySelf: 'center', width: 48, height: 44, borderRadius: 16, backgroundColor: { default: c.act, ':hover': c.actHover }, color: c.onAct },
});


const KEYS: Record<string, string> = { '/': 'H', '/notificacoes': 'A', '/mensagens': 'M' };
/** O nome acessível conserva o rótulo visível e informa a contagem real, sem o limite visual. */
export const navCountLabel = (to: string, label: string, n = 0) => n ? `${label} (${n} ${t(to.startsWith('/grupos/') ? n === 1 ? 'publicação nova' : 'publicações novas' : to === '/mensagens' ? 'por ler' : to === '/amigos' ? n === 1 ? 'pedido de amizade' : 'pedidos de amizade' : 'por ver')})` : label;
/** Carregar em Início já lá estando: sobe ao topo e, se já se está no topo, vai buscar o que há de novo. */
function homeAgain(e: MouseEvent<HTMLAnchorElement>, here: boolean) {
  if (!here || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  if (scrollY > 8) scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
  else void import('../features/PostList').then((m) => m.refreshFeed(), () => {});
}
/** Chegaram publicações depois de se sair do Início. O que lá apareceu enquanto se estava a ver já não conta. */
export function useHomeNews(at: string) {
  const waiting = fresh.use(), known = useRef(new Set<string>());
  useEffect(() => { if (at === '/') known.current = new Set(waiting.map((k) => k.post)); }, [at, waiting]);
  return at !== '/' && waiting.some((k) => !known.current.has(k.post));
}
export const newsLabel = (label: string, news?: boolean) => news ? `${label} (${t('publicações novas')})` : label;
function NavLink({ to, icon, label, count = 0, who, news, own }: { /** Páginas a que se chega por esta: o menu diz onde se está. */ own?: RegExp; to: string; /** Quem está à espera de resposta. */ who?: Person | Chat | undefined; /** Um ponto, sem número: há coisas novas à espera. */ news?: boolean; icon: LucideIcon; label: string; count?: number }) {
  const { pathname } = useLocation(), current = to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`) || !!own?.test(pathname);
  return (
    <Go data-nav data-ui-chrome to={to} {...(KEYS[to] && { 'data-dica': label, 'data-tecla': KEYS[to], 'data-lado': 'direita' })} aria-current={current ? 'page' : undefined} aria-label={newsLabel(navCountLabel(to, label, count), news)} {...(to === '/' && { onClick: (e: MouseEvent<HTMLAnchorElement>) => homeAgain(e, current) })} style={[s.link, current && s.linkOn]}>
      <span {...stylex.props(s.tabIcon)}>{/* À espera de resposta, a cara de quem escreveu toma o lugar do ícone, menos na própria página. */}{count > 0 && who && !current ? <Avatar who={who} size={24} /> : <Icon as={icon} size={22} style={news && s.tabCut} />}{count > 0 ? <span aria-hidden {...stylex.props(s.tabCount)}><Roll n={count} max={99} /></span> : news && <span aria-hidden {...stylex.props(s.tabDot)} />}</span><span {...stylex.props(s.nome)}>{label}</span>
    </Go>
  );
}

export function useCounts() {
  const { data: chats } = useGet('getChats'), { data: notices } = useGet('getNotices'), { data: people } = useGet('getPeople');
  // A cara de quem escreveu. Conversas trancadas, secretas e pedidos de mensagem não mostram de quem são.
  const wrote = chats?.find((x) => x.unread && !(x.muted || x.archived || x.locked || x.secret || x.request));
  return {
    writer: wrote?.isGroup ? wrote : wrote?.people[0] ?? wrote,
    messages: chats?.reduce((n, x) => n + (x.muted || x.archived ? 0 : x.unread), 0) ?? 0, notices: notices?.filter((n) => !n.read).length ?? 0, requests: people?.filter((p) => p.friendship === 'recebido').length ?? 0,
  };
}

const find = () => document.querySelector<HTMLInputElement>('main [role=search] input, #pesquisa-topo')?.focus();
/** Pesquisa da barra de cima: estreita em repouso (só a lupa no telemóvel), abre ao receber o foco. */
function TopSearch({ open, onOpen, away }: { open: boolean; onOpen: (v: boolean) => void; away: boolean }) {
  const [text, setText] = useState(''), navigate = useNavigate(), q = text.trim(), box = useRef<HTMLLabelElement>(null), list = useOnDemand(loadFind, open);
  return (
    <form role="search" inert={away} onSubmit={(e) => { e.preventDefault(); setText(''); (document.activeElement as HTMLElement).blur(); void navigate(q ? `/pesquisa?q=${encodeURIComponent(q)}` : '/pesquisa', { viewTransition: true }); }} style={{ display: 'contents' }}>
      <label ref={box} {...stylex.props(s.search, open && s.searchOpen, away && s.searchAway)}>
        <Icon as={Search} size={19} />
        <input id="pesquisa-topo" type="search" enterKeyHint="search" aria-label={t('Pesquisar ou perguntar')} placeholder={t('Pesquisar no Lusorae')} maxLength={80} value={text} onChange={(e) => setText(e.target.value)} onClick={(e) => { if (innerWidth <= 640) { e.currentTarget.blur(); palette(); } }} onFocus={() => { if (innerWidth <= 640) return; onOpen(true); prefetch('/pesquisa'); }} onBlur={() => onOpen(false)} onKeyDown={(e) => { if (e.key === 'Escape') e.currentTarget.blur(); else if (e.key === 'Enter' && innerWidth <= 640) { e.preventDefault(); palette(); } }} {...stylex.props(s.searchInput)} />
        {!open && <kbd {...stylex.props(s.kbd)}>Ctrl K</kbd>}
      </label>{list && <list.Find q={q} by={box.current!} done={() => { setText(''); (document.activeElement as HTMLElement).blur(); }} />}
    </form>
  );
}

/** Páginas de dentro: sem a barra do lado, mostram para onde se volta, em vez da marca. */
const INNER: Record<string, string> = { p: 'Publicação', grupos: 'Comunidade', eventos: 'Encontro', perfil: 'Perfil', etiqueta: 'Etiqueta', som: 'Som', nos: 'Nós os dois', definicoes: 'Definições', direto: 'Direto', chamada: 'Chamada', convite: 'Convite' };
const UP: Record<string, string> = { grupos: '/grupos', eventos: '/eventos', perfil: '/amigos', definicoes: '/definicoes', direto: '/diretos', chamada: '/mensagens', convite: '/mensagens' };
function Back({ at }: { at: string }) {
  const navigate = useNavigate(), who = decodeURIComponent(useLocation().pathname.split('/')[2] ?? ''), mark = { perfil: '@' }[at];
  return <button type="button" aria-label={`${t('Voltar atrás')}, ${t(INNER[at]!)}`} onClick={() => void (history.state?.idx > 0 ? navigate(-1) : navigate(UP[at] ?? '/'))} {...stylex.props(s.home)}><Icon as={ArrowLeft} size={22} /><span data-palavra="" {...stylex.props(s.word, s.backWord)}>{mark ? mark + who : t(INNER[at]!)}</span></button>;
}

/** A tira do computador: publicar, os três sítios de todos os dias, e o menu com tudo o resto. */
function SideNav({ news, menu, onMenu }: { news: boolean; menu: boolean; onMenu: (at: HTMLElement) => void }) {
  const me = useMe(), count = useCounts(), { box, pill } = useGlide<HTMLElement>('[data-nav][aria-current]');
  return (
    <nav ref={box} aria-label={t('Navegação principal')} {...stylex.props(s.nav)}>
      <span ref={pill} aria-hidden {...stylex.props(s.glide)} />
      <button type="button" aria-label={t('Publicar')} data-dica={t('Criar publicação')} data-tecla="N" data-lado="direita" onClick={() => openComposer()} {...stylex.props(s.fab, s.make)}><Icon as={Plus} size={24} /></button>
      <div {...stylex.props(s.group)}>
        <NavLink to="/" icon={House} label={t('Início')} news={news} />
        <NavLink to="/explorar" icon={Compass} label={t('Explorar')} own={/^\/(videos|diretos)$/} />
        <NavLink to="/mensagens" icon={MessageCircle} label={t('Mensagens')} count={count.messages} who={count.writer} />
      </div>
      <button type="button" aria-haspopup="menu" aria-expanded={menu} aria-label={navCountLabel('/amigos', t('Menu'), count.requests)} onClick={(e) => onMenu(e.currentTarget)} {...stylex.props(s.link, s.whole)}><span {...stylex.props(s.tabIcon, s.tabFace)}><Avatar who={me} size={28} />{count.requests > 0 && <span aria-hidden {...stylex.props(s.tabCount)}><Roll n={count.requests} max={99} /></span>}</span><span>{t('Menu')}</span></button>
    </nav>
  );
}

/** A barra de baixo. Uma gota fica por trás do sítio onde estás e corre até ao seguinte, ou até ao botão do menu que está aberto. */
function Tabs({ children, ...rest }: HTMLAttributes<HTMLElement>) {
  const { box, pill, place } = useGlide<HTMLElement>(':scope > [aria-current]', ':scope > [aria-expanded=true]');
  // A água levanta o sítio onde estás, e a mancha por trás dele acompanha.
  useEffect(() => { const eye = new MutationObserver(() => place(false)); eye.observe(box.current!, { attributes: true, attributeFilter: ['data-mare', 'data-junta'] }); return () => eye.disconnect(); }, [box, place]);
  // A água chega depois da página; até lá, e sem ela, a barra é uma pastilha lisa.
  useEffect(() => { if (saving() || typeof ResizeObserver === 'undefined' || typeof Path2D === 'undefined') return; let end: (() => void) | undefined, on = true; void import('../ui/motor/mare').then((m) => { if (on && box.current) end = m.mare(box.current); }, () => {}); return () => { on = false; end?.(); }; }, [box]);
  return <nav ref={box} {...rest}><i data-vidro aria-hidden {...stylex.props(s.glass)} /><canvas data-margem width={0} height={0} aria-hidden {...stylex.props(s.sea)} />{children}<span ref={pill} data-gota aria-hidden {...stylex.props(s.drop)} /></nav>;
}
function MobileTab({ to, icon, label, count = 0, news }: { to: string; icon: LucideIcon; label: string; count?: number; news?: boolean }) {
  const { pathname } = useLocation(), on = to === '/' ? pathname === '/' : pathname.startsWith(to);
  return <Go to={to} aria-current={on ? 'page' : undefined} aria-label={newsLabel(navCountLabel(to, label, count), news)} {...(to === '/' && { onClick: (e: MouseEvent<HTMLAnchorElement>) => homeAgain(e, on) })} style={[s.tab, on && s.tabOn]}><span {...stylex.props(s.tabIcon)}><Icon as={icon} size={26} style={news && s.tabCut} />{count > 0 ? <span aria-hidden data-conta {...stylex.props(s.tabCount)}><Roll n={count} max={99} /></span> : news && <span {...stylex.props(s.tabDot)} />}</span><span data-rotulo>{label}</span></Go>;
}

/** Contas neste dispositivo: trocar, juntar outra e sair. */
export function Account({ onSignOut, slim }: { onSignOut: () => void; /** Só os três pontos, ao lado de quem já se vê. */ slim?: boolean }) {
  const me=useMe(),{data}=useAuth(),navigate=useNavigate(),[factory,setFactory]=useState<typeof import('../lib/accountDraftGuard').accountMenuItems>(),alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const prepare=(open?:()=>void,source?:HTMLElement)=>{if(factory){open?.();return;}const focus=document.activeElement;void import('../lib/accountDraftGuard').then(m=>{if(alive.current){setFactory(()=>m.accountMenuItems);if(source?.isConnected&&(document.activeElement===focus||document.activeElement===source))open?.();}},()=>{if(open&&alive.current)toast(t('Não foi possível abrir o menu da conta. Tenta outra vez.'));});};
  return <Menu label={t('Conta')} items={()=>factory?.(me,data?.accounts??[],navigate,onSignOut)??[]} trigger={(open,on)=>slim?<IconButton label={t('A tua conta')} aria-haspopup="menu" aria-expanded={on} icon={Ellipsis} style={s.utilityItem} onFocus={()=>prepare()} onPointerEnter={()=>prepare()} onClick={e=>prepare(open,e.currentTarget)}/>:<button type="button" aria-label={t('A tua conta')} aria-haspopup="menu" aria-expanded={on} onFocus={()=>prepare()} onPointerEnter={()=>prepare()} onClick={e=>prepare(open,e.currentTarget)} {...stylex.props(s.me)}><Avatar who={me} size={40}/></button>}/>;
}

export function Shell() {
  const { data: auth, error: authError, refetch: retryAuth } = useAuth(), { data: me, error, refetch } = useGetMe(!!auth?.me), { pathname, search, hash } = useLocation();
  if (auth && !auth.me) { inside(''); return <Navigate to="/entrar" replace state={{ from: pathname + search + hash }} />; }
  if (me?.memorial) return <Locked />;
  if (me?.minor && auth?.methods.adultBetaOnly) return <RestrictedBeta />;
  if (me) return <Workspace />;
  return <Splash error={(authError ?? error)?.message} retry={() => void (authError ? retryAuth() : refetch())} />;
}

/** Sem áreas sociais, mas nunca impedir os direitos ou o controlo da própria conta. */
function RestrictedBeta(){
  const {pathname}=useLocation(),out=useAuthDo('logout',{done:()=>location.assign(import.meta.env.BASE_URL)});
  const links=[['/definicoes/apoio','Pedir apoio ou correção da idade'],['/definicoes/dados','Descarregar os meus dados'],['/definicoes/casos','Consultar decisões e recursos'],['/definicoes/seguranca','Proteger a minha conta'],['/apagar-conta','Apagar a minha conta'],['/denunciar','Denunciar sem conta']] as const;
  return <main style={{maxWidth:960,margin:'auto',padding:24}}><Mark size={40}/><h1>{t('Beta inicial 18+')}</h1><p role="status">{t('A beta inicial é reservada a pessoas com 18 anos ou mais. A tua conta e os teus direitos continuam disponíveis.')}</p><nav aria-label={t('Os teus direitos')}><ul>{links.map(([to,label])=><li key={to}><Go to={to}>{t(label)}</Go></li>)}</ul></nav><Button onClick={()=>out.mutate({})}>{t('Sair')}</Button>{links.some(([to])=>to===pathname&&to.startsWith('/definicoes/'))&&<Guard><Outlet context={null}/></Guard>}<ModalHost/></main>;
}
/** Conta em memória: ninguém a usa. Só se pode dizer que foi engano. */
function Locked() { const m = useOnDemand(loadLocked, true); return m ? <m.Locked /> : <Splash />; }
/** Lembra que há alguém com sessão, para a próxima abertura mostrar logo a moldura (public/arranque.js). Não diz quem é. */
const inside = (v: '' | 'larga' | 'estreita') => { try { if (v) (import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).setItem('largo:dentro', v); else (import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).removeItem('largo:dentro'); } catch { /* abre com a marca ao centro */ } };
/** Primeiro o que a pessoa veio ver. O menu, os gestos e os efeitos chegam um segundo depois, ou quando se precisa deles. */
function useLater() { const [on, set] = useState(import.meta.env.MODE === 'test'); useEffect(() => { const wait = setTimeout(() => set(true), 1000); return () => clearTimeout(wait); }, []); return on; }
/** Quem poupa dados só vai buscar os avisos depois do primeiro toque: antes disso não fez nada que peça resposta. */
function useTouched(later: boolean) { const [on, set] = useState(false); useEffect(() => { if (on || !later || !saving()) return; const go = () => set(true), how = { passive: true, capture: true } as const; addEventListener('pointerdown', go, how); addEventListener('keydown', go, how); return () => { removeEventListener('pointerdown', go, true); removeEventListener('keydown', go, true); }; }, [on, later]); return later && (on || !saving()); }
let alive = false;
function Workspace() {
  const navigate = useNavigate(); useLive(); useUsage(); const me = useMe(); useEffect(() => { /* A demo não tem cofre: sem nada na lista, não há fila para carregar. */ if (!DEMO || outbox.get().length) void import('../lib/outbox').then((m) => m.flushOutbox(me.id), () => {}); }, [me.id]);
  // Atalho "Publicar" do ícone da aplicação, e o que outra aplicação partilha para aqui.
  useEffect(() => { if (pathname !== '/') return; const k = new URLSearchParams(search), text = ['titulo', 'texto', 'ligacao'].map((n) => k.get(n)).filter(Boolean).join('\n'); if (text || k.get('publicar')) { void navigate('/', { replace: true }); openComposer('texto', text ? { text } : {}); } }, []);
  const count = useCounts(), { pathname, search } = useLocation(), online = useOnline(), news = useHomeNews(pathname);
  const [menu, setMenu] = useState<Seat>(), [finding, setFinding] = useState(false), composer = useComposer(), notes = useToasts(), chats = useOpenChats(), ring = ringing.use(), room = joined.use(), want = wish.use(), small = mini.use();
  const [, zone = '', deep] = pathname.split('/'), panel = zone === 'administracao', inner = deep && zone in INNER ? zone : '', flat = !!zone && !deep && !panel, films = zone === 'videos', messages = pathname.startsWith('/mensagens'), fixed = messages || films, inThread = /^\/(mensagens|direto)\/./.test(pathname), talking = inThread && !pathname.startsWith('/direto');
  const later = useLater(), pull = useOnDemand(loadPull, later), touched = useTouched(later), toasts = useOnDemand(loadToasts, touched || notes.length > 0), asked = usePending(), asks = useOnDemand(loadAsks, !!asked || !saving()), rest = useOnDemand(loadRest, later), tudo = useOnDemand(loadTudo, !!menu || (later && !saving())), dock = useOnDemand(loadDock, !messages && !panel && chats.length > 0), editor = useComposerModule(loadComposer, composer), calls = useOnDemand(loadCalls, !!(ring || room || want)), tiny = useOnDemand(loadMini, !!small), talk = useOnDemand(loadTalk, !fixed && !panel && docks());
  const out = useAuthDo('logout', { done: () => location.assign(import.meta.env.BASE_URL) });

  useEffect(() => { let off: (() => void) | undefined, gone = false; void import('../lib/keys').then((m) => { if (!gone) off = m.listen({ go: (to) => void navigate(to), find, palette }); }, () => {}); return () => { gone = true; off?.(); }; }, [navigate]);
  useEffect(() => { if (saving()) return; const later = setTimeout(() => { void loadComposer().catch(() => {}); void loadDock().catch(() => {}); void import('./Quick').catch(() => {}); void import('../features/Comments').catch(() => {}); }, 2500); return () => clearTimeout(later); }, []);
  useEffect(() => { if (later) void import('../ui/life').then((m) => { if (!alive) { alive = true; m.startLife(); } }).catch(() => {}); }, [later]);
  useEffect(() => inside('estreita'), []);
  const badge = count.messages + count.notices;
  useEffect(() => { void (badge ? navigator.setAppBadge?.(badge) : navigator.clearAppBadge?.())?.catch(() => {}); return counting(badge); }, [badge]);

  const strips = <Strips online={online} />, signOut = () => { setMenu(undefined); out.mutate({}); }, openMenu = (at: HTMLElement) => { const r = at.getBoundingClientRect(); setMenu({ x: r.left, y: r.top, w: r.width, h: r.height }); };
  return (
    <>
      <a href="#conteudo" {...stylex.props(s.skip)}>{t('Saltar para o conteúdo')}</a>
      {!panel && !films && <Agua news={badge} />}
      {/* O painel da equipa é uma página à parte: traz o seu próprio topo e menu. */}
      {!panel && <aside data-moldura data-lateral data-tira {...stylex.props(deckTheme, s.side)}>
        <Go to="/" aria-label={t('{brand}, início', { brand: BRAND })} style={s.brand}><Mark /></Go>
        <SideNav news={news} menu={!!menu} onMenu={openMenu} />
      </aside>}
      <div data-empurra {...stylex.props(!panel && s.main, fixed && s.mainFixed, talking && s.mainTalk)}>
        {!panel && <><header data-moldura data-barra data-zona={zone} {...stylex.props(deckTheme, s.bar, (talking || films) && s.barAway)}>
          <div {...stylex.props(s.barIn)}>
            {inner ? !finding && <><Back at={inner} />{inner === 'definicoes' && <span className="c-topo c-dentro"><span id="topo-nome" /></span>}</> : <Go to="/" aria-label={t('{brand}, início', { brand: BRAND })} style={[s.home, flat && s.homeOff]}><Mark />{!finding && <span data-palavra="" {...stylex.props(s.word, s.homeWord)}><Wordmark /></span>}</Go>}{(flat || !zone) && <span className="c-topo">{flat && !messages && <IconButton label={t('Voltar atrás')} icon={ArrowLeft} size={22} onClick={() => void (history.state?.idx > 0 ? navigate(-1) : navigate('/'))} />}<span id="topo-nome" /></span>}{flat && <span id="topo-gestos" className="c-topo" />}
            <TopSearch open={finding} onOpen={setFinding} away={pathname === '/pesquisa'} />
            <div {...stylex.props(s.tools, finding && s.toolsAway)}>
              {DEMO && <span data-dica={t('Fica tudo neste navegador')} {...stylex.props(s.badge)}>{t('Dados fictícios')}</span>}
              <Go to="/notificacoes" aria-label={navCountLabel('/notificacoes', t('Notificações'), count.notices)} data-dica={t('Notificações')} data-tecla="A" data-sino style={iconLink} onClick={(e) => { if (zone === 'notificacoes' || e.ctrlKey || e.metaKey) return; e.preventDefault(); const at = e.currentTarget; void import('./Bells').then((m) => m.openBells(at), () => navigate('/notificacoes')); }}><Icon as={Bell} size={22} /><Count n={count.notices} /></Go>
              <span {...stylex.props(s.only)}><Account onSignOut={signOut} /></span>
            </div>
          </div>
        </header>
        {strips}</>}
        <main id="conteudo" tabIndex={-1} style={{ display: 'contents' }}><Outlet context={strips} /></main>
      </div>
      {!panel && <Tabs data-abas data-moldura={films ? '' : undefined} data-veu={films ? undefined : ''} data-empurra aria-label={t('Acessos principais')} {...stylex.props(deckTheme, films && night, s.tabs, inThread && s.tabsHidden)}>
        <MobileTab to="/" icon={House} label={t('Início')} news={news} />
        <MobileTab to="/explorar" icon={Compass} label={t('Explorar')} />
        <IconButton label={t('Criar')} icon={Plus} size={24} style={[s.fab, s.fabDrop]} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); void import('./Quick').then((m) => m.openQuick('criar', r), () => openComposer()); }} />
        <MobileTab to="/mensagens" icon={MessageCircle} label={t('Mensagens')} count={count.messages} />
        <button type="button" aria-label={navCountLabel('/amigos', t('Menu'), count.requests)} aria-haspopup="menu" aria-expanded={!!menu} onClick={(e) => openMenu(e.currentTarget)} {...stylex.props(s.tab)}><span {...stylex.props(s.tabIcon, s.tabFace)}><Avatar who={me} size={28} />{count.requests > 0 && <span aria-hidden data-conta {...stylex.props(s.tabCount)}><Roll n={count.requests} max={99} /></span>}</span><span data-rotulo>{t('Menu')}</span></button>
      </Tabs>}
      {menu && tudo && <tudo.Tudo at={menu} onClose={() => setMenu(undefined)} onSignOut={signOut} />}
      {talk && <Guard><talk.Talk count={count.messages} slim={!!dock} /></Guard>}{dock && <Guard><dock.ChatDock ids={chats} /></Guard>}
      {editor && composer && <Guard onFail={closeComposer}><editor.Composer {...composer} /></Guard>}
      {calls && <Guard><calls.Calls /></Guard>}{tiny && <Guard onFail={() => mini.set(null)}><tiny.Mini /></Guard>}
      {rest && <rest.Wellbeing />}<ModalHost />{asks && <asks.AskHost />}
      <div role="status" aria-live="polite">{toasts && <toasts.Toasts notes={notes} />}</div>
      {pull && <pull.Pull off={fixed} />}
      <ScrollRestoration getKey={(l) => l.pathname + l.key} />
    </>
  );
}
/** A conta só se pede depois de se saber que há sessão. */
const useGetMe = (on: boolean) => useGetIf(on, 'getMe');
