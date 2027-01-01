// Os momentos de um álbum: cada um junta as fotografias de uma parte, com o dia e o sítio, e vê-se também no mapa.
import { MapPin, MapPinOff, Pencil, Plus, Trash2, type LucideIcon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { Out } from '../api/backend';
import { useDo, useMe } from '../api/queries';
import { locale, t } from '../lib/i18n';
import { plural } from '../lib/util';
import { ask } from '../ui/ask';
import { Button, Field, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Line, Menu, Stack, Text } from '../ui/kit';
import { MapView } from '../ui/Map';
import { Photo } from '../ui/media';
import { show } from '../ui/modal';
import { When } from '../ui/When';
import { INK } from './ink';
import './momentos-album.css';

type Album = Out<'getAlbum'>; export type Moment = Album['moments'][number]; type Point = { lat: number; lng: number };
const dated = (day: string) => new Date(`${day}T12:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
export const openMoment = (album: string, old?: Moment, photos?: string[], done?: () => void) => show((close) => <Form album={album} old={old} photos={photos} done={done} onClose={close} />);
function Form({ album, old, photos, done, onClose }: { album: string; old?: Moment | undefined; photos?: string[] | undefined; done?: (() => void) | undefined; onClose: () => void }) {
  const me = useMe(), [name, setName] = useState(old?.name ?? ''), [day, setDay] = useState(old?.day ?? ''), [place, setPlace] = useState(old?.place ?? ''), [spot, setSpot] = useState<Point | undefined>(old?.lat !== undefined ? { lat: old.lat, lng: old.lng! } : undefined), [map, setMap] = useState(false);
  const save = useDo('saveMoment', { done: () => { onClose(); done?.(); } }), go = (e: FormEvent) => { e.preventDefault(); save.mutate({ album, name: name.trim(), ...(old && { id: old.id }), ...(day && { day }), ...(place.trim() && { place: place.trim() }), ...(spot && { spot }), ...(photos && { photos }) }); };
  return <Dialog title={old ? t('Editar momento') : t('Novo momento')} onClose={onClose} foot={<Button type="submit" form="momento" variant="primary" disabled={!name.trim() || save.isPending}>{old ? t('Guardar') : t('Criar')}</Button>}><form id="momento" onSubmit={go}><Stack gap={12}>
    <Field label={t('Nome')} required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} hint={t('A viagem de ida, a praia, o jantar…')} /><When label={t('Dia (opcional)')} kind="dia" value={day} onChange={setDay} />
    {!me.minor && <><Field label={t('Sítio (opcional)')} maxLength={60} value={place} onChange={(e) => setPlace(e.target.value)} />
      {map ? <><MapView height="280px" zoom={13} maxZoom={16} spots={spot ? [{ id: 'aqui', ...spot, label: place || t('Aqui'), draw: <span className="am-alfinete"><Icon as={MapPin} size={20} /></span> }] : []} onPick={(lat, lng) => setSpot({ lat, lng })} /><Text kind="small">{t('Toca no mapa para marcar. Fica só a zona, nunca a porta.')}</Text></> : <Text kind="small">{t('O mapa vem do OpenStreetMap, que fica a saber a zona que estás a ver.')}</Text>}
      <Line gap={8} wrap>{!map && <Button small icon={MapPin} onClick={() => setMap(true)}>{spot ? t('Mudar no mapa') : t('Marcar no mapa')}</Button>}{spot && <Button small icon={MapPinOff} onClick={() => setSpot(undefined)}>{t('Tirar do mapa')}</Button>}</Line></>}
  </Stack></form></Dialog>;
}
/** O cabeçalho de um momento, por cima das suas fotografias. */
export function Cabeca({ album, m, n, pick }: { album: string; m: Moment; n: number; pick: () => void }) {
  const drop = useDo('dropMoment');
  return <header className="am-cabeca" id={`momento-${m.id}`} style={INK}><div><h3>{m.name}</h3><p>{[m.day && dated(m.day), m.place, plural(n, 'fotografia', 'fotografias')].filter(Boolean).join(', ')}</p></div>
    {m.canEdit && <Menu label={t('Opções de {name}', { name: m.name })} items={[{ label: t('Editar momento'), icon: Pencil, run: () => openMoment(album, m) }, { label: t('Escolher fotografias'), icon: Plus, run: pick }, { label: t('Desfazer momento'), note: t('As fotografias ficam no álbum'), icon: Trash2, danger: true, run: async () => { if (await ask({ title: t('Desfazer {name}?', { name: m.name }), text: t('As fotografias ficam no álbum, só deixam de estar juntas.'), yes: t('Desfazer'), danger: true })) drop.mutate({ album, id: m.id }); } }]} />}</header>;
}
/** Para que momento vão as fotografias escolhidas. */
export const openMove = (album: Album, photos: string[], done: () => void) => show((close) => <Move a={album} photos={photos} done={done} onClose={close} />);
function Move({ a, photos, done, onClose }: { a: Album; photos: string[]; done: () => void; onClose: () => void }) {
  const save = useDo('saveMoment', { done: () => { onClose(); done(); } }), mine = a.moments.filter((m) => m.canEdit), put = (m: Moment) => save.mutate({ album: a.id, id: m.id, name: m.name, photos, ...(m.day && { day: m.day }), ...(m.place && { place: m.place }), ...(m.lat !== undefined && { spot: { lat: m.lat, lng: m.lng! } }) });
  const One = ({ icon, name, sub, run }: { icon: LucideIcon; name: string; sub?: string | undefined; run: () => void }) => <li><button type="button" disabled={save.isPending} onClick={run}><i aria-hidden><Icon as={icon} size={20} /></i><span><b>{name}</b>{sub && <small>{sub}</small>}</span></button></li>;
  return <Dialog title={t('Em que momento?')} onClose={onClose}><ul className="am-lista" style={INK}>{mine.map((m) => <One key={m.id} icon={MapPin} name={m.name} sub={[m.day && dated(m.day), m.place].filter(Boolean).join(', ') || undefined} run={() => put(m)} />)}<One icon={Plus} name={t('Novo momento')} run={() => { onClose(); openMoment(a.id, undefined, photos, done); }} /></ul></Dialog>;
}
/** O álbum no mapa: cada momento mostra a sua primeira fotografia. */
export function NoMapa({ a, open }: { a: Album; open: (id: string) => void }) {
  const spots = a.moments.flatMap((m) => { const shot = a.photos.find((p) => p.moment === m.id && p.media.kind === 'foto'); return m.lat === undefined ? [] : [{ id: m.id, lat: m.lat, lng: m.lng!, label: [m.name, m.place].filter(Boolean).join(', '), draw: <span className="am-pino">{shot ? <Photo id={shot.media.id} /> : <Icon as={MapPin} size={20} />}</span>, onClick: () => open(m.id) }]; });
  return <MapView key={spots.map((k) => `${k.id}:${k.lat}:${k.lng}`).join('|')} height="min(52dvh, 440px)" zoom={13} maxZoom={16} spots={spots} />;
}
