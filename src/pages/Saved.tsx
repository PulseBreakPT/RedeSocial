import { useQuery } from '@tanstack/react-query';
import { Bookmark } from 'lucide-react';
import { q } from '../api/queries';
import { Aside } from '../features/people';
import { Columns, PostList } from '../features/PostList';
import { Page } from '../layout/Page';
import { Empty, GoButton } from '../ui/controls';

export default function Saved() {
  const { data, error } = useQuery(q.posts({ saved: true }));
  return (
    <Page title="Guardados" sub="Só tu vês o que guardas.">
      <Columns side={<Aside />}><PostList posts={data?.filter((p) => p.saved)} error={error} empty={<Empty icon={Bookmark} title="Nada guardado" action={<GoButton to="/">Ir para o início</GoButton>}>Carrega em Guardar numa publicação para a encontrares aqui mais tarde.</Empty>} /></Columns>
    </Page>
  );
}
