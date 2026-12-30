// As notificações no sino, sem sair da página. Só no computador; no telemóvel são uma página.
import { bloom, type From } from '../ui/bloom';
import { CheckCheck, Settings } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useDo, useGet } from '../api/queries';
import { gone, Item } from '../features/notice-rows';
import { DESK } from '../features/Talk';
import { t } from '../lib/i18n';
import { Failed } from '../features/PostList';
import { Go, GoButton, Icon, IconButton, iconLink } from '../ui/controls';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';

let shut = 0, open = false;
/** O mesmo clique que fecha por estar fora do painel não o volta a abrir. */
export function openBells(bell: Element) { if (open || Date.now() - shut < 300) return; open = true; const r = bell.getBoundingClientRect(); show((close) => <Bells from={{ x: r.left, y: r.top, w: r.width, h: r.height }} at={{ top: r.bottom + 8, right: Math.max(16, document.documentElement.clientWidth - r.right - 60) }} onClose={() => { open = false; shut = Date.now(); close(); }} />); }

function Bells({ at, from, onClose }: { from: From; at: { top: number; right: number }; onClose: () => void }) {
  const box = useRef<HTMLElement>(null), { data: all, error, refetch } = useGet('getNotices'), out = gone.use(), read = useDo('readNotices'), data = all?.filter((n) => !out.includes(n.id)).slice(0, 20), fresh = data?.filter((n) => !n.read) ?? [], rest = data?.filter((n) => n.read) ?? [], hide = () => box.current?.hidePopover();
  useEffect(() => { const el = box.current!; el.showPopover(); bloom(el, from, true); el.focus({ preventScroll: true }); }, []);
  return <section ref={box} popover="auto" tabIndex={-1} aria-label={t('Notificações')} className="d-caixa d-sino" style={{ ...DESK, ...at }} onToggle={(e) => { if (e.newState === 'closed') bloom(e.currentTarget, from, false, onClose); }} onClick={(e) => { if ((e.target as Element).closest('a')) hide(); }}>
    <header className="d-topo"><h2>{t('Notificações')}</h2>{fresh.length > 0 && <IconButton label={t('Marcar como vistas')} icon={CheckCheck} onClick={() => read.mutate({})} />}<Go to="/definicoes/avisos" aria-label={t('Escolher o que me avisam')} data-dica={t('Escolher')} style={iconLink}><Icon as={Settings} size={19} /></Go></header>
    <div className="d-rolo">{error && !data ? <Failed error={error} retry={() => void refetch()} /> : !data ? <RowsSkeleton /> : !data.length ? <p className="d-nada">{t('Está tudo em dia.')}</p> : <>{fresh.length > 0 && <><h3>{t('Novas')}</h3><ul>{fresh.map((n) => <Item key={n.id} n={n} />)}</ul></>}{rest.length > 0 && <><h3>{fresh.length ? t('Antes') : t('Já viste')}</h3><ul>{rest.map((n) => <Item key={n.id} n={n} />)}</ul></>}</>}</div>
    <footer className="d-pe"><GoButton small to="/notificacoes">{t('Ver todas')}</GoButton></footer>
  </section>;
}
