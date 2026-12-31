import { useState, type ReactNode } from 'react';
import type { Person } from '../../core/types';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { fold, plural } from '../lib/util';
import { Avatar, Button, Empty, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { SearchField, Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { Check, UsersRound } from 'lucide-react';
import { Faces } from '../ui/Faces';
import { INK } from './ink';
import './escolher.css';

interface Pick { title: string; yes: string; value?: string[]; max?: number; min?: number; hint?: string; from?: Person[]; onDone: (ids: string[], people: Person[]) => void; extra?: ReactNode; /** Quando a lista sai do ecrã, com ou sem escolha feita. */ onShut?: () => void }
export const pickPeople = ({ onShut, ...p }: Pick) => show((close) => <PeoplePicker {...p} onClose={() => { close(); onShut?.(); }} />);
/** Uma pessoa que se escolhe: a cara, o nome e um visto redondo. */
export const PersonCheck = ({ who, on, sub = `@${who.handle}`, onChange }: { who: Person; on: boolean; sub?: string; onChange: (on: boolean) => void }) => <label className="x-escolhe" style={INK}><Avatar who={who} size={48} presence /><span><b>{who.name}</b><small>{sub}</small></span><input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} /><i aria-hidden><Icon as={Check} size={16} /></i></label>;
/** Escolher entre os amigos, ou entre as pessoas que se indicarem. */
export function PeoplePicker({ title, yes, value = [], max = 500, min = 0, hint, from, onDone, onClose }: Pick & { onClose: () => void }) {
  const { data } = useGet('getPeople'), people = from ?? data?.filter((p) => p.friendship === 'amigo') ?? [], [ids, setIds] = useState(value), [q, setQ] = useState(''), f = fold(q), list = people.filter((p) => fold(`${p.name} ${p.handle}`).includes(f));
  return (
    <Dialog title={title} onClose={onClose} foot={<>{ids.length > 0 && <span className="x-ja" role="status"><Faces who={people.filter((p) => ids.includes(p.id)).slice(0, 3)} size={32} />{plural(ids.length, 'escolhida', 'escolhidas')}</span>}<Button variant="primary" disabled={ids.length < min} onClick={() => { onDone(ids, people.filter((p) => ids.includes(p.id))); onClose(); }}>{yes}</Button></>}>
      <Stack>{hint && <Text kind="muted">{hint}</Text>}<SearchField label={t('Procurar pessoas')} value={q} onChange={setQ} />
        {!people.length ? <Empty icon={UsersRound} title={t('Ainda não tens cá amigos')}>{t('Assim que juntares amigos, aparecem nesta lista.')}</Empty> : <div>{list.map((p) => <PersonCheck key={p.id} who={p} on={ids.includes(p.id)} onChange={(on) => setIds(on ? (max === 1 ? [p.id] : [...ids, p.id].slice(0, max)) : ids.filter((x) => x !== p.id))} />)}</div>}
      </Stack>
    </Dialog>
  );
}
