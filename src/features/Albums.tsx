// Álbuns a várias mãos: cada um junta as suas fotografias e só mexe nas suas.
import * as stylex from '@stylexjs/stylex';
import { Film, ImagePlus, Images, ListChecks, LogOut, Pencil, Plus, Trash2, UsersRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { MediaUse, Person } from '../../core/types';
import type { Out } from '../api/backend';
import { useDo, useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { firstName, plural } from '../lib/util';
import { ask } from '../ui/ask';
import { Button, Card, Empty, Field, Go, GoButton, Heading, PAPERS } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Grid, Line, Menu, Pad, Stack, Text } from '../ui/kit';
import { Photo } from '../ui/media';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { Faces } from '../ui/Faces';
import { Failed } from './PostList';
import { openFilm } from './Filmstrip';
import { pickPeople } from './pick';
import { PickBar } from './PickBar';
import { saveMedia } from '../ui/save-media';
import { toast } from '../ui/toast';
import { INK } from './ink';
import { useUpload } from './shared';
import { Capa, Faltam, Ideias, legendar, Maos, Parede } from './pessoas/Album';

type Album = Out<'getAlbums'>[number];
const s = stylex.create({ cover: { position: 'relative', aspectRatio: '1', overflow: 'hidden', borderRadius: 16 }, blank: { display: 'grid', placeItems: 'center' }, mosaic: { display: 'grid', gap: 2, gridTemplateColumns: 'minmax(0, 1fr)', gridAutoRows: 'minmax(0, 1fr)' }, two: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }, three: { gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)' }, part: { minHeight: 0, overflow: 'hidden' }, tall: { gridRow: 'span 2' }, crew: { position: 'absolute', left: 8, bottom: 8 } });
/** A capa mostra até três fotografias, a escolhida em grande, e quem as junta. */
const Front = ({ a, bare }: { a: Album; /** Sem as caras: já vêm ao lado do nome. */ bare?: boolean }) => { const l = a.cover.slice(0, 3); return <span {...stylex.props(s.cover, s.mosaic, l.length === 2 && s.two, l.length > 2 && s.three)}>{l.map((id, i) => <span key={id} {...stylex.props(s.part, l.length > 2 && !i && s.tall)}><Photo id={id} /></span>)}{!bare && a.with.length > 0 && <span {...stylex.props(s.crew)}><Faces who={[a.owner, ...a.with].slice(0, 3)} size={24} /></span>}</span>; };
export const openAlbum = (o: { old?: Album; name?: string; group?: string; who?: Person[]; done?: (id: string) => void } = {}) => show((close) => <Form {...o} onClose={close} />);
function Form({ old, name: title, group, who: first, done, onClose }: { old?: Album; name?: string; group?: string; who?: Person[]; done?: (id: string) => void; onClose: () => void }) {
  const [name, setName] = useState(old?.name ?? title ?? ''), [about, setAbout] = useState(old?.about ?? ''), [who, setWho] = useState(old?.with ?? first ?? []), save = useDo('saveAlbum', { done: (r) => { onClose(); done?.(r.id); } }), shared = group ?? old?.group?.id;
  return <Dialog title={old ? t('Editar álbum') : t('Novo álbum')} onClose={onClose} foot={<Button type="submit" form="album" variant="yes" disabled={!name.trim() || save.isPending}>{old ? t('Guardar') : t('Criar')}</Button>}><form id="album" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate({ name: name.trim(), about: about.trim(), ...(old ? { id: old.id } : group && { group }), ...(!shared && { with: who.map((p) => p.id) }) }); }}><Stack gap={16}>
    <Field label={t('Nome')} required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /><Field label={t('De que é')} maxLength={200} value={about} onChange={(e) => setAbout(e.target.value)} />
    {shared ? <Text kind="muted">{t('Toda a comunidade vê e pode juntar fotografias.')}</Text> : <><Button icon={UsersRound} onClick={() => pickPeople({ title: t('Com quem?'), yes: t('Escolher'), max: 50, value: who.map((p) => p.id), hint: t('Quem escolheres vê o álbum todo e pode juntar as suas fotografias.'), onDone: (ids, people) => setWho([...people, ...who.filter((p) => ids.includes(p.id) && !people.some((k) => k.id === p.id))]) })}>{who.length ? plural(who.length, 'pessoa', 'pessoas') : t('Convidar amigos')}</Button><Text kind="small">{t('Mais ninguém o vê.')}</Text></>}
  </Stack></form></Dialog>;
}
/** Quantas fotografias tem e com quem é. */
const about = (a: Album) => [a.count ? plural(a.count, 'fotografia', 'fotografias') : t('À espera da primeira fotografia'), a.group?.name ?? ((mates) => (mates.length ? t('com {name}', { name: mates.slice(0, 2).map((p) => firstName(p.name)).join(', ') }) : undefined))([a.owner, ...a.with].filter((p) => p.friendship !== 'eu'))].filter(Boolean).join(', ');
export function Albums({ group, open }: { group?: string; open: (id: string) => void }) {
  const { data, error } = useGet('getAlbums', { ...(group && { group }) }), make = (name?: string) => openAlbum({ ...(group && { group }), ...(name && { name }), done: open }), [top, rest] = data?.[0]?.cover.length ? [data[0], data.slice(1)] : [undefined, data ?? []]; if (error) return <Failed error={error} />;
  return <Card>{!data ? <RowsSkeleton /> : !data.length ? <><Empty icon={Images} title={t('Ainda não há álbuns')} action={<Button icon={Plus} onClick={() => make()}>{t('Criar álbum')}</Button>}>{t('Uma viagem, um jantar, a horta ao longo do ano: cada um junta as fotografias que tem.')}</Empty><Pad><Ideias make={make} /></Pad></> : <Pad><Stack gap={16}><Heading action={<Button small icon={Plus} onClick={() => make()}>{t('Criar álbum')}</Button>}>{t('Álbuns')}</Heading>
    {top && <Go to={`/memorias?ver=albuns&id=${top.id}`} className="ps-ultimo"><Front a={top} bare /><span><b>{top.name}</b><small>{about(top)}</small>{top.with.length > 0 && <span><Faces who={[top.owner, ...top.with].slice(0, 5)} of={top.with.length + 1} size={32} /></span>}</span></Go>}
    {rest.length > 0 && <Grid min="150px">{rest.map((a, i) => <Go key={a.id} to={`/memorias?ver=albuns&id=${a.id}`}><Stack gap={8}>{a.cover.length ? <Front a={a} /> : <span {...stylex.props(s.cover, s.blank, PAPERS[i % 6])} data-mar="capa"><Faces who={[a.owner, ...a.with].slice(0, 3)} of={a.with.length + 1} size={48} /></span>}<span><Text as="strong" kind="strong">{a.name}</Text><Text as="span" kind="small">{about(a)}</Text></span></Stack></Go>)}</Grid>}{data.length < 4 && <Ideias make={make} had={data.map((a) => a.name)} />}</Stack></Pad>}</Card>;
}
export function AlbumView({ id, back }: { id: string; back: () => void }) {
  const { data: a, error } = useGet('getAlbum', { id }), add = useDo('addToAlbum', { ok: t('Já lá estão no álbum.') }), drop = useDo('dropFromAlbum'), leave = useDo('leaveAlbum', { done: back }), del = useDo('deleteAlbum', { done: back }), [busy, choose] = useUpload(20), [by, setBy] = useState('todos'), [sort, setSort] = useState<'novas' | 'antigas' | 'pessoa'>('novas'), [on, setOn] = useState<string[]>(), save = useDo('saveAlbum');
  if (error) return <Failed error={error} retry={back} />; if (!a) return <Card><RowsSkeleton /></Card>;
  const up = async () => { const media: MediaUse[] = await choose(), said = media.length ? await legendar(media) : undefined; if (said?.length) add.mutate({ id, media: said }); }, kept = a.photos.filter((p) => by === 'todos' || p.by.id === by), list = sort === 'antigas' ? [...kept].reverse() : sort === 'pessoa' ? [...kept].sort((p, q) => p.by.name.localeCompare(q.by.name, 'pt')) : kept, picked = a.photos.filter((p) => on?.includes(p.media.id)), own = picked.filter((p) => p.by.friendship === 'eu'), still = a.photos.filter((p) => p.media.kind === 'foto');
  return <Card><Capa a={a} tone={a.name.length} action={<Menu label={t('Opções do álbum')} items={[...(a.photos.length > 1 ? ([['novas', 'Mais recentes primeiro'], ['antigas', 'Mais antigas primeiro'], ['pessoa', 'Por pessoa']] as const).map(([k, n]) => ({ label: t(n), on: sort === k, run: () => setSort(k) })) : []), a.photos.length > 0 && { label: t('Escolher fotografias'), note: a.canEdit ? t('Para guardar, apagar ou mudar a capa') : t('Para guardar ou apagar'), icon: ListChecks, run: () => setOn([]) }, a.canEdit && { label: t('Editar álbum'), icon: Pencil, run: () => openAlbum({ old: a }) }, a.with.some((p) => p.friendship === 'eu') && { label: t('Sair do álbum'), icon: LogOut, run: async () => { if (await ask({ title: t('Sair de {name}?', { name: a.name }), text: t('As fotografias que juntaste saem contigo.'), yes: t('Sair'), danger: true })) leave.mutate({ id }); } }, a.canEdit && { label: t('Apagar álbum'), icon: Trash2, danger: true, run: async () => { if (await ask({ title: t('Apagar {name}?', { name: a.name }), text: t('Desaparece para toda a gente, com as fotografias de todos.'), yes: t('Apagar'), danger: true })) del.mutate({ id }); } }]} />} /><Pad><div style={INK}><Stack gap={16}>
    {a.about && <Text>{a.about}</Text>}{a.group && <div><GoButton small to={`/grupos/${a.group.id}`}>{t('Ver comunidade')}</GoButton></div>}
    {(a.canAdd || still.length > 1) && <Line gap={8} wrap>{a.canAdd && <Button variant="primary" icon={ImagePlus} disabled={busy || add.isPending} onClick={() => void up()}>{busy ? t('A enviar…') : t('Juntar fotografias')}</Button>}{still.length > 1 && <Button icon={Film} onClick={() => openFilm(a.name, still.map((p) => ({ media: p.media, by: p.by.name, at: p.at })))}>{t('Ver em filme')}</Button>}</Line>}
    <Maos photos={a.photos} by={by} set={setBy} />
    {a.photos.length ? <Parede list={list.length ? list : a.photos} people={sort === 'pessoa'} pick={on && { on, flip: (k) => setOn(on.includes(k) ? on.filter((x) => x !== k) : [...on, k]) }} /> : <Empty icon={ImagePlus} title={t('Falta a primeira fotografia')}>{a.with.length ? t('Põe uma tua. Quem está no álbum é avisado e junta as que tem.') : t('Põe uma tua. Se quiseres companhia, convida amigos em “Editar álbum”.')}</Empty>}
    <Faltam a={a} />
  </Stack></div></Pad>{on && <PickBar n={on.length}><Button small onClick={() => setOn(undefined)}>{t('Cancelar')}</Button>{a.canEdit && on.length === 1 && picked[0]?.media.kind === 'foto' && <Button small onClick={() => { save.mutate({ id, name: a.name, cover: on[0]! }, { onSuccess: () => toast(t('A capa já é esta.')) }); setOn(undefined); }}>{t('Usar como capa')}</Button>}<Button variant="yes" small disabled={!own.length} onClick={() => { for (const p of own) void saveMedia(p.media.id); setOn(undefined); }}>{t('Guardar as minhas')}</Button><Button small variant="danger" disabled={!picked.some((p) => p.canDrop)} onClick={async () => { const l = picked.filter((p) => p.canDrop); if (!await ask({ title: t('Apagar {n} do álbum?', { n: l.length }), yes: t('Apagar'), danger: true })) return; for (const p of l) await drop.mutateAsync({ id, media: p.media.id }).catch(() => {}); setOn(undefined); }}>{t('Apagar')}</Button></PickBar>}</Card>;
}
