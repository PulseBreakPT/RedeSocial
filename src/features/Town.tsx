import * as stylex from '@stylexjs/stylex';
import { MapPin, MessagesSquare } from 'lucide-react';
import { useState } from 'react';
import { useDo, useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { bp, c } from '../theme/tokens.stylex';
import { Button, Card, Go, Heading, Icon } from '../ui/controls';
import { Menu } from '../ui/kit';
import { RowsSkeleton } from '../ui/Skeleton';
import { EventCard } from './PostCard';
import { CityField } from './CityField';
import { between, openPlan } from './gather';
import { MyTrip } from './Trip';
import { PersonCard, PersonRow, Rail } from './people';
import { Feed } from './PostList';
import { TownWeather } from './Weather';

const s = stylex.create({
  talk: { display: 'flex', alignItems: 'center', gap: 8, width: 'fit-content', minHeight: 44, color: c.link, fontWeight: 600 }, part: { display: 'grid', gap: 12, paddingBlock: 16 }, pad: { display: 'grid', gap: 12, paddingInline: { default: 16, [bp.phone]: 16 } }, form: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }, grow: { flexGrow: 1 },
});
/** Quem escreve de onde é passa a ver o que lá se passa. */
function Ask({ places, go }: { places: string[]; go: (city: string) => void }) {
  const [city, set] = useState(''), save = useDo('updateProfile', { also: ['people'], done: () => go(city.trim()) });
  return <Card style={s.part}><div {...stylex.props(s.pad)}><Heading small>{t('De onde és?')}</Heading><p>{t('Mostramos-te pessoas, encontros e publicações da mesma terra, cá dentro ou lá fora. Quem a vê no perfil és tu que escolhes.')}</p>
    <form onSubmit={(e) => { e.preventDefault(); if (city.trim()) save.mutate({ city: city.trim() }); }} {...stylex.props(s.form)}><CityField label={t('A tua terra')} first={places} value={city} style={s.grow} onChange={set} /><Button type="submit" variant="primary" disabled={!city.trim() || save.isPending}>{t('Guardar')}</Button></form></div></Card>;
}
/** O separador Perto: a tua terra, ou outra que escolhas. */
export function Town() {
  const [pick, set] = useState(''), { data } = useGet('getNear', { ...(pick && { city: pick }) }), local = useGet('getPulse').data?.local;
  if (!data) return <Card><RowsSkeleton /></Card>; if (!data.city) return <Ask places={data.places} go={set} />;
  const places = data.places.filter((p) => p !== data.city);
  return <>
    <Card label={data.city} style={s.part}>
      <div {...stylex.props(s.pad)}><Heading action={places.length > 0 && <Menu label={t('Ver outra terra')} icon={MapPin} items={places.map((p) => ({ label: p, run: () => set(p) }))} />}>{data.city}</Heading><TownWeather city={data.city} />{data.home && local && <Go to={`/etiqueta/${encodeURIComponent(local.tag)}`} style={s.talk}><Icon as={MessagesSquare} size={18} />{t('{n} pessoas daqui estão a falar de #{tag}', { n: local.n, tag: local.tag })}</Go>}{!data.people.length && <p>{t('Ainda não há mais ninguém daqui. Convida quem conheces.')}</p>}<div><MyTrip trip={data.trip} city={data.home ? undefined : data.city} /></div></div>
      {data.people.length > 0 && <Rail>{data.people.map((p) => <PersonCard key={p.id} who={p} rail />)}</Rail>}
      {data.around.length > 0 && <div {...stylex.props(s.pad)}><Heading small>{t('Aqui à volta')}</Heading><div {...stylex.props(s.form)}>{data.around.map((k) => <Button key={k.name} small icon={MapPin} onClick={() => set(k.name)}>{t('{name}, a {km} km', { name: k.name, km: k.km })}</Button>)}</div></div>}
      {data.trips.length > 0 && <div {...stylex.props(s.pad)}><Heading small>{t('Amigos que vão cá estar')}</Heading><ul>{data.trips.map((k) => <PersonRow key={k.person.id} who={k.person} why={between(k.from, k.to)}><Button small onClick={() => openPlan({ who: [k.person], date: +new Date(`${k.from}T17:00`) })}>{t('Combinar')}</Button></PersonRow>)}</ul></div>}
      {data.events.length > 0 && <div {...stylex.props(s.pad)}><Heading small>{t('Encontros')}</Heading>{data.events.map((e) => <EventCard key={e.id} event={e} />)}</div>}
    </Card>
    <Feed key={data.city} scope={`perto:${data.city}`} />
  </>;
}
