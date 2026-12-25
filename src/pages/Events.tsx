import { useView } from '../lib/view';
import * as stylex from '@stylexjs/stylex';
import { CalendarDays, CalendarPlus, Clock, Coffee, Download, Globe, MapPin, MessageCircle, Pencil, Radio, Repeat2, Share2, UserPlus, UsersRound, X } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import type { EventView } from '../../core/types';
import { useDo, useGet } from '../api/queries';
import { NextFeast } from '../features/NextFeast';
import { openEventForm } from '../features/event-form';
import { EVERY, openPlan, seatsLeft } from '../features/gather';
import { Album, Bring, Days, SkyThere } from '../features/Meet';
import { inDays } from '../features/birthdays';
import { Aside, Cards, With } from '../features/people';
import { Mate, Mates } from '../features/rows';
import { pickPeople } from '../features/pick';
import { Columns, Failed } from '../features/PostList';
import { openShareLink } from '../features/ShareDialog';
import { openComposer } from '../layout/composer-state';
import { clashes, running } from '../lib/sense';
import { Page } from '../layout/Page';
import { locale, t } from '../lib/i18n';
import { ics } from '../lib/ics';
import { absolute, download, fullDate, plural } from '../lib/util';
import { deckTheme } from '../theme/themes';
import { bp, c, font } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Empty, Go, GoButton, Heading, Icon, IconButton, reach, Segments } from '../ui/controls';
import { Line, Menu, Pad, Tag, Text } from '../ui/kit';
import { Rich } from '../ui/Rich';
import { RowsSkeleton } from '../ui/Skeleton';

const s = stylex.create({
  map: { textDecorationLine: 'underline' },
  // A data é a imagem do evento: grande no próximo, em azulejo nos outros.
  date: { flexShrink: 0, display: 'grid', alignContent: 'center', justifyItems: 'center', width: 64, height: 68, borderRadius: 14, backgroundColor: c.hover, color: c.ink }, dateBig: { width: { default: 148, [bp.phone]: 84 }, height: { default: 148, [bp.phone]: 88 }, borderRadius: { default: 22, [bp.phone]: 16 }, backgroundColor: c.deck2 },
  day: { fontFamily: font.figures, fontWeight: 600, fontSize: 36, lineHeight: 0.92 }, dayBig: { fontSize: { default: 92, [bp.phone]: 50 } }, month: { fontSize: 12, fontWeight: 650, color: c.muted }, monthBig: { fontSize: { default: 16, [bp.phone]: 13 } },
  lead: { display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', alignItems: 'start', gap: { default: '20px 26px', [bp.phone]: '16px 14px' }, marginTop: { default: 14, [bp.phone]: 12 }, marginInline: { default: 24, [bp.phone]: 16 }, padding: { default: 20, [bp.phone]: 16 }, borderRadius: 22, backgroundColor: c.deck, color: c.ink, boxShadow: `inset 0 0 0 1px ${c.deck2}` }, leadBody: { display: 'grid', justifyItems: 'start', gap: 6 }, leadName: { fontFamily: font.big, fontSize: { default: 34, [bp.phone]: 22 }, fontWeight: 750, lineHeight: 1.1, letterSpacing: '-.05em', textWrap: 'balance' }, leadAct: { gridColumn: { default: '2', [bp.phone]: '1 / -1' }, maxWidth: { default: 320, [bp.phone]: 'none' } },
  item: { display: 'grid', alignContent: 'space-between', gap: 16, padding: 14, borderRadius: 18, borderWidth: 1, borderStyle: 'solid', borderColor: c.edge }, top: { display: 'flex', gap: 14 }, body: { flexGrow: 1, display: 'grid', alignContent: 'start', gap: 2 }, name: { fontWeight: 750, fontSize: 17, lineHeight: 1.25, textDecorationLine: { default: 'none', ':hover': 'underline' } }, gone: { textDecorationLine: 'line-through', color: c.muted }, gap: { height: 14 },
  sheet: { display: 'flex', flexWrap: 'wrap', gap: { default: 24, [bp.phone]: 16 }, alignItems: 'start' }, facts: { flexGrow: 1, flexBasis: 240, display: 'grid', gap: 14 }, fact: { display: 'flex', gap: 12, alignItems: 'flex-start', fontSize: 15 },
});
const daysTo = (at: number) => Math.max(0, Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5)), over = (e: EventView) => e.end < Date.now();
/** O dia em grande. Com vários à escolha, diz quantos são. */
const When = ({ e: { at, days }, big }: { e: EventView; big?: boolean }) => { const d = new Date(at); if (days) return <span {...stylex.props(big && deckTheme, s.date, big && s.dateBig)}><span {...stylex.props(s.day, big && s.dayBig)}>{days.length}</span><span {...stylex.props(s.month, big && s.monthBig)}>{t('dias')}</span></span>; return <time dateTime={d.toISOString()} {...stylex.props(big && deckTheme, s.date, big && s.dateBig)}><span {...stylex.props(s.day, big && s.dayBig)}>{d.getDate()}</span><span {...stylex.props(s.month, big && s.monthBig)}>{d.toLocaleDateString(locale, { month: big ? 'long' : 'short' })}</span></time>; };
const where = (e: EventView, day?: boolean) => [e.days ? t('Dia por escolher') : new Date(e.at).toLocaleString(locale, { ...(day && { weekday: 'long' }), hour: '2-digit', minute: '2-digit' }), e.place, !!e.group && !e.place?.includes(e.group.name) && e.group.name, seatsLeft(e)].filter(Boolean).join(' · ');
export function Rsvp({ e }: { e: EventView }) { const go = useDo('rsvp', { also: ['posts'] }); if (e.cancelled || over(e)) return <div><Tag>{e.cancelled ? t('Cancelado') : t('Já passou')}</Tag></div>; if (e.days) return <GoButton full to={`/eventos/${e.id}`} variant={e.days.some((d) => d.mine) ? 'secondary' : 'primary'}>{e.days.some((d) => d.mine) ? t('Ver os dias') : t('Dizer em que dias posso')}</GoButton>; return <Segments label={t('Vais a {name}?', { name: e.name })} value={e.mine === 'espera' ? 'vou' : e.mine} onChange={(k) => { if (k === 'vou' || k === 'talvez' || k === 'nao') go.mutate({ id: e.id, state: k }); }} options={[['vou', e.queue ? t('{n}.º à espera', { n: e.queue }) : e.free === 0 && e.mine !== 'vou' ? t('Esperar vaga') : t('Vou')], ['talvez', t('Talvez')], ['nao', t('Não vou')]]} />; }
const Going = ({ e, deck }: { e: EventView; deck?: boolean }) => e.friends.length ? <With who={e.friends} of={e.going} say={e.going === 1 ? t('vai') : t('vão')} deck={deck} /> : <Text kind="small">{plural(e.going, 'pessoa vai', 'pessoas vão')}</Text>;
/** Avisa antes de se dizer que sim a duas coisas à mesma hora. */
function Clash({ e }: { e: EventView }) { const { data } = useGet('getEvents', { when: 'meus' }), hit = over(e) || e.mine === 'nao' ? undefined : clashes(e, data ?? [])[0]; return hit ? <Text kind="small">{t('À mesma hora tens')} <Go to={`/eventos/${hit.id}`} style={s.map}>{hit.name}</Go></Text> : null; }
function EventCard({ e }: { e: EventView }) { return <li {...stylex.props(s.item)}><div {...stylex.props(s.top)}><When e={e} /><div {...stylex.props(s.body)}><Go to={`/eventos/${e.id}`} style={[s.name, reach, e.cancelled && s.gone]}>{e.name}</Go><Text kind="muted">{where(e)}</Text><Going e={e} /><Clash e={e} /></div></div><Rsvp e={e} /></li>; }
/** O próximo encontro, em grande. */
const Next = ({ e }: { e: EventView }) => <article data-mar {...stylex.props(deckTheme, s.lead)}><When e={e} big /><div {...stylex.props(s.leadBody)}><Tag blue>{e.days ? t('Escolham o dia') : running(e) ? t('A acontecer agora') : inDays(daysTo(e.at))}</Tag><Go to={`/eventos/${e.id}`} style={s.leadName}>{e.name}</Go><Text kind="muted">{where(e, true)}</Text><Going e={e} deck /><Clash e={e} /></div><div {...stylex.props(s.leadAct)}><Rsvp e={e} /></div></article>;
export function EventList({ when, group }: { when?: 'futuros' | 'meus' | 'passados'; group?: string }) {
  const { data } = useGet('getEvents', { ...(when && { when }), ...(group && { group }) }), next = data?.[0] && !data[0].cancelled && !over(data[0]) ? data[0] : undefined, rest = next ? data!.slice(1) : data;
  return <Card>{!data ? <RowsSkeleton /> : data.length ? <>{next && <Next e={next} />}{!!rest?.length && <><div {...stylex.props(s.gap)} /><Cards wide>{rest.map((e) => <EventCard key={e.id} e={e} />)}</Cards></>}</> : <Empty icon={CalendarDays} title={when === 'passados' ? t('Nada para trás') : t('Nada marcado')} action={when !== 'passados' && !group && <Button icon={Coffee} onClick={() => openPlan()}>{t('Combinar')}</Button>}>{when === 'passados' ? t('Depois de um encontro, as fotografias e quem foi ficam aqui.') : when === 'meus' ? t('Os encontros a que disseres que vais aparecem aqui.') : t('Quando alguém marcar um encontro, aparece aqui.')}</Empty>}</Card>;
}
export default function Events() { const [tab, setTab] = useView<'futuros' | 'meus' | 'passados'>('ver', 'futuros', ['futuros', 'meus', 'passados']), navigate = useNavigate(); return <Page title={t('Eventos')} sub={t('Encontros dos teus amigos e comunidades')} actions={<><IconButton label={t('Criar evento com todos os pormenores')} icon={CalendarPlus} onClick={() => openEventForm({ done: (id) => void navigate(`/eventos/${id}`) })} /><Button variant="primary" icon={Coffee} onClick={() => openPlan()}>{t('Combinar')}</Button></>} tabs={[{ id: 'futuros', label: t('Próximos'), icon: CalendarDays }, { id: 'meus', label: t('Os meus') }, { id: 'passados', label: t('Passados') }]} tab={tab} onTab={setTab}><Columns side={<Aside without="eventos" />}><EventList when={tab} />{tab === 'futuros' && <NextFeast />}</Columns></Page>; }
export function EventPage() {
  const id = useParams().id!, { data: e, error } = useGet('getEvent', { id }), invite = useDo('inviteToEvent', { ok: t('Convites enviados.') }), cancel = useDo('cancelEvent', { also: ['posts'] }), navigate = useNavigate(), talk = useDo('eventChat', { also: ['events'], done: (c) => void navigate(`/mensagens/${c.id}`) });
  if (error) return <Page title={t('Evento')}><Failed error={error} /></Page>; if (!e) return <Page title={t('Evento')}><RowsSkeleton /></Page>;
  const inside = e.host.friendship === 'eu' || ['vou', 'talvez', 'espera'].includes(e.mine), groups = [['vou', t('Vão')], ['espera', t('À espera de vaga')], ['talvez', t('Talvez')], ['convidado', t('Convidados')]] as const;
  return (
    <Page title={e.name} trail={[[t('Eventos'), '/eventos'], ...(e.group ? [[e.group.name, `/grupos/${e.group.id}`] as [string, string]] : [])]} sub={[!e.cancelled && !over(e) && (e.days ? t('Dia por escolher') : running(e) ? t('A acontecer agora') : inDays(daysTo(e.at))), plural(e.going, 'pessoa vai', 'pessoas vão')].filter(Boolean).join(' · ')} actions={<>{!e.days && <Rsvp e={e} />}<Menu label={t('Opções do evento')} items={[!e.cancelled && !over(e) && (e.audience !== 'convidados' || e.canEdit) && { label: t('Convidar amigos'), icon: UserPlus, run: () => pickPeople({ title: t('Convidar para {name}', { name: e.name }), yes: t('Convidar'), min: 1, onDone: (who) => invite.mutate({ id, who }) }) }, { label: t('Partilhar'), icon: Share2, run: () => openShareLink(absolute(`/eventos/${id}`), e.name) }, { label: t('Publicar sobre isto'), icon: Radio, run: () => openComposer('evento', { event: { id, name: e.name } }) }, !e.days && { label: t('Pôr no meu calendário'), icon: Download, run: () => download(`${e.name}.ics`, ics({ ...e, place: e.place || e.url || '' })) }, e.canEdit && !e.cancelled && !over(e) && { label: t('Editar'), icon: Pencil, run: () => openEventForm({ event: e }) }, e.canEdit && !e.cancelled && { label: t('Cancelar evento'), icon: X, danger: true, run: async () => { if (await ask({ title: t('Cancelar o evento?'), text: t('Quem ia é avisado.'), yes: t('Cancelar evento'), no: t('Voltar'), danger: true })) cancel.mutate({ id }); } }]} /></>}>
      <Columns side={<Aside without="eventos" />}>
        <Card><Pad><div {...stylex.props(s.sheet)}><When e={e} big /><div {...stylex.props(s.facts)}>{e.cancelled && <div><Tag>{t('Cancelado')}</Tag></div>}<span {...stylex.props(s.fact)}><Icon as={Clock} /><span>{e.days ? t('Dia por escolher') : fullDate(e.at)}{e.until && ` · ${t('até {when}', { when: fullDate(e.until) })}`}</span></span>{e.place && <span {...stylex.props(s.fact)}><Icon as={MapPin} /><a href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(e.place)}`} target="_blank" rel="noopener noreferrer" {...stylex.props(reach, s.map)}>{e.place}</a></span>}<SkyThere e={e} />{e.every && <span {...stylex.props(s.fact)}><Icon as={Repeat2} />{t(EVERY[e.every])}</span>}{e.seats && <span {...stylex.props(s.fact)}><Icon as={UsersRound} />{plural(e.seats, 'lugar', 'lugares')}, {seatsLeft(e)?.toLowerCase()}</span>}{e.url && <span {...stylex.props(s.fact)}><Icon as={Globe} /><a href={e.url} target="_blank" rel="noopener noreferrer nofollow" style={{ textDecoration: 'underline' }}>{e.url}</a></span>}<Line gap={12}><Avatar who={e.host} size={40} /><Text>{t('Organizado por')} <Go to={`/perfil/${e.host.handle}`}><strong>{e.host.name}</strong></Go>{e.group && <> · <Go to={`/grupos/${e.group.id}`}><strong>{e.group.name}</strong></Go></>}</Text></Line><Clash e={e} />{e.about && <Text><Rich text={e.about} /></Text>}{inside && !e.cancelled && <div><Button icon={MessageCircle} disabled={talk.isPending} onClick={() => talk.mutate({ id })}>{e.talking ? t('Conversa de quem vai ({n})', { n: e.talking }) : t('Abrir conversa com quem vai')}</Button></div>}</div></div></Pad></Card>
        <Days e={e} /><Bring e={e} inside={inside} /><Album e={e} />
        {groups.map(([k, label]) => { const l = e.guests.filter((g) => g.state === k); return l.length > 0 && <Card key={k}><Pad><Heading>{label} ({l.length})</Heading></Pad><Mates>{l.map((g) => <Mate key={g.person.id} who={g.person} />)}</Mates></Card>; })}
      </Columns>
    </Page>
  );
}
