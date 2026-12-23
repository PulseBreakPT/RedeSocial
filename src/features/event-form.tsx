import { useState, type FormEvent } from 'react';
import type { EventView } from '../../core/types';
import type { In } from '../api/backend';
import { useDo } from '../api/queries';
import { t } from '../lib/i18n';
import { toLocal } from '../lib/util';
import { Area, Button, Field } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Select, Stack, Wrong } from '../ui/kit';
import { show } from '../ui/modal';

export const openEventForm = (o: { event?: EventView; group?: { id: string; name: string } | undefined; done?: (id: string) => void }) => show((close) => <EventForm {...o} onClose={close} />);
function EventForm({ event: e, group, done, onClose }: { event?: EventView; group?: { id: string; name: string } | undefined; done?: (id: string) => void; onClose: () => void }) {
  const soon = new Date(); soon.setDate(soon.getDate() + 7); soon.setHours(18, 0, 0, 0); const g = group ?? e?.group, [f, setF] = useState({ name: e?.name ?? '', about: e?.about ?? '', at: toLocal(e?.at ?? soon.getTime()), until: e?.until ? toLocal(e.until) : '', place: e?.place ?? '', url: e?.url ?? '', audience: (e?.audience ?? (g ? 'grupo' : 'amigos')) as In<'saveEvent'>['audience'] }), [error, setError] = useState(''), set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x }));
  const save = useDo('saveEvent', { quiet: true, also: ['posts'], done: (r) => { onClose(); done?.(r.id); } });
  const go = (x: FormEvent) => { x.preventDefault(); setError(''); const at = new Date(f.at).getTime(), until = f.until ? new Date(f.until).getTime() : undefined; if (until && until <= at) return setError(t('O fim tem de ser depois do início.')); save.mutate({ ...(e && { id: e.id }), name: f.name, about: f.about, at, place: f.place, audience: f.audience, tone: e?.tone ?? 0, ...(until && { until }), ...(f.url.trim() && { url: /^https?:/.test(f.url) ? f.url : `https://${f.url}` }), ...(g && { group: g.id }) }, { onError: (k) => setError(t(k.message)) }); };
  return <Dialog title={e ? t('Editar evento') : t('Novo evento')} onClose={onClose} foot={<><Button onClick={onClose}>{t('Cancelar')}</Button><Button type="submit" form="evento" variant="primary" disabled={save.isPending}>{e ? t('Guardar') : t('Criar')}</Button></>}><form id="evento" onSubmit={go}><Stack gap={18}><Field label={t('Nome')} required minLength={3} maxLength={80} value={f.name} onChange={(k) => set({ name: k.target.value })} /><Field label={t('Começa')} type="datetime-local" required value={f.at} onChange={(k) => set({ at: k.target.value })} /><Field label={t('Acaba (opcional)')} type="datetime-local" value={f.until} onChange={(k) => set({ until: k.target.value })} /><Field label={t('Onde')} maxLength={120} value={f.place} onChange={(k) => set({ place: k.target.value })} /><Field label={t('Ligação, se for online')} maxLength={300} value={f.url} onChange={(k) => set({ url: k.target.value })} /><Area label={t('Do que se trata')} maxLength={1500} value={f.about} onChange={(k) => set({ about: k.target.value })} />{!g && <Select label={t('Quem pode ver')} value={f.audience} onChange={(audience) => set({ audience })} options={[['amigos', t('Amigos')], ['publico', t('Toda a gente')]]} />}<Wrong>{error}</Wrong></Stack></form></Dialog>;
}
