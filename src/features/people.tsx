import * as stylex from '@stylexjs/stylex';
import { Check, Clock, EllipsisVertical, MessageCircle, Pencil, UserRoundPlus } from 'lucide-react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { Group, Person } from '../../core/types';
import { rpc } from '../api/backend';
import { useDo, useGet, useGetIf } from '../api/queries';
import { t } from '../lib/i18n';
import { dateName, inDays } from './birthdays';
import { CARDS, setPrefs, usePrefs, type CardName } from '../lib/prefs';
import { ago, count, fullDate, minutes, plural } from '../lib/util';
import { spent } from '../layout/live';
import { bp, c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Go, GoButton, Heading } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Line, Menu, Stack, Switch, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';
import { docks, openChat } from './dock-state';
import { Verified } from './PostCard';

const s = stylex.create({
  row: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px 14px', paddingBlock: 14, paddingInline: { default: 24, [bp.phone]: 16 }, borderTopWidth: { default: 1, ':first-child': 0 }, borderTopStyle: 'solid', borderTopColor: c.rule },
  info: { flexGrow: 1, flexBasis: 180, lineHeight: 1.4 }, name: { fontWeight: 700, fontSize: 15, textDecorationLine: { default: 'none', ':hover': 'underline' } }, sub: { display: 'block', color: c.muted, fontSize: 14 }, actions: { display: 'flex', flexWrap: 'wrap', gap: 8 },
  // Em ecrã estreito os botões descem e alinham com o nome, não com o avatar.
  rowActions: { display: 'flex', flexWrap: 'wrap', gap: 8, paddingLeft: { default: 0, [bp.phone]: 64 } },
  aside: { display: 'grid', alignContent: 'start', gap: 20 }, card: { display: 'grid', gap: 12, padding: 20 }, list: { display: 'grid', gap: 2, marginInline: -8 },
  contact: { display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 50, paddingInline: 8, borderRadius: 10, fontSize: 15, fontWeight: 600, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  request: { display: 'flex', gap: 12 }, requestBody: { display: 'grid', gap: 8, flexGrow: 1 }, small: { fontSize: 13, color: c.muted, textWrap: 'pretty' }, foot: { display: 'flex', justifyContent: 'center' },
});

/** Abre a conversa com alguém: ao lado em ecrã largo, em página inteira no telemóvel. */
export function useOpenChat() {
  const navigate = useNavigate();
  return async (who: string | { chat: string }, secret = false) => { try { const id = typeof who === 'string' ? (await rpc('openChat', { who, ...(secret && { secret }) })).id : who.chat; if (docks() && !secret) openChat(id); else void navigate(`/mensagens/${id}`); } catch (e) { toast((e as Error).message); } };
}
/** Um único botão que muda com o estado da amizade. */
export function FriendButton({ who, small }: { who: Person; small?: boolean }) {
  const change = useDo('setFriend', { also: ['posts', 'reels', 'notices', 'me'] }), set = (on: boolean) => change.mutate({ who: who.id, on });
  if (who.friendship === 'recebido') return <><Button small={small} variant="primary" onClick={() => set(true)}>{t('Aceitar')}</Button><Button small={small} onClick={() => set(false)}>{t('Recusar')}</Button></>;
  if (who.friendship === 'enviado') return <Button small={small} icon={Clock} onClick={() => set(false)}>{t('Cancelar pedido')}</Button>;
  if (who.friendship === 'amigo') return <Button small={small} icon={Check} title={t('Deixar de ser amigo')} onClick={async () => { if (await ask({ title: t('Deixar de ser amigo de {name}?', { name: who.name }), text: t('Não é avisado. Deixas de ver o que partilha só com amigos.'), yes: t('Deixar de ser amigo') })) set(false); }}>{t('Amigos')}</Button>;
  return who.friendship === 'nenhum' ? <Button small={small} variant="primary" icon={UserRoundPlus} onClick={() => set(true)}>{t('Adicionar')}</Button> : null;
}
export const FollowButton = ({ who, small }: { who: Person; small?: boolean }) => { const go = useDo('follow', { also: ['posts', 'reels'] }); return who.friendship === 'eu' ? null : <Button small={small} aria-pressed={who.following} onClick={() => go.mutate({ who: who.id, on: !who.following })}>{who.following ? t('A seguir') : t('Seguir')}</Button>; };

export function PersonRow({ who, why, children }: { who: Person; why?: string; children?: ReactNode }) {
  const chat = useOpenChat();
  return (
    <li {...stylex.props(s.row)}>
      <Go to={`/perfil/${who.handle}`} aria-label={t('Perfil de {name}', { name: who.name })}><Avatar who={who} size={50} presence /></Go>
      <div {...stylex.props(s.info)}><Go to={`/perfil/${who.handle}`} style={s.name}>{who.name}</Go><Verified on={who.verified} /><span {...stylex.props(s.sub)}>{why ?? ([who.work, who.city].filter(Boolean).join(' · ') || `@${who.handle}`)}</span>{!!who.mutual && !why && who.friendship !== 'amigo' && <span {...stylex.props(s.small)}>{plural(who.mutual, 'amigo em comum', 'amigos em comum')}</span>}</div>
      <div {...stylex.props(s.rowActions)}>{children ?? <>{who.friendship === 'amigo' && <Button small icon={MessageCircle} onClick={() => void chat(who.id)}>{t('Mensagem')}</Button>}<FriendButton who={who} small /></>}</div>
    </li>
  );
}
export function JoinButton({ group, small }: { group: Group; small?: boolean }) {
  const join = useDo('joinGroup', { also: ['posts', 'chats'], done: (r) => { if (r.state === 'pedido') toast(t('Pedido enviado. Avisamos quando responderem.')); } }), leave = useDo('leaveGroup', { also: ['posts', 'chats'] }), out = async () => { if (!group.joined || await ask({ title: t('Sair de {name}?', { name: group.name }), text: group.privacy === 'publico' ? undefined : t('Para voltares, alguém tem de te aceitar outra vez.'), yes: t('Sair') })) leave.mutate({ id: group.id }); };
  if (group.state === 'banido') return null;
  return <Button small={small} variant={group.joined || group.state === 'pedido' ? 'secondary' : 'primary'} icon={group.joined ? Check : group.state === 'pedido' ? Clock : undefined} disabled={join.isPending} onClick={() => (group.joined || group.state === 'pedido' ? void out() : join.mutate({ id: group.id }))}>{group.joined ? t('És membro') : group.state === 'pedido' ? t('Cancelar pedido') : group.state === 'convidado' ? t('Aceitar convite') : group.askJoin || group.privacy !== 'publico' ? t('Pedir para entrar') : t('Aderir')}</Button>;
}
export const PRIVACY = { publico: 'Pública', privado: 'Privada', secreto: 'Secreta' } as const;
export function GroupRow({ group }: { group: Group }) {
  return (
    <li {...stylex.props(s.row)}>
      <Go to={`/grupos/${group.id}`} aria-label={group.name}><Avatar who={group} size={50} square /></Go>
      <div {...stylex.props(s.info)}><Go to={`/grupos/${group.id}`} style={s.name}>{group.name}</Go><span {...stylex.props(s.sub)}>{group.about}</span><span {...stylex.props(s.small)}>{t(PRIVACY[group.privacy])} · {plural(group.members, 'membro', 'membros')}{group.friends.length > 0 && ` · ${plural(group.friends.length, 'amigo teu', 'amigos teus')}`}</span></div>
      <div {...stylex.props(s.rowActions)}><JoinButton group={group} small /></div>
    </li>
  );
}
export const SideCard = ({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) => <Card style={s.card}><Heading action={action}>{title}</Heading>{children}</Card>;

const NAMES: Record<CardName, string> = { pedidos: 'Pedidos de amizade', aniversarios: 'Próximos aniversários', contactos: 'Contactos', eventos: 'Próximos eventos', tendencias: 'Tendências', grupos: 'Comunidades a descobrir', tempo: 'O teu tempo hoje' };
function Requests() { const { data } = useGet('getPeople'), list = data?.filter((p) => p.friendship === 'recebido') ?? []; return list.length ? <SideCard title={t('Pedidos de amizade')} action={<GoButton small variant="text" to="/amigos">{t('Ver todos')}</GoButton>}>{list.slice(0, 2).map((p) => <div key={p.id} {...stylex.props(s.request)}><Avatar who={p} size={46} /><div {...stylex.props(s.requestBody)}><div><Go to={`/perfil/${p.handle}`} style={s.name}>{p.name}</Go><span {...stylex.props(s.sub, s.small)}>{[p.work, p.city].filter(Boolean).join(' · ')}</span></div><div {...stylex.props(s.actions)}><FriendButton who={p} small /></div></div></div>)}</SideCard> : null; }
function Cakes() { const { data } = useGet('getBirthdays'), list = data?.filter((b) => b.days > 0 && b.days <= 30).slice(0, 3) ?? []; return list.length ? <SideCard title={t('Próximos aniversários')} action={<GoButton small variant="text" to="/aniversarios">{t('Ver todos')}</GoButton>}>{list.map((b) => <Line key={b.person.id} gap={12}><Avatar who={b.person} size={36} /><div><Go to={`/perfil/${b.person.handle}`} style={s.name}>{b.person.name}</Go><span {...stylex.props(s.sub, s.small)}>{dateName(b.date)} · {inDays(b.days)}</span></div></Line>)}</SideCard> : null; }
function Contacts() { const { data } = useGet('getPeople'), chat = useOpenChat(), list = (data?.filter((p) => p.friendship === 'amigo') ?? []).sort((a, b) => Number(b.close) - Number(a.close) || Number(b.online) - Number(a.online) || a.name.localeCompare(b.name)); return <SideCard title={t('Contactos')}>{!data && <RowsSkeleton />}<div {...stylex.props(s.list)}>{list.slice(0, 14).map((p) => <button key={p.id} type="button" aria-label={p.online ? t('Conversar com {name}, online', { name: p.name }) : t('Conversar com {name}', { name: p.name })} onClick={() => void chat(p.id)} {...stylex.props(s.contact)}><Avatar who={p} size={36} presence /><span>{p.name}{!p.online && p.lastSeen && <span {...stylex.props(s.sub, s.small)}>{ago(p.lastSeen)}</span>}</span></button>)}</div>{data && !list.length && <p {...stylex.props(s.small)}>{t('Quando tiveres amigos, aparecem aqui.')}</p>}</SideCard>; }
function Coming() { const { data } = useGet('getEvents', { when: 'futuros' }), list = data?.filter((e) => e.mine === 'vou' || e.mine === 'talvez' || e.friends.length || e.mine === 'convidado').slice(0, 3) ?? []; return list.length ? <SideCard title={t('Próximos eventos')} action={<GoButton small variant="text" to="/eventos">{t('Ver todos')}</GoButton>}>{list.map((e) => <div key={e.id}><Go to={`/eventos/${e.id}`} style={s.name}>{e.name}</Go><span {...stylex.props(s.sub, s.small)}>{fullDate(e.at)}</span></div>)}</SideCard> : null; }
function Trends() { const { data } = useGet('getTrends'); return data?.length ? <SideCard title={t('Tendências')} action={<GoButton small variant="text" to="/explorar">{t('Explorar')}</GoButton>}>{data.slice(0, 5).map((x) => <div key={x.tag}><Go to={`/etiqueta/${encodeURIComponent(x.tag)}`} style={s.name}>#{x.tag}</Go><span {...stylex.props(s.sub, s.small)}>{plural(x.posts, 'publicação', 'publicações')}</span></div>)}</SideCard> : null; }
function Discover() { const { data } = useGet('getGroups'), list = data?.filter((g) => !g.joined && g.state !== 'banido').slice(0, 3) ?? []; return list.length ? <SideCard title={t('Comunidades a descobrir')} action={<GoButton small variant="text" to="/grupos">{t('Ver todas')}</GoButton>}>{list.map((g) => <div key={g.id} {...stylex.props(s.request)}><Avatar who={g} size={46} square /><div {...stylex.props(s.requestBody)}><div><Go to={`/grupos/${g.id}`} style={s.name}>{g.name}</Go><span {...stylex.props(s.sub, s.small)}>{g.about}</span></div><div {...stylex.props(s.actions)}><JoinButton group={g} small /></div></div></div>)}</SideCard> : null; }
function Time() { const { data } = useGet('getUsage'), { used } = spent.use(), today = Math.max(used, data?.week.at(-1)?.secs ?? 0); return <SideCard title={t('O teu tempo hoje')} action={<GoButton small variant="text" to="/definicoes/bem-estar">{t('Definir limite')}</GoButton>}><p>{minutes(Math.round(today / 60))}{data && data.streak > 1 && <span {...stylex.props(s.sub, s.small)}>{t('{n} dias seguidos por cá', { n: count(data.streak) })}</span>}</p></SideCard>; }
const DRAW: Record<CardName, () => ReactNode> = { pedidos: Requests, aniversarios: Cakes, contactos: Contacts, eventos: Coming, tendencias: Trends, grupos: Discover, tempo: Time };
/** Coluna da direita. Cada pessoa escolhe os cartões e a ordem. */
export function Aside() {
  const { cards } = usePrefs();
  return <aside aria-label={t('Contactos e sugestões')} {...stylex.props(s.aside)}>{cards.map((k) => { const Draw = DRAW[k]; return Draw && <Draw key={k} />; })}<div {...stylex.props(s.foot)}><Button small variant="text" icon={Pencil} onClick={() => show((close) => <Customise onClose={close} />)}>{t('Personalizar')}</Button></div></aside>;
}
function Customise({ onClose }: { onClose: () => void }) {
  const { cards } = usePrefs(), order = [...cards, ...CARDS.filter((k) => !cards.includes(k))], move = (k: CardName, d: number) => { const l = [...cards], i = l.indexOf(k); l.splice(i, 1); l.splice(i + d, 0, k); setPrefs({ cards: l }); };
  return <Dialog title={t('Personalizar a coluna')} onClose={onClose} foot={<Button variant="primary" onClick={onClose}>{t('Feito')}</Button>}><Stack gap={4}><Text kind="muted">{t('Escolhe o que aparece e por que ordem. Vale só neste aparelho.')}</Text>{order.map((k) => { const i = cards.indexOf(k); return <Line key={k} gap={4}><div style={{ flexGrow: 1 }}><Switch label={t(NAMES[k])} checked={i >= 0} onChange={(on) => setPrefs({ cards: on ? [...cards, k] : cards.filter((x) => x !== k) })} /></div>{i >= 0 && <Menu label={t('Mover {name}', { name: t(NAMES[k]) })} icon={EllipsisVertical} items={[i > 0 && { label: t('Subir'), run: () => move(k, -1) }, i < cards.length - 1 && { label: t('Descer'), run: () => move(k, 1) }]} />}</Line>; })}</Stack></Dialog>;
}
export const usePerson = (id: string | undefined) => useGetIf(id, 'getProfile', { who: id ?? '' });
