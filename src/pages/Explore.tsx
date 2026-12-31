import './palco.css';
import './explore.css';
import { Subjects } from '../features/Subjects';
import { topicName } from '../features/topic';
import { useView } from '../lib/view';
import { useState } from 'react';
import { Clapperboard, Clock, Compass, EyeOff, Flame, Hash, Image, MapPin, MessageCircle, Radio, Search, SlidersHorizontal } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { pages, useDo, useGet, useMe } from '../api/queries';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { Leque } from '../features/pecas/Leque';
import { cabeNaRoda, Roda } from '../features/pecas/Roda';
import { Destaque } from '../features/Destaque';
import { Mosaic } from '../features/Mosaic';
import { EmAlta } from '../features/EmAlta';
import { Aside, PersonCard, Rail } from '../features/people';
import { useMarks } from '../features/marks';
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
import { Sorte } from '../features/montra/descobrir';

const s = stylex.create({
  rail: { paddingBottom: 24 }, tags: { display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 14 }, tag: { display: 'inline-flex', alignItems: 'center', minHeight: 40, paddingInline: 16, borderRadius: 99, backgroundColor: { default: c.soft, ':hover': c.hover }, color: c.link, fontSize: 16, fontWeight: 600, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 },
});
type What = 'tudo' | 'perto' | 'fotos' | 'videos' | 'conversas';
const NONE: Record<What, string> = { tudo: 'Ainda ninguém pôs nada na rua. Podes começar tu.', perto: 'Da tua terra, ainda ninguém publicou para toda a gente.', fotos: 'Ainda não há fotografias por aqui.', videos: 'Ainda não há vídeos por aqui.', conversas: 'Ainda não há conversas animadas. Queres começar uma?' };
export default function Explore() {
  const me = useMe(), [what, setWhat] = useView<What>('ver', 'tudo', ['tudo', 'perto', 'fotos', 'videos', 'conversas']), { data } = useGet('getExplore'), [order, setOrder] = useState<'' | 'recentes'>(''), [topic, setTopic] = useView<string>('assunto', ''), off = useMarks('semTendencia'), reset = useDo('resetFeed', { ok: t('Preferências de recomendação repostas.') }), found = useInfiniteQuery({ ...pages('getOutside', { ...(what !== 'tudo' && { what }), ...(order && { order }), ...(topic && { topic }) }), placeholderData: keepPreviousData }), posts = [...new Map(found.data?.pages.flatMap((p) => p.items).map((p) => [p.id, p])).values()], { data: events } = useGet('getEvents', { when: 'futuros' }), near = events?.filter((e) => e.audience === 'publico' && !e.cancelled && e.mine === 'nada').slice(0, 3) ?? [], { data: people } = useGet('suggestPeople'), { data: tuning } = useGet('getTuning'), tune = useDo('tune', { also: ['me'] }), on = tuning?.topics.filter((x) => x.choice > 0).map((x) => x.name) ?? [];
  // O mosaico abre a página; o que está em alta e a gente a conhecer entram a meio, e ele continua a seguir.
  const wheel = what === 'fotos' ? posts.filter(cabeNaRoda).slice(0, 9) : [], round = wheel.length > 4 ? wheel : [], flat = round.length ? posts.filter((p) => !round.includes(p)) : posts;
  // Em Tudo, as cinco primeiras abrem a página em grande. Escolhido um assunto ou uma ordem, manda a lista.
  const lead = what === 'tudo' && !topic && !order && posts.length > 9 ? posts.slice(0, 5) : [], left = posts.slice(lead.length), top = what === 'tudo' && posts.length > 9 ? left.slice(0, 7) : left, rest = left.slice(top.length), more = found.hasNextPage && <Pad><Button full disabled={found.isFetchingNextPage} onClick={() => void found.fetchNextPage()}>{found.isFetchingNextPage ? t('É só um instante…') : t('Mostrar mais')}</Button></Pad>;
  return (
    <Page title={t('Explorar')} sub={t('O que se anda a passar por aí')} above={<><Go to="/pesquisa" className="a-procura" ground={INK} {...{ 'aria-label': t('Pesquisar') }}><Icon as={Search} size={19} />{t('Gente, comunidades, assuntos…')}</Go><div className="q-fila q-temas"><Subjects slim on={topic} pick={setTopic} /></div></>}
      tabs={[{ id: 'tudo', label: t('Tudo'), icon: Compass }, { id: 'perto', label: t('Perto de ti'), icon: MapPin }, { id: 'fotos', label: t('Fotografias'), icon: Image }, { id: 'videos', label: t('Vídeos'), icon: Clapperboard }, { id: 'conversas', label: t('Conversas'), icon: MessageCircle }]} tab={what} onTab={setWhat}
      tabEnd={<Menu label={t('Ordem e assunto')} icon={SlidersHorizontal} items={() => [{ label: t('Em destaque'), icon: Flame, on: !order, run: () => setOrder('') }, { label: t('Recentes'), icon: Clock, on: !!order, run: () => setOrder('recentes') }, { label: t('Todos os assuntos'), icon: Hash, on: !topic, run: () => setTopic('') }, ...(data?.topics ?? []).map((k) => ({ label: topicName(k), icon: Hash, on: topic === k, run: () => setTopic(k) }))]} />} actions={<><GoButton icon={MapPin} to="/amigos?ver=mapa" style={tight}>{t('Mapa')}</GoButton><GoButton icon={Radio} to="/diretos" style={tight}>{t('Diretos')}</GoButton></>}>
      <Columns side={<Aside without="tendencias" />}>
        {found.error ? <Failed error={found.error} retry={() => void found.refetch()} /> : !found.data ? <PostSkeleton /> : posts.length > 0 && <>{lead.length > 0 && <Destaque posts={lead} />}<Card data-peca="mural">
          {topic && <Pad><Heading>{topicName(topic)}</Heading></Pad>}
          {round.length > 0 && <Roda posts={round} />}{(flat.length > 0 || !round.length) && <Mosaic posts={round.length ? flat : top} discover={order || round.length || lead.length ? 'lista' : 'destaque'} />}
          {!rest.length && more}
        </Card></>}
        {what === 'tudo' && !topic && <Sorte />}
        {what === 'tudo' && !!data?.trends.length && <EmAlta trends={data.trends} action={<Menu label={t('Esconder uma etiqueta em alta')} items={() => [...data.trends.slice(0, 8).map((k) => ({ label: t('Esconder #{tag}', { tag: k.tag }), icon: EyeOff, run: () => off.set(k.tag, true, t('Combinado, já não aparece Em alta.')) })), off.list.length > 0 && { label: t('Voltar a mostrar todas'), run: () => off.list.forEach((k) => off.set(k.target, false)) }]} />} />}
        {what === 'tudo' && me.tags.length > 0 && <Card><Pad><Heading>{t('Etiquetas que segues')}</Heading><div {...stylex.props(s.tags)}>{me.tags.map((k) => <Go key={k} to={`/etiqueta/${encodeURIComponent(k)}`} style={s.tag}>#{k}</Go>)}</div></Pad></Card>}
        {what === 'tudo' && !!people?.length && <Card style={s.rail}><Pad><Heading action={<GoButton small variant="text" to="/amigos?ver=sugestoes">{t('Ver todas')}</GoButton>}>{t('Se calhar conheces')}</Heading></Pad><Rail>{people.slice(0, 12).map((p) => <PersonCard key={p.id} who={p} drop rail />)}</Rail></Card>}
        {rest.length > 0 && <Card data-peca="mural"><Pad><Heading>{t('E ainda')}</Heading></Pad><Mosaic posts={rest} discover="lista" />{more}</Card>}
        {what === 'tudo' && near.length > 0 && <Card><Pad><Heading action={<GoButton small variant="text" to="/eventos">{t('Ver todos')}</GoButton>}>{t('A que podes ir')}</Heading></Pad><ul>{near.map((e) => <Row key={e.id} lead={<Avatar who={e.host} size={48} />} title={e.name} sub={[e.days ? t('Dia por escolher') : fullDate(e.at), e.place].filter(Boolean).join(', ')} to={`/eventos/${e.id}`} />)}</ul></Card>}
        {what === 'tudo' && !!data?.groups.length && <Card><Pad><Heading action={<GoButton small variant="text" to="/grupos">{t('Ver todas')}</GoButton>}>{t('Comunidades a descobrir')}</Heading></Pad><Leque groups={data.groups.slice(0, 5)} /></Card>}
        {what === 'tudo' && !!data?.topics.length && <Card><Pad><Heading action={<Button small variant="text" onClick={async () => { if (await ask({ title: t('Esquecer tudo o que aprendemos?'), text: t('As publicações ainda ocultas por denúncia mantêm-se fora das recomendações.'), yes: t('Recomeçar') })) reset.mutate(undefined); }}>{t('Recomeçar')}</Button>}>{t('Quero ver mais sobre')}</Heading><div style={{ paddingTop: 12 }}><Chips label={t('Temas que queres ver mais')} value={on} onChange={(k) => tune.mutate({ topic: k, choice: on.includes(k) ? 0 : 1 })} options={data.topics.map((k) => [k, topicName(k)])} /></div></Pad></Card>}
        {data && found.data && !posts.length && (what !== 'tudo' || topic || !data.trends.length) && <Card>{what === 'perto' && !me.city ? <Empty icon={MapPin} title={t('De onde és?')} action={<GoButton to="/definicoes/conta">{t('Dizer de onde sou')}</GoButton>}>{t('Diz-nos de onde és e mostramos-te o que se passa por lá.')}</Empty> : <Empty icon={Compass} title={t('Por aqui ainda está tudo sossegado')} action={(what !== 'tudo' || topic) && <Button onClick={() => { setWhat('tudo'); setTopic(''); }}>{t('Ver tudo o que há')}</Button>}>{t(NONE[what])}</Empty>}</Card>}
      </Columns>
    </Page>
  );
}
