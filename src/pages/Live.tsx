import * as stylex from '@stylexjs/stylex';
import { AudioLines, CirclePlay, Flag, Hand, Heart, Mic, Radio, SendHorizontal, Trash2, UserMinus } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useParams } from 'react-router';
import type { Room } from '../../core/types';
import { fire, useDo, useGet, useMe } from '../api/queries';
import { call, joined } from '../features/call-state';
import { Controls, Shared, Tile } from '../features/Calls';
import { Aside, PersonCard, Rail } from '../features/people';
import { Columns } from '../features/PostList';
import { openReport } from '../features/Report';
import { openShareLink } from '../features/ShareDialog';
import { onLive } from '../layout/live';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { session, startTape } from '../lib/rtc';
import { absolute, ago, count, plural } from '../lib/util';
import { bp, c, font } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Empty, Field, Go, GoButton, Heading, Icon, IconButton, inputStyle, Segments } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Grid, Line, Menu, Pad, Row, Select, Stack, Tag, Text } from '../ui/kit';
import { Audio, Video } from '../ui/media';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';

const rise = stylex.keyframes({ from: { transform: 'translateY(0)', opacity: 1 }, to: { transform: 'translateY(-220px)', opacity: 0 } });
const s = stylex.create({
  ways: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: { default: 12, [bp.phone]: 8 }, paddingTop: 14 }, way: { display: 'grid', alignContent: 'space-between', gap: { default: 44, [bp.phone]: 28 }, padding: { default: 22, [bp.phone]: 16 }, borderRadius: 20, textAlign: 'left', backgroundColor: { default: c.hover, ':hover': c.edge }, transitionProperty: 'background-color', transitionDuration: '150ms', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 3 }, wayDeck: { backgroundColor: { default: c.deck, ':hover': c.deck2 }, color: '#ffffff', boxShadow: `inset 0 0 0 1px ${c.deck2}` },
  wayName: { display: 'block', fontFamily: font.big, fontSize: { default: 28, [bp.phone]: 20 }, fontWeight: 750, lineHeight: 1.1, letterSpacing: '-.05em' }, waySub: { display: 'block', marginTop: 6, fontSize: 14, opacity: 0.8 }, end: { paddingBottom: 24 },
  card: { display: 'grid', gap: 12, padding: 20, borderRadius: 14, backgroundColor: { default: c.paper, ':hover': c.hover }, boxShadow: { default: `inset 0 0 0 1px ${c.edge}`, ':hover': c.float }, transitionProperty: 'transform, box-shadow, background-color', transitionDuration: '200ms', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link }, name: { fontWeight: 750, fontSize: 17 },
  room: { display: 'grid', gridTemplateColumns: { default: 'minmax(0, 1fr) 360px', [bp.compact]: 'minmax(0, 1fr)' }, gap: 20, alignItems: 'start' }, stage: { position: 'relative', overflow: 'hidden', borderRadius: 18, backgroundColor: '#131112', color: '#ffffff', padding: 10 }, grid: { display: 'grid', gap: 10, gridAutoRows: { default: 'minmax(240px, 32dvh)', [bp.phone]: 'minmax(190px, 30dvh)' } }, solo: { gridAutoRows: { default: 'min(66dvh, 620px)', [bp.phone]: '52dvh' } }, cols: (n: string) => ({ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }), bar: { display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 10, paddingTop: 12 }, light: { width: 52, height: 52, borderRadius: '50%', color: '#ffffff', backgroundColor: { default: '#3a3436', ':hover': '#4b4447' } }, heart: { position: 'absolute', right: 28, bottom: 80, color: '#ff7a93', pointerEvents: 'none', animationName: rise, animationDuration: '1.8s', animationFillMode: 'forwards' },
  chat: { display: 'flex', flexDirection: 'column', height: { default: 'min(620px, 70dvh)', [bp.compact]: 360 } }, lines: { flexGrow: 1, minHeight: 0, overflowY: 'auto', display: 'grid', alignContent: 'end', gap: 10, padding: 16 }, line: { display: 'flex', gap: 9, fontSize: 14, lineHeight: 1.4 }, form: { display: 'flex', gap: 6, padding: 10, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule },
});
type Kind = 'direto' | 'sala';
export const newLive = (group?: { id: string; name: string }, first?: Kind) => show((close) => <Start group={group} first={first} onClose={close} />);
function Start({ group, first = 'direto', onClose }: { group?: { id: string; name: string } | undefined; first?: Kind | undefined; onClose: () => void }) {
  const [kind, setKind] = useState<Kind>(first), [title, setTitle] = useState(''), [who, setWho] = useState<'publico' | 'amigos' | 'grupo'>(group ? 'grupo' : 'amigos');
  return <Dialog title={t('Começar em direto')} onClose={onClose} foot={<Button variant="primary" icon={kind === 'direto' ? Radio : Mic} onClick={() => { onClose(); call({ kind, title: title.trim(), video: kind === 'direto', audience: who, ...(group && { group: group.id }) }); }}>{t('Começar')}</Button>}><Stack><Segments label={t('Tipo')} value={kind} onChange={setKind} options={[['direto', t('Vídeo'), Radio], ['sala', t('Só áudio'), AudioLines]]} /><Field label={t('Título')} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />{!group && <Select label={t('Quem pode entrar')} value={who} onChange={setWho} options={[['amigos', t('Amigos')], ['publico', t('Toda a gente')]]} />}<Text kind="muted">{kind === 'direto' ? t('Até 40 pessoas a ver. Podes convidar até sete para falarem contigo.') : t('Até 60 pessoas. Quem quiser falar pede a palavra.')}</Text></Stack></Dialog>;
}
const WAYS = [['direto', 'Vídeo em direto', 'Até 40 pessoas a ver', Radio], ['sala', 'Sala de áudio', 'Até 60 pessoas à conversa', AudioLines]] as const;
const LiveCard = ({ r }: { r: Room }) => <Go data-inclina to={`/direto/${r.id}`} style={s.card}><Line gap={12}><Avatar who={r.host} size={46} /><Stack gap={2}><span {...stylex.props(s.name)}>{r.title}</span><Text kind="muted">{r.host.name}</Text></Stack></Line><Line gap={8} wrap>{r.ended ? <Tag icon={CirclePlay}>{t('Repetição · {when}', { when: ago(r.at) })}</Tag> : <><Tag blue icon={r.kind === 'sala' ? AudioLines : Radio}>{r.kind === 'sala' ? t('Sala de áudio') : t('Em direto')}</Tag><Tag>{plural(r.members.length, 'pessoa', 'pessoas')}</Tag></>}</Line></Go>;
export default function Live() {
  const { data } = useGet('getRooms'), { data: old } = useGet('getReplays'), { data: people } = useGet('getPeople'), here = people?.filter((p) => p.friendship === 'amigo' && p.online) ?? [];
  return <Page title={t('Diretos')} sub={t('Vídeo e salas de conversa a acontecer agora')} actions={<Button variant="primary" icon={Radio} onClick={() => newLive()}>{t('Começar')}</Button>}><Columns side={<Aside without="contactos" />}>
    {!data ? <RowsSkeleton /> : data.length > 0 && <Card><Pad><Heading>{t('A acontecer agora')}</Heading></Pad><Pad><Grid min="280px">{data.map((r) => <LiveCard key={r.id} r={r} />)}</Grid></Pad></Card>}
    <Card><Pad>{data?.length === 0 && <><Heading>{t('Ninguém está em direto')}</Heading><Text kind="muted">{t('Avisamos-te quando um amigo começar. Ou começa tu:')}</Text></>}<div {...stylex.props(s.ways)}>{WAYS.map(([k, name, sub, As]) => <button key={k} type="button" onClick={() => newLive(undefined, k)} {...stylex.props(s.way, k === 'direto' && s.wayDeck)}><Icon as={As} size={30} /><span><span {...stylex.props(s.wayName)}>{t(name)}</span><span {...stylex.props(s.waySub)}>{t(sub)}</span></span></button>)}</div></Pad></Card>
    {here.length > 0 && <Card style={s.end}><Pad><Heading>{t('Quem está por cá')}</Heading></Pad><Rail>{here.map((p) => <PersonCard key={p.id} who={p} rail />)}</Rail></Card>}
    {!!old?.length && <Card><Pad><Heading>{t('Repetições')}</Heading></Pad><Pad><Grid min="280px">{old.map((r) => <LiveCard key={r.id} r={r} />)}</Grid></Pad></Card>}
  </Columns></Page>;
}
export function LiveRoom() {
  const id = useParams().id!, me = useMe(), { data: room, error } = useGet('getRoom', { id }), now = session.use(), at = joined.use(), inside = at?.id === id && now?.room === id, [hearts, setHearts] = useState<number[]>([]), tried = useRef(''), role = useDo('setRoomRole'), del = useDo('deleteRecord'), end = useDo('closeRoom');
  useEffect(() => { if (room && !room.ended && !inside && !at && tried.current !== id) { tried.current = id; call({ room: id }); } }, [room?.ended, id, inside, at]);
  useEffect(() => onLive((e) => { if (e.t === 'sala' && e.room === id && e.heart) { const k = Date.now() + Math.random(); setHearts((l) => [...l.slice(-12), k]); setTimeout(() => setHearts((l) => l.filter((x) => x !== k)), 1900); } }), [id]);
  if (error) return <Page title={t('Direto')}><Card><Empty icon={Radio} title={t('Não está disponível')} action={<GoButton to="/diretos">{t('Ver outros')}</GoButton>}>{error.message}</Empty></Card></Page>;
  if (!room) return <Page title={t('Direto')}><RowsSkeleton /></Page>;
  const lead = room.host.id === me.id, mine = room.members.find((m) => m.person.id === me.id), speakers = room.members.filter((m) => m.role !== 'ouvinte'), crowd = room.members.filter((m) => m.role === 'ouvinte'), tiles = speakers.length + Number(room.members.some((m) => m.screen));
  if (room.ended) return <Page title={room.title} sub={t('{name}, {when}', { name: room.host.name, when: ago(room.at) })} actions={lead && room.record && <Button icon={Trash2} onClick={async () => { if (await ask({ title: t('Apagar a repetição?'), yes: t('Apagar'), danger: true })) del.mutate({ id }); }}>{t('Apagar')}</Button>}><Card>{room.record ? <Pad>{room.record.kind === 'audio' ? <Audio m={room.record} /> : <Video m={room.record} whole />}</Pad> : <Empty icon={Radio} title={t('Este direto terminou')} action={<GoButton to="/diretos">{t('Ver outros')}</GoButton>}>{t('Quem o fez não guardou repetição.')}</Empty>}</Card></Page>;
  return (
    <Page title={room.title} sub={<Line gap={8} wrap><Go to={`/perfil/${room.host.handle}`}>{room.host.name}</Go><span>· {plural(room.members.length, 'pessoa', 'pessoas')}</span>{room.hearts > 0 && <span>· {plural(room.hearts, 'coração', 'corações')}</span>}</Line>} actions={<><Button onClick={() => openShareLink(absolute(`/direto/${id}`), room.title)}>{t('Partilhar')}</Button>{lead ? <Button variant="primary" onClick={async () => { if (await ask({ title: t('Terminar para todos?'), yes: t('Terminar') })) end.mutate({ id }); }}>{t('Terminar')}</Button> : <IconButton label={t('Denunciar')} icon={Flag} onClick={() => openReport('pessoa', room.host.id)} />}</>}>
      <div {...stylex.props(s.room)}><Stack gap={20}>
        <div {...stylex.props(s.stage)}><div {...stylex.props(s.grid, tiles === 1 && s.solo, s.cols(tiles === 1 ? '1' : tiles <= 4 ? '2' : '3'))}><Shared room={room} now={now} />{speakers.map((m) => <Tile key={m.peer} room={room} m={m} now={now} />)}</div>{hearts.map((k) => <span key={k} {...stylex.props(s.heart)} style={{ marginRight: (k * 1000) % 60 }}><Icon as={Heart} size={30} filled /></span>)}
          <div {...stylex.props(s.bar)}>{inside && now ? <>{!lead && <IconButton label={t('Mandar um coração')} icon={Heart} style={s.light} onClick={() => fire('heart', { id })} />}{lead && !now.recording && <Button onClick={startTape}>{t('Gravar repetição')}</Button>}{now.recording && <Tag blue>{t('A gravar')}</Tag>}<Controls now={now} hand={mine?.role === 'ouvinte' ? mine.hand : undefined} /></> : <Button variant="primary" onClick={() => call({ room: id })}>{t('Entrar')}</Button>}</div></div>
        <Card><Pad><Heading>{t('A assistir ({n})', { n: count(crowd.length) })}</Heading></Pad><ul>{[...speakers.filter((m) => m.person.id !== room.host.id), ...crowd.sort((a, b) => Number(b.hand) - Number(a.hand))].map((m) => <Row key={m.peer} lead={<Avatar who={m.person} size={38} />} title={<>{m.person.name} {m.hand && <Tag blue icon={Hand}>{t('quer falar')}</Tag>}{m.role === 'orador' && <Tag icon={Mic}>{t('a falar')}</Tag>}</>} to={`/perfil/${m.person.handle}`}>{lead && <Menu label={t('Opções de {name}', { name: m.person.name })} items={[m.role === 'ouvinte' ? { label: t('Dar a palavra'), icon: Mic, run: () => role.mutate({ id, who: m.person.id, do: 'orador' }) } : { label: t('Tirar a palavra'), icon: Mic, run: () => role.mutate({ id, who: m.person.id, do: 'ouvinte' }) }, { label: t('Retirar da sala'), icon: UserMinus, danger: true, run: () => role.mutate({ id, who: m.person.id, do: 'tirar' }) }]} />}</Row>)}</ul></Card>
      </Stack><Talk room={room} on={inside} /></div>
    </Page>
  );
}
function Talk({ room, on }: { room: Room; on: boolean }) { const [text, setText] = useState(''), say = useDo('sayInRoom'), box = useRef<HTMLDivElement>(null); useEffect(() => { const el = box.current; if (el) el.scrollTop = el.scrollHeight; }, [room.lines.length]); const go = (e: FormEvent) => { e.preventDefault(); if (text.trim()) { say.mutate({ id: room.id, text: text.trim() }); setText(''); } }; return <Card style={s.chat} label={t('Conversa do direto')}><div ref={box} role="log" {...stylex.props(s.lines)}>{room.lines.length ? room.lines.filter((l) => !l.gift).map((l) => <div key={l.id} {...stylex.props(s.line)}><Avatar who={l.who} size={28} /><span><strong>{l.who.name}</strong> {l.text}</span></div>) : <Text kind="muted">{t('Ainda ninguém escreveu.')}</Text>}</div><form onSubmit={go} {...stylex.props(s.form)}><input aria-label={t('Escrever no direto')} placeholder={t('Escrever no direto')} maxLength={300} disabled={!on} value={text} onChange={(e) => setText(e.target.value)} {...stylex.props(inputStyle)} /><IconButton type="submit" label={t('Enviar')} icon={SendHorizontal} disabled={!on || !text.trim()} /></form></Card>; }
