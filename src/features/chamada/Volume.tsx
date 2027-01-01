// O volume de cada pessoa numa chamada, só para mim.
import { Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import type { Person } from '../../../core/types';
import { t } from '../../lib/i18n';
import { canSoften, setVoice, voices } from '../../lib/voices';
import { Avatar, Button, IconButton } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Line, Range, Stack, Text } from '../../ui/kit';
import { show } from '../../ui/modal';

export const openVolumes = (people: Person[]) => show((close) => <Volumes people={people} onClose={close} />);
export function Volumes({ people, onClose }: { people: Person[]; onClose: () => void }) {
  const loud = voices.use(), [soft] = useState(canSoften);
  return <Dialog title={people.length === 1 ? t('Volume de {name}', { name: people[0]!.name }) : t('Volume de cada pessoa')} onClose={onClose} foot={<Button variant="primary" onClick={onClose}>{t('Pronto')}</Button>}><Stack gap={16}><Text kind="muted">{soft ? t('Só muda o que tu ouves. Ninguém fica a saber.') : t('Neste aparelho o volume é o dos botões. Dá para tirares o som a uma pessoa, e ninguém fica a saber.')}</Text>{people.map((p) => { const v = loud[p.id] ?? 100; return <Stack key={p.id} gap={4}><Line gap={8} between><Line gap={8}><Avatar who={p} size={40} /><Text as="span" kind="strong">{p.name}</Text></Line><Line gap={8}>{soft && <Text as="span" kind="muted">{v}%</Text>}<IconButton label={v ? t('Tirar o som a {name}', { name: p.name }) : t('Voltar a ouvir {name}', { name: p.name })} icon={v ? Volume2 : VolumeX} aria-pressed={!v} onClick={() => setVoice(p.id, v ? 0 : 100)} /></Line></Line>{soft && <Range label={t('Volume de {name}', { name: p.name })} min={0} max={100} step={5} value={v} aria-valuetext={`${v}%`} onChange={(e) => setVoice(p.id, Number(e.target.value))} />}</Stack>; })}</Stack></Dialog>;
}
