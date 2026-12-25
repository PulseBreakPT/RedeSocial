import { History, MessageCircle, Share2 } from 'lucide-react';
import { useGet } from '../api/queries';
import { EventCard, PostCard } from '../features/PostCard';
import { openPlan } from '../features/gather';
import { Aside, PersonRow, useOpenChat } from '../features/people';
import { Columns, Failed } from '../features/PostList';
import { openComposer } from '../layout/composer-state';
import { t } from '../lib/i18n';
import { firstName, plural } from '../lib/util';
import { Page } from '../layout/Page';
import { Button, Card, Empty, Heading } from '../ui/controls';
import { Pad, Stack } from '../ui/kit';
import { PostSkeleton } from '../ui/Skeleton';

export default function Memories() {
  const { data, error } = useGet('getMemories'), chat = useOpenChat(), now = new Date().getFullYear();
  return <Page title={t('Memórias')} trail={[[t('Início'), '/']]} sub={!data || data.today || !data.years.length ? t('O que viveste neste dia, noutros anos') : t('Hoje não há nada, mas por estes dias houve')}><Columns side={<Aside />}>
    {error ? <Failed error={error} /> : !data ? <PostSkeleton /> : !data.years.length ? <Card><Empty icon={History} title={t('Nada por estes dias')} action={<Button onClick={() => openComposer('texto')}>{t('Publicar')}</Button>}>{t('Publica, marca amigos e vai a encontros: daqui a um ano aparecem aqui.')}</Empty></Card> : data.years.map((y) => <section key={y.year} aria-label={String(y.year)}>
      <Card><Pad><Stack><Heading>{t('Há {n}', { n: plural(now - y.year, 'ano', 'anos') })}, {y.year}</Heading>
        {y.friends.map((p) => <PersonRow key={p.id} who={p} why={t('Ficaram amigos neste dia')}><Button small icon={MessageCircle} onClick={() => void chat(p.id)}>{t('Dizer olá')}</Button></PersonRow>)}
        {y.events.map((e) => <Stack key={e.id} gap={8}><EventCard event={e} />{e.friends.length > 0 && <div><Button small onClick={() => openPlan({ what: e.name, who: e.friends, ...(e.place && { place: e.place }) })}>{t('Repetir com {name}', { name: e.friends.length > 1 ? t('os mesmos') : firstName(e.friends[0]!.name) })}</Button></div>}</Stack>)}</Stack></Pad></Card>
      {y.posts.map((p) => <div key={p.id}><PostCard post={p} /><Pad><Button small icon={Share2} onClick={() => openComposer('texto', { quote: p, text: t('Há {n}.', { n: plural(now - y.year, 'ano', 'anos') }) })}>{t('Lembrar aos amigos')}</Button></Pad></div>)}
    </section>)}
  </Columns></Page>;
}
