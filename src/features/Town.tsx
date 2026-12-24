import * as stylex from '@stylexjs/stylex';
import { MapPin } from 'lucide-react';
import { useState } from 'react';
import { useDo, useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { bp } from '../theme/tokens.stylex';
import { Button, Card, Field, Heading } from '../ui/controls';
import { Menu } from '../ui/kit';
import { RowsSkeleton } from '../ui/Skeleton';
import { EventCard } from './PostCard';
import { PersonCard, Rail } from './people';
import { Feed } from './PostList';

const s = stylex.create({
  part: { display: 'grid', gap: 14, paddingBlock: 20 }, pad: { display: 'grid', gap: 14, paddingInline: { default: 24, [bp.phone]: 16 } }, form: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10 }, grow: { flexGrow: 1 },
});
/** Quem escreve de onde é passa a ver o que lá se passa. */
function Ask({ places, go }: { places: string[]; go: (city: string) => void }) {
  const [city, set] = useState(''), save = useDo('updateProfile', { also: ['people'], done: () => go(city.trim()) });
  return <Card style={s.part}><div {...stylex.props(s.pad)}><Heading small>{t('De onde és?')}</Heading><p>{t('Mostramos-te pessoas, encontros e publicações da mesma terra, cá dentro ou lá fora. Fica escrita no teu perfil.')}</p>
    <form onSubmit={(e) => { e.preventDefault(); if (city.trim()) save.mutate({ city: city.trim() }); }} {...stylex.props(s.form)}><Field label={t('A tua terra')} value={city} maxLength={60} list="terras" style={s.grow} onChange={(e) => set(e.target.value)} /><datalist id="terras">{places.map((p) => <option key={p} value={p} />)}</datalist><Button type="submit" variant="primary" disabled={!city.trim() || save.isPending}>{t('Guardar')}</Button></form></div></Card>;
}
/** O separador Perto: a tua terra, ou outra que escolhas. */
export function Town() {
  const [pick, set] = useState(''), { data } = useGet('getNear', { ...(pick && { city: pick }) });
  if (!data) return <Card><RowsSkeleton /></Card>; if (!data.city) return <Ask places={data.places} go={set} />;
  const places = data.places.filter((p) => p !== data.city);
  return <>
    <Card label={data.city} style={s.part}>
      <div {...stylex.props(s.pad)}><Heading action={places.length > 0 && <Menu label={t('Ver outra terra')} icon={MapPin} items={places.map((p) => ({ label: p, run: () => set(p) }))} />}>{data.city}</Heading>{!data.people.length && <p>{t('Ainda não há mais ninguém daqui. Convida quem conheces.')}</p>}</div>
      {data.people.length > 0 && <Rail>{data.people.map((p) => <PersonCard key={p.id} who={p} rail />)}</Rail>}
      {data.events.length > 0 && <div {...stylex.props(s.pad)}><Heading small>{t('Encontros')}</Heading>{data.events.map((e) => <EventCard key={e.id} event={e} />)}</div>}
    </Card>
    <Feed key={data.city} scope={`perto:${data.city}`} />
  </>;
}
