// O painel da equipa. Quem não faz parte dela nem chega a pedir os dados; e, se pedisse, o servidor não os dava.
import * as stylex from '@stylexjs/stylex';
import { ArrowLeft, ChevronDown, ChevronsUpDown, Search, ShieldCheck } from 'lucide-react';
import { lazy, Suspense, useDeferredValue, useEffect, useRef, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useOutletContext, useSearchParams } from 'react-router';
import { useGetIf, useMe } from '../api/queries';
import { BRAND } from '../brand';
import { Lead, TINTA } from '../features/admin/kit';
import { conta } from '../features/admin/log';
import { ALIAS, mapOf, type Area, type Tab } from '../features/admin/map';
import { t } from '../lib/i18n';
import { count, fold } from '../lib/util';
import { deckTheme } from '../theme/themes';
import { Avatar, Empty, Go, GoButton, Icon, Segments } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Row, SearchField, Stack, Tag, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { useView } from '../lib/view';

// Cada área traz o seu código só quando se abre.
const cases = () => import('../features/admin/cases'), care = () => import('../features/admin/care'), docs = () => import('../features/admin/docs'), plant = () => import('../features/admin/plant'), crew = () => import('../features/admin/crew'), life = () => import('../features/admin/life');
const Overview = lazy(() => import('../features/admin/overview').then((m) => ({ default: m.Overview }))), Accounts = lazy(() => import('../features/admin/accounts').then((m) => ({ default: m.Accounts }))), Places = lazy(() => import('../features/admin/places').then((m) => ({ default: m.Places }))), Control = lazy(() => import('../features/admin/control').then((m) => ({ default: m.Control }))), Machine = lazy(() => import('../features/admin/machine').then((m) => ({ default: m.Machine }))), Log = lazy(() => import('../features/admin/log').then((m) => ({ default: m.Log }))), Content = lazy(() => import('../features/admin/content').then((m) => ({ default: m.Content }))), Work = lazy(() => import('../features/admin/work').then((m) => ({ default: m.WorkBoard })));
const Reports = lazy(() => cases().then((m) => ({ default: m.Reports }))), Appeals = lazy(() => cases().then((m) => ({ default: m.Appeals }))), Memorials = lazy(() => cases().then((m) => ({ default: m.Memorials })));
const Tags = lazy(() => care().then((m) => ({ default: m.Tags }))), Measures = lazy(() => care().then((m) => ({ default: m.Measures }))), Proofs = lazy(() => care().then((m) => ({ default: m.Proofs }))), Kids = lazy(() => care().then((m) => ({ default: m.Kids }))), Fakes = lazy(() => care().then((m) => ({ default: m.Fakes }))), Quality = lazy(() => care().then((m) => ({ default: m.Quality }))), Triage = lazy(() => care().then((m) => ({ default: m.Triage })));
const Docs = lazy(() => docs().then((m) => ({ default: m.Docs }))), Setup = lazy(() => docs().then((m) => ({ default: m.Setup }))), Speed = lazy(() => plant().then((m) => ({ default: m.Speed }))), Watch = lazy(() => plant().then((m) => ({ default: m.Watch }))), Copies = lazy(() => plant().then((m) => ({ default: m.Copies }))), Crew = lazy(() => crew().then((m) => ({ default: m.Crew }))), Cargos = lazy(() => crew().then((m) => ({ default: m.Cargos }))), Life = lazy(() => life().then((m) => ({ default: m.Life }))), Social = lazy(() => life().then((m) => ({ default: m.Social })));

function Queue() { const [see, setSee] = useView<'aberta' | 'fechada'>('estado', 'aberta', ['aberta', 'fechada']); return <><Lead title={t('Denúncias')} sub={t('O mais grave e o mais antigo vêm primeiro.')}><Segments label={t('Quais')} value={see} onChange={setSee} options={[['aberta', t('Por decidir')], ['fechada', t('Decididas')]]} /></Lead><Reports state={see} /></>; }
const ROOM: Record<Tab, () => ReactNode> = {
  inicio: () => <Overview />, alertas: () => <Work kind="alerta" />, tarefas: () => <Work kind="tarefa" />, equipa: () => <Crew />, cargos: () => <Cargos />,
  denuncias: () => <Queue />, triagem: () => <Triage />, recursos: () => <><Lead title={t('Recursos')} sub={t('Quem não concorda com uma decisão. Responde sempre outra pessoa.')} /><Appeals /></>, conteudo: () => <Content />, comunidades: () => <Places />, etiquetas: () => <Tags />, medidas: () => <Measures />, provas: () => <Proofs />, qualidade: () => <Quality />, regras: () => <Docs kind="regra" />,
  contas: () => <Accounts />, recuperacao: () => <Work kind="recuperacao" />, suspeitas: () => <><Lead title={t('Contas falsas e spam')} sub={t('Sinais que ajudam a olhar. Nenhum deles prova nada sozinho.')} /><Fakes /></>, menores: () => <Kids />, memoria: () => <><Lead title={t('Contas em memória')} sub={t('Pedidos de famílias e amigos. Trata com cuidado.')} /><Memorials /></>,
  apoio: () => <Work kind="apoio" />, privacidade: () => <Work kind="privacidade" />, comunicados: () => <Docs kind="comunicado" />, manuais: () => <Docs kind="artigo" />, vida: () => <Life />, estatisticas: () => <><Lead title={t('Como as pessoas se dão')} sub={t('Só somas. Ninguém é seguido nem apontado.')} /><Social /></>,
  sistema: () => <Machine />, incidentes: () => <Work kind="incidente" />, desempenho: () => <Speed />, seguranca: () => <Watch />, copias: () => <Copies />, controlo: () => <><Lead title={t('Avisos e pausas')} sub={t('O que vale já para toda a gente, num dia normal ou num dia mau.')} /><Control /></>, configuracao: () => <Setup />, experiencias: () => <Docs kind="experiencia" />, registo: () => <Log />,
};
const href = (id: Tab) => (id === 'inicio' ? '/administracao' : `/administracao?ver=${id}`);
const useCounts = (on: boolean) => { const { data } = useGetIf(on, 'getAnyWork'); return (p: Area['parts'][number]) => (data && p.n?.(data)) || 0; };

/** Uma só caixa para chegar a uma secção, a uma conta ou a uma comunidade. No telemóvel, sem a caixa, é o menu. */
function Find({ map, tab, type, onClose }: { map: Area[]; tab: Tab; type: boolean; onClose: () => void }) {
  const me = useMe(), n = useCounts(true), [q, setQ] = useState(''), text = useDeferredValue(q.trim()), on = text.length > 1, go = useNavigate(), who = !!me.can?.includes('contas'), where = !!me.can?.includes('comunidades'), { data: people } = useGetIf(on && who, 'getAccounts', { q: text, show: 'todas', sort: 'vistas', take: 6 }), { data: clubs } = useGetIf(on && where, 'getClubs', { q: text, show: 'todas', take: 4 }), to = (v: string) => { onClose(); void go(v); }, f = fold(text), areas = map.map((a) => ({ ...a, parts: a.parts.filter((p) => fold(`${a.name} ${p.name} ${p.also}`).includes(f)) })).filter((a) => a.parts.length), parts = areas.flatMap((a) => a.parts), named = parts.find((p) => fold(p.name).startsWith(f));
  // O Enter vai ao nome mais parecido: uma secção só ganha a uma pessoa se for mesmo o nome dela.
  const first = !f ? undefined : named ? href(named.id) : people?.items[0] ? conta(people.items[0].person.id) : clubs?.items[0] ? `/grupos/${clubs.items[0].id}` : parts[0] && href(parts[0].id);
  return <Dialog wide={!type} title={type ? t('Procurar no painel') : t('Secções do painel')} onClose={onClose}><div style={TINTA}><Stack>{type && <form onSubmit={(e) => { e.preventDefault(); if (first) to(first); }}><SearchField autoFocus label={t('Uma conta, uma comunidade, uma secção')} value={q} maxLength={60} onChange={setQ} /></form>}
    {on && !!(people?.items.length || clubs?.items.length) && <ul>{people?.items.map((u) => <Row key={u.person.id} flat lead={<Avatar who={u.person} size={36} />} title={u.person.name} sub={`@${u.person.handle}`} onClick={() => to(conta(u.person.id))} />)}{clubs?.items.map((g) => <Row key={g.id} flat lead={<Avatar who={g} size={36} square />} title={g.name} sub={t('Comunidade')} onClick={() => to(`/grupos/${g.id}`)} />)}</ul>}
    <div className="ax-all">{areas.map((a) => <section key={a.name}><h3 className="ax-group">{t(a.name)}</h3><ul>{a.parts.map((p) => <li key={p.id}><button type="button" className="ax-pick" aria-current={p.id === tab ? 'page' : undefined} onClick={() => to(href(p.id))}><Icon as={p.icon} size={19} /><span>{t(p.name)}</span>{n(p) > 0 && <Tag blue>{count(n(p))}</Tag>}</button></li>)}</ul></section>)}</div>
    {on && !parts.length && !people?.items.length && !clubs?.items.length && <Text kind="muted">{t('Não encontrámos nada com esse nome.')}</Text>}</Stack></div></Dialog>;
}
/** Uma página só da equipa, fora do site: o topo leva de volta e o menu tem apenas o que é do painel. */
export default function Admin() {
  const me = useMe(), staff = me.role !== 'pessoa', map = mapOf(staff ? me.can ?? [] : []), [params] = useSearchParams(), asked = params.get('ver') ?? 'inicio', want = (ALIAS[asked] ?? asked) as Tab, area = map.find((a) => a.parts.some((p) => p.id === want)) ?? map[0], part = area?.parts.find((p) => p.id === want) ?? area?.parts[0], tab: Tab = part?.id ?? 'inicio', n = useCounts(staff), [open, setOpen] = useState<Record<string, boolean>>({});
  const find = (type: boolean) => show((close) => <Find map={map} tab={tab} type={type} onClose={close} />), latest = useRef(find); useEffect(() => { latest.current = find; });
  useEffect(() => { document.title = `${part ? t(part.name) : t('Administração')} · ${BRAND}`; scrollTo({ top: 0 }); }, [part?.name]);
  useEffect(() => { if (!staff) return; const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!document.querySelector('dialog[open]')) latest.current(true); } }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [staff]);
  const deck = stylex.props(deckTheme).className ?? '', waiting = map.reduce((k, a) => k + a.parts.reduce((s, p) => s + (p.id === tab ? 0 : n(p)), 0), 0), outlet = useOutletContext<ReactNode>();
  return <div className="ax-page">
    <header className={`${deck} ax-top`} style={TINTA}>
      <Go to="/" className="ax-back"><Icon as={ArrowLeft} size={20} />{t('Voltar ao site')}</Go>
      <h1 className="ax-title">{t('Administração')}</h1>
      {staff && <div className="ax-tools"><button type="button" className="ax-find" aria-label={t('Procurar no painel')} onClick={() => find(true)}><Icon as={Search} size={18} /><span>{t('Procurar')}</span><kbd>Ctrl K</kbd></button><span className="ax-me"><Avatar who={me} size={34} /></span></div>}
    </header>
    {staff && part && area && <>
      <nav aria-label={t('Secções do painel')} className={`${deck} ax-nav`} style={TINTA}>{map.map((a) => { const here = a === area, on = open[a.name] ?? here, sum = a.parts.reduce((k, p) => k + n(p), 0); return <div key={a.name}><button type="button" className="ax-area" aria-expanded={on} onClick={() => setOpen((o) => ({ ...o, [a.name]: !on }))}><Icon as={a.icon} size={19} /><span>{t(a.name)}</span>{!on && sum > 0 && <b className="ax-n">{count(sum)}</b>}<Icon as={ChevronDown} size={16} /></button>{on && <ul className="ax-parts">{a.parts.map((p) => <li key={p.id}><Go to={href(p.id)} aria-current={p.id === tab ? 'page' : undefined} className="ax-tab"><span>{t(p.name)}</span>{n(p) > 0 && <b className="ax-n">{count(n(p))}</b>}</Go></li>)}</ul>}</div>; })}</nav>
      <button type="button" className={`${deck} ax-where`} style={TINTA} aria-haspopup="dialog" onClick={() => find(false)}><Icon as={part.icon} size={20} /><span><small>{t(area.name)}</small>{t(part.name)}</span>{waiting > 0 && <b className="ax-n">{t('{n} à espera', { n: count(waiting) })}</b>}<Icon as={ChevronsUpDown} size={18} /></button>
    </>}
    <div className="ax-body" style={TINTA}>{outlet}
      <div className="ax-room" data-tab={tab}>{!staff ? <Empty icon={ShieldCheck} title={t('Só a equipa vê isto.')} action={<GoButton to="/" variant="primary">{t('Voltar ao site')}</GoButton>} /> : asked !== tab && ALIAS[asked] === tab ? <Navigate replace to={`/administracao?${new URLSearchParams([...params].map(([k, v]) => [k, k === 'ver' ? tab : v]))}`} /> : <Suspense key={tab} fallback={<RowsSkeleton />}>{ROOM[tab]()}</Suspense>}</div>
    </div>
  </div>;
}
