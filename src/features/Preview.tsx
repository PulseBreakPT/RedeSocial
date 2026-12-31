// A publicação tal como vai aparecer, antes de sair: é o próprio cartão, parado, com o que se escreveu.
import type { Audience, Me, MediaUse, Post, Words as Lines } from '../../core/types';
import { t } from '../lib/i18n';
import { Dialog } from '../ui/Dialog';
import { Text } from '../ui/kit';
import { show } from '../ui/modal';
import { PostCard } from './PostCard';

interface Look { me: Me; text: string; media: MediaUse[]; /** As partes seguintes de um fio. */ parts: { text: string; media: MediaUse[] }[]; words?: Lines | undefined; music: string; options?: string[] | undefined; place: string; audience: Audience; group?: { id: string; name: string } | undefined; at: string; question: boolean; sensitive: boolean; warn: string; quote?: Post | undefined; ai: boolean }
/** Uma publicação de faz de conta por cada parte: o cartão é o mesmo do Início. */
export function draftPosts({ me, text, media, parts, words, music, options, place, group, audience, at, question, sensitive, warn, quote, ai }: Look): Post[] {
  const all = [{ text, media }, ...parts], own = (options?.length ?? 0) > 1 ? options! : undefined;
  return all.map((k, n): Post => ({
    id: `previa${n}`, author: me, co: [], at: at ? +new Date(at) : Date.now(), edited: false, text: k.text.trim(), audience, status: 'publicado', media: k.media, question: question && !n, short: false, reposts: 0, reposted: false, counts: {}, likes: 0, friendsWho: [], saved: false, commentCount: 0, top: [], canComment: false, ai, sensitive: false, pinned: false, views: 0, why: [], canModerate: false, coAsked: false, tagAsked: false, answered: false, seen: true, canDuet: false,
    ...(group && { group }), ...(all.length > 1 && { chain: { id: 'previa0', n, total: all.length } }), ...(!n && { ...(place.trim() && { place: place.trim() }), ...(words && { words }), ...(music && { music }), ...(quote && { quote }), ...(sensitive && { sensitive: true, ...(warn.trim() && { warn: warn.trim() }) }),
      ...(own && { poll: { options: own.map((label, i) => ({ id: String(i), label, votes: 0 })), mine: [], multi: false, total: 0, closed: false, open: false } }) }),
  }));
}
export const openPreview = (p: Look) => show((close) => { const posts = draftPosts(p); return <Dialog title={t('Ver como fica')} onClose={close}><div inert style={{ marginInline: -20 }}>{posts.map((k, i) => <PostCard key={k.id} post={k} chained={posts.length > 1 ? i < posts.length - 1 : undefined} />)}</div>{p.at && <Text kind="small">{t('Só aparece à hora marcada.')}</Text>}</Dialog>; });
