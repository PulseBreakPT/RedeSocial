import { useView } from '../lib/view';
import { Clapperboard, Compass, Image, MapPin, MessageCircle, Radio } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { pages, useDo, useGet, useMe } from '../api/queries';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { Mosaic, TrendRail } from '../features/Mosaic';
import { Aside, PersonCard, Rail } from '../features/people';
import { Club, Clubs } from '../features/rows';
import { Columns, Failed } from '../features/PostList';
import { t } from '../lib/i18n';
import { Page, tight } from '../layout/Page';
import { c } from '../theme/tokens.stylex';
import { Avatar, Button, Card, Empty, Go, GoButton, Heading } from '../ui/controls';
import { fullDate } from '../lib/util';
import { Chips, Pad, Row } from '../ui/kit';
import { PostSkeleton } from '../ui/Skeleton';

const s = stylex.create({
  rail: { paddingBottom: 24 }, tags: { display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 14 }, tag: { display: 'inline-flex', alignItems: 'center', minHeight: 40, paddingInline: 16, borderRadius: 20, backgroundColor: { default: c.soft, ':hover': c.hover }, color: c.link, fontSize: 15, fontWeight: 650, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 },
});
type What = 'tudo' | 'perto' | 'fotos' | 'videos' | 'conversas';
const NONE: Record<What, string> = { tudo: 'Ainda ninguém pôs nada na rua. Podes ser a primeira pessoa.', perto: 'Ainda ninguém da tua terra publicou para toda a gente.', fotos: 'Ainda não há fotografias para mostrar.', videos: 'Ainda não há vídeos para mostrar.', conversas: 'Ainda não há conversas com mais do que uma resposta.' };
export default function Explore() {
  const me = useMe(), [what, setWhat] = useView<What>('ver', 'tudo', ['tudo', 'perto', 'fotos', 'videos', 'conversas']), { data } = useGet('getExplore'), found = useInfiniteQuery({ ...pages('getOutside', what === 'tudo' ? {} : { what }), placeholderData: keepPreviousData }), posts = [...new Map(found.data?.pages.flatMap((p) => p.items).map((p) => [p.id, p])).values()], { data: events } = useGet('getEvents', { when: 'futuros' }), near = events?.filter((e) => e.audience === 'publico' && !e.cancelled && e.mine === 'nada').slice(0, 3) ?? [], { data: people } = useGet('suggestPeople'), { data: tuning } = useGet('getTuning'), tune = useDo('tune', { also: ['me'] }), on = tuning?.topics.filter((x) => x.choice > 0).map((x) => x.name) ?? [];
  return (
    <Page title={t('Explorar')} sub={t('O que se passa fora do teu círculo')} actions={<><GoButton icon={MapPin} to="/amigos?ver=mapa" style={tight}>{t('Mapa')}</GoButton><GoButton icon={Radio} to="/diretos" style={tight}>{t('Diretos')}</GoButton></>}>
      <Columns side={<Aside without="tendencias" />}>
        <Card><Pad><Chips row label={t('O que explorar')} value={what} onChange={setWhat} options={[['tudo', t('Tudo')], ['perto', t('Perto de ti'), MapPin], ['fotos', t('Fotografias'), Image], ['videos', t('Vídeos'), Clapperboard], ['conversas', t('Conversas'), MessageCircle]]} /></Pad></Card>
        {what === 'tudo' && me.tags.length > 0 && <Card><Pad><Heading>{t('Etiquetas que segues')}</Heading><div {...stylex.props(s.tags)}>{me.tags.map((k) => <Go key={k} to={`/etiqueta/${encodeURIComponent(k)}`} style={s.tag}>#{k}</Go>)}</div></Pad></Card>}
        {what === 'tudo' && !!data?.trends.length && <Card style={s.rail}><Pad><Heading>{t('Em alta')}</Heading></Pad><TrendRail trends={data.trends} /></Card>}
        {found.error ? <Failed error={found.error} retry={() => void found.refetch()} /> : !found.data ? <PostSkeleton /> : posts.length > 0 && <Card><Pad><Heading>{what === 'perto' ? t('Em {city}', { city: me.city ?? '' }) : what === 'fotos' ? t('Fotografias') : what === 'videos' ? t('Vídeos') : what === 'conversas' ? t('Onde se está a conversar') : t('Populares agora')}</Heading></Pad><Mosaic posts={posts} />{found.hasNextPage && <Pad><Button full disabled={found.isFetchingNextPage} onClick={() => void found.fetchNextPage()}>{found.isFetchingNextPage ? t('A carregar…') : t('Mostrar mais')}</Button></Pad>}</Card>}
        {what === 'tudo' && near.length > 0 && <Card><Pad><Heading action={<GoButton small variant="text" to="/eventos">{t('Ver todos')}</GoButton>}>{t('A que podes ir')}</Heading></Pad><ul>{near.map((e) => <Row key={e.id} lead={<Avatar who={e.host} size={44} />} title={e.name} sub={[e.days ? t('Dia por escolher') : fullDate(e.at), e.place].filter(Boolean).join(' · ')} to={`/eventos/${e.id}`} />)}</ul></Card>}
        {what === 'tudo' && !!people?.length && <Card style={s.rail}><Pad><Heading action={<GoButton small variant="text" to="/amigos?ver=sugestoes">{t('Ver todas')}</GoButton>}>{t('Pessoas que talvez conheças')}</Heading></Pad><Rail>{people.slice(0, 12).map((p) => <PersonCard key={p.id} who={p} drop rail />)}</Rail></Card>}
        {what === 'tudo' && !!data?.groups.length && <Card><Pad><Heading action={<GoButton small variant="text" to="/grupos">{t('Ver todas')}</GoButton>}>{t('Comunidades a descobrir')}</Heading></Pad><Clubs>{data.groups.slice(0, 4).map((g) => <Club key={g.id} group={g} />)}</Clubs></Card>}
        {what === 'tudo' && !!data?.topics.length && <Card><Pad><Heading>{t('Quero ver mais sobre')}</Heading><div style={{ paddingTop: 12 }}><Chips label={t('Temas que queres ver mais')} value={on} onChange={(k) => tune.mutate({ topic: k, choice: on.includes(k) ? 0 : 1 })} options={data.topics.map((k) => [k, t(k)])} /></div></Pad></Card>}
        {data && found.data && !posts.length && (what !== 'tudo' || !data.trends.length) && <Card>{what === 'perto' && !me.city ? <Empty icon={MapPin} title={t('De onde és?')} action={<GoButton to="/definicoes/conta">{t('Dizer a minha terra')}</GoButton>}>{t('Põe a tua terra no perfil para veres o que se passa por lá.')}</Empty> : <Empty icon={Compass} title={t('Ainda está tudo calmo')} action={what !== 'tudo' && <Button onClick={() => setWhat('tudo')}>{t('Ver tudo o que há')}</Button>}>{t(NONE[what])}</Empty>}</Card>}
      </Columns>
    </Page>
  );
}
