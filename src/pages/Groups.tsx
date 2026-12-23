import * as stylex from '@stylexjs/stylex';
import { useQuery } from '@tanstack/react-query';
import { Compass, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { q } from '../api/queries';
import { GroupRow } from '../features/people';
import { Failed } from '../features/PostList';
import { Page } from '../layout/Page';
import { Button, Card, Empty } from '../ui/controls';
import { RowsSkeleton } from '../ui/Skeleton';

const s = stylex.create({ box: { maxWidth: 900, width: '100%', marginInline: 'auto' } });

export default function Groups() {
  const { data, error } = useQuery(q.groups), [view, setView] = useState<'meus' | 'descobrir'>('meus');
  const list = data?.filter((g) => g.joined === (view === 'meus'));
  return (
    <Page title="Grupos" tabs={[{ id: 'meus', label: 'Os teus grupos', icon: UsersRound }, { id: 'descobrir', label: 'Descobrir', icon: Compass }]} tab={view} onTab={setView}>
      <div {...stylex.props(s.box)}>
        {error ? <Failed error={error} /> : (
          <Card>{!list ? <RowsSkeleton /> : list.length ? <ul>{list.map((g) => <GroupRow key={g.id} group={g} />)}</ul>
            : view === 'meus' ? <Empty icon={UsersRound} title="Ainda não estás em nenhum grupo" action={<Button onClick={() => setView('descobrir')}>Descobrir grupos</Button>} /> : <Empty icon={Compass} title="Já estás em todos">Não há mais grupos nesta demonstração.</Empty>}</Card>
        )}
      </div>
    </Page>
  );
}
