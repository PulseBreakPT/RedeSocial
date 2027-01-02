// As notificações recentes caem do sino numa gota, sem sair da página. A página inteira está no fundo do painel.
import { bloom, type From } from '../ui/bloom';
import { Bell, CheckCheck, Settings } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { useDo, useGet } from '../api/queries';
import { Calm, calmItem, gone, Item, useCalm } from '../features/notice-rows';
import { DESK } from '../features/Talk';
import { liquid, deckTheme } from '../theme/themes';
import { t } from '../lib/i18n';
import { Failed } from '../features/PostList';
import { Empty, GoButton, IconButton } from '../ui/controls';
import { Menu } from '../ui/kit';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';

let shut = 0, open = false;
/** O mesmo clique que fecha por estar fora do painel não o volta a abrir. */
export function openBells(bell: Element) {
  if (open || Date.now() - shut < 300) return; open = true; const r = bell.getBoundingClientRect(); bell.setAttribute('aria-haspopup', 'dialog'); bell.setAttribute('aria-expanded', 'true');
  show((close) => <Bells from={{ x: r.left, y: r.top, w: r.width, h: r.height }} at={{ top: r.bottom + 8, right: innerWidth <= 640 ? 12 : Math.max(16, document.documentElement.clientWidth - r.right - 60) }} onClose={() => { open = false; shut = Date.now(); bell.setAttribute('aria-expanded', 'false'); close(); }} />);
}

type View = 'todas' | 'novas' | 'responder';
function Bells({ at, from, onClose }: { from: From; at: { top: number; right: number }; onClose: () => void }) {
  const box = useRef<HTMLElement>(null), { data: all, error, refetch } = useGet('getNotices'), out = gone.use(), read = useDo('readNotices'), calm = useCalm(), [view, setView] = useState<View>('todas'), hide = () => box.current?.hidePopover();
  const data = all?.filter((n) => !out.includes(n.id)), fresh = data?.filter((n) => !n.read) ?? [], wait = data?.filter((n) => n.open) ?? [], list = (view === 'novas' ? fresh : view === 'responder' ? wait : data)?.slice(0, 20) ?? [];
  const parts = view === 'todas' ? [[t('À espera de ti'), list.filter((n) => n.open)], [t('Novas'), list.filter((n) => !n.open && !n.read)], [t('Já viste'), list.filter((n) => !n.open && n.read)]] as const : [['', list]] as const;
  useEffect(() => { const el = box.current!; el.showPopover(); bloom(el, from, true); el.focus({ preventScroll: true }); }, []);
  return <section ref={box} popover="auto" tabIndex={-1} aria-label={t('Notificações')} className={`d-caixa d-sino ${stylex.props(liquid).className}`} style={{ ...DESK, ...at }} onToggle={(e) => { if (e.newState === 'closed') bloom(e.currentTarget, from, false, onClose); }} onClick={(e) => { if ((e.target as Element).closest('a')) hide(); }}>
    <header className={`d-cimo ${stylex.props(deckTheme).className}`} style={DESK}><div><h2>{t('Notificações')}</h2>{fresh.length > 0 && <IconButton label={t('Marcar como vistas')} icon={CheckCheck} onClick={() => read.mutate({})} />}<Menu label={t('Opções das notificações')} items={[calmItem(calm), { label: t('Do que me avisam'), icon: Settings, to: '/definicoes/avisos' }]} /></div>
      <div role="group" aria-label={t('Mostrar')}>{([['todas', t('Todas'), 0], ['novas', t('Por ver'), fresh.length], ['responder', t('Por responder'), wait.length]] as const).map(([k, name, n]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}>{name}{n > 0 && <b>{n}</b>}</button>)}</div></header>
    <div className="d-rolo"><Calm calm={calm} />{error && !data ? <Failed error={error} retry={() => void refetch()} /> : !data ? <RowsSkeleton /> : !list.length ? <Empty icon={Bell} title={t('Está tudo em dia')}>{t('Assim que alguém chamar por ti, sabes aqui.')}</Empty> : parts.map(([name, l]) => l.length > 0 && <section key={name}>{name && <h3>{name}</h3>}<ul className="r-avisos">{l.map((n) => <Item key={n.id} n={n} />)}</ul></section>)}</div>
    <footer className="d-pe"><GoButton to="/notificacoes">{t('Abrir as notificações')}</GoButton></footer>
  </section>;
}
