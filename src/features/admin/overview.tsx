// O dia da rede num relance: primeiro o que espera por alguém, depois os números.
import { AtalhosDaEquipa } from '../montra/portas';
import { FaceRail } from '../social';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowDownRight, ArrowRight, ArrowUpRight, CircleCheck, TriangleAlert } from 'lucide-react';
import { q, useMe } from '../../api/queries';
import { hasStaffPermission } from '../../../core/staffAccess';
import type { Out } from '../../api/backend';
import { locale, t } from '../../lib/i18n';
import { ago, count, plural } from '../../lib/util';
import { useView } from '../../lib/view';
import { Go, Icon } from '../../ui/controls';
import { Segments } from '../../ui/Segments';
import { Text } from '../../ui/kit';
import { RowsSkeleton } from '../../ui/Skeleton';
import { Failed } from '../PostList';
import { REASON } from '../Report';
import { Bonds, Health } from './health';
import { Bars, Facts, Hours, lasted, Panel, Trend } from './kit';
import { Lines } from './log';

type Panel1 = Out<'getPanel'>; type Metric = Panel1['metrics'][number]['id'];
const NAME: Record<Metric, string> = { ativas: 'Pessoas ativas', novas: 'Contas novas', publicacoes: 'Publicações', comentarios: 'Comentários', mensagens: 'Mensagens', encontros: 'Encontros' }, PERIODS = ['7', '30', '90'] as const;
const dayName = (at: number) => new Date(at).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');

/** Com poucos casos, uma percentagem engana: diz-se a diferença em números. */
function Delta({ now, before }: { now: number; before: number }) { const d = now - before, big = before >= 20; return <span className="av-delta"><Icon as={d > 0 ? ArrowUpRight : d < 0 ? ArrowDownRight : ArrowRight} size={14} />{!d ? t('Igual') : big ? `${d > 0 ? '+' : '−'}${Math.abs(Math.round((d / before) * 100))}%` : `${d > 0 ? '+' : '−'}${count(Math.abs(d))}`}</span>; }
function Todo({ d }: { d: Panel1 }) {
  const k = d.queue, late = k.oldest !== null && Date.now() - k.oldest > 864e5;
  const list = [k.open && { n: k.open, hot: !!k.grave || late, name: plural(k.open, 'caso por decidir', 'casos por decidir').replace(/^\S+ /, ''), sub: [k.grave && plural(k.grave, 'grave', 'graves'), k.oldest && t('o mais antigo é de {when}', { when: ago(k.oldest) })].filter(Boolean).join(', '), to: '/administracao?ver=denuncias' }, d.appeals && { n: d.appeals, name: d.appeals === 1 ? t('recurso à espera') : t('recursos à espera'), sub: t('Decide outra pessoa da equipa'), to: '/administracao?ver=recursos' }, d.memorials && { n: d.memorials, name: d.memorials === 1 ? t('conta em memória por ver') : t('contas em memória por ver'), sub: t('Trata com cuidado'), to: '/administracao?ver=memoria' }, d.brakes.length && { n: d.brakes.length, name: d.brakes.length === 1 ? t('função em pausa') : t('funções em pausa'), sub: d.brakes.map((b) => t(b.name)).join(', '), to: '/administracao?ver=controlo' }, d.frozen && { n: d.frozen, name: d.frozen === 1 ? t('comunidade em pausa') : t('comunidades em pausa'), sub: t('Não te esqueças de as reabrir'), to: '/administracao?ver=comunidades' }].filter((v) => !!v);
  return <Panel title={t('À espera da equipa')} sub={k.mine ? t('Tens {n} em mãos.', { n: plural(k.mine, 'caso', 'casos') }) : undefined}>{list.length ? <ul className="av-todo">{list.map((l) => <li key={l.to}><Go to={l.to} className="av-task"><span className={`av-n ${'hot' in l && l.hot ? 'av-hot' : ''}`}>{count(l.n)}</span><span className="av-words"><Text as="strong" kind="strong">{l.name}{'hot' in l && l.hot && <> <Icon as={TriangleAlert} size={14} /></>}</Text>{l.sub && <Text as="span" kind="muted">{l.sub}</Text>}</span><Icon as={ArrowRight} size={18} /></Go></li>)}</ul> : <p className="av-clear"><span className="av-ok"><Icon as={CircleCheck} size={24} /></span><span><Text as="strong" kind="strong">{t('Está tudo em dia')}</Text><Text as="span" kind="muted">{t('Não há nada à espera de ninguém.')}</Text></span></p>}</Panel>;
}
/** Quem chegou há pouco: a rede é feita de gente, não só de números. */
function Arrivals() { const { data } = useQuery(q('getAccounts', { q: '', show: 'todas', sort: 'novas', take: 8 })); return data?.items.length ? <Panel title={t('Chegaram há pouco')}><FaceRail bare people={data.items.map((k) => k.person)} say={(p) => ago(data.items.find((k) => k.person.id === p.id)!.at)} /></Panel> : null; }
export function Overview({mode = 'overview'}: {mode?: 'overview' | 'stats'}) {
  const me = useMe(), insights = hasStaffPermission(me,'insights'), audit = hasStaffPermission(me,'auditRead');
  const [days, setDays] = useView<(typeof PERIODS)[number]>('dias', '30', PERIODS), [pick, setPick] = useView<Metric>('numero', 'ativas', Object.keys(NAME) as Metric[]), { data: d, error, refetch } = useQuery({ ...q('getPanel', { days: Number(days) }), placeholderData: keepPreviousData, refetchInterval: 60_000 });
  if (error && !d) return <Failed error={error} retry={() => void refetch()} />; if (!d) return <RowsSkeleton />; const m = d.metrics.find((k) => k.id === pick)!, n = d.days.length, today = (i: number) => (i === n - 1 ? t('Hoje') : dayName(d.days[i]!));
  return <>
    <div className={mode === 'overview' ? "av-grid" : "av-pile"}>
      <Panel dark title={t('Movimento')} sub={t('{a} cá agora, de {b}', { a: plural(d.online, 'pessoa', 'pessoas'), b: plural(d.people, 'conta ativa', 'contas ativas') })} action={<Segments label={t('Período')} value={days} onChange={setDays} options={PERIODS.map((k) => [k, t('{n} dias', { n: k })])} />}>
        <div role="group" aria-label={t('Escolher o número')} className="av-tiles">{d.metrics.map((k) => <button key={k.id} type="button" aria-pressed={k.id === pick} onClick={() => setPick(k.id)} className={`av-tile ${k.id === pick ? 'av-on' : ''}`}><span className="av-name">{t(NAME[k.id])}</span><span className="av-total">{count(k.total)}</span><Delta now={k.total} before={k.before} /></button>)}</div>
        <Trend key={`${pick}${n}`} name={t(NAME[pick])} now={m.now} was={m.was} label={today} legend={[t('Últimos {n} dias', { n }), t('{n} dias antes', { n })]} file={`lusorae-${pick}-${days}-dias.csv`} />
        {pick === 'ativas' && <Text kind="small">{t('Soma de quem cá esteve em cada dia: quem vem todos os dias conta uma vez por dia.')}</Text>}
      </Panel>
      {mode === 'overview' && <div className="av-side"><Todo d={d} />{audit && <div className="av-late"><Panel title={t('Últimos passos')} calm action={<Go to="/administracao?ver=registo" className="av-more">{t('Ver tudo')}</Go>}><Lines list={d.log.slice(0, 4)} small /></Panel></div>}</div>}
    </div>
    {mode === 'overview' && <AtalhosDaEquipa />}
    <div className="av-two">
      <div className="av-pile">{mode === 'overview' && <Panel title={t('Como a equipa responde')} sub={t('Casos decididos nos últimos {n} dias', { n })}><Facts list={[[t('Decididos'), count(d.care.decided)], [t('Metade em menos de'), lasted(d.care.median)], [t('No próprio dia'), d.care.day === null ? '—' : `${d.care.day}%`, t('até 24 horas')], [t('Voltámos atrás'), `${d.care.turned}`, t('de {n}', { n: plural(d.care.answered, 'recurso', 'recursos') })]]} />{d.care.reasons.length > 0 && <><Text kind="strong">{t('Do que nos avisaram')}</Text><Bars list={d.care.reasons.slice(0, 6).map((r) => [t(REASON[r.reason as keyof typeof REASON] ?? r.reason), r.n])} /></>}</Panel>}{insights && <Health />}</div>
      <Panel title={t('A que horas há mais gente')} sub={t('Publicações, comentários e mensagens, só em soma')}><Hours week={d.week} /></Panel>
    </div>
    {mode === 'overview' && hasStaffPermission(me, 'accountsRead') && <Arrivals />}
    {insights && <Bonds />}
  </>;
}
