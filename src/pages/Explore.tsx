import { Compass, MapPin, Radio, Search } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { useNavigate } from 'react-router';
import { useDo, useGet } from '../api/queries';
import { Aside, GroupRow, PersonRow } from '../features/people';
import { PostCard } from '../features/PostCard';
import { Columns } from '../features/PostList';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { Page } from '../layout/Page';
import { bp, c, font } from '../theme/tokens.stylex';
import { Button, Card, Empty, Go, GoButton, Heading } from '../ui/controls';
import { Chips, Line, Pad } from '../ui/kit';
import { PostSkeleton } from '../ui/Skeleton';

const s = stylex.create({
  trends: { display: 'grid', gridTemplateColumns: { default: 'repeat(2, minmax(0, 1fr))', [bp.phone]: 'minmax(0, 1fr)' }, gap: 2, paddingInline: { default: 12, [bp.phone]: 4 }, paddingBottom: 14 }, trend: { display: 'flex', alignItems: 'center', gap: 14, padding: 12, borderRadius: 10, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 }, n: { width: 26, fontSize: 14, fontWeight: 600, color: c.faint }, tag: { display: 'block', fontFamily: font.big, fontSize: { default: 24, [bp.phone]: 21 }, fontWeight: 700, letterSpacing: '-.04em', lineHeight: 1.25 }, sub: { display: 'block', color: c.muted, fontSize: 13 },
});
export default function Explore() {
  const { data } = useGet('getExplore'), { data: people } = useGet('suggestPeople'), { data: tuning } = useGet('getTuning'), tune = useDo('tune', { also: ['me'] }), navigate = useNavigate(), on = tuning?.topics.filter((x) => x.choice > 0).map((x) => x.name) ?? [];
  return (
    <Page title={t('Explorar')} sub={t('O que se passa fora do teu círculo')} actions={<><GoButton icon={MapPin} to="/amigos?ver=mapa">{t('Mapa')}</GoButton><GoButton icon={Radio} to="/diretos">{t('Diretos')}</GoButton><Button variant="primary" icon={Search} onClick={() => void navigate('/pesquisa')}>{t('Pesquisar')}</Button></>}>
      <Columns side={<Aside />}>
        {!!data?.trends.length && <Card><Pad><Heading>{t('Em alta')}</Heading></Pad><ol {...stylex.props(s.trends)}>{data.trends.slice(0, 8).map((x, i) => <li key={x.tag}><Go to={`/etiqueta/${encodeURIComponent(x.tag)}`} style={s.trend}><span {...stylex.props(s.n)}>{i + 1}</span><span><span {...stylex.props(s.tag)}>#{x.tag}</span><span {...stylex.props(s.sub)}>{plural(x.posts, 'publicação', 'publicações')} · {plural(x.people, 'pessoa', 'pessoas')}</span></span></Go></li>)}</ol></Card>}
        {!!data?.topics.length && <Card><Pad><Line between><Heading>{t('Temas')}</Heading></Line><div style={{ paddingTop: 12 }}><Chips label={t('Temas que queres ver mais')} value={on} onChange={(k) => tune.mutate({ topic: k, choice: on.includes(k) ? 0 : 1 })} options={data.topics.map((k) => [k, t(k)])} /></div></Pad></Card>}
        {!!people?.length && <Card><Pad><Heading action={<GoButton small variant="text" to="/amigos?ver=sugestoes">{t('Ver todas')}</GoButton>}>{t('Pessoas que talvez conheças')}</Heading></Pad><ul>{people.slice(0, 3).map((p) => <PersonRow key={p.id} who={p} />)}</ul></Card>}
        {!data ? <PostSkeleton /> : data.posts.slice(0, 6).map((p) => <PostCard key={p.id} post={p} />)}
        {!!data?.groups.length && <Card><Pad><Heading>{t('Comunidades')}</Heading></Pad><ul>{data.groups.slice(0, 4).map((g) => <GroupRow key={g.id} group={g} />)}</ul></Card>}
        {data?.posts.slice(6).map((p) => <PostCard key={p.id} post={p} />)}
        {data && !data.posts.length && !data.trends.length && <Card><Empty icon={Compass} title={t('Ainda está tudo calmo')}>{t('Quando houver publicações públicas, aparecem aqui.')}</Empty></Card>}
      </Columns>
    </Page>
  );
}
