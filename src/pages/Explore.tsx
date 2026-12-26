import { topicName } from '../features/topic';
import { paper } from '../features/social';
import { useView } from '../lib/view';
import { useState } from 'react';
import { Clapperboard, Clock, Compass, EyeOff, Flame, Hash, Image, MapPin, MessageCircle, Radio, Search, SlidersHorizontal, BookOpen, Camera, CookingPot, Cpu, Dumbbell, Gamepad2, Leaf, Music, Sprout, TramFront, type LucideIcon } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { pages, useDo, useGet, useMe } from '../api/queries';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { Mosaic } from '../features/Mosaic';
import { Trending } from '../features/Trending';
import { Aside, PersonCard, Rail } from '../features/people';
import { useMarks } from '../features/marks';
import { Club, Clubs } from '../features/rows';
import { Columns, Failed } from '../features/PostList';
import { INK } from '../features/ink';
import { t } from '../lib/i18n';
import { Page, tight } from '../layout/Page';
import { c } from '../theme/tokens.stylex';
import { Avatar, Button, Card, Empty, Go, GoButton, Heading, Icon } from '../ui/controls';
import { fullDate } from '../lib/util';
import { ask } from '../ui/ask';
import { Chips, Menu, Pad, Row } from '../ui/kit';
import { PostSkeleton } from '../ui/Skeleton';

const s = stylex.create({
  rail: { paddingBottom: 24 }, tags: { display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 14 }, tag: { display: 'inline-flex', alignItems: 'center', minHeight: 40, paddingInline: 16, borderRadius: 99, backgroundColor: { default: c.soft, ':hover': c.hover }, color: c.link, fontSize: 16, fontWeight: 600, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 },
});
type What = 'tudo' | 'perto' | 'fotos' | 'videos' | 'conversas';
const NONE: Record<What, string> = { tudo: 'Ainda ninguém pôs nada na rua. Podes começar tu.', perto: 'Da tua terra, ainda ninguém publicou para toda a gente.', fotos: 'Ainda não há fotografias por aqui.', videos: 'Ainda não há vídeos por aqui.', conversas: 'Ainda não há conversas animadas. Queres começar uma?' };
const SUBJECT: Record<string, LucideIcon> = { comida: CookingPot, musica: Music, livros: BookOpen, viagens: TramFront, desporto: Dumbbell, natureza: Leaf, fotografia: Camera, cinema: Clapperboard, jogos: Gamepad2, casa: Sprout, tecnologia: Cpu };
export default function Explore() {
  const me = useMe(), [what, setWhat] = useView<What>('ver', 'tudo', ['tudo', 'perto', 'fotos', 'videos', 'conversas']), { data } = useGet('getExplore'), [order, setOrder] = useState<'' | 'recentes'>(''), [topic, setTopic] = useState(''), off = useMarks('semTendencia'), reset = useDo('resetFeed', { ok: t('Recomeçámos do zero.') }), found = useInfiniteQuery({ ...pages('getOutside', { ...(what !== 'tudo' && { what }), ...(order && { order }), ...(topic && { topic }) }), placeholderData: keepPreviousData }), posts = [...new Map(found.data?.pages.flatMap((p) => p.items).map((p) => [p.id, p])).values()], { data: events } = useGet('getEvents', { when: 'futuros' }), near = events?.filter((e) => e.audience === 'publico' && !e.cancelled && e.mine === 'nada').slice(0, 3) ?? [], { data: people } = useGet('suggestPeople'), { data: tuning } = useGet('getTuning'), tune = useDo('tune', { also: ['me'] }), on = tuning?.topics.filter((x) => x.choice > 0).map((x) => x.name) ?? [];
  return (
    <Page title={t('Explorar')} sub={<span className="c-comp">{t('O que se anda a passar por aí')}</span>} above={<Go to="/pesquisa" className="a-procura" ground={INK} {...{ 'aria-label': t('Pesquisar') }}><Icon as={Search} size={19} />{t('Gente, comunidades, assuntos…')}</Go>}
      tabs={[{ id: 'tudo', label: t('Tudo'), icon: Compass }, { id: 'perto', label: t('Perto de ti'), icon: MapPin }, { id: 'fotos', label: t('Fotografias'), icon: Image }, { id: 'videos', label: t('Vídeos'), icon: Clapperboard }, { id: 'conversas', label: t('Conversas'), icon: MessageCircle }]} tab={what} onTab={setWhat}
      tabEnd={<Menu label={t('Ordem e assunto')} icon={SlidersHorizontal} items={() => [{ label: t('As mais faladas'), icon: Flame, on: !order, run: () => setOrder('') }, { label: t('Mais recentes'), icon: Clock, on: !!order, run: () => setOrder('recentes') }, ...(data?.topics.length ? [{ label: t('Todos os assuntos'), icon: Hash, on: !topic, run: () => setTopic('') }, ...data.topics.map((k) => ({ label: topicName(k), icon: Hash, on: topic === k, run: () => setTopic(k) }))] : [])]} />} actions={<><GoButton icon={MapPin} to="/amigos?ver=mapa" style={tight}>{t('Mapa')}</GoButton><GoButton icon={Radio} to="/diretos" style={tight}>{t('Diretos')}</GoButton></>}>
      <Columns side={<Aside without="tendencias" />}>
        {what === 'tudo' && me.tags.length > 0 && <Card><Pad><Heading>{t('Etiquetas que segues')}</Heading><div {...stylex.props(s.tags)}>{me.tags.map((k) => <Go key={k} to={`/etiqueta/${encodeURIComponent(k)}`} style={s.tag}>#{k}</Go>)}</div></Pad></Card>}
        {what === 'tudo' && !!data?.trends.length && <Card><Pad><Heading action={<Menu label={t('Esconder uma etiqueta em alta')} items={() => [...data.trends.slice(0, 8).map((k) => ({ label: t('Esconder #{tag}', { tag: k.tag }), icon: EyeOff, run: () => off.set(k.tag, true, t('Combinado, já não aparece Em alta.')) })), off.list.length > 0 && { label: t('Voltar a mostrar todas'), run: () => off.list.forEach((k) => off.set(k.target, false)) }]} />}>{t('Em alta')}</Heading></Pad><Trending trends={data.trends} /></Card>}
        {what === 'tudo' && (data?.topics.length ?? 0) > 2 && <Card><Pad><Heading action={topic && <Button small variant="text" onClick={() => setTopic('')}>{t('Todos os assuntos')}</Button>}>{t('Por assunto')}</Heading></Pad><ul className="x-assuntos">{data!.topics.map((k, i) => { const sea = paper(i, i % 5, 1.2); return <li key={k}><button type="button" aria-pressed={topic === k} data-mar="capa" style={sea.style} className={sea.paper} onClick={() => setTopic(topic === k ? '' : k)}><Icon as={SUBJECT[k] ?? Hash} size={24} /><b>{topicName(k)}</b></button></li>; })}</ul></Card>}
        {found.error ? <Failed error={found.error} retry={() => void found.refetch()} /> : !found.data ? <PostSkeleton /> : posts.length > 0 && <Card><Pad><Heading>{what === 'perto' ? t('Em {city}', { city: me.city ?? '' }) : what === 'fotos' ? t('Fotografias') : what === 'videos' ? t('Vídeos') : what === 'conversas' ? t('Onde se está a conversar') : topic ? topicName(topic) : order ? t('Acabadinho de publicar') : t('O que mais agrada agora')}</Heading></Pad><Mosaic posts={posts} />{found.hasNextPage && <Pad><Button full disabled={found.isFetchingNextPage} onClick={() => void found.fetchNextPage()}>{found.isFetchingNextPage ? t('É só um instante…') : t('Mostrar mais')}</Button></Pad>}</Card>}
        {what === 'tudo' && near.length > 0 && <Card><Pad><Heading action={<GoButton small variant="text" to="/eventos">{t('Ver todos')}</GoButton>}>{t('A que podes ir')}</Heading></Pad><ul>{near.map((e) => <Row key={e.id} lead={<Avatar who={e.host} size={48} />} title={e.name} sub={[e.days ? t('Dia por escolher') : fullDate(e.at), e.place].filter(Boolean).join(' · ')} to={`/eventos/${e.id}`} />)}</ul></Card>}
        {what === 'tudo' && !!people?.length && <Card style={s.rail}><Pad><Heading action={<GoButton small variant="text" to="/amigos?ver=sugestoes">{t('Ver todas')}</GoButton>}>{t('Pessoas que se calhar conheces')}</Heading></Pad><Rail>{people.slice(0, 12).map((p) => <PersonCard key={p.id} who={p} drop rail />)}</Rail></Card>}
        {what === 'tudo' && !!data?.groups.length && <Card><Pad><Heading action={<GoButton small variant="text" to="/grupos">{t('Ver todas')}</GoButton>}>{t('Comunidades a descobrir')}</Heading></Pad><Clubs>{data.groups.slice(0, 4).map((g) => <Club key={g.id} group={g} />)}</Clubs></Card>}
        {what === 'tudo' && !!data?.topics.length && <Card><Pad><Heading action={<Button small variant="text" onClick={async () => { if (await ask({ title: t('Esquecer tudo o que aprendemos?'), yes: t('Recomeçar') })) reset.mutate(undefined); }}>{t('Recomeçar')}</Button>}>{t('Quero ver mais sobre')}</Heading><div style={{ paddingTop: 12 }}><Chips label={t('Temas que queres ver mais')} value={on} onChange={(k) => tune.mutate({ topic: k, choice: on.includes(k) ? 0 : 1 })} options={data.topics.map((k) => [k, topicName(k)])} /></div></Pad></Card>}
        {data && found.data && !posts.length && (what !== 'tudo' || topic || !data.trends.length) && <Card>{what === 'perto' && !me.city ? <Empty icon={MapPin} title={t('De onde és?')} action={<GoButton to="/definicoes/conta">{t('Dizer de onde sou')}</GoButton>}>{t('Diz-nos de onde és e mostramos-te o que se passa por lá.')}</Empty> : <Empty icon={Compass} title={t('Por aqui ainda está tudo sossegado')} action={(what !== 'tudo' || topic) && <Button onClick={() => { setWhat('tudo'); setTopic(''); }}>{t('Ver tudo o que há')}</Button>}>{t(NONE[what])}</Empty>}</Card>}
      </Columns>
    </Page>
  );
}
