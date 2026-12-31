// O alcance do que publico. Só eu vejo esta página, e nela não aparece quem viu.
import './numbers.css';
import { ChartNoAxesColumn, Clapperboard, FileText, Heart, UserPlus } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { clip, count, plural, shortDay } from '../lib/util';
import { Card, Empty, Go, GoButton, Heading, Icon } from '../ui/controls';
import { Pad, Text } from '../ui/kit';
import { Photo } from '../ui/media';
import { Segments } from '../ui/Segments';
import { RowsSkeleton } from '../ui/Skeleton';
import { Failed } from './PostList';

type Span = '7' | '28';
/** Mais, menos ou o mesmo do que na altura anterior, dito por palavras. */
function Change({ now, before, span }: { now: number; before: number; span: Span }) {
  const d = now - before;
  return <small data-sobe={d > 0 || undefined}>{d === 0 ? t('Igual aos {n} dias anteriores', { n: span }) : t(d > 0 ? 'Mais {n} do que nos {d} dias anteriores' : 'Menos {n} do que nos {d} dias anteriores', { n: count(Math.abs(d)), d: span })}</small>;
}
export function Numbers() {
  const [span, setSpan] = useState<Span>('28'), { data, error, refetch } = useGet('getNumbers', { days: span }), [at, setAt] = useState<number>();
  if (error) return <Failed error={error} retry={() => void refetch()} />;
  const pick = <Pad><div className="ac-quando"><Segments label={t('De quando')} value={span} onChange={(v) => { setSpan(v); setAt(undefined); }} options={[['7', t('7 dias')], ['28', t('28 dias')]]} /></div></Pad>;
  if (!data) return <Card data-peca="preto">{pick}<RowsSkeleton /></Card>;
  const top = Math.max(1, ...data.days.map((d) => d.people)), day = at === undefined ? undefined : data.days[at], peak = data.days.reduce((a, d) => (d.people > a.people ? d : a), data.days[0]!);
  return <>
    <Card data-peca="preto" label={t('Alcance')}>{pick}<div className="ac-alcance">
      <div className="ac-grande" data-zero={!data.people || undefined}><b>{count(data.people)}</b><span><strong>{t(data.people === 1 ? 'pessoa alcançada' : 'pessoas alcançadas')}</strong><Change now={data.people} before={data.peopleBefore} span={span} /></span></div>
      {data.people > 0 && <><p role="status">{day ? `${shortDay(day.at)}: ${plural(day.people, 'pessoa', 'pessoas')}` : t('O melhor dia foi {d}, com {n}.', { d: shortDay(peak.at), n: plural(peak.people, 'pessoa', 'pessoas') })}</p>
        <div className="n-dias" role="group" aria-label={t('Pessoas por dia')}>{data.days.map((d, i) => <button key={d.at} type="button" aria-pressed={i === at} aria-label={`${shortDay(d.at)}: ${plural(d.people, 'pessoa', 'pessoas')}`} onClick={() => setAt(i === at ? undefined : i)} style={{ '--parte': d.people / top } as CSSProperties} />)}</div>
        <div className="n-eixo"><span>{shortDay(data.days[0]!.at)}</span><span>{t('Hoje')}</span></div></>}
      <dl className="ac-dois">
        <div><dt><Icon as={UserPlus} size={18} />{t('Novos seguidores')}</dt><dd>{count(data.joined)}</dd><Change now={data.joined} before={data.joinedBefore} span={span} /></div>
        <div><dt><Icon as={Heart} size={18} />{t('Reações e comentários')}</dt><dd>{count(data.likes + data.comments)}</dd><small>{plural(data.likes, 'reação', 'reações')}, {plural(data.comments, 'comentário', 'comentários')}</small></div>
      </dl>
    </div></Card>
    <Card label={t('O que resultou melhor')}><Pad><Heading>{t('O que resultou melhor')}</Heading>
      {data.best.length ? <ul className="n-melhor">{data.best.map(({ post: p, people, likes, comments }, i) => { const photo = p.media.find((m) => m.kind === 'foto'); return <li key={p.id}><Go to={`/p/${p.id}`}><em aria-hidden>{i + 1}</em><i>{photo ? <Photo id={photo.id} filter={photo.filter} /> : <Icon as={p.short || p.media.some((m) => m.kind === 'video') ? Clapperboard : FileText} />}</i><span><b>{clip(p.text || p.words?.lines.join(' ') || t('Fotografia ou vídeo'), 120)}</b><small>{plural(people, 'pessoa', 'pessoas')}, {plural(likes, 'reação', 'reações')}, {plural(comments, 'comentário', 'comentários')}</small></span></Go></li>; })}</ul>
        : <Empty icon={ChartNoAxesColumn} title={t(data.posts ? 'Ainda é cedo' : 'Ainda não publicaste nada nesta altura')} action={<GoButton variant="primary" to="/?publicar=1">{t('Publicar')}</GoButton>}>{t('Quando alguém vir o que publicas, aparece aqui o que chegou a mais gente.')}</Empty>}
      <Text kind="small">{t('Cada pessoa conta uma vez por publicação. As visualizações guardam-se 60 dias e não te dizemos quem viu.')}</Text>
    </Pad></Card>
  </>;
}
