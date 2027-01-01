import { drawn } from '../ui/floor';
// Nós os dois: a história de uma amizade, feita do que cada um deixou ao outro.
import { DeadEnd, MoreOf } from '../features/society';
import { howLong } from '../features/social';
import * as stylex from '@stylexjs/stylex';
import { AtSign, Cake, CalendarDays, Clapperboard, Coffee, CornerDownRight, Download, Hourglass, Images, MessageCircle, type LucideIcon, DoorClosed } from 'lucide-react';
import { lazy, Suspense, type CSSProperties } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useGet, useMe } from '../api/queries';
import { rpc } from '../api/backend';
import { openAlbum } from '../features/Albums';
import { Capitulos } from '../features/Capitulos';
import { openPlan } from '../features/gather';
import { SideCard, useOpenChat } from '../features/people';
import { Columns } from '../features/PostList';
import { Page, Cover } from '../layout/Page';
import { locale, t } from '../lib/i18n';
import { ago, count, download, firstName, fullDate, plural } from '../lib/util';
import { REACTION } from '../lib/reactions';
import { ADois, Caminho } from '../features/montra/momentos';
import { Avatar, Button, Card, Go, Icon } from '../ui/controls';
import { Menu, Row } from '../ui/kit';
import { openPhotos } from '../ui/media';
import { toast } from '../ui/toast';
import { PostSkeleton, RowsSkeleton } from '../ui/Skeleton';
import { useView } from '../lib/view';
import '../features/plus.css';
import './entrada.css';
import './us.css';

const s = stylex.create({
  faces: { display: 'flex', flexWrap: 'wrap', gap: 8 },
});
const FeedDois = lazy(() => import('../features/FeedDois'));
const KIND: Record<string, [string, LucideIcon]> = { comentario: ['Comentou', MessageCircle], resposta: ['Respondeu', CornerDownRight], marcacao: ['Marcou', AtSign], mural: ['Nos anos', Cake] };

export default function Us() {
  const id = useParams().id!, me = useMe(), chat = useOpenChat(), { data, error } = useGet('getUs', { who: id }), navigate = useNavigate(), [see, setSee] = useView<'nos' | 'feed'>('ver', 'nos', ['nos', 'feed']);
  if (error) return <DeadEnd page={t('Nós os dois')} icon={DoorClosed} title={t('Não dá para abrir')}>{error.message}</DeadEnd>;
  if (!data) return <Page title={t('Nós os dois')}><Card><RowsSkeleton /></Card></Page>;
  const p = data.person, long = howLong(data.since), name = firstName(p.name), /* Os que já passaram contam-se nos capítulos. */ coming = data.events.filter((e) => (e.until ?? e.at) > Date.now()), rows: [string, number, number][] = [[t('Reações'), data.mine.reactions, data.theirs.reactions], [t('Comentários'), data.mine.comments, data.theirs.comments], [t('Marcações'), data.mine.tags, data.theirs.tags]], given = rows.filter(([, a, b]) => a + b > 0);
  const photos = async () => { try { const l = await rpc('getTimeline', { who: p.id }), looks = l.items.flatMap((k) => (k.photo ? [{ id: k.photo, kind: 'foto' as const, alt: k.text }] : [])); if (looks.length) openPhotos(looks); else toast(t('Ainda não há fotografias dos dois. Falta marcarem um café.')); } catch (e) { toast((e as Error).message); } };
  // Só leva o que é de quem pede: o que o outro escreveu não é nosso para guardar num ficheiro.
  const mine = () => download(`lusorae-${p.handle}.txt`, new Blob([[t('O que deixaste a {name}', { name: p.name }), '', ...data.moments.filter((m) => m.mine).map((m) => `${fullDate(m.at)}, ${t(m.reaction ? REACTION[m.reaction][0] : KIND[m.kind]?.[0] ?? 'Comentou')}: ${m.text}`)].join('\n')], { type: 'text/plain' }));
  return (
    <Page tabs={p.memorial ? undefined : [{ id: 'nos', label: t('Vocês os dois') }, { id: 'feed', label: t('Feed a dois') }]} tab={see} onTab={setSee} tint={p.tone} cover={<Cover tone={p.tone} backdrop={drawn(p.floor)} />} title={t('Tu e {name}', { name })} trail={[[p.name, `/perfil/${p.handle}`]]} lead={<span className="x-par"><Avatar who={me} size={128} /><Avatar who={p} size={128} /></span>}
      sub={[t('Amigos desde {when}', { when: new Date(data.since).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }) }), data.messages > 0 && plural(data.messages, 'mensagem trocada', 'mensagens trocadas').replaceAll(' ', '\u00a0')].filter(Boolean).join(', ')}
      actions={p.memorial ? undefined : <><Button variant="primary" icon={Coffee} onClick={() => openPlan({ who: [p] })}>{t('Combinar')}</Button><Button icon={MessageCircle} onClick={() => void chat(p.id)}>{t('Mensagem')}</Button><Menu label={t('Mais opções')} items={[{ label: t('Café?'), icon: Coffee, run: () => void import('../features/Cafe').then((m) => m.openCafe([p])) }, { label: t('Vídeos a dois'), icon: Clapperboard, to: `/videos?com=${p.id}` }, { label: t('Fotografias dos dois'), icon: Images, run: () => void photos() }, { label: t('Criar álbum a dois'), icon: Images, run: () => openAlbum({ who: [p], done: (k) => void navigate(`/memorias?ver=albuns&id=${k}`) }) }, { label: t('Cápsulas do tempo'), note: t('Uma mensagem para abrirem mais tarde'), icon: Hourglass, to: '/memorias?ver=capsulas' }, data.moments.some((m) => m.mine) && { label: t('Guardar a minha parte'), note: t('Só o que tu escreveste e reagiste'), icon: Download, run: mine }]} /></>}>
      <Columns side={<>
        {data.common.length > 0 && <SideCard title={`${t('Amigos em comum')} (${count(data.mutual)})`}><div {...stylex.props(s.faces)}>{data.common.map((k) => <Go key={k.id} to={`/perfil/${k.handle}`} aria-label={k.name} data-dica={k.name}><Avatar who={k} size={48} presence /></Go>)}</div></SideCard>}
        {data.groups.length > 0 && <SideCard title={t('Comunidades onde estão os dois')}><ul>{data.groups.map((g) => <Row key={g.id} flat to={`/grupos/${g.id}`} lead={<Avatar who={g} size={40} square />} title={g.name} sub={plural(g.members, 'membro', 'membros')} />)}</ul></SideCard>}
        {coming.length > 0 && <SideCard title={t('Encontros a que vão os dois')}><ul>{coming.map((e) => <Row key={e.id} flat to={`/eventos/${e.id}`} lead={<Icon as={CalendarDays} />} title={e.name} sub={fullDate(e.at)} />)}</ul></SideCard>}
      </>}>
        {see === 'feed' && !p.memorial ? <Suspense fallback={<PostSkeleton />}><FeedDois who={p} /></Suspense> : <><section className="n-cena" data-curta={given.length ? undefined : ''} style={{ '--n': given.length } as CSSProperties}><div className="n-palco">
          <div className="n-caras" aria-hidden="true"><span><Avatar who={me} size={128} /></span><span><Avatar who={p} size={128} /></span></div>
          <div className="n-anos"><small>{t('De amizade')}</small><p>{long.text}</p>{long.left > 0 && <span>{long.left === 1 ? t('Amanhã fazem {n}', { n: plural(long.turn, 'ano', 'anos') }) : t('Faltam {d} dias para fazerem {n}', { d: long.left, n: plural(long.turn, 'ano', 'anos') })}</span>}{long.left > 0 && !given.length && <i aria-hidden="true"><u style={{ width: `${Math.max(3, 100 - (long.left / 365.25) * 100)}%` }} /></i>}</div>
          {given.length > 0 && <div className="n-contas"><div><span>{t('De ti para {name}', { name })}</span><span>{t('De {name} para ti', { name })}</span></div>
            {given.map(([label, a, b]) => <div key={label}><b>{count(a)}</b><span>{label}</span><b>{count(b)}</b><i aria-hidden="true">{a > 0 && <u style={{ flexGrow: a }} />}{(b > 0 || !a) && <s style={{ flexGrow: b || 1 }} />}</i></div>)}</div>}
        </div></section>
        <Card><ul><Row lead={<Icon as={MessageCircle} />} title={data.talked ? t('Falaram {when}', { when: ago(data.talked) }) : t('Ainda não meteram conversa por aqui')} sub={data.talked && Date.now() - data.talked > 30 * 864e5 ? t('Já lá vai um tempinho.') : undefined}>{!p.memorial && (!data.talked || Date.now() - data.talked > 30 * 864e5) && <Button small onClick={() => void chat(p.id)}>{t('Dizer olá')}</Button>}</Row><Row lead={<Icon as={CalendarDays} />} title={data.met ? t('Estiveram juntos {when}', { when: ago(data.met.at) }) : t('Ainda não foram juntos a nenhum encontro')} sub={data.met?.name} {...(data.met && { to: `/eventos/${data.met.id}` })}>{!p.memorial && !data.met && !data.events.length && <Button small onClick={() => openPlan({ who: [p] })}>{t('Marcar o primeiro')}</Button>}</Row></ul></Card>
        <Caminho who={p} since={data.since} /><ADois who={p} />
        <Capitulos me={me} who={p} since={data.since} list={data.chapters} />
        <MoreOf who={p} skip="" /></>}
      </Columns>
    </Page>
  );
}
