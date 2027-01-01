// O menu do telemóvel. Entra pela esquerda e empurra o ecrã, em vez de o tapar; arrasta-se de volta com o dedo.
import * as stylex from '@stylexjs/stylex';
import { Bell, Bookmark, CalendarDays, ChevronDown, ChevronUp, Compass, Gauge, History, Images, LifeBuoy, LogOut, Radio, Settings, ShieldCheck, UserRoundPlus, UsersRound, X, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useRef, type CSSProperties, type PointerEvent } from 'react';
import { useLocation } from 'react-router';
import { DEMO } from '../api/backend';
import { useGet, useMe } from '../api/queries';
import { INK } from '../features/ink';
import { t } from '../lib/i18n';
import { useAll } from '../lib/novo';
import { firstName, plural } from '../lib/util';
import { deckTheme } from '../theme/themes';
import { c, ease } from '../theme/tokens.stylex';
import { Faces } from '../ui/Faces';
import { Avatar, Go, Icon, IconButton } from '../ui/controls';
import { still } from '../ui/motion';
import { Account, navCountLabel, useCounts } from './Shell';
import './drawer.css';

const slide = stylex.keyframes({ from: { transform: 'translateX(-100%)' } });
const dim = stylex.keyframes({ from: { opacity: 0 } });
const s = stylex.create({
  drawer: { height: '100dvh', maxHeight: 'none', width: 'min(320px, 88vw)', margin: 0, padding: 0, borderWidth: 0, touchAction: 'pan-y', backgroundColor: c.deck, color: c.ink, animationName: slide, animationDuration: '360ms', animationTimingFunction: ease.out, '::backdrop': { backgroundColor: '#111111a6', animationName: dim, animationDuration: '360ms' } },
  in: { minHeight: '100%', display: 'flex', flexDirection: 'column', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' },
  demo: { paddingInline: 16, paddingBottom: 8, marginTop: 'auto', color: c.faint, fontSize: 13 },
});
const TONES = { ...INK, '--solido': c.solid, '--no-solido': c.onSolid } as CSSProperties;
/** O ecrã acompanha a gaveta. Escreve-se só nas duas peças que andam: com uma variável no `<html>`, cada passo do dedo refazia a página toda. */
const push = (x: number | undefined, held?: boolean) => { for (const el of document.querySelectorAll<HTMLElement>('[data-empurra]')) { el.style.transition = held ? 'none' : ''; el.style.translate = x && innerWidth <= 760 ? `${x}px 0` : ''; } };
export function Drawer({ onClose, onSignOut }: { onClose: () => void; onSignOut: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), { pathname } = useLocation(), first = useRef(pathname), drag = useRef<{ x: number; y: number; id: number; on: boolean; at: number; wide: number }>(undefined);
  const me = useMe(), { data: own } = useGet('getProfile', { who: me.id }), count = useCounts(), { data: people } = useGet('getPeople'), { data: groups } = useGet('getGroups'), near = people?.filter((p) => p.friendship === 'amigo' && p.online).slice(0, 12) ?? [], mine = groups?.filter((g) => g.joined).slice(0, 12) ?? [];
  const [all, flip] = useAll();
  const places: [string, LucideIcon, string, number?][] = [['/notificacoes', Bell, 'Notificações', count.notices], ['/amigos', UserRoundPlus, 'Amigos', count.requests], ['/explorar', Compass, 'Explorar'], ['/guardados', Bookmark, 'Guardados'], ...(!all ? [] : [['/grupos', UsersRound, 'Comunidades'], ['/eventos', CalendarDays, 'Eventos'], ['/diretos', Radio, 'Diretos'], ['/memorias', Images, 'Recordações'], ['/atividade', History, 'Atividade']] as [string, LucideIcon, string][]), ...(me.role === 'pessoa' ? [] : [['/moderacao', ShieldCheck, 'Moderação'], ['/administracao', Gauge, 'Administração']] as [string, LucideIcon, string][])];
  // O ecrã volta ao lugar ao mesmo tempo que o menu sai.
  const shut = useCallback((from = 0) => { const el = ref.current; if (!el || 'sai' in el.dataset) return; el.dataset.sai = ''; push(undefined); if (still()) return onClose(); const a = el.animate([{ transform: `translateX(${from}px)` }, { transform: 'translateX(-100%)' }], { duration: 320, easing: 'ease-out', fill: 'forwards' }); a.onfinish = a.oncancel = onClose; }, [onClose]);
  useEffect(() => { const el = ref.current!; el.showModal(); push(el.offsetWidth); return () => push(undefined); }, []);
  useEffect(() => { if (pathname !== first.current) shut(); }, [pathname, shut]);
  const move = (e: PointerEvent<HTMLDialogElement>) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return; const dx = e.clientX - d.x, dy = Math.abs(e.clientY - d.y);
    if (!d.on) { if (dy > 10 && dy > Math.abs(dx)) { drag.current = undefined; return; } if (dx > -10) return; d.on = true; e.currentTarget.setPointerCapture(d.id); e.currentTarget.style.animationName = 'none'; }
    const x = Math.min(0, dx); e.currentTarget.style.transform = `translateX(${x}px)`; push(Math.max(.01, d.wide + x), true);
  };
  const up = (e: PointerEvent<HTMLDialogElement>) => { const d = drag.current; drag.current = undefined; if (!d?.on) return; const el = e.currentTarget, dx = e.clientX - d.x, fast = -dx / Math.max(1, e.timeStamp - d.at) > 0.5; push(d.wide); if (e.type === 'pointerup' && (dx < -80 || fast)) return shut(Math.min(0, dx)); el.style.transform = ''; if (!still()) el.animate([{ transform: `translateX(${Math.min(0, dx)}px)` }, { transform: 'none' }], { duration: 340, easing: 'ease-out' }); };
  return (
    <dialog data-moldura ref={ref} data-gaveta aria-label={t('Menu')} onCancel={(e) => { e.preventDefault(); shut(); }} onClose={onClose} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onPointerDown={(e) => { if (e.target === e.currentTarget && e.clientX > e.currentTarget.offsetWidth) return shut(); if (e.pointerType === 'touch' && e.isPrimary) drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false, at: e.timeStamp, wide: e.currentTarget.offsetWidth }; }} {...stylex.props(deckTheme, s.drawer)}>
      <div style={TONES} {...stylex.props(s.in)}>
        <div className="g-topo"><Go to={`/perfil/${me.handle}`} className="g-eu"><Avatar who={me} size={48} /><span><b>{me.name}</b><small>{own && own.counts.friends !== null ? <><i>{plural(own.counts.friends, 'amigo', 'amigos')}</i>{own.counts.followers !== null && <i>{plural(own.counts.followers, 'seguidor', 'seguidores')}</i>}</> : t('Ver o teu perfil')}</small></span></Go><Account onSignOut={onSignOut} slim /><IconButton label={t('Fechar menu')} icon={X} onClick={() => shut()} /></div>
        {near.length > 0 && <><h2 className="g-nome">{t('Estão por cá')}</h2><div className="g-corre">{near.map((p) => <Go key={p.id} to={`/perfil/${p.handle}`}><Avatar who={p} size={48} presence /><span>{firstName(p.name)}</span></Go>)}</div></>}
        {mine.length > 0 && <><h2 className="g-nome">{t('As tuas comunidades')}</h2><div className="g-corre">{mine.map((g) => <Go key={g.id} to={`/grupos/${g.id}`} aria-label={navCountLabel(`/grupos/${g.id}`, g.name, g.fresh)}><Avatar who={g} size={48} square up px={22} gap={2} seal={!!g.fresh && <span aria-hidden className="g-novo">{Math.min(g.fresh, 99)}</span>} /><span>{g.name}</span></Go>)}</div></>}
        <nav aria-label={t('Navegação principal')} className="g-lista">{places.map(([to, icon, name, n]) => <Go key={to} to={to} className="g-linha" aria-current={pathname === to ? 'page' : undefined} aria-label={navCountLabel(to, t(name), n)}><Icon as={icon} size={22} /><span>{t(name)}</span>{!!n && to === '/amigos' && <Faces who={people?.filter((p) => p.friendship === 'recebido').slice(0, 3) ?? []} size={24} on="deck" />}{!!n && <span aria-hidden className="g-conta">{Math.min(n, 99)}</span>}</Go>)}{flip && <button type="button" className="g-linha" aria-expanded={all} onClick={flip}><Icon as={all ? ChevronUp : ChevronDown} size={22} /><span>{all ? t('Menos') : t('Mais')}</span></button>}</nav>
        <div className="g-lista g-fim"><Go to="/definicoes" className="g-linha"><Icon as={Settings} size={22} /><span>{t('Definições')}</span></Go><Go to="/ajuda" className="g-linha"><Icon as={LifeBuoy} size={22} /><span>{t('Ajuda')}</span></Go><button type="button" className="g-linha" onClick={onSignOut}><Icon as={LogOut} size={22} /><span>{t('Sair')}</span></button></div>
        {DEMO && <p {...stylex.props(s.demo)}>{t('Demonstração: as pessoas são fictícias.')}</p>}
      </div>
    </dialog>
  );
}
