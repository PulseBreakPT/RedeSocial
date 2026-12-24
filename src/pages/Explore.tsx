import { Compass, MapPin, Radio } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { useDo, useGet } from '../api/queries';
import { Mosaic } from '../features/Mosaic';
import { Aside, Cards, GroupCard, PersonCard, Rail } from '../features/people';
import { Columns } from '../features/PostList';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { Page, tight } from '../layout/Page';
import { c, font } from '../theme/tokens.stylex';
import { Card, Empty, Go, GoButton, Heading } from '../ui/controls';
import { Chips, Pad } from '../ui/kit';
import { PostSkeleton } from '../ui/Skeleton';

const s = stylex.create({
  rail: { paddingBottom: 24 },
  trend: { display: 'grid', alignContent: 'space-between', gap: 18, height: '100%', minWidth: 138, padding: 14, borderRadius: 14, backgroundColor: { default: c.inset, ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 }, item: { flexShrink: 0, scrollSnapAlign: 'start' },
  tag: { fontFamily: font.big, fontSize: 18, fontWeight: 700, letterSpacing: '-.035em', lineHeight: 1.2 }, sub: { color: c.muted, fontSize: 13 },
});
export default function Explore() {
  const { data } = useGet('getExplore'), { data: people } = useGet('suggestPeople'), { data: tuning } = useGet('getTuning'), tune = useDo('tune', { also: ['me'] }), on = tuning?.topics.filter((x) => x.choice > 0).map((x) => x.name) ?? [];
  return (
    <Page title={t('Explorar')} sub={t('O que se passa fora do teu círculo')} actions={<><GoButton icon={MapPin} to="/amigos?ver=mapa" style={tight}>{t('Mapa')}</GoButton><GoButton icon={Radio} to="/diretos" style={tight}>{t('Diretos')}</GoButton></>}>
      <Columns side={<Aside without="tendencias" />}>
        {!!data?.trends.length && <Card style={s.rail}><Pad><Heading>{t('Em alta')}</Heading></Pad><Rail>{data.trends.slice(0, 10).map((x) => <li key={x.tag} {...stylex.props(s.item)}><Go to={`/etiqueta/${encodeURIComponent(x.tag)}`} style={s.trend}><span {...stylex.props(s.tag)}>#{x.tag}</span><span {...stylex.props(s.sub)}>{plural(x.posts, 'publicação', 'publicações')}</span></Go></li>)}</Rail></Card>}
        {!data ? <PostSkeleton /> : data.posts.length > 0 && <Card><Pad><Heading>{t('Populares agora')}</Heading></Pad><Mosaic posts={data.posts} /></Card>}
        {!!people?.length && <Card style={s.rail}><Pad><Heading action={<GoButton small variant="text" to="/amigos?ver=sugestoes">{t('Ver todas')}</GoButton>}>{t('Pessoas que talvez conheças')}</Heading></Pad><Rail>{people.slice(0, 12).map((p) => <PersonCard key={p.id} who={p} drop rail />)}</Rail></Card>}
        {!!data?.groups.length && <Card><Pad><Heading action={<GoButton small variant="text" to="/grupos">{t('Ver todas')}</GoButton>}>{t('Comunidades a descobrir')}</Heading></Pad><Cards wide>{data.groups.slice(0, 4).map((g) => <GroupCard key={g.id} group={g} />)}</Cards></Card>}
        {!!data?.topics.length && <Card><Pad><Heading>{t('Quero ver mais sobre')}</Heading><div style={{ paddingTop: 12 }}><Chips label={t('Temas que queres ver mais')} value={on} onChange={(k) => tune.mutate({ topic: k, choice: on.includes(k) ? 0 : 1 })} options={data.topics.map((k) => [k, t(k)])} /></div></Pad></Card>}
        {data && !data.posts.length && !data.trends.length && <Card><Empty icon={Compass} title={t('Ainda está tudo calmo')}>{t('Quando houver publicações públicas, aparecem aqui.')}</Empty></Card>}
      </Columns>
    </Page>
  );
}
