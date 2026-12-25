// Vou à terra: dizer aos amigos em que dias se está numa terra, para se juntarem.
import { Luggage } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { UserRow } from '../../core/types';
import { useDo } from '../api/queries';
import { t } from '../lib/i18n';
import { toLocal } from '../lib/util';
import { Button, Field } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Line, Stack, Text, Wrong } from '../ui/kit';
import { show } from '../ui/modal';
import { CityField } from './CityField';
import { between } from './gather';

type Trip = UserRow['trip'];
const today = () => toLocal(Date.now()).slice(0, 10);
function TripForm({ trip, city: start = '', onClose }: { trip?: Trip | null; city?: string; onClose: () => void }) {
  const [f, setF] = useState({ city: trip?.city ?? start, from: trip?.from ?? '', to: trip?.to ?? '' }), [error, setError] = useState(''), set = (k: Partial<typeof f>) => setF((o) => ({ ...o, ...k })), save = useDo('setTrip', { quiet: true, also: ['me'], ok: t('Os teus amigos já podem ver.'), done: onClose });
  const go = (e: FormEvent) => { e.preventDefault(); setError(''); save.mutate({ city: f.city.trim(), from: f.from, to: f.to || f.from }, { onError: (k) => setError(k.message) }); };
  return <Dialog title={t('Vou à terra')} onClose={onClose} foot={<>{trip && <Button variant="danger" onClick={() => save.mutate({})}>{t('Já não vou')}</Button>}<Button type="submit" form="ida" variant="primary" disabled={save.isPending || !f.city.trim() || !f.from}>{t('Dizer aos amigos')}</Button></>}>
    <form id="ida" onSubmit={go}><Stack gap={24}><Text>{t('Só os teus amigos veem. Avisamos quem lá vive e quem lá vai estar nos mesmos dias.')}</Text><CityField label={t('Para onde')} value={f.city} onChange={(city) => set({ city })} /><Line gap={12}><Field label={t('Chegas')} type="date" required min={trip ? undefined : today()} value={f.from} onChange={(e) => set({ from: e.target.value, ...(f.to && f.to < e.target.value && { to: e.target.value }) })} /><Field label={t('Vais embora')} type="date" min={f.from || today()} value={f.to} onChange={(e) => set({ to: e.target.value })} /></Line><Wrong>{error && t(error)}</Wrong></Stack></form>
  </Dialog>;
}
export const openTrip = (trip?: Trip | null, city?: string) => show((close) => <TripForm trip={trip ?? null} {...(city && { city })} onClose={close} />);
/** A tua ida, se já a disseste; senão, o convite para a dizer. */
export const MyTrip = ({ trip, city }: { trip?: Trip | null | undefined; city?: string | undefined }) => <Button small icon={Luggage} onClick={() => openTrip(trip, city)}>{trip ? `${trip.city}, ${between(trip.from, trip.to)}` : t('Vou à terra')}</Button>;
