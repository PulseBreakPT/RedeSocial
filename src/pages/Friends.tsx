import * as stylex from '@stylexjs/stylex';
import { useQuery } from '@tanstack/react-query';
import { UserRoundPlus, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { q } from '../api/queries';
import type { Person } from '../api/types';
import { PersonRow } from '../features/people';
import { Failed } from '../features/PostList';
import { Page, type Tab } from '../layout/Page';
import { Card, Empty } from '../ui/controls';
import { RowsSkeleton } from '../ui/Skeleton';

type View = 'amigos' | 'pedidos' | 'sugestoes';
const s = stylex.create({ box: { maxWidth: 900, width: '100%', marginInline: 'auto' } });
const GROUPS: Record<View, Person['friendship'][]> = { amigos: ['amigo'], pedidos: ['recebido', 'enviado'], sugestoes: ['nenhum'] };
const EMPTY: Record<View, [string, string]> = {
  amigos: ['Ainda sem amigos', 'Vê as sugestões e envia o primeiro pedido.'],
  pedidos: ['Sem pedidos', 'Os pedidos que receberes ou enviares aparecem aqui.'],
  sugestoes: ['Sem sugestões', 'Já conheces toda a gente desta demonstração.'],
};

export default function Friends() {
  const { data, error } = useQuery(q.people), [picked, setView] = useState<View>();
  const waiting = data?.filter((p) => p.friendship === 'recebido').length ?? 0, view = picked ?? (waiting ? 'pedidos' : 'amigos');
  const list = data?.filter((p) => GROUPS[view].includes(p.friendship)).sort((a, b) => Number(b.friendship === 'recebido') - Number(a.friendship === 'recebido') || a.name.localeCompare(b.name, 'pt'));
  const tabs: Tab<View>[] = [{ id: 'amigos', label: 'Amigos', icon: UsersRound }, { id: 'pedidos', label: 'Pedidos', icon: UserRoundPlus, count: waiting }, { id: 'sugestoes', label: 'Sugestões' }];
  return (
    <Page title="Amigos" tabs={tabs} tab={view} onTab={setView}>
      <div {...stylex.props(s.box)}>
        {error ? <Failed error={error} /> : <Card>{!list ? <RowsSkeleton /> : list.length ? <ul>{list.map((p) => <PersonRow key={p.id} who={p} />)}</ul> : <Empty icon={UserRoundPlus} title={EMPTY[view][0]}>{EMPTY[view][1]}</Empty>}</Card>}
      </div>
    </Page>
  );
}
