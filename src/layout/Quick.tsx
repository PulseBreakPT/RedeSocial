// O que nasce da barra de baixo: o botão + cresce para um menu, e manter o dedo num separador mostra os atalhos dele.
import * as stylex from '@stylexjs/stylex';
import { Images, Bookmark, CalendarDays, CirclePlay, Compass, Phone, Search, Settings, UserRound, Video, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router';
import { useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { feel } from '../lib/touch';
import { deckTheme } from '../theme/themes';
import { c } from '../theme/tokens.stylex';
import { Icon } from '../ui/controls';
import { show } from '../ui/modal';
import { still } from '../ui/motion';
import { OUT, SPRING } from '../ui/motor/spring';
import { openCommand } from './Command';
import { DO, used } from './commands';
import { openComposer } from './composer-state';
import { swallow } from '../ui/swallow';
import '../features/plus.css';

const s = stylex.create({
  box: { position: 'fixed', inset: 'auto 0 calc(84px + env(safe-area-inset-bottom)) 0', margin: '0 auto', padding: 8, width: 'calc(100% - 24px)', maxWidth: 460, maxHeight: '70dvh', overflowY: 'auto', borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, borderRadius: 24, backgroundColor: c.paper, color: c.ink, boxShadow: c.float, '::backdrop': { backgroundColor: '#0b0b0c99' } },
  row: { display: 'flex', alignItems: 'center', gap: 16, width: '100%', minHeight: 52, paddingInline: 12, borderRadius: 16, fontSize: 16, fontWeight: 600, textAlign: 'left', backgroundColor: { default: 'transparent', ':hover': c.hover, ':active': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.ink, outlineOffset: -2 },
  dot: { display: 'grid', placeItems: 'center', width: 36, height: 36, flexShrink: 0, borderRadius: 'var(--vez)', cornerShape: 'bevel', backgroundColor: c.inset },
  first: { backgroundColor: c.act, color: c.onAct },
  find: { display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 48, marginTop: 8, paddingInline: 16, borderRadius: 'var(--vez)', cornerShape: 'bevel', backgroundColor: c.hover, color: c.muted, fontSize: 16, textAlign: 'left' },
});
export type From = 'criar' | 'inicio' | 'explorar' | 'mensagens' | 'menu';
type One = { label: string; icon: LucideIcon; to?: string; run?: () => void };
let open = false;
export function openQuick(from: From, seat?: DOMRect) { if (open) return; open = true; show((close) => <Quick from={from} seat={seat} onClose={() => { open = false; close(); }} />); }

function Quick({ from, seat, onClose }: { from: From; seat: DOMRect | undefined; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), me = useMe(), navigate = useNavigate(), make = from === 'criar';
  const LISTS: Record<From, One[]> = {
    criar: ['publicar', 'foto', 'historia', 'gravar', 'combinar', 'direto'].filter((id) => DO.some((x) => x.id === id)).map((id) => { const k = DO.find((x) => x.id === id)!; return { label: t(k.label), icon: k.icon, run: () => { used(id); k.run?.(); } }; }),
    inicio: [{ label: t('Recordações'), icon: Images, to: '/memorias' }, { label: t('Explorar'), icon: Compass, to: '/explorar' }, { label: t('Eventos'), icon: CalendarDays, to: '/eventos' }],
    explorar: [{ label: t('Vídeos'), icon: Video, to: '/videos' }, { label: t('Guardados'), icon: Bookmark, to: '/guardados' }, { label: t('Diretos'), icon: CirclePlay, to: '/diretos' }, { label: t('Gravar um vídeo'), icon: Video, run: () => openComposer('gravar') }],
    mensagens: [{ label: t('Chamadas recentes'), icon: Phone, run: () => void import('../features/msg-extras').then((m) => m.openCalls(), () => {}) }, { label: t('Procurar uma pessoa'), icon: Search, run: () => openCommand() }],
    menu: [{ label: t('Definições'), icon: Settings, to: '/definicoes' }, { label: t('Guardados'), icon: Bookmark, to: '/guardados' }, { label: t('O teu perfil'), icon: UserRound, to: `/perfil/${me.handle}` }],
  };
  useEffect(() => {
    const el = ref.current!, root = document.documentElement; el.showModal(); feel('toque'); if (make) root.dataset.cria = '';
    if (!still()) {
      const r = el.getBoundingClientRect(), x = seat ? seat.left + seat.width / 2 - r.left : r.width / 2; el.style.transformOrigin = `${x}px calc(100% + 40px)`;
      el.animate([{ opacity: 0, transform: 'scale(.72, .5)' }, { opacity: 1, transform: 'scale(1.015, 1.02)', offset: 0.7 }, { opacity: 1, transform: 'none' }], { duration: 240, easing: OUT });
      // Saem do botão em arco, de baixo para cima: a subida e o desvio têm ritmos diferentes.
      [...el.querySelectorAll<HTMLElement>('[role=menuitem]')].reverse().forEach((k, i) => { const time = { duration: 220, delay: 20 + i * 24, fill: 'backwards' as const }; k.animate([{ opacity: 0, translate: '0 26px' }, { opacity: 1, translate: '0 0' }], { ...time, easing: OUT }); k.firstElementChild?.animate([{ transform: `translateX(${Math.min(60, x / 3)}px) scale(.6)` }, { transform: 'none' }], { ...time, easing: SPRING }); });
    }
    return () => { open = false; delete root.dataset.cria; };
  }, []);
  const key = (e: KeyboardEvent) => { const d = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const all = [...ref.current!.querySelectorAll<HTMLElement>('button')], i = all.indexOf(document.activeElement as HTMLElement); all[(i + d + all.length) % all.length]?.focus(); };
  const pick = (k: One) => () => { onClose(); if (k.to) void navigate(k.to, { viewTransition: true }); else k.run?.(); };
  return (
    <dialog ref={ref} aria-label={make ? t('Criar') : t('Atalhos')} onClose={onClose} onKeyDown={key} onPointerDown={(e) => { if (e.target === e.currentTarget) { const r = e.currentTarget.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) { swallow(e); onClose(); } } }} {...stylex.props(deckTheme, s.box)}>
      <div role="menu" className={make ? 'x-criar' : undefined}>{LISTS[from].map((k, i) => <button key={k.label} type="button" role="menuitem" onClick={pick(k)} {...stylex.props(s.row)}><span {...stylex.props(s.dot, make && !i && s.first)}><Icon as={k.icon} /></span>{k.label}</button>)}</div>
      {make && <button type="button" onClick={() => { onClose(); openCommand(); }} {...stylex.props(s.find)}><Icon as={Search} size={18} />{t('Pesquisar no Lusorae')}</button>}
    </dialog>
  );
}
