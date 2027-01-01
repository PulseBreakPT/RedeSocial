// Criar, editar e ordenar canais. Só chega a quem administra, quando abre.
import { EllipsisVertical, GripVertical, UsersRound } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { useState } from 'react';
import type { Chat, Group } from '../../../core/types';
import { useDo, useGet, useGetIf } from '../../api/queries';
import { t } from '../../lib/i18n';
import { plural } from '../../lib/util';
import { Button, Field, Icon } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Chips, Menu, Select, Stack, Switch, Text } from '../../ui/kit';
import { show } from '../../ui/modal';
import { placed, useReorder } from '../../ui/reorder';
import { dragRow } from '../Customise';
import { pickPeople } from '../pick';

type Kind = 'canal' | 'voz' | 'difusao';
interface From { old?: Chat; section?: string | undefined; voice?: boolean | undefined }
export const openChannelForm = (g: Group, from: From = {}) => show((close) => <ChannelForm g={g} {...from} onClose={close} />);
export const openChannelOrder = (g: Group, list: Chat[]) => show((close) => <ChannelOrder g={g} list={list} onClose={close} />);

export function ChannelForm({ g, old, section: first, voice, onClose }: From & { g: Group; onClose: () => void }) {
  const [f, setF] = useState({ name: old?.name ?? '', about: old?.about ?? '', kind: (old?.kind ?? (voice ? 'voz' : 'canal')) as Kind, section: old?.section ?? first ?? '', reserved: !!old?.reserved, who: old?.reserved?.who ?? [] }), set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x }));
  const { data: channels } = useGet('getChannels', { group: g.id }), { data: members, error } = useGetIf(f.reserved, 'getMembers', { id: g.id }), save = useDo('saveChannel', { also: ['groups'], done: onClose });
  const known = [...new Set((channels ?? []).flatMap((ch) => ch.section ?? []))], open = members?.filter((m) => m.state === 'membro' && m.role !== 'dono' && m.role !== 'admin').map((m) => m.person);
  const choose = () => pickPeople({ title: t('Quem entra neste canal'), yes: t('Escolher'), value: f.who.filter((k) => open?.some((p) => p.id === k)), from: open ?? [], hint: t('Quem escolheres lê também o que já lá está.'), onDone: (who) => set({ who }) });
  return <Dialog title={old ? t('Editar canal') : t('Novo canal')} onClose={onClose} foot={<Button variant="primary" disabled={!f.name.trim() || save.isPending} onClick={() => save.mutate({ group: g.id, name: f.name, kind: f.kind, about: f.about, section: f.section.trim(), reserved: f.reserved, ...(f.reserved && { who: f.who }), ...(old && { id: old.id }) })}>{t('Guardar')}</Button>}><Stack>
    <Field label={t('Nome')} maxLength={30} value={f.name} onChange={(e) => set({ name: e.target.value })} />
    {!old && <Select label={t('Tipo')} value={f.kind} onChange={(kind) => set({ kind })} options={[['canal', t('Texto: todos escrevem')], ['difusao', t('Difusão: só quem administra')], ['voz', t('Voz')]]} />}
    <Field label={t('Para que serve')} maxLength={120} value={f.about} onChange={(e) => set({ about: e.target.value })} />
    <Stack gap={8}><Field label={t('Categoria (opcional)')} hint={t('Junta canais do mesmo assunto debaixo de um título, como Jogos ou Encontros.')} maxLength={24} value={f.section} onChange={(e) => set({ section: e.target.value })} />{known.length > 0 && <Chips label={t('Categorias que já tens')} value={f.section} onChange={(k) => set({ section: k === f.section ? '' : k })} options={known.map((k) => [k, k] as const)} />}</Stack>
    <Switch label={t('Canal reservado')} hint={t('Só o veem as pessoas que escolheres e quem administra a comunidade.')} checked={f.reserved} onChange={(reserved) => set({ reserved })} />
    {f.reserved ? <Stack gap={8}><Button icon={UsersRound} disabled={!open} onClick={choose}>{f.who.length ? plural(f.who.length, 'pessoa escolhida', 'pessoas escolhidas') : t('Escolher pessoas')}</Button>{error && <Text kind="small"><span role="alert">{t('Não foi possível carregar os membros.')}</span></Text>}{old && !old.reserved && <Text kind="small">{t('Quem não escolheres deixa de ver o canal assim que guardares.')}</Text>}</Stack> : old?.reserved && <Text kind="small">{t('O canal abre a toda a comunidade. O que já lá se disse continua só para quem cá estava.')}</Text>}
  </Stack></Dialog>;
}
function ChannelOrder({ g, list, onClose }: { g: Group; list: Chat[]; onClose: () => void }) {
  const [ids, setIds] = useState(list.map((ch) => ch.id)), at = (k: string) => list.find((ch) => ch.id === k), name = (k: string) => at(k)?.name ?? '', { box, grip, move } = useReorder(ids, (k, to) => setIds(placed(ids, k, to))), save = useDo('orderChannels', { done: onClose });
  return <Dialog title={t('Ordenar os canais')} onClose={onClose} foot={<Button variant="primary" disabled={save.isPending} onClick={() => save.mutate({ group: g.id, ids })}>{t('Guardar a ordem')}</Button>}><Stack gap={8}><Text kind="muted">{t('Arrasta pela pega, ou usa as setas do teclado. Vale para toda a gente.')}</Text><div ref={box}>{ids.map((k, i) => <div key={k} {...stylex.props(dragRow.row)}><button type="button" aria-label={t('Arrastar {name}', { name: name(k) })} {...grip(k)} {...stylex.props(dragRow.grip)}><Icon as={GripVertical} size={18} /></button><span {...stylex.props(dragRow.grow)}><Text as="span" kind="strong">{name(k)}</Text>{at(k)?.section && <Text as="span" kind="small"> {at(k)!.section}</Text>}</span><Menu label={t('Mover {name}', { name: name(k) })} icon={EllipsisVertical} items={[i > 0 && { label: t('Subir'), run: () => move(k, i - 1) }, i < ids.length - 1 && { label: t('Descer'), run: () => move(k, i + 1) }]} /></div>)}</div></Stack></Dialog>;
}
