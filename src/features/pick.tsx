import { useState, type ReactNode } from 'react';
import type { Person } from '../../core/types';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { fold, plural } from '../lib/util';
import { Avatar, Button, Empty } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { CheckRow, Line, SearchField, Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { UsersRound } from 'lucide-react';

interface Pick { title: string; yes: string; value?: string[]; max?: number; min?: number; hint?: string; from?: Person[]; onDone: (ids: string[], people: Person[]) => void; extra?: ReactNode }
export const pickPeople = (p: Pick) => show((close) => <PeoplePicker {...p} onClose={close} />);
/** Escolher entre os amigos, ou entre as pessoas que se indicarem. */
export function PeoplePicker({ title, yes, value = [], max = 500, min = 0, hint, from, onDone, onClose }: Pick & { onClose: () => void }) {
  const { data } = useGet('getPeople'), people = from ?? data?.filter((p) => p.friendship === 'amigo') ?? [], [ids, setIds] = useState(value), [q, setQ] = useState(''), f = fold(q), list = people.filter((p) => fold(`${p.name} ${p.handle}`).includes(f));
  return (
    <Dialog title={title} onClose={onClose} foot={<><Text as="span" kind="muted">{plural(ids.length, 'escolhida', 'escolhidas')}</Text><Button variant="primary" disabled={ids.length < min} onClick={() => { onDone(ids, people.filter((p) => ids.includes(p.id))); onClose(); }}>{yes}</Button></>}>
      <Stack>{hint && <Text kind="muted">{hint}</Text>}<SearchField label={t('Procurar pessoas')} value={q} onChange={setQ} />
        {!people.length ? <Empty icon={UsersRound} title={t('Ainda não tens amigos aqui')}>{t('Quando adicionares amigos, aparecem nesta lista.')}</Empty> : <Stack gap={2}>{list.map((p) => <CheckRow key={p.id} checked={ids.includes(p.id)} onChange={(on) => setIds(on ? (max === 1 ? [p.id] : [...ids, p.id].slice(0, max)) : ids.filter((x) => x !== p.id))} label={<Line gap={12}><Avatar who={p} size={36} presence /><span>{p.name} <Text as="span" kind="small">@{p.handle}</Text></span></Line>} />)}</Stack>}
      </Stack>
    </Dialog>
  );
}
