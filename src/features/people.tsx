import * as stylex from '@stylexjs/stylex';
import { useQuery } from '@tanstack/react-query';
import { Check, Clock, MessageCircle, UserRoundPlus } from 'lucide-react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { q, useFriendship, useSend } from '../api/queries';
import { setMembership } from '../api/server';
import type { Group, Person } from '../api/types';
import { plural } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { Avatar, Button, Card, Go, GoButton, Heading } from '../ui/controls';
import { RowsSkeleton } from '../ui/Skeleton';
import { docks, openChat } from './dock-state';

const s = stylex.create({
  row: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px 14px', paddingBlock: 14, paddingInline: { default: 24, [bp.phone]: 16 }, borderTopWidth: { default: 1, ':first-child': 0 }, borderTopStyle: 'solid', borderTopColor: c.rule },
  info: { flexGrow: 1, flexBasis: 180, lineHeight: 1.4 },
  name: { display: 'block', fontWeight: 700, fontSize: 15, textDecorationLine: { default: 'none', ':hover': 'underline' } },
  sub: { color: c.muted, fontSize: 14 },
  actions: { display: 'flex', flexWrap: 'wrap', gap: 8 },
  // Em ecrã estreito os botões descem e alinham com o nome, não com o avatar.
  rowActions: { display: 'flex', flexWrap: 'wrap', gap: 8, paddingLeft: { default: 0, [bp.phone]: 64 } },
  aside: { display: 'grid', alignContent: 'start', gap: 20 },
  card: { display: 'grid', gap: 12, padding: 20 },
  list: { display: 'grid', gap: 2, marginInline: -8 },
  contact: { display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 50, paddingInline: 8, borderRadius: 10, fontSize: 15, fontWeight: 600, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  request: { display: 'flex', gap: 12 },
  requestBody: { display: 'grid', gap: 8, flexGrow: 1 },
  small: { fontSize: 13, color: c.muted, textWrap: 'pretty' },
});

export function useOpenChat() {
  const navigate = useNavigate();
  return (id: string) => (docks() ? openChat(id) : void navigate(`/mensagens/${id}`));
}

/** Um único botão que muda com o estado da amizade. */
export function FriendButton({ who, small }: { who: Person; small?: boolean }) {
  const change = useFriendship(), set = (on: boolean) => change.mutate({ id: who.id, on });
  if (who.friendship === 'recebido') return <><Button small={small} variant="primary" onClick={() => set(true)}>Aceitar</Button><Button small={small} onClick={() => set(false)}>Recusar</Button></>;
  if (who.friendship === 'enviado') return <Button small={small} icon={Clock} onClick={() => set(false)}>Cancelar pedido</Button>;
  if (who.friendship === 'amigo') return <Button small={small} icon={Check} title="Deixar de ser amigo" onClick={() => set(false)}>Amigos</Button>;
  return who.friendship === 'nenhum' ? <Button small={small} variant="primary" icon={UserRoundPlus} onClick={() => set(true)}>Adicionar</Button> : null;
}

export function PersonRow({ who }: { who: Person }) {
  const chat = useOpenChat();
  return (
    <li {...stylex.props(s.row)}>
      <Go to={`/perfil/${who.id}`} aria-label={`Perfil de ${who.name}`}><Avatar who={who} size={50} presence /></Go>
      <div {...stylex.props(s.info)}><Go to={`/perfil/${who.id}`} style={s.name}>{who.name}</Go><span {...stylex.props(s.sub)}>{[who.work, who.city].filter(Boolean).join(' · ') || `@${who.id}`}</span></div>
      <div {...stylex.props(s.rowActions)}>
        {who.friendship === 'amigo' && <Button small icon={MessageCircle} onClick={() => chat(who.id)}>Mensagem</Button>}
        <FriendButton who={who} small />
      </div>
    </li>
  );
}

export function JoinButton({ group, small }: { group: Group; small?: boolean }) {
  const join = useSend((on: boolean) => setMembership(group.id, on), 'groups', 'posts');
  return <Button small={small} variant={group.joined ? 'secondary' : 'primary'} icon={group.joined ? Check : undefined} disabled={join.isPending} title={group.joined ? 'Sair do grupo' : undefined} onClick={() => join.mutate(!group.joined)}>{group.joined ? 'És membro' : 'Aderir'}</Button>;
}
export function GroupRow({ group }: { group: Group }) {
  return (
    <li {...stylex.props(s.row)}>
      <Go to={`/grupos/${group.id}`} aria-label={group.name}><Avatar who={group} size={50} square /></Go>
      <div {...stylex.props(s.info)}><Go to={`/grupos/${group.id}`} style={s.name}>{group.name}</Go><span {...stylex.props(s.sub)}>{group.about}<br />{plural(group.members, 'membro', 'membros')}</span></div>
      <div {...stylex.props(s.rowActions)}><JoinButton group={group} small /></div>
    </li>
  );
}

export const SideCard = ({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) => <Card style={s.card}><Heading action={action}>{title}</Heading>{children}</Card>;

/** Coluna da direita: pedidos, contactos e grupos a descobrir. */
export function Aside() {
  const { data: people } = useQuery(q.people), { data: groups } = useQuery(q.groups), chat = useOpenChat();
  const requests = people?.filter((p) => p.friendship === 'recebido') ?? [], friends = people?.filter((p) => p.friendship === 'amigo') ?? [];
  const contacts = friends.sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name, 'pt'));
  const discover = groups?.filter((g) => !g.joined).slice(0, 3) ?? [];
  return (
    <aside aria-label="Contactos e sugestões" {...stylex.props(s.aside)}>
      {requests.length > 0 && (
        <SideCard title="Pedidos de amizade" action={<GoButton small variant="text" to="/amigos">Ver todos</GoButton>}>
          {requests.slice(0, 2).map((p) => (
            <div key={p.id} {...stylex.props(s.request)}>
              <Avatar who={p} size={46} /><div {...stylex.props(s.requestBody)}><div><Go to={`/perfil/${p.id}`} style={s.name}>{p.name}</Go><span {...stylex.props(s.small)}>{[p.work, p.city].filter(Boolean).join(' · ')}</span></div><div {...stylex.props(s.actions)}><FriendButton who={p} small /></div></div>
            </div>
          ))}
        </SideCard>
      )}
      <SideCard title="Contactos">
        {!people && <RowsSkeleton />}
        <div {...stylex.props(s.list)}>{contacts.map((p) => <button key={p.id} type="button" aria-label={`Conversar com ${p.name}${p.online ? ', online' : ''}`} onClick={() => chat(p.id)} {...stylex.props(s.contact)}><Avatar who={p} size={36} presence />{p.name}</button>)}</div>
        {people && !contacts.length && <p {...stylex.props(s.small)}>Quando tiveres amigos, aparecem aqui.</p>}
      </SideCard>
      {discover.length > 0 && (
        <SideCard title="Grupos a descobrir" action={<GoButton small variant="text" to="/grupos">Ver todos</GoButton>}>
          {discover.map((g) => (
            <div key={g.id} {...stylex.props(s.request)}><Avatar who={g} size={46} square /><div {...stylex.props(s.requestBody)}><div><Go to={`/grupos/${g.id}`} style={s.name}>{g.name}</Go><span {...stylex.props(s.small)}>{g.about}</span></div><div {...stylex.props(s.actions)}><JoinButton group={g} small /></div></div></div>
          ))}
        </SideCard>
      )}
    </aside>
  );
}
