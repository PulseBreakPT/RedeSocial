import { FileQuestion } from 'lucide-react';
import { useParams } from 'react-router';
import { useGet } from '../api/queries';
import { Aside } from '../features/people';
import { PostCard } from '../features/PostCard';
import { Columns } from '../features/PostList';
import { t } from '../lib/i18n';
import { Page } from '../layout/Page';
import { Card, Empty, GoButton } from '../ui/controls';
import { PostSkeleton } from '../ui/Skeleton';

export default function PostPage() {
  const { data, error } = useGet('getPost', { id: useParams().id! });
  return <Page title={data ? t('Publicação de {name}', { name: data.author.name }) : t('Publicação')}><Columns side={<Aside />}>{error ? <Card><Empty icon={FileQuestion} title={t('Não está disponível')} action={<GoButton to="/">{t('Ir para o início')}</GoButton>}>{error.message}</Empty></Card> : data ? <PostCard post={data} full /> : <PostSkeleton count={1} />}</Columns></Page>;
}
