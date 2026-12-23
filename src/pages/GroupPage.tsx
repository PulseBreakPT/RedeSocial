import { useQuery } from '@tanstack/react-query';
import { UsersRound } from 'lucide-react';
import { useParams } from 'react-router';
import { q } from '../api/queries';
import { ComposerInvite } from '../features/Composer';
import { Aside, JoinButton } from '../features/people';
import { Columns, Failed, PostList } from '../features/PostList';
import { Page } from '../layout/Page';
import { plural } from '../lib/util';
import { Avatar, Empty } from '../ui/controls';

export default function GroupPage() {
  const id = useParams().id!, { data: groups } = useQuery(q.groups), { data: posts, error } = useQuery(q.posts({ group: id }));
  const group = groups?.find((g) => g.id === id);
  if (groups && !group) return <Page title="Grupo"><Failed error={new Error('Este grupo não existe ou foi apagado.')} /></Page>;
  return (
    <Page title={group?.name ?? 'Grupo'} sub={group && `${group.about} ${plural(group.members, 'membro', 'membros')}.`} lead={group && <Avatar who={group} size={64} square />} actions={group && <JoinButton group={group} />}>
      <Columns side={<Aside />}>
        {group?.joined && <ComposerInvite groupId={id} prompt="Escreve ao grupo" />}
        <PostList posts={posts} error={error} empty={<Empty icon={UsersRound} title="Ainda ninguém escreveu">{group?.joined ? 'Começa tu a conversa.' : 'Adere ao grupo para poderes publicar.'}</Empty>} />
      </Columns>
    </Page>
  );
}
