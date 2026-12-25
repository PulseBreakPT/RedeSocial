// O dia da rede num relance: primeiro o que espera por alguém, depois os números.
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowDownRight, ArrowRight, ArrowUpRight, CircleCheck, RefreshCw, TriangleAlert } from 'lucide-react';
import { q, useGet, useMe } from '../../api/queries';
import type { Out } from '../../api/backend';
import { locale, t } from '../../lib/i18n';
import { ago, count, firstName, plural } from '../../lib/util';
import { useView } from '../../lib/view';
import { Button, Go, GoButton, Icon, Segments } from '../../ui/controls';
import { Line, Text } from '../../ui/kit';
import { RowsSkeleton } from '../../ui/Skeleton';
import { Failed } from '../PostList';
import { REASON } from '../Report';
import { Bonds, Health } from './health';
import { Bars, Facts, Hours, lasted, Panel, Trend } from './kit';
import { Lines } from './log';
import { openWork } from './work';

type Panel1 = Out<'getPanel'>; type Metric = Panel1['metrics'][number]['id'];
const NAME: Record<Metric, string> = { ativas: 'Pessoas ativas', novas: 'Contas novas', publicacoes: 'Publicações', comentarios: 'Comentários', mensagens: 'Mensagens', encontros: 'Encontros' }, PERIODS = ['7', '30', '90'] as const;
const dayName = (at: number) => new Date(at).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');

/** Com poucos casos, uma percentagem engana: diz-se a diferença em números. */
function Delta({ now, before }: { now: number; before: number }) { const d = now - before, big = before >= 20; return <span className="av-delta"><Icon as={d > 0 ? ArrowUpRight : d < 0 ? ArrowDownRight : ArrowRight} size={14} />{!d ? t('Igual') : big ? `${d > 0 ? '+' : '−'}${Math.abs(Math.round((d / before) * 100))}%` : `${d > 0 ? '+' : '−'}${count(Math.abs(d))}`}</span>; }
function Todo({ d }: { d: Panel1 }) {
  const { data: w } = useGet('getAnyWork'), more = w ? ([['alerta', 'alerta', 'alertas', 'alertas'], ['incidente', 'incidente aberto', 'incidentes abertos', 'incidentes'], ['recuperacao', 'conta por recuperar', 'contas por recuperar', 'recuperacao'], ['privacidade', 'pedido de privacidade', 'pedidos de privacidade', 'privacidade'], ['apoio', 'pedido de ajuda', 'pedidos de ajuda', 'apoio'], ['tarefa', 'tarefa', 'tarefas', 'tarefas']] as const).filter(([k]) => w.counts[k]).map(([k, one, many, to]) => ({ n: w.counts[k], hot: k === 'incidente' || (k === 'alerta' && w.urgent.some((u) => u.kind === 'alerta')), name: w.counts[k] === 1 ? t(one) : t(many), sub: k === 'alerta' || k === 'incidente' ? w.urgent.find((u) => u.kind === k)?.title ?? '' : '', to: `/administracao?ver=${to}` })) : [];
  const k = d.queue, late = k.oldest !== null && Date.now() - k.oldest > 864e5;
  const list = [k.open && { n: k.open, hot: !!k.grave || late, name: plural(k.open, 'caso por decidir', 'casos por decidir').replace(/^\S+ /, ''), sub: [k.grave && plural(k.grave, 'grave', 'graves'), k.oldest && t('o mais antigo é de {when}', { when: ago(k.oldest) })].filter(Boolean).join(' · '), to: '/administracao?ver=denuncias' }, d.appeals && { n: d.appeals, name: d.appeals === 1 ? t('recurso à espera') : t('recursos à espera'), sub: t('Decide outra pessoa da equipa'), to: '/administracao?ver=recursos' }, d.memorials && { n: d.memorials, name: d.memorials === 1 ? t('conta em memória por ver') : t('contas em memória por ver'), sub: t('Trata com cuidado'), to: '/administracao?ver=memoria' }, d.brakes.length && { n: d.brakes.length, name: d.brakes.length === 1 ? t('função em pausa') : t('funções em pausa'), sub: d.brakes.map((b) => t(b.name)).join(', '), to: '/administracao?ver=controlo' }, d.frozen && { n: d.frozen, name: d.frozen === 1 ? t('comunidade em pausa') : t('comunidades em pausa'), sub: t('Não te esqueças de as reabrir'), to: '/administracao?ver=comunidades' }].filter((v) => !!v).concat(more as never[]).sort((a, b) => Number('hot' in b && !!b.hot) - Number('hot' in a && !!a.hot));
  return <Panel title={t('À espera da equipa')} sub={k.mine ? t('Tens {n} em mãos.', { n: plural(k.mine, 'caso', 'casos') }) : undefined}>{list.length ? <ul className="av-todo">{list.map((l) => <li key={l.to}><Go to={l.to} className="av-task"><span className={`av-n ${'hot' in l && l.hot ? 'av-hot' : ''}`}>{count(l.n)}</span><span className="av-words"><Text as="strong" kind="strong">{l.name}{'hot' in l && l.hot && <> <Icon as={TriangleAlert} size={14} /></>}</Text>{l.sub && <Text as="span" kind="muted">{l.sub}</Text>}</span><Icon as={ArrowRight} size={18} /></Go></li>)}</ul> : <p className="av-clear"><span className="av-ok"><Icon as={CircleCheck} size={24} /></span><span><Text as="strong" kind="strong">{t('Está tudo em dia')}</Text><Text as="span" kind="muted">{t('Não há nada à espera de ninguém.')}</Text></span></p>}</Panel>;
}
export function Overview() {
  const me = useMe();
  const [days, setDays] = useView<(typeof PERIODS)[number]>('dias', '30', PERIODS), [pick, setPick] = useView<Metric>('numero', 'ativas', Object.keys(NAME) as Metric[]), { data: d, error, refetch } = useQuery({ ...q('getPanel', { days: Number(days) }), placeholderData: keepPreviousData, refetchInterval: 60_000 });
  if (error && !d) return <Failed error={error} retry={() => void refetch()} />; if (!d) return <RowsSkeleton />; const m = d.metrics.find((k) => k.id === pick)!, n = d.days.length, today = (i: number) => (i === n - 1 ? t('Hoje') : dayName(d.days[i]!));
  return <>
    <header className="ax-lead"><div><h2 className="ax-h2">{t('Olá, {name}', { name: firstName(me.name) })}</h2><Text kind="muted">{new Date().toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })} · {t('{a} cá agora, de {b}', { a: plural(d.online, 'pessoa', 'pessoas'), b: plural(d.people, 'conta ativa', 'contas ativas') })}</Text></div><Line gap={8} wrap><Button small icon={RefreshCw} onClick={() => void refetch()}>{t('Atualizar')}</Button>{me.can?.includes('sistema') && <Button small onClick={() => openWork('incidente')}>{t('Abrir incidente')}</Button>}<Button small variant="primary" onClick={() => openWork('tarefa')}>{t('Nova tarefa')}</Button></Line></header>
    <Todo d={d} />
    <div className="av-grid">
      <Panel title={t('Movimento')} sub={t('Toca num número para o veres dia a dia')} action={<Segments label={t('Período')} value={days} onChange={setDays} options={PERIODS.map((k) => [k, t('{n} dias', { n: k })])} />}>
        <div role="group" aria-label={t('Escolher o número')} className="av-tiles">{d.metrics.map((k) => <button key={k.id} type="button" aria-pressed={k.id === pick} onClick={() => setPick(k.id)} className={`av-tile ${k.id === pick ? 'av-on' : ''}`}><span className="av-name">{t(NAME[k.id])}</span><span className="av-total">{count(k.total)}</span><Delta now={k.total} before={k.before} /></button>)}</div>
        <Trend key={`${pick}${n}`} name={t(NAME[pick])} now={m.now} was={m.was} label={today} legend={[t('Últimos {n} dias', { n }), t('{n} dias antes', { n })]} {...(me.can?.includes('exportar') && { file: `largo-${pick}-${days}-dias.csv` })} />
        {pick === 'ativas' && <Text kind="small">{t('Soma de quem cá esteve em cada dia: quem vem todos os dias conta uma vez por dia.')}</Text>}
      </Panel>
      <div className="av-side"><Health /><div className="av-late"><Panel title={t('Últimos passos')} calm action={me.can?.includes('registo') && <Go to="/administracao?ver=registo" className="av-more">{t('Ver tudo')}</Go>}><Lines list={d.log.slice(0, 4)} small /></Panel></div></div>
    </div>
    <div className="av-two">
      <div className="av-pile"><Panel title={t('Como a equipa responde')} sub={t('Casos decididos nos últimos {n} dias', { n })}><Facts list={[[t('Decididos'), count(d.care.decided)], [t('Metade em menos de'), lasted(d.care.median)], [t('No próprio dia'), d.care.day === null ? '—' : `${d.care.day}%`, t('até 24 horas')], [t('Voltámos atrás'), `${d.care.turned}`, t('de {n}', { n: plural(d.care.answered, 'recurso', 'recursos') })]]} />{d.care.reasons.length > 0 && <><Text kind="strong">{t('Do que nos avisaram')}</Text><Bars list={d.care.reasons.slice(0, 6).map((r) => [t(REASON[r.reason as keyof typeof REASON] ?? r.reason), r.n])} /></>}</Panel></div>
      <Panel title={t('A que horas há mais gente')} sub={t('Publicações, comentários e mensagens, só em soma')}><Hours week={d.week} /></Panel>
    </div>
    <Bonds />
    <div><GoButton to="/administracao?ver=vida">{t('Ver tudo o que se passa no Largo')}</GoButton></div>
  </>;
}
