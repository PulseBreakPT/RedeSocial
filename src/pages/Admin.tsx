// O painel da equipa. Quem não faz parte dela nem chega a pedir os dados; e, se pedisse, o servidor não os dava.
import * as stylex from '@stylexjs/stylex';
import { Activity, ArrowLeft, LayoutDashboard, ScrollText, Search, ShieldCheck, ShieldHalf, SlidersHorizontal, UserRound, UsersRound } from 'lucide-react';
import { useDeferredValue, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useOutletContext } from 'react-router';
import { useGetIf, useMe } from '../api/queries';
import { BRAND } from '../brand';
import { Accounts } from '../features/admin/accounts';
import { Control } from '../features/admin/control';
import { Crew } from '../features/admin/crew';
import { conta, Log } from '../features/admin/log';
import { Machine } from '../features/admin/machine';
import { TINTA } from '../features/admin/kit';
import { Overview } from '../features/admin/overview';
import { Places } from '../features/admin/places';
import { t } from '../lib/i18n';
import { useView } from '../lib/view';
import { deckTheme } from '../theme/themes';
import { Avatar, Empty, Go, GoButton, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Row, SearchField, Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';

const TABS = [['inicio', 'Visão geral', LayoutDashboard, 'numeros graficos movimento horas'], ['contas', 'Contas', UserRound, 'pessoas suspender selo sessoes'], ['comunidades', 'Comunidades', UsersRound, 'grupos pausa'], ['equipa', 'Equipa', ShieldHalf, 'cargos moderadores administradores'], ['controlo', 'Avisos e pausas', SlidersHorizontal, 'aviso geral travar publicar registos diretos'], ['registo', 'Registo', ScrollText, 'auditoria historico'], ['sistema', 'Sistema', Activity, 'servidor servicos espaco memoria']] as const;
type Tab = (typeof TABS)[number][0];
const plain = (v: string) => v.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Uma só caixa para chegar a uma secção, a uma conta ou a uma comunidade. */
function Find({ tabs, onClose }: { tabs: readonly (typeof TABS)[number][]; onClose: () => void }) {
  const [q, setQ] = useState(''), text = useDeferredValue(q.trim()), on = text.length > 1, go = useNavigate(), { data: people } = useGetIf(on, 'getAccounts', { q: text, show: 'todas', sort: 'vistas', take: 6 }), { data: clubs } = useGetIf(on, 'getClubs', { q: text, show: 'todas', take: 4 }), to = (href: string) => { onClose(); void go(href); }, parts = tabs.filter(([, name, , more]) => plain(`${name} ${more}`).includes(plain(text)));
  const named = parts.find(([, name]) => plain(name).startsWith(plain(text))), part = (k?: (typeof TABS)[number]) => k && text && `/administracao?ver=${k[0]}`;
  // O Enter vai ao nome mais parecido: uma secção só ganha a uma pessoa se for mesmo o nome dela.
  const first = part(named) || (on && people?.items[0] ? conta(people.items[0].person.id) : on && clubs?.items[0] ? `/grupos/${clubs.items[0].id}` : part(parts[0]));
  return <Dialog title={t('Procurar no painel')} onClose={onClose}><Stack><form onSubmit={(e) => { e.preventDefault(); if (first) to(first); }}><SearchField autoFocus label={t('Uma conta, uma comunidade, uma secção')} value={q} maxLength={60} onChange={setQ} /></form>
    <ul>{parts.map(([id, name, icon]) => <Row key={id} flat lead={<Icon as={icon} size={20} />} title={t(name)} onClick={() => to(`/administracao${id === 'inicio' ? '' : `?ver=${id}`}`)} />)}{on && people?.items.map((u) => <Row key={u.person.id} flat lead={<Avatar who={u.person} size={36} />} title={u.person.name} sub={`@${u.person.handle}`} onClick={() => to(conta(u.person.id))} />)}{on && clubs?.items.map((g) => <Row key={g.id} flat lead={<Avatar who={g} size={36} square />} title={g.name} sub={t('Comunidade')} onClick={() => to(`/grupos/${g.id}`)} />)}</ul>
    {on && !parts.length && people && clubs && !people.items.length && !clubs.items.length && <Text kind="muted">{t('Não encontrámos nada com esse nome.')}</Text>}</Stack></Dialog>;
}
/** Uma página só da equipa, fora do site: o topo leva de volta e o menu tem apenas o que é do painel. */
export default function Admin() {
  const me = useMe(), staff = me.role !== 'pessoa', tabs = TABS.filter(([id]) => id !== 'sistema' || me.role === 'admin'), [tab, setTab] = useView<Tab>('ver', 'inicio', tabs.map(([id]) => id)), row = useRef<HTMLElement>(null);
  const find = () => show((close) => <Find tabs={tabs} onClose={close} />), latest = useRef(find); useEffect(() => { latest.current = find; });
  useEffect(() => { document.title = `${t('Administração')} · ${BRAND}`; }, []);
  useEffect(() => { const el = row.current, on = el?.querySelector<HTMLElement>('[aria-current]'); if (el && on) el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2 }); }, [tab]);
  useEffect(() => { if (!staff) return; const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!document.querySelector('dialog[open]')) latest.current(); } }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [staff]);
  const deck = stylex.props(deckTheme).className ?? '';
  return <div className="ax-page">
    <header className={`${deck} ax-top`} style={TINTA}>
      <Go to="/" className="ax-back"><Icon as={ArrowLeft} size={20} />{t('Voltar ao site')}</Go>
      <h1 className="ax-title">{t('Administração')}</h1>
      {staff && <div className="ax-tools"><button type="button" className="ax-find" aria-label={t('Procurar no painel')} onClick={find}><Icon as={Search} size={18} /><span>{t('Procurar')}</span><kbd>Ctrl K</kbd></button><Go to="/moderacao" className="ax-link" aria-label={t('Moderação')}><Icon as={ShieldCheck} size={18} /><span>{t('Moderação')}</span></Go><span className="ax-me"><Avatar who={me} size={34} /></span></div>}
    </header>
    {staff && <nav ref={row} aria-label={t('Secções do painel')} className={`${deck} ax-nav`} style={TINTA}>{tabs.map(([id, label, icon]) => <button key={id} type="button" aria-current={id === tab ? 'page' : undefined} className="ax-tab" onClick={() => { setTab(id); scrollTo({ top: 0 }); }}><Icon as={icon} size={19} />{t(label)}</button>)}</nav>}
    <div className="ax-body" style={TINTA}>{useOutletContext<ReactNode>()}
      <div className="ax-room">{!staff ? <Empty icon={ShieldCheck} title={t('Só a equipa vê isto.')} action={<GoButton to="/" variant="primary">{t('Voltar ao site')}</GoButton>} /> : tab === 'inicio' ? <Overview /> : tab === 'contas' ? <Accounts /> : tab === 'comunidades' ? <Places /> : tab === 'equipa' ? <Crew /> : tab === 'controlo' ? <Control /> : tab === 'registo' ? <Log /> : <Machine />}</div>
    </div>
  </div>;
}
