// Cápsulas do tempo: fecham-se hoje e só se abrem no dia marcado, também para quem as fez.
import * as stylex from '@stylexjs/stylex';
import { When } from '../ui/When';
import { ImagePlus, Lock, LockOpen, LogOut, PackagePlus, Plus, UsersRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { MediaUse, Person } from '../../core/types';
import type { Out } from '../api/backend';
import { useDo, useGet } from '../api/queries';
import { locale, t } from '../lib/i18n';
import { firstName, plural, toLocal } from '../lib/util';
import { ask } from '../ui/ask';
import { deckTheme } from '../theme/themes';
import { Area, Avatar, Button, Card, Empty, Field, Heading, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, Line, Menu, Pad, Progress, Stack, Tag, Text, Wrong } from '../ui/kit';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { Failed } from './PostList';
import { pickPeople } from './pick';
import { INK } from './ink';
import { Shots, useUpload } from './shared';
import './capsulas.css';

type Capsule = Out<'getCapsules'>[number];
const when = (at: number) => new Date(at).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
/** Daqui a quanto tempo, sempre às nove da manhã desse dia. */
const ahead = (k: string) => { const d = new Date(); if (k === 'mes') d.setMonth(d.getMonth() + 1); else if (k === 'meio') d.setMonth(d.getMonth() + 6); else d.setFullYear(d.getFullYear() + (k === 'cinco' ? 5 : 1)); return toLocal(+d).slice(0, 10); };
export const openCapsule = (c?: Capsule) => show((close) => <Form c={c} onClose={close} />);
function Form({ c, onClose }: { c?: Capsule | undefined; onClose: () => void }) {
  const [title, setTitle] = useState(''), [text, setText] = useState(''), [span, setSpan] = useState('ano'), [date, setDate] = useState(() => ahead('ano')), [who, setWho] = useState<Person[]>([]), [media, setMedia] = useState<MediaUse[]>([]), [error, setError] = useState(''), [busy, choose] = useUpload(10);
  const o = { quiet: true, done: onClose, ok: t('Guardado. Só se abre no dia marcado.') }, make = useDo('saveCapsule', o), add = useDo('addToCapsule', o), bad = { onError: (e: Error) => setError(e.message) }, ready = (!!text.trim() || media.length > 0) && !busy && !make.isPending && !add.isPending && (!!c || (!!title.trim() && !!date));
  const go = (e: FormEvent) => { e.preventDefault(); setError(''); if (c) add.mutate({ id: c.id, text: text.trim(), media }, bad); else make.mutate({ title: title.trim(), open: new Date(`${date}T09:00`).getTime(), with: who.map((p) => p.id), text: text.trim(), media }, bad); };
  return <Dialog title={c ? t('Juntar a {name}', { name: c.title }) : t('Nova cápsula do tempo')} onClose={onClose} foot={<Button type="submit" form="capsula" variant="primary" icon={Lock} disabled={!ready}>{t('Fechar a cápsula')}</Button>}><form id="capsula" onSubmit={go}><Stack gap={12}>
    {!c && <Field label={t('Nome')} required maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} />}
    <Area label={t('O que queres lembrar?')} rows={5} maxLength={3000} value={text} onChange={(e) => setText(e.target.value)} />
    <Line gap={8} wrap><Button small icon={ImagePlus} disabled={busy || media.length >= 10} onClick={async () => { const up = await choose(); setMedia((m) => [...m, ...up].slice(0, 10)); }}>{busy ? t('A enviar…') : t('Juntar fotografias')}</Button>{media.length > 0 && <><Text as="span" kind="muted">{plural(media.length, 'ficheiro', 'ficheiros')}</Text><Button small variant="danger" onClick={() => setMedia([])}>{t('Tirar')}</Button></>}</Line>
    {!c && <><Chips label={t('Quando se abre')} value={span} onChange={(k) => { setSpan(k); if (k !== 'data') setDate(ahead(k)); }} options={[['mes', t('Daqui a um mês')], ['meio', t('Seis meses')], ['ano', t('Um ano')], ['cinco', t('Cinco anos')], ['data', t('Outro dia')]]} />
      {span === 'data' ? <When label={t('Dia')} kind="dia" required min={toLocal(Date.now() + 864e5).slice(0, 10)} value={date} onChange={(e) => setDate(e)} /> : <Text kind="muted">{t('Abre a {date}.', { date: when(new Date(`${date}T09:00`).getTime()) })}</Text>}
      <Button icon={UsersRound} onClick={() => pickPeople({ title: t('Com quem?'), yes: t('Escolher'), max: 30, value: who.map((p) => p.id), hint: t('Cada um pode juntar a sua parte até ao dia de abrir.'), onDone: (_, people) => setWho(people) })}>{who.length ? plural(who.length, 'pessoa', 'pessoas') : t('Fazer com os amigos')}</Button></>}
    <Text kind="small">{t('Depois de fechada, ninguém lê o que lá está até ao dia, nem tu.')}</Text><Wrong>{error}</Wrong>
  </Stack></form></Dialog>;
}
export function Capsules({ at }: { at?: string | undefined }) {
  const { data, error } = useGet('getCapsules'); if (error) return <Failed error={error} />; if (!data) return <Card><RowsSkeleton /></Card>;
  if (!data.length) return <Card><Empty icon={PackagePlus} title={t('Ainda não há cápsulas')} action={<Button variant="primary" icon={Plus} onClick={() => openCapsule()}>{t('Criar cápsula')}</Button>}>{t('Escreve hoje e descobre daqui a uns meses ou anos, a sós ou com amigos.')}</Empty></Card>;
  const list = [...data].sort((a, b) => Number(b.id === at) - Number(a.id === at)), shut = list.filter((c) => !c.opened);
  return <><Card><Pad><Heading action={<Button variant="primary" small icon={Plus} onClick={() => openCapsule()}>{t('Criar cápsula')}</Button>}>{t('Cápsulas do tempo')}</Heading></Pad></Card>{shut.length > 0 && <div className="y-capsulas">{shut.map((c) => <Shut key={c.id} c={c} />)}</div>}{list.filter((c) => c.opened).map((c) => <One key={c.id} c={c} />)}</>;
}
const Leave = ({ c }: { c: Capsule }) => { const leave = useDo('leaveCapsule'), n = c.with.length + 1; return <Menu label={t('Opções da cápsula')} items={[{ label: n > 1 ? t('Sair da cápsula') : t('Apagar cápsula'), icon: LogOut, danger: true, run: async () => { if (await ask({ title: n > 1 ? t('Sair da cápsula?') : t('Apagar cápsula?'), text: t('O que lá puseste desaparece.'), yes: n > 1 ? t('Sair') : t('Apagar'), danger: true })) leave.mutate({ id: c.id }); } }]} />; };
/** Fechada: destacada, com o tempo que falta em grande e quem já lá pôs alguma coisa. */
function Shut({ c }: { c: Capsule }) {
  const days = Math.max(1, Math.ceil((c.open - Date.now()) / 864e5)), months = Math.round(days / 30.4), [n, word] = days < 60 ? [days, days === 1 ? 'dia' : 'dias'] : months < 24 ? [months, 'meses'] : [Math.round(days / 365), 'anos'];
  return <section aria-label={c.title} className={`y-capsula ${stylex.props(deckTheme).className ?? ''}`} style={INK}><header><span aria-hidden><Icon as={Lock} size={20} /></span>{t('Abre a {date}', { date: when(c.open) })}</header><div className="y-opcoes"><Leave c={c} /></div>
    <p className="y-conta"><b>{n}</b>{t(word)}</p>
    <footer><div><h2>{c.title}</h2><p>{c.from.length ? t('Já lá está alguma coisa de {names}.', { names: c.from.map((p) => (p.friendship === 'eu' ? t('ti') : firstName(p.name))).join(', ') }) : t('Ainda não tem nada.')}</p></div><Progress label={t('Tempo que já passou')} value={(Date.now() - c.at) / (c.open - c.at)} /><Button full icon={Plus} onClick={() => openCapsule(c)}>{c.added ? t('Juntar mais') : t('Juntar a tua parte')}</Button></footer></section>;
}
/** Aberta: a data em que abriu e o que cada um lá deixou. */
function One({ c }: { c: Capsule }) {
  return <Card label={c.title}><Pad><Stack gap={12}><Heading small action={<Leave c={c} />}>{c.title}</Heading><Line><Tag icon={LockOpen}>{t('Abriu a {date}', { date: when(c.open) })}</Tag></Line>
    {c.parts.map((p) => <Stack key={p.id} gap={8}><Line gap={8}><Avatar who={p.person} size={40} /><span><Text as="strong" kind="strong">{p.person.name}</Text><Text as="span" kind="small">{t('Escrito a {date}', { date: when(p.at) })}</Text></span></Line>{p.text && <Text>{p.text}</Text>}{p.media.length > 0 && <Shots list={p.media.map((media) => ({ media, by: p.person }))} />}</Stack>)}
  </Stack></Pad></Card>;
}
