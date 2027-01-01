import './palco.css';
import './memories.css';
import { howLong } from '../features/social';
import { MyTime } from '../features/society';
import { EyeOff, Film, History, Images, Lock, MessageCircle, Milestone, Share2 } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router';
import { useGetIf, useGet } from '../api/queries';
import { Albums, AlbumView } from '../features/Albums';
import { Capsules } from '../features/Capsules';
import { EventCard, PostCard } from '../features/PostCard';
import { openFilm } from '../features/Filmstrip';
import { openPlan } from '../features/gather';
import { PersonRow, useOpenChat } from '../features/people';
import { Columns, Failed } from '../features/PostList';
import { openComposer } from '../layout/composer-state';
import { locale, t } from '../lib/i18n';
import { firstName, plural } from '../lib/util';
import { useView } from '../lib/view';
import { Page } from '../layout/Page';
import { Button, Card, Empty, Heading, Avatar, Go } from '../ui/controls';
import { Line, Menu, Pad, Stack } from '../ui/kit';
import { hides, Timeline } from '../features/Timeline';
import { PostSkeleton } from '../ui/Skeleton';
import { Convite } from '../features/Ano';
import { Marcos } from '../features/montra/gente';
import '../features/plus.css';

type Tab = 'dia' | 'linha' | 'albuns' | 'capsulas';
/** Enquanto não há um ano de publicações, há as pessoas: da amizade mais antiga para a mais nova. */
const ago = (since: number) => { const n = howLong(since).text; return n === t('Desde hoje') ? n : t('Há {n}', { n }); };
function Old() {
  const { data } = useGet('getPeople'), list = data?.filter((p) => p.friendship === 'amigo').sort((a, b) => (a.since ?? Infinity) - (b.since ?? Infinity)).slice(0, 6) ?? [];
  return list.length ? <Card><Pad><Heading>{t('Com quem já tens história')}</Heading></Pad><ul className="x-amigos">{list.map((p) => <li key={p.id}><Go to={`/nos/${p.id}`}><Avatar who={p} size={48} presence /><b>{firstName(p.name)}</b><small>{p.since ? ago(p.since) : t('Ver o que têm em comum')}</small></Go></li>)}</ul></Card> : null;
}
export default function Memories() {
  const [at, setAt] = useView<Tab>('ver', 'dia', ['dia', 'linha', 'albuns', 'capsulas']), id = useSearchParams()[0].get('id') ?? undefined, go = useNavigate(), { data, error } = useGetIf(at === 'dia', 'getMemories'), chat = useOpenChat(), now = new Date().getFullYear();
  return <Page title={t('Recordações')} tab={at} onTab={(k) => (id ? void go(k === 'dia' ? '/memorias' : `/memorias?ver=${k}`) : setAt(k))} tabs={[{ id: 'dia', label: t('Neste dia'), icon: History }, { id: 'linha', label: t('Linha do tempo'), icon: Milestone }, { id: 'albuns', label: t('Álbuns'), icon: Images }, { id: 'capsulas', label: t('Cápsulas'), icon: Lock }]} sub={at === 'linha' ? t('O que já viveste por cá, ano a ano') : at === 'albuns' ? t('Fotografias que se juntam a várias mãos') : at === 'capsulas' ? t('O que guardas hoje para descobrir mais tarde') : undefined} above={at === 'dia' && <time className="q-hoje" dateTime={new Date().toISOString().slice(0, 10)}><b>{new Date().getDate()}</b><span>{new Date().toLocaleDateString(locale, { month: 'long' })}<small>{data?.years.length ? data.years.map((y) => y.year).join(', ') : data && !data.today ? t('Por estes dias, noutros anos') : t('Neste dia, noutros anos')}</small></span></time>}><Columns wide>{at === 'dia' && <><MyTime /><Convite /><Marcos /></>}
    {at === 'linha' ? <Timeline /> : at === 'albuns' ? id ? <AlbumView key={id} id={id} back={() => void go('/memorias?ver=albuns')} /> : <Albums open={(k) => void go(`/memorias?ver=albuns&id=${k}`)} /> : at === 'capsulas' ? <Capsules at={id} /> : error ? <Failed error={error} /> : !data ? <PostSkeleton /> : !data.years.length ? <><Old /><Card><Empty icon={History} title={t('Por estes dias ainda não há recordações')} action={<Button onClick={() => openComposer('texto')}>{t('Publicar')}</Button>}>{t('Publica, marca amigos e vai a encontros. Daqui a um ano, voltas a encontrá-los aqui.')}</Empty></Card></> : data.years.map((y) => <section key={y.year} aria-label={String(y.year)}>
      <Card data-peca="preto"><Pad><Stack><h2 className="q-ano"><b>{y.year}</b><span>{t('Há {n}', { n: plural(now - y.year, 'ano', 'anos') })}</span></h2>
        {((shots) => shots.length > 1 && <div><Button small icon={Film} onClick={() => openFilm(String(y.year), shots)}>{t('Ver em filme')}</Button></div>)(y.posts.flatMap((p) => p.media.filter((m) => m.kind === 'foto').map((media) => ({ media, by: p.author.name, at: p.at }))))}
        {y.friends.map((p) => <PersonRow key={p.id} who={p} why={t('Ficaram amigos neste dia')}><Button small icon={MessageCircle} onClick={() => void chat(p.id)}>{t('Dizer olá')}</Button></PersonRow>)}
        {y.events.map((e) => <Stack key={e.id} gap={8}><EventCard event={e} /><Line between gap={8}>{e.friends.length > 0 ? <Button small onClick={() => openPlan({ what: e.name, who: e.friends, ...(e.place && { place: e.place }) })}>{t('Repetir com {name}', { name: e.friends.length > 1 ? t('os mesmos') : firstName(e.friends[0]!.name) })}</Button> : <span />}<Menu label={t('Opções desta recordação')} icon={EyeOff} items={hides(e.id, e.host.friendship === 'eu' ? [] : [e.host])} /></Line></Stack>)}</Stack></Pad></Card>
      {y.posts.map((p) => <div key={p.id}><PostCard post={p} /><Pad><Line between gap={8}><Button small icon={Share2} onClick={() => openComposer('texto', { quote: p, text: t('Há {n}.', { n: plural(now - y.year, 'ano', 'anos') }) })}>{t('Lembrar aos amigos')}</Button><Menu label={t('Opções desta recordação')} icon={EyeOff} items={hides(p.id, [...new Map([p.author, ...(p.tagged ?? [])].filter((k) => k.friendship !== 'eu').map((k) => [k.id, k])).values()])} /></Line></Pad></div>)}
    </section>)}
  </Columns></Page>;
}
