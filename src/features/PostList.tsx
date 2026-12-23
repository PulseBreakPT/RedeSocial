import * as stylex from '@stylexjs/stylex';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useEffect, useRef, type ReactNode } from 'react';
import { q } from '../api/queries';
import type { FeedScope, Post } from '../api/types';
import { bp, c } from '../theme/tokens.stylex';
import { Button, Card, Empty } from '../ui/controls';
import { PostSkeleton } from '../ui/Skeleton';
import { PostCard } from './PostCard';
import { TriangleAlert, UsersRound } from 'lucide-react';

const s = stylex.create({
  columns: { display: 'grid', gridTemplateColumns: { default: 'minmax(0, 1fr) 340px', [bp.medium]: 'minmax(0, 1fr)' }, alignItems: 'start', gap: 24 },
  feed: { display: 'grid', gap: { default: 20, [bp.phone]: 12 }, width: '100%', maxWidth: 780, marginInline: 'auto' },
  side: { display: { default: 'block', [bp.medium]: 'none' } },
  end: { paddingBlock: 20, textAlign: 'center', color: c.muted, fontSize: 14 },
});

/** Duas colunas em ecrã largo; só o feed nos outros. */
export const Columns = ({ children, side }: { children: ReactNode; side: ReactNode }) => (
  <div {...stylex.props(s.columns)}><div {...stylex.props(s.feed)}>{children}</div><div {...stylex.props(s.side)}>{side}</div></div>
);

export const Failed = ({ error, retry }: { error: Error; retry?: () => void }) => (
  <Card><Empty icon={TriangleAlert} title="Não foi possível abrir" action={retry && <Button onClick={retry}>Tentar de novo</Button>}>{error.message}</Empty></Card>
);

export function PostList({ posts, error, empty, full }: { posts?: Post[]; error?: Error | null; empty: ReactNode; full?: boolean }) {
  if (error) return <Failed error={error} />;
  if (!posts) return <PostSkeleton />;
  return posts.length ? posts.map((p) => <PostCard key={p.id} post={p} full={full} />) : <Card>{empty}</Card>;
}

/** Feed com carregamento contínuo: pede a página seguinte antes de se chegar ao fim. */
export function Feed({ scope }: { scope: FeedScope }) {
  const { data, error, fetchNextPage, hasNextPage, isFetchingNextPage, refetch } = useInfiniteQuery(q.feed(scope));
  const mark = useRef<HTMLDivElement>(null), posts = data?.pages.flatMap((p) => p.items);
  useEffect(() => {
    const el = mark.current;
    if (!el || !hasNextPage || isFetchingNextPage) return;
    const seen = new IntersectionObserver(([e]) => { if (e?.isIntersecting) void fetchNextPage(); }, { rootMargin: '900px' });
    seen.observe(el);
    return () => seen.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, posts?.length]);
  if (error) return <Failed error={error} retry={() => void refetch()} />;
  return (
    <>
      <PostList posts={posts} empty={<Empty icon={UsersRound} title="Ainda não há nada aqui">Junta-te a grupos ou adiciona amigos para encheres este espaço.</Empty>} />
      <div ref={mark}>{isFetchingNextPage && <PostSkeleton count={1} />}</div>
      {posts && posts.length > 0 && !hasNextPage && <p {...stylex.props(s.end)}>Estás em dia. Já viste tudo.</p>}
    </>
  );
}
