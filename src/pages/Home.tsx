import { CalendarDays, House, Plus, UserRound, UsersRound } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { useState } from 'react';
import type { FeedScope } from '../api/types';
import { ComposerInvite } from '../features/Composer';
import { Aside } from '../features/people';
import { Columns, Feed } from '../features/PostList';
import { Stories } from '../features/Stories';
import { openComposer } from '../layout/composer-state';
import { Page } from '../layout/Page';
import { Button, Icon, hideOnPhone } from '../ui/controls';

const s = stylex.create({ date: { display: 'flex', alignItems: 'center', gap: 8 } });

export default function Home() {
  const [scope, setScope] = useState<FeedScope>('tudo');
  const today = new Date().toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <Page title="Início" sub={<time {...stylex.props(s.date)}><Icon as={CalendarDays} size={17} />{today[0]!.toUpperCase() + today.slice(1)}</time>}
      actions={<Button variant="primary" icon={Plus} style={hideOnPhone} onClick={() => openComposer()}>Publicar</Button>} above={<Stories />}
      tabs={[{ id: 'tudo', label: 'Para ti', icon: House }, { id: 'amigos', label: 'Amigos', icon: UserRound }, { id: 'grupos', label: 'Grupos', icon: UsersRound }]} tab={scope} onTab={setScope}>
      <Columns side={<Aside />}><ComposerInvite /><Feed key={scope} scope={scope} /></Columns>
    </Page>
  );
}
