// Dentro de uma comunidade: as boas-vindas, o meu nível, as etiquetas e a ordem dos canais.
import { EllipsisVertical, GripVertical, MessageCircle } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { useState } from 'react';
import type { Chat, Group, GroupMember } from '../../core/types';
import { useDo, useMe } from '../api/queries';
import { openComposer } from '../layout/composer-state';
import { t } from '../lib/i18n';
import { firstName, plural } from '../lib/util';
import { Avatar, Button, Card, Go, Heading, Icon, PAPERS } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, Line, Menu, Pad, Progress, Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { placed, useReorder } from '../ui/reorder';
import { dragRow } from './Customise';

const least = (level: number) => (level - 1) ** 2 * 10;
/** A cor da etiqueta, em ponto pequeno. */
export const Dot = ({ tone }: { tone: number }) => <span aria-hidden {...stylex.props(PAPERS[tone])} style={{ display: 'inline-block', flexShrink: 0, width: 12, height: 12, borderRadius: '50%' }} />;
export const Badge = ({ g, id }: { g: Group; id?: string | undefined }) => { const r = g.roles.find((k) => k.id === id); return r ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Dot tone={r.tone} />{r.name}</span> : null; };

export const openWelcome = (g: Group) => show((close) => <Welcome g={g} onClose={close} />);
function Welcome({ g, onClose }: { g: Group; onClose: () => void }) {
  const me = useMe(), hello = `${t('Olá a todos! Sou {name}', { name: firstName(me.name) })}${me.city ? ` ${t('e escrevo de {city}.', { city: me.city })}` : '.'} `;
  return <Dialog title={t('Já estás em {name}', { name: g.name })} onClose={onClose} foot={<><Button onClick={onClose}>{t('Agora não')}</Button><Button variant="primary" icon={MessageCircle} onClick={() => { onClose(); openComposer('texto', { group: { id: g.id, name: g.name }, text: hello }); }}>{t('Apresentar-me')}</Button></>}><Stack gap={18}>
    <Text>{g.welcome || t('Diz quem és e o que te traz cá.')}</Text>
    {g.friends.length > 0 && <Line gap={10}>{g.friends.slice(0, 5).map((p) => <Avatar key={p.id} who={p} size={34} />)}<Text as="span" kind="muted">{plural(g.friends.length, 'amigo teu já cá está', 'amigos teus já cá estão')}</Text></Line>}
    {g.rules.length > 0 && <Stack gap={8}><Text kind="strong">{t('Como nos damos aqui')}</Text>{g.rules.map((r, i) => <Text key={i}>{i + 1}. {r}</Text>)}</Stack>}
    <PickBadge g={g} />
  </Stack></Dialog>;
}
/** As etiquetas que cada um põe a si próprio. */
export function PickBadge({ g }: { g: Group }) {
  const open = g.roles.filter((r) => r.open), given = g.badge && !open.some((r) => r.id === g.badge), go = useDo('pickBadge'), [now, setNow] = useState(g.badge ?? ''); if (!g.joined || !open.length || given) return null;
  return <Stack gap={10}><Text kind="strong">{t('A tua etiqueta')}</Text><Chips label={t('A tua etiqueta')} value={now} onChange={(k) => { const next = k === now ? '' : k; setNow(next); go.mutate({ id: g.id, ...(next && { badge: next }) }); }} options={open.map((r) => [r.id, r.name])} /></Stack>;
}
/** Quanto falta para o nível seguinte e quem mais tem dado vida a isto. */
export function Standing({ g, list }: { g: Group; list: GroupMember[] }) {
  const level = g.level ?? 1, points = g.points ?? 0, from = least(level), to = least(level + 1), top = [...list].sort((a, b) => b.points - a.points).filter((m) => m.points > 0).slice(0, 3);
  return <Card><Pad><Stack gap={18}>
    {g.joined && <Stack gap={8}><Line between wrap gap={4}><Heading small>{t('Estás no nível {n}', { n: level })}</Heading><Text as="span" kind="muted">{plural(to - points, 'ponto para o seguinte', 'pontos para o seguinte')}</Text></Line><Progress value={(points - from) / (to - from)} label={t('Caminho até ao nível {n}', { n: level + 1 })} /><Text kind="small">{t('Sobe-se a publicar, a comentar e a conversar. Não se perde por faltar.')}</Text></Stack>}
    <PickBadge g={g} />
    {top.length > 1 && <Stack gap={10}><Text kind="strong">{t('Quem mais tem dado vida a isto')}</Text><Line gap={18} wrap>{top.map((m) => <Go key={m.person.id} to={`/perfil/${m.person.handle}`}><Line gap={8}><Avatar who={m.person} size={34} /><span><Text as="span" kind="strong">{firstName(m.person.name)}</Text><Text as="span" kind="small">{t('nível {n}', { n: m.level })}</Text></span></Line></Go>)}</Line></Stack>}
  </Stack></Pad></Card>;
}
export function ChannelOrder({ g, list, onClose }: { g: Group; list: Chat[]; onClose: () => void }) {
  const [ids, setIds] = useState(list.map((ch) => ch.id)), name = (k: string) => list.find((ch) => ch.id === k)?.name ?? '', { box, grip, move } = useReorder(ids, (k, to) => setIds(placed(ids, k, to))), save = useDo('orderChannels', { done: onClose });
  return <Dialog title={t('Ordenar os canais')} onClose={onClose} foot={<Button variant="primary" disabled={save.isPending} onClick={() => save.mutate({ group: g.id, ids })}>{t('Guardar a ordem')}</Button>}><Stack gap={10}><Text kind="muted">{t('Arrasta pela pega, ou usa as setas do teclado. Vale para toda a gente.')}</Text><div ref={box}>{ids.map((k, i) => <div key={k} {...stylex.props(dragRow.row)}><button type="button" aria-label={t('Arrastar {name}', { name: name(k) })} {...grip(k)} {...stylex.props(dragRow.grip)}><Icon as={GripVertical} size={18} /></button><span {...stylex.props(dragRow.grow)}><Text as="span" kind="strong">{name(k)}</Text></span><Menu label={t('Mover {name}', { name: name(k) })} icon={EllipsisVertical} items={[i > 0 && { label: t('Subir'), run: () => move(k, i - 1) }, i < ids.length - 1 && { label: t('Descer'), run: () => move(k, i + 1) }]} /></div>)}</div></Stack></Dialog>;
}
