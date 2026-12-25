import { Film, History, Images, Lock, MessageCircle, Share2 } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router';
import { useGetIf } from '../api/queries';
import { Albums, AlbumView } from '../features/Albums';
import { Capsules } from '../features/Capsules';
import { EventCard, PostCard } from '../features/PostCard';
import { openFilm } from '../features/Filmstrip';
import { openPlan } from '../features/gather';
import { Aside, PersonRow, useOpenChat } from '../features/people';
import { Columns, Failed } from '../features/PostList';
import { openComposer } from '../layout/composer-state';
import { t } from '../lib/i18n';
import { firstName, plural } from '../lib/util';
import { useView } from '../lib/view';
import { Page } from '../layout/Page';
import { Button, Card, Empty, Heading } from '../ui/controls';
import { Pad, Stack } from '../ui/kit';
import { PostSkeleton } from '../ui/Skeleton';

type Tab = 'dia' | 'albuns' | 'capsulas';
export default function Memories() {
  const [at, setAt] = useView<Tab>('ver', 'dia', ['dia', 'albuns', 'capsulas']), id = useSearchParams()[0].get('id') ?? undefined, go = useNavigate(), { data, error } = useGetIf(at === 'dia', 'getMemories'), chat = useOpenChat(), now = new Date().getFullYear();
  return <Page title={t('Memórias')} trail={[[t('Início'), '/']]} tab={at} onTab={(k) => (id ? void go(k === 'dia' ? '/memorias' : `/memorias?ver=${k}`) : setAt(k))} tabs={[{ id: 'dia', label: t('Neste dia'), icon: History }, { id: 'albuns', label: t('Álbuns'), icon: Images }, { id: 'capsulas', label: t('Cápsulas'), icon: Lock }]} sub={at === 'albuns' ? t('Fotografias que se juntam a várias mãos') : at === 'capsulas' ? t('O que guardas hoje para descobrir mais tarde') : !data || data.today || !data.years.length ? t('O que viveste neste dia, noutros anos') : t('Hoje não há nada, mas por estes dias houve')}><Columns side={<Aside />}>
    {at === 'albuns' ? id ? <AlbumView key={id} id={id} back={() => void go('/memorias?ver=albuns')} /> : <Albums open={(k) => void go(`/memorias?ver=albuns&id=${k}`)} /> : at === 'capsulas' ? <Capsules at={id} /> : error ? <Failed error={error} /> : !data ? <PostSkeleton /> : !data.years.length ? <Card><Empty icon={History} title={t('Nada por estes dias')} action={<Button onClick={() => openComposer('texto')}>{t('Publicar')}</Button>}>{t('Publica, marca amigos e vai a encontros: daqui a um ano aparecem aqui.')}</Empty></Card> : data.years.map((y) => <section key={y.year} aria-label={String(y.year)}>
      <Card><Pad><Stack><Heading>{t('Há {n}', { n: plural(now - y.year, 'ano', 'anos') })}, {y.year}</Heading>
        {((shots) => shots.length > 1 && <div><Button small icon={Film} onClick={() => openFilm(String(y.year), shots)}>{t('Ver em filme')}</Button></div>)(y.posts.flatMap((p) => p.media.filter((m) => m.kind === 'foto').map((media) => ({ media, by: p.author.name, at: p.at }))))}
        {y.friends.map((p) => <PersonRow key={p.id} who={p} why={t('Ficaram amigos neste dia')}><Button small icon={MessageCircle} onClick={() => void chat(p.id)}>{t('Dizer olá')}</Button></PersonRow>)}
        {y.events.map((e) => <Stack key={e.id} gap={8}><EventCard event={e} />{e.friends.length > 0 && <div><Button small onClick={() => openPlan({ what: e.name, who: e.friends, ...(e.place && { place: e.place }) })}>{t('Repetir com {name}', { name: e.friends.length > 1 ? t('os mesmos') : firstName(e.friends[0]!.name) })}</Button></div>}</Stack>)}</Stack></Pad></Card>
      {y.posts.map((p) => <div key={p.id}><PostCard post={p} /><Pad><Button small icon={Share2} onClick={() => openComposer('texto', { quote: p, text: t('Há {n}.', { n: plural(now - y.year, 'ano', 'anos') }) })}>{t('Lembrar aos amigos')}</Button></Pad></div>)}
    </section>)}
  </Columns></Page>;
}
