// Backoffice independente da navegação social. Os acessos são confirmados também pelo motor/API.
import * as stylex from '@stylexjs/stylex';
import { ArrowLeft, ChevronDown, Menu as MenuIcon, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router';
import { touch, useGetIf, useMe } from '../api/queries';
import {useRemoteTerm} from '../lib/remoteSearch';
import { BRAND } from '../brand';




import { hasStaffPermission } from '../../core/staffAccess';



import { TINTA, SectionTitleContext } from '../features/admin/kit';






import { ADMIN_GROUPS, ADMIN_SECTIONS, adminHref, searchAdminSections, type Section } from '../features/admin/sections';
import { t } from '../lib/i18n';
import { deckTheme } from '../theme/themes';
import { Avatar, Empty, Go, GoButton, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Row, SearchField, Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
const AccountCare = lazy(()=>import('../features/admin/accountCare').then(m=>({default:m.AccountCare})));
const Accounts = lazy(()=>import('../features/admin/accounts').then(m=>({default:m.Accounts})));
const Configuration=lazy(()=>import('../features/admin/configuration').then(m=>({default:m.Configuration})));
const Control = lazy(()=>import('../features/admin/control').then(m=>({default:m.Control})));
const StaffAccess = lazy(()=>import('../features/admin/staffAccess').then(m=>({default:m.StaffAccess})));
const Crew = lazy(()=>import('../features/admin/crew').then(m=>({default:m.Crew})));
const Log=lazy(()=>import('../features/admin/log').then(m=>({default:m.Log})));
const conta=(id:string)=>`/administracao?ver=contas&conta=${encodeURIComponent(id)}`;
const Machine=lazy(()=>import('../features/admin/machine').then(m=>({default:m.Machine})));
import type { ModerationSection } from './Moderation';
const ModerationWorkspace=lazy(()=>import('./Moderation').then(m=>({default:m.ModerationWorkspace})));
const Memorials=lazy(()=>import('./Moderation').then(m=>({default:m.Memorials})));
const Ideias=lazy(()=>import('../features/admin/ideias').then(m=>({default:m.Ideias})));
const AdminTrends=lazy(()=>import('../features/admin/trends').then(m=>({default:m.AdminTrends})));
const Rules=lazy(()=>import('../features/admin/rules').then(m=>({default:m.Rules})));
const ModerationQuality=lazy(()=>import('../features/admin/rules').then(m=>({default:m.ModerationQuality})));
const Operations=lazy(()=>import('../features/admin/operations').then(m=>({default:m.Operations})));
const Overview=lazy(()=>import('../features/admin/overview').then(m=>({default:m.Overview})));
const Places=lazy(()=>import('../features/admin/places').then(m=>({default:m.Places})));

/** Uma só caixa para chegar a uma secção, uma conta ou uma comunidade autorizadas. */
function Find({ tabs, onClose }: { tabs: readonly Section[]; onClose: () => void }) {
  const [q, setQ] = useState(''), text=q.trim(), remoteQ=useRemoteTerm(text), on=(remoteQ?.length??0)>1, go = useNavigate();
  const has = (id: string) => tabs.some(s => s.id === id);
  const foundPeople=useGetIf(on&&has('contas'),'getAccounts',{q:remoteQ??'',show:'todas',sort:'vistas',take:6}),people=on?foundPeople.data:undefined;
  const foundClubs=useGetIf(on&&has('comunidades'),'getClubs',{q:remoteQ??'',show:'todas',take:4}),clubs=on?foundClubs.data:undefined;
  const parts = searchAdminSections(tabs, text), to = (href: string) => { onClose(); void go(href); };
  const first = text && (parts[0] ? adminHref(parts[0].id) : people?.items[0] && has('contas') ? conta(people.items[0].person.id) : clubs?.items[0] && has('comunidades') ? `/grupos/${clubs.items[0].id}` : '');
  return <Dialog title={t('Procurar no painel')} onClose={onClose}><Stack><form onSubmit={e => { e.preventDefault(); if (first) to(first); }}><SearchField autoFocus label={t('Uma conta, uma comunidade, uma secção')} value={q} maxLength={60} onChange={setQ} /></form>
    <ul>{parts.map(s => <Row key={s.id} flat lead={<Icon as={s.icon} size={20} />} title={t(s.label)} sub={t(s.description)} onClick={() => to(adminHref(s.id))} />)}{on && has('contas') && people?.items.map(u => <Row key={u.person.id} flat lead={<Avatar who={u.person} size={40} />} title={u.person.name} sub={`@${u.person.handle}`} onClick={() => to(conta(u.person.id))} />)}{on && has('comunidades') && clubs?.items.map(g => <Row key={g.id} flat lead={<Avatar who={g} size={40} square />} title={g.name} sub={t('Comunidade')} onClick={() => to(`/grupos/${g.id}`)} />)}</ul>
    {on && !foundPeople.isFetching && !foundClubs.isFetching && !parts.length && !people?.items.length && !clubs?.items.length && <Text kind="muted">{t('Não encontrámos nada com esse nome.')}</Text>}</Stack></Dialog>;
}
function Navigation({ tabs, current, onChoose }: { tabs: readonly Section[]; current: string; onChoose: (id: string) => void }) {
  const currentGroup = ADMIN_GROUPS.find(g => g.items.some(s => s.id === current))?.label;
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(currentGroup ? [currentGroup] : []));
  const [mobile, setMobile] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const activeSection = tabs.find(s => s.id === current);
  useEffect(() => { if (currentGroup) setExpanded(prev => new Set([...prev, currentGroup])); setMobile(false); }, [currentGroup, current]);
  useEffect(() => { if (!mobile) return; const listener = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobile(false); }; addEventListener('keydown', listener); return () => removeEventListener('keydown', listener); }, [mobile]);
  return <nav ref={nav} data-moldura aria-label={t('Secções do painel')} className={`${stylex.props(deckTheme).className ?? ''} ax-nav ax-grouped ${mobile ? 'ax-open' : ''}`} style={TINTA}>
    <button className="ax-current" type="button" aria-expanded={mobile} aria-controls="ax-sections" onClick={() => setMobile(!mobile)}><Icon as={MenuIcon} size={20}/><span>{activeSection?.label ?? t('Secções')}</span><Icon as={ChevronDown} size={18}/></button>
    <div id="ax-sections" className="ax-sections">
      {ADMIN_GROUPS.map(group => { const items = group.items.filter(s => tabs.some(v => v.id === s.id)); if (!items.length) return null; const open = expanded.has(group.label); return <section className="ax-group" key={group.label}><button type="button" className="ax-group-title" aria-expanded={open} onClick={() => setExpanded(prev => { const next = new Set(prev); if (open) next.delete(group.label); else next.add(group.label); return next; })}><span>{t(group.label)}</span><small>{items.length}</small><Icon as={ChevronDown} size={15}/></button>{open && <div className="ax-group-items">{items.map(s => <button key={s.id} type="button" aria-current={s.id === current ? 'page' : undefined} className="ax-tab" onClick={() => { onChoose(s.id); setMobile(false); }}><Icon as={s.icon} size={18}/><span>{t(s.label)}</span></button>)}</div>}</section>; })}
    </div>
  </nav>;
}
function Workspace({ id }: { id: string }) {
  const me=useMe();
  if (id === 'inicio') return <Overview />;
  if (id === 'estatisticas') return <Overview mode="stats" />;
  if (id === 'qualidade') return <ModerationQuality />;
  if (id === 'regras') return <Rules />;
  if (id === 'tendencias') return <AdminTrends />;
  if (id === 'perguntas') return <Ideias />;
  if (id === 'contas') return <Accounts />;
  if(id === 'verificacoes' || id === 'contas-suspeitas' || id === 'menores') return <AccountCare section={id} />;
  if (id === 'comunidades') return <><Places />{hasStaffPermission(me,'casesRead')&&<ModerationWorkspace initial="comunidades-moderacao" />}</>;
  if (id === 'equipa') return <Crew />;
  if (id === 'cargos') return <StaffAccess />;
  if (id === 'controlo') return <Control />;
  if(id === 'configuracao')return <Configuration />;
  if (id === 'comunicacao') return <><Control /><Operations section={id}/></>;
  if (id === 'registo') return <Log />;
  if (id === 'sistema') return <Machine />;
  if (id === 'desempenho') return <Machine mode="performance" />;
  if (['denuncias','publicacoes','comentarios','historias','media','eventos','diretos','mensagens','tendencias','sancoes','recursos'].includes(id)) return <ModerationWorkspace initial={id as ModerationSection} />;
  if (id === 'memoria') return <Memorials />;
  return <Operations section={id} />;
}
export default function Admin() {
  const me = useMe(), staff = me.role !== 'pessoa';
  const tabs = ADMIN_SECTIONS.filter(s => staff && hasStaffPermission(me, s.permission) && (s.id!=='verificacoes'||hasStaffPermission(me,'security')) && (s.id!=='menores'||hasStaffPermission(me,'accountsRead')) && (s.id!=='estatisticas'||hasStaffPermission(me,'overview')) && (!['backups','experiencias','comunicacao'].includes(s.id)||me.role==='admin'));
  const [params, setParams] = useSearchParams(), requested = params.get('ver') || 'inicio', section = tabs.find(s => s.id === requested) ?? (requested === 'inicio' ? tabs[0] : undefined);
  const current = section?.id ?? requested;
  const choose = (id: string) => { if (id === current) return; setParams(id === 'inicio' ? {} : { ver: id }); scrollTo({ top: 0 }); };
  const find = () => show(close => <Find tabs={tabs} onClose={close}/>), latest = useRef(find); useEffect(() => { latest.current = find; });
  useEffect(() => { document.title = `${t('Administração')} | ${BRAND}`; }, []);
  useEffect(() => { if (!staff) return; const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!document.querySelector('dialog[open]')) latest.current(); } }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [staff]);
  const deck = stylex.props(deckTheme).className ?? '';
  return <div className="ax-page">
    <header data-moldura className={`${deck} ax-top`} style={TINTA}><Go to="/" className="ax-back" aria-label={t('Voltar ao Lusorae')}><Icon as={ArrowLeft} size={20}/><span>{t('Voltar ao Lusorae')}</span></Go><h1 className="ax-title">{t('Administração')}</h1>{staff && <div className="ax-tools"><button type="button" className="ax-find" aria-label={t('Procurar no painel')} onClick={find}><Icon as={Search} size={18}/><span>{t('Procurar')}</span><kbd>Ctrl K</kbd></button><button type="button" className="ax-link" aria-label={t('Atualizar painel')} onClick={() => touch('mod','me')}><Icon as={RefreshCw} size={18}/><span>{t('Atualizar')}</span></button><span className="ax-me"><Avatar who={me} size={32}/></span></div>}</header>
    {staff && tabs.length > 0 && <Navigation tabs={tabs} current={current} onChoose={choose}/>}
    <main className="ax-body" style={TINTA}>{useOutletContext<ReactNode>()}<div className="ax-room">{!staff ? <Empty icon={ShieldCheck} title={t('Só a equipa vê isto.')} action={<GoButton to="/" variant="primary">{t('Voltar ao Lusorae')}</GoButton>}/> : me.staffSessionVerified === false ? <Empty icon={ShieldCheck} title={t('A administração exige autenticação reforçada.')} action={<GoButton to="/definicoes/seguranca" variant="primary">{t('Configurar dois passos ou chave de acesso')}</GoButton>}/> : !section ? <Empty icon={ShieldCheck} title={t('Não tens acesso a esta secção.')} action={<GoButton to={adminHref(tabs[0]?.id ?? 'inicio')} variant="primary">{t('Voltar ao painel')}</GoButton>}/> : <><div className="ax-context"><div className="ax-crumb">{t(section.group)} <span aria-hidden> / </span> {t(section.label)}</div><h2>{t(section.label)}</h2><p>{t(section.description)}</p></div><SectionTitleContext.Provider value={t(section.label)}><Suspense fallback={<RowsSkeleton/>}><div className="ax-workspace" data-admin-section={section.id}><Workspace key={section.id} id={section.id}/></div></Suspense></SectionTitleContext.Provider></>}</div></main>
  </div>;
}
