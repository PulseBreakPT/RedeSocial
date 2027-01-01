// Como anda a comunidade, só em somas. Ninguém fica a saber o que cada pessoa leu.
import { ChartNoAxesColumn } from 'lucide-react';
import { useState } from 'react';
import type { Post } from '../../../core/types';
import { useGet } from '../../api/queries';
import { locale, t } from '../../lib/i18n';
import { ago, clip, count, plural } from '../../lib/util';
import { Avatar, Card, Empty, Heading } from '../../ui/controls';
import { Pad, Row, Sr, Stack, Text } from '../../ui/kit';
import { Segments } from '../../ui/Segments';
import { RowsSkeleton } from '../../ui/Skeleton';
import { INK } from '../ink';
import { Failed } from '../PostList';
import './gestao.css';

const day = (at: number) => new Date(at).toLocaleDateString(locale, { day: 'numeric', month: 'short' }).replace('.', '');
function Days({ list }: { list: { at: number; n: number }[] }) {
  const top = Math.max(1, ...list.map((d) => d.n)), best = list.findIndex((d) => d.n === top);
  return <figure className="g-dias"><ol style={{ gridTemplateColumns: `repeat(${list.length}, 1fr)` }}>{list.map((d, i) => <li key={d.at} data-dica={`${day(d.at)}: ${d.n}`} data-topo={i === best || undefined}><Sr>{`${day(d.at)}: ${plural(d.n, 'movimento', 'movimentos')}`}</Sr>{i === best && <b aria-hidden>{count(d.n)}</b>}<i aria-hidden style={{ height: `${(d.n / top) * 100}%` }} /></li>)}</ol><figcaption aria-hidden><span>{day(list[0]!.at)}</span><span>{day(list.at(-1)!.at)}</span></figcaption></figure>;
}
const Posts = ({ title, hint, list }: { title: string; hint: string; list: Post[] }) => <Card><Pad><Heading small>{title}</Heading><Text kind="small">{hint}</Text></Pad><ul>{list.map((p) => <Row key={p.id} lead={<Avatar who={p.author} size={40} />} title={clip(p.text || p.words?.lines.join(' ') || t('Fotografia ou vídeo'), 90)} sub={[p.author.name, ago(p.at), p.commentCount > 0 && plural(p.commentCount, 'comentário', 'comentários')].filter(Boolean).join(' · ')} to={`/p/${p.id}`} />)}</ul></Card>;
export default function Numeros({ id }: { id: string }) {
  const [days, setDays] = useState<'7' | '28'>('7'), { data: n, error, refetch, isFetching } = useGet('getGroupNumbers', { id, days });
  if (error) return <Failed error={error} retry={() => void refetch()} busy={isFetching} />;
  const was = (k: number) => t('{n} antes', { n: count(k) });
  return <><Card><Pad><Stack gap={16}><Segments label={t('Período')} value={days} onChange={setDays} options={[['7', t('7 dias')], ['28', t('28 dias')]]} />
    {!n ? <RowsSkeleton /> : <div style={INK}><dl className="g-numeros">{([[t('Pessoas ativas'), n.active, was(n.activeBefore)], [t('Passaram a ler'), n.readers], [t('Publicações'), n.posts, was(n.postsBefore)], [t('Comentários'), n.comments], [t('Reações'), n.reactions], [t('Entraram'), n.joined, was(n.joinedBefore)]] as [string, number, string?][]).map(([name, v, before]) => <div key={name}><dt>{name}</dt><dd>{count(v)}</dd>{before && <dd>{before}</dd>}</div>)}</dl>
      {n.days.some((d) => d.n > 0) ? <><Heading small>{t('Movimento por dia')}</Heading><Days list={n.days} /><Text kind="small">{t('Conta publicações, comentários e reações.')}{n.peak !== undefined && ` ${t('É por volta das {h} h que há mais gente a mexer.', { h: n.peak })}`}</Text></> : <Empty icon={ChartNoAxesColumn} title={t('Ainda sem movimento neste período')} />}</div>}
  </Stack></Pad></Card>
    {!!n?.best.length && <Posts title={t('O que juntou mais gente')} hint={t('Pelo número de pessoas que comentaram ou reagiram.')} list={n.best} />}
    {!!n?.quiet.length && <Posts title={t('Ainda sem resposta')} hint={t('Uma palavra da equipa faz diferença a quem escreveu.')} list={n.quiet} />}</>;
}
