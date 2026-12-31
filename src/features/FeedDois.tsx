// Feed a dois: o que interessa aos dois, uma publicação de cada vez, com a conversa a um toque.
import { HeartHandshake, MessageCircle } from 'lucide-react';
import { Fragment } from 'react';
import type { Person, Post } from '../../core/types';
import { rpc } from '../api/backend';
import { touch, usePages } from '../api/queries';
import { t } from '../lib/i18n';
import { firstName } from '../lib/util';
import { ask } from '../ui/ask';
import { Button, Card, Empty, GoButton } from '../ui/controls';
import { PostSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';
import { INK } from './ink';
import { PostCard } from './PostCard';
import { Failed, useMore } from './PostList';
import './vivo.css';

async function talk(who: Person, post: Post) {
  const name = firstName(who.name), text = await ask({ title: t('Comentar com {name}', { name }), text: t('Vai para a vossa conversa, com a publicação. Mais ninguém vê.'), field: { label: t('O que tens a dizer?'), long: true, max: 2000 }, yes: t('Enviar') }); if (text === false) return;
  try { const k = await rpc('openChat', { who: who.id }); await rpc('sendMessage', { chat: k.id, text: text.trim(), post: post.id }); touch('chats'); toast(t('Já está na vossa conversa.'), { to: `/mensagens/${k.id}` }); } catch (e) { toast((e as Error).message); }
}
export default function FeedDois({ who }: { who: Person }) {
  const name = firstName(who.name), q = usePages('getFeed', { scope: `com:${who.id}` }), seen = new Set<string>(), list = q.data?.pages.flatMap((p) => p.items).filter((p) => !seen.has(p.id) && seen.add(p.id)), mark = useMore(q, list?.length, undefined, !!q.error);
  if (q.error && !list?.length) return <Failed error={q.error} busy={q.isFetching} retry={() => void q.refetch()} />; if (!list) return <PostSkeleton />;
  if (!list.length) return <Card><Empty icon={HeartHandshake} title={t('Ainda não há nada em comum por aqui')} action={<GoButton to="/explorar">{t('Explorar')}</GoButton>}>{t('Quando os dois gostarem das mesmas pessoas, comunidades e assuntos, as publicações juntam-se aqui.')}</Empty></Card>;
  return <>{list.map((p) => <Fragment key={p.id}><div className="v-dois" style={INK}><span>{t(p.why[0] ?? 'Interessa aos dois')}</span><Button small icon={MessageCircle} onClick={() => void talk(who, p.repostOf ?? p)}>{t('Comentar com {name}', { name })}</Button></div><PostCard post={p} /></Fragment>)}<div ref={mark}>{q.isFetchingNextPage && <PostSkeleton count={1} />}</div></>;
}
