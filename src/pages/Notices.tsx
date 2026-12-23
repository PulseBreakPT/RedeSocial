import * as stylex from '@stylexjs/stylex';
import { useQuery } from '@tanstack/react-query';
import { AtSign, Bell, CheckCheck, Heart, MessageCircle, UserRoundCheck, UserRoundPlus, UsersRound, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { q, useSend } from '../api/queries';
import { markNoticesRead } from '../api/server';
import type { NoticeKind } from '../api/types';
import { Failed } from '../features/PostList';
import { Page } from '../layout/Page';
import { ago } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { Avatar, Button, Card, Empty, Go, hideOnPhone, Icon } from '../ui/controls';
import { RowsSkeleton } from '../ui/Skeleton';

const ICONS: Record<NoticeKind, LucideIcon> = { gosto: Heart, comentario: MessageCircle, amizade: UserRoundPlus, aceite: UserRoundCheck, grupo: UsersRound, mencao: AtSign };
const s = stylex.create({
  box: { maxWidth: 900, width: '100%', marginInline: 'auto', overflow: 'hidden' },
  item: { borderTopWidth: { default: 1, ':first-child': 0 }, borderTopStyle: 'solid', borderTopColor: c.rule },
  row: { display: 'flex', alignItems: 'center', gap: 14, minHeight: 76, paddingBlock: 12, paddingInline: { default: 24, [bp.phone]: 16 }, backgroundColor: { default: 'transparent', ':hover': c.inset }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -3 },
  face: { position: 'relative', flexShrink: 0 },
  kind: { position: 'absolute', right: -7, bottom: -5, display: 'grid', placeItems: 'center', width: 23, height: 23, borderRadius: '50%', backgroundColor: c.solid, color: c.onSolid, boxShadow: `0 0 0 2px ${c.paper}` },
  text: { flexGrow: 1, fontSize: 15, lineHeight: 1.45 },
  when: { display: 'block', color: c.muted, fontSize: 13 },
  love: { backgroundColor: c.like, color: c.paper },
  dot: { flexShrink: 0, width: 10, height: 10, borderRadius: '50%', backgroundColor: c.link },
  sr: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' },
});

export default function Notices() {
  const { data, error } = useQuery(q.notices), [view, setView] = useState<'todas' | 'novas'>('todas');
  const read = useSend(markNoticesRead, 'notices'), fresh = data?.filter((n) => !n.read) ?? [], list = view === 'novas' && data ? fresh : data;
  return (
    <Page title="Notificações" actions={fresh.length > 0 && <Button icon={CheckCheck} aria-label="Marcar como vistas" title="Marcar como vistas" onClick={() => read.mutate(undefined)}><span {...stylex.props(hideOnPhone)}>Marcar como vistas</span></Button>}
      tabs={[{ id: 'todas', label: 'Todas', icon: Bell }, { id: 'novas', label: 'Por ver', count: fresh.length }]} tab={view} onTab={setView}>
      {error ? <Failed error={error} /> : (
        <Card style={s.box}>
          {!list ? <RowsSkeleton /> : !list.length ? <Empty icon={Bell} title="Está tudo visto">Avisamos-te aqui quando houver novidades.</Empty> : (
            <ul>{list.map((n) => (
              <li key={n.id} {...stylex.props(s.item)}>
                <Go to={n.href} style={s.row}>
                  <span {...stylex.props(s.face)}><Avatar who={n.who} size={48} /><span {...stylex.props(s.kind, n.kind === 'gosto' && s.love)}><Icon as={ICONS[n.kind]} size={13} /></span></span>
                  <span {...stylex.props(s.text)}><strong>{n.who.name}</strong> {n.text}<span {...stylex.props(s.when)}>{ago(n.at)}</span></span>
                  {!n.read && <span {...stylex.props(s.dot)}><span {...stylex.props(s.sr)}>Por ver</span></span>}
                </Go>
              </li>
            ))}</ul>
          )}
        </Card>
      )}
    </Page>
  );
}
