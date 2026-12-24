import * as stylex from '@stylexjs/stylex';
import { CalendarDays, CalendarPlus, Clock, Download, Globe, MapPin, Pencil, Radio, Share2, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { EventView } from '../../core/types';
import { useDo, useGet } from '../api/queries';
import { openEventForm } from '../features/event-form';
import { Aside, PersonRow } from '../features/people';
import { pickPeople } from '../features/pick';
import { Columns, Failed } from '../features/PostList';
import { openShareLink } from '../features/ShareDialog';
import { openComposer } from '../layout/composer-state';
import { Page } from '../layout/Page';
import { locale, t } from '../lib/i18n';
import { absolute, download, firstName, fullDate, plural } from '../lib/util';
import { bp, c, font } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Empty, Go, Heading, Icon, Segments } from '../ui/controls';
import { Line, Menu, Pad, Stack, Tag, Text } from '../ui/kit';
import { Rich } from '../ui/Rich';
import { RowsSkeleton } from '../ui/Skeleton';

const s = stylex.create({
  row: { display: 'flex', gap: { default: 20, [bp.phone]: 14 }, alignItems: 'center', paddingBlock: 18, paddingInline: { default: 24, [bp.phone]: 16 }, borderTopWidth: { default: 1, ':first-child': 0 }, borderTopStyle: 'solid', borderTopColor: c.rule, flexWrap: 'wrap' }, date: { flexShrink: 0, width: 58, textAlign: 'center' }, day: { display: 'block', fontFamily: font.figures, fontSize: 40, lineHeight: 0.95 }, month: { display: 'block', fontSize: 13, fontWeight: 650, color: c.muted }, body: { flexGrow: 1, flexBasis: 200, display: 'grid', gap: 2 }, name: { fontWeight: 750, fontSize: 17, textDecorationLine: { default: 'none', ':hover': 'underline' } }, gone: { textDecorationLine: 'line-through', color: c.muted }, fact: { display: 'flex', gap: 12, alignItems: 'flex-start', fontSize: 15 },
});
export function Rsvp({ e, small }: { e: EventView; small?: boolean }) { const go = useDo('rsvp', { also: ['posts'] }), past = (e.until ?? e.at + 3 * 36e5) < Date.now(); if (e.cancelled || past) return <Tag>{e.cancelled ? t('Cancelado') : t('Já passou')}</Tag>; return <div style={{ minWidth: small ? 0 : 260 }}><Segments label={t('Vais a {name}?', { name: e.name })} value={e.mine} onChange={(k) => { if (k === 'vou' || k === 'talvez' || k === 'nao') go.mutate({ id: e.id, state: k }); }} options={[['vou', t('Vou')], ['talvez', t('Talvez')], ['nao', t('Não vou')]]} /></div>; }
export const EventRow = ({ e }: { e: EventView }) => { const d = new Date(e.at); return <li {...stylex.props(s.row)}><time dateTime={d.toISOString()} {...stylex.props(s.date)}><span {...stylex.props(s.day)}>{d.getDate()}</span><span {...stylex.props(s.month)}>{d.toLocaleDateString(locale, { month: 'short' })}</span></time><div {...stylex.props(s.body)}><Go to={`/eventos/${e.id}`} style={[s.name, e.cancelled && s.gone]}>{e.name}</Go><Text kind="muted">{d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}{e.place && ` · ${e.place}`}{e.group && ` · ${e.group.name}`}</Text><Text kind="small">{plural(e.going, 'pessoa vai', 'pessoas vão')}{e.friends.length > 0 && ` · ${e.friends.map((p) => firstName(p.name)).join(', ')}`}</Text></div><Rsvp e={e} small /></li>; };
export function EventList({ when, group }: { when?: 'futuros' | 'meus' | 'passados'; group?: string }) { const { data } = useGet('getEvents', { ...(when && { when }), ...(group && { group }) }); return <Card>{!data ? <RowsSkeleton /> : data.length ? <ul>{data.map((e) => <EventRow key={e.id} e={e} />)}</ul> : <Empty icon={CalendarDays} title={when === 'passados' ? t('Nada para trás') : t('Nada marcado')}>{t('Quando alguém marcar um encontro, aparece aqui.')}</Empty>}</Card>; }
export default function Events() { const [tab, setTab] = useState<'futuros' | 'meus' | 'passados'>('futuros'), navigate = useNavigate(); return <Page title={t('Eventos')} sub={t('Encontros dos teus amigos e comunidades')} actions={<Button variant="primary" icon={CalendarPlus} onClick={() => openEventForm({ done: (id) => void navigate(`/eventos/${id}`) })}>{t('Criar evento')}</Button>} tabs={[{ id: 'futuros', label: t('Próximos'), icon: CalendarDays }, { id: 'meus', label: t('Os meus') }, { id: 'passados', label: t('Passados') }]} tab={tab} onTab={setTab}><Columns side={<Aside />}><EventList when={tab} /></Columns></Page>; }
const ics = (e: EventView) => { const z = (n: number) => new Date(n).toISOString().replace(/[-:]|\.\d{3}/g, ''), x = (k: string) => k.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n'); return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Largo//PT', 'BEGIN:VEVENT', `UID:${e.id}@largo`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(e.at)}`, `DTEND:${z(e.until ?? e.at + 2 * 36e5)}`, `SUMMARY:${x(e.name)}`, `LOCATION:${x(e.place || e.url || '')}`, `DESCRIPTION:${x(e.about)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'); };
export function EventPage() {
  const id = useParams().id!, { data: e, error } = useGet('getEvent', { id }), invite = useDo('inviteToEvent', { ok: t('Convites enviados.') }), cancel = useDo('cancelEvent', { also: ['posts'] });
  if (error) return <Page title={t('Evento')}><Failed error={error} /></Page>; if (!e) return <Page title={t('Evento')}><RowsSkeleton /></Page>;
  const groups = [['vou', t('Vão')], ['talvez', t('Talvez')], ['convidado', t('Convidados')]] as const;
  return (
    <Page title={e.name} trail={[[t('Eventos'), '/eventos'], ...(e.group ? [[e.group.name, `/grupos/${e.group.id}`] as [string, string]] : [])]} sub={fullDate(e.at)} actions={<><Rsvp e={e} /><Menu label={t('Opções do evento')} items={[!e.cancelled && { label: t('Convidar amigos'), icon: UserPlus, run: () => pickPeople({ title: t('Convidar para {name}', { name: e.name }), yes: t('Convidar'), min: 1, onDone: (who) => invite.mutate({ id, who }) }) }, { label: t('Partilhar'), icon: Share2, run: () => openShareLink(absolute(`/eventos/${id}`), e.name) }, { label: t('Publicar sobre isto'), icon: Radio, run: () => openComposer('evento', { event: { id, name: e.name } }) }, { label: t('Pôr no meu calendário'), icon: Download, run: () => download(`${e.name}.ics`, new Blob([ics(e)], { type: 'text/calendar' })) }, e.canEdit && !e.cancelled && { label: t('Editar'), icon: Pencil, run: () => openEventForm({ event: e }) }, e.canEdit && !e.cancelled && { label: t('Cancelar evento'), icon: X, danger: true, run: async () => { if (await ask({ title: t('Cancelar o evento?'), text: t('Quem ia é avisado.'), yes: t('Cancelar evento'), no: t('Voltar'), danger: true })) cancel.mutate({ id }); } }]} /></>}>
      <Columns side={<Aside />}>
        <Card><Pad><Stack gap={16}>{e.cancelled && <Tag>{t('Cancelado')}</Tag>}<span {...stylex.props(s.fact)}><Icon as={Clock} /><span>{fullDate(e.at)}{e.until && ` · ${t('até {when}', { when: fullDate(e.until) })}`}</span></span>{e.place && <span {...stylex.props(s.fact)}><Icon as={MapPin} /><a href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(e.place)}`} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'underline' }}>{e.place}</a></span>}{e.url && <span {...stylex.props(s.fact)}><Icon as={Globe} /><a href={e.url} target="_blank" rel="noopener noreferrer nofollow" style={{ textDecoration: 'underline' }}>{e.url}</a></span>}<Line gap={12}><Avatar who={e.host} size={40} /><Text>{t('Organizado por')} <Go to={`/perfil/${e.host.handle}`}><strong>{e.host.name}</strong></Go>{e.group && <> · <Go to={`/grupos/${e.group.id}`}><strong>{e.group.name}</strong></Go></>}</Text></Line>{e.about && <Text><Rich text={e.about} /></Text>}</Stack></Pad></Card>
        {groups.map(([k, label]) => { const l = e.guests.filter((g) => g.state === k); return l.length > 0 && <Card key={k}><Pad><Heading>{label} ({l.length})</Heading></Pad><ul>{l.map((g) => <PersonRow key={g.person.id} who={g.person} />)}</ul></Card>; })}
      </Columns>
    </Page>
  );
}
