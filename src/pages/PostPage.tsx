import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useParams } from 'react-router';
import { q } from '../api/queries';
import { Aside } from '../features/people';
import { Columns, PostList } from '../features/PostList';
import { Page } from '../layout/Page';
import { GoButton } from '../ui/controls';

export default function PostPage() {
  const { data, error } = useQuery(q.post(useParams().id!));
  return <Page title="Publicação" actions={<GoButton to="/" icon={ArrowLeft}>Início</GoButton>}><Columns side={<Aside />}><PostList posts={data} error={error} full empty={null} /></Columns></Page>;
}
