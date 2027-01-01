// Toda a gente de uma conversa de grupo, com procura: numa grande não cabem todas nos detalhes.
import { useState } from 'react';
import type { Chat, Person } from '../../../core/types';
import { useGet } from '../../api/queries';
import { t } from '../../lib/i18n';
import { Dialog } from '../../ui/Dialog';
import { Menu, SearchField, Stack, Text, type Items } from '../../ui/kit';
import { show } from '../../ui/modal';
import { RowsSkeleton } from '../../ui/Skeleton';
import { PersonRow } from '../people';

type Acts = (x: Person) => Items;
const LEAD = { dono: 'Criou a conversa', admin: 'Administra' } as const;
function Todas({ chat, acts, onClose }: { chat: Chat; acts?: Acts | undefined; onClose: () => void }) {
  const [q, setQ] = useState(''), { data } = useGet('getChatPeople', { id: chat.id, ...(q.trim() && { q: q.trim() }) });
  return <Dialog title={t('Pessoas ({n})', { n: chat.members })} onClose={onClose}><Stack><SearchField label={t('Procurar pessoas')} value={q} onChange={setQ} />
    {!data ? <RowsSkeleton /> : !data.n ? <Text kind="muted">{t('Não encontrámos ninguém com esse nome.')}</Text> : <><ul>{data.people.map(({ person: x, lead }) => <PersonRow key={x.id} who={x} why={chat.tags?.[x.id] ?? (lead && t(LEAD[lead]))}>{acts && x.friendship !== 'eu' ? <Menu label={t('Opções de {name}', { name: x.name })} items={() => acts(x)} /> : <span />}</PersonRow>)}</ul>{data.n > data.people.length && <Text kind="muted">{t('Estão aqui as primeiras {n}. Procura pelo nome para chegares às outras.', { n: data.people.length })}</Text>}</>}
  </Stack></Dialog>;
}
export const openPeople = (chat: Chat, acts?: Acts) => show((close) => <Todas chat={chat} acts={acts} onClose={close} />);
