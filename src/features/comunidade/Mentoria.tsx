// Mentoria: quem sabe oferece-se, quem quer aprender pede, e o resto combina-se numa conversa entre os dois.
import './mentoria.css';
import { ArrowLeft, CalendarClock, CalendarPlus, Check, GraduationCap, MessageCircle, Pencil, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { Mentors } from '../../../core/mentoria';
import type { Group, Person } from '../../../core/types';
import { useDo, useGet } from '../../api/queries';
import { locale, t } from '../../lib/i18n';
import { firstName, plural, toLocal } from '../../lib/util';
import { useView } from '../../lib/view';
import { ask } from '../../ui/ask';
import { Area, Button, Card, Empty, Field, Heading, Icon, IconButton } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Line, Pad, Select, Stack, Switch, Text } from '../../ui/kit';
import { Linha, Linhas } from '../../ui/Linhas';
import { show } from '../../ui/modal';
import { RowsSkeleton } from '../../ui/Skeleton';
import { When } from '../../ui/When';
import { PersonRow, useOpenChat } from '../people';
import { Failed } from '../PostList';

function Offer({ id, old, onClose }: { id: string; old?: Mentors['mine']; onClose: () => void }) {
  const [about, setAbout] = useState(old?.about ?? ''), [seats, setSeats] = useState(String(old?.seats ?? 1)), save = useDo('offerMentor', { ok: t('Guardado.'), done: onClose });
  return <Dialog title={t('Ser mentor')} onClose={onClose} foot={<>{old && <Button disabled={save.isPending} onClick={() => save.mutate({ id })}>{t('Deixar de me oferecer')}</Button>}<Button variant="primary" disabled={about.trim().length < 5 || save.isPending} onClick={() => save.mutate({ id, about, seats: Number(seats) })}>{old ? t('Guardar') : t('Oferecer-me')}</Button></>}><Stack><Area label={t('No que podes ajudar')} placeholder={t('Por exemplo: primeiros passos na guitarra, uma hora por semana')} maxLength={200} value={about} onChange={(e) => setAbout(e.target.value)} /><Select label={t('Quantas pessoas ao mesmo tempo')} value={seats} onChange={setSeats} options={['1', '2', '3', '4', '5'].map((n) => [n, n] as const)} /><Text kind="muted">{t('Toda a comunidade vê a tua oferta. Quem quiser aprender escreve-te um pedido e és tu que decides.')}</Text></Stack></Dialog>;
}
function Request({ id, who, about, onClose }: { id: string; who: Person; about: string; onClose: () => void }) {
  const [note, setNote] = useState(''), send = useDo('askMentor', { ok: t('Pedido enviado.'), done: onClose });
  return <Dialog title={t('Pedir mentoria a {name}', { name: who.name })} onClose={onClose} foot={<Button variant="primary" disabled={note.trim().length < 5 || send.isPending} onClick={() => send.mutate({ id, who: who.id, note })}>{t('Enviar pedido')}</Button>}><Stack><Text kind="muted">{about}</Text><Area label={t('O que queres aprender')} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></Stack></Dialog>;
}
type Pair = Mentors['pairs'][number];
const about = (p: Pair) => (p.role === 'mentor' ? t('Aprende contigo: {what}', { what: p.note }) : t('Ajuda-te com: {what}', { what: p.note }));
const moment = (at: number) => { const s = new Date(at).toLocaleString(locale, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); return s[0]!.toUpperCase() + s.slice(1); };
/** Marcar uma sessão: o dia, a hora e do que vão tratar. */
function Session({ p, onClose }: { p: Pair; onClose: () => void }) {
  const [at, setAt] = useState(''), [about, setAbout] = useState(''), save = useDo('planMentor', { ok: t('Sessão marcada. Lembramos os dois uma hora antes.'), done: onClose });
  return <Dialog title={t('Marcar uma sessão')} onClose={onClose} foot={<Button variant="primary" disabled={!at || save.isPending} onClick={() => save.mutate({ ask: p.id, at: new Date(at).getTime(), ...(about.trim() && { about: about.trim() }) })}>{t('Marcar')}</Button>}><Stack gap={12}><When label={t('Dia e hora')} required min={toLocal(Date.now() + 15 * 6e4)} value={at} onChange={setAt} /><Field label={t('Do que vão tratar, se quiseres dizer')} maxLength={100} value={about} onChange={(e) => setAbout(e.target.value)} /></Stack></Dialog>;
}
function Goal({ p, onClose }: { p: Pair; onClose: () => void }) {
  const [text, setText] = useState(''), save = useDo('goalMentor', { done: onClose }), ready = text.trim().length > 1 && !save.isPending;
  return <Dialog title={t('Novo objetivo')} onClose={onClose} foot={<Button type="submit" form="objetivo" variant="primary" disabled={!ready}>{t('Juntar')}</Button>}><form id="objetivo" onSubmit={(e) => { e.preventDefault(); if (ready) save.mutate({ ask: p.id, text: text.trim() }); }}><Field label={t('O que querem conseguir')} placeholder={t('Por exemplo: tocar uma música inteira')} maxLength={120} value={text} onChange={(e) => setText(e.target.value)} /></form></Dialog>;
}
/** Acabar bem: um obrigado, se houver vontade, que segue com o aviso. */
function Bye({ p, onClose }: { p: Pair; onClose: () => void }) {
  const [thanks, setThanks] = useState(''), end = useDo('endMentor', { ok: thanks.trim() ? t('A mentoria acabou e o teu obrigado já seguiu.') : t('A mentoria acabou.'), done: onClose }), name = firstName(p.person.name);
  return <Dialog title={t('Terminar a mentoria com {name}?', { name })} onClose={onClose} foot={<Button variant="danger" disabled={end.isPending} onClick={() => end.mutate({ ask: p.id, ...(thanks.trim() && { thanks: thanks.trim() }) })}>{t('Terminar')}</Button>}><Stack gap={12}><Text kind="muted">{t('Os objetivos e as sessões desaparecem. A conversa entre os dois fica onde está.')}</Text><Area label={t('Deixar um obrigado a {name}', { name })} placeholder={t('O que levas daqui?')} maxLength={300} value={thanks} onChange={(e) => setThanks(e.target.value)} /></Stack></Dialog>;
}
/** O plano de uma mentoria: o que querem conseguir e quando se encontram. */
function Path({ p }: { p: Pair }) {
  const goal = useDo('goalMentor'), drop = useDo('unplanMentor'), next = p.sessions.filter((k) => !k.past), past = p.sessions.filter((k) => k.past), done = p.goals.filter((k) => k.done).length, off = goal.isPending || drop.isPending;
  return <div className="ln-pagina mt-plano"><Linhas title={p.goals.length ? t('Objetivos, {n} de {all}', { n: done, all: p.goals.length }) : t('Objetivos')} sub={!p.goals.length && t('Combinem o que querem conseguir. Os dois podem juntar e marcar como feito.')}>{p.goals.map((k) => <div key={k.id} className="mt-objetivo" data-feito={k.done || undefined}><label><input type="checkbox" checked={k.done} disabled={off} onChange={(e) => goal.mutate({ ask: p.id, goal: k.id, done: e.target.checked })} /><i aria-hidden><Icon as={Check} size={16} /></i><span>{k.text}</span></label><IconButton label={t('Tirar o objetivo: {what}', { what: k.text })} icon={X} size={18} disabled={off} onClick={() => goal.mutate({ ask: p.id, goal: k.id, drop: true })} /></div>)}<Linha icon={Plus} label={t('Juntar um objetivo')} disabled={p.goals.length >= 10} opens run={() => show((close) => <Goal p={p} onClose={close} />)} /></Linhas>
    <Linhas title={t('Sessões')}>{next.map((k) => <Linha key={k.id} icon={CalendarClock} label={moment(k.at)} note={k.about || undefined}><IconButton label={t('Desmarcar a sessão de {when}', { when: moment(k.at) })} icon={X} size={18} disabled={off} onClick={() => void ask({ title: t('Desmarcar esta sessão?'), text: t('{name} fica a saber.', { name: firstName(p.person.name) }), yes: t('Desmarcar'), danger: true }).then((ok) => { if (ok) drop.mutate({ ask: p.id, session: k.id }); })} /></Linha>)}{past.map((k) => <Linha key={k.id} icon={Check} label={moment(k.at)} note={k.about || undefined} value={t('Já foi')} />)}<Linha icon={CalendarPlus} label={t('Marcar uma sessão')} opens run={() => show((close) => <Session p={p} onClose={close} />)} /></Linhas>
    <Linhas><Linha danger label={t('Terminar a mentoria')} run={() => show((close) => <Bye p={p} onClose={close} />)} /></Linhas></div>;
}
export default function Mentoria({ g }: { g: Group }) {
  const { data, error } = useGet('getMentors', { id: g.id }), go = useNavigate(), boss = g.role === 'dono' || g.role === 'admin', turn = useDo('setMentoring'), reply = useDo('answerMentor', { also: ['chats'], done: (r) => { if (r.chat) void go(`/mensagens/${r.chat}`); } }), end = useDo('endMentor');
  const chat = useOpenChat(), [seen, see] = useView<string>('com', '');
  if (error) return <Failed error={error} />; if (!data) return <Card><RowsSkeleton /></Card>;
  const asks = data.pairs.filter((p) => p.state === 'pedido' && p.role === 'mentor'), sent = data.pairs.filter((p) => p.state === 'pedido' && p.role === 'aprende'), now = data.pairs.filter((p) => p.state === 'ativa'), offer = () => show((close) => <Offer id={g.id} {...(data.mine && { old: data.mine })} onClose={close} />);
  /* Quem já me ajuda está em «As tuas mentorias»: não aparece outra vez. */ const offers = data.offers.filter((o) => o.asked !== 'ativa'), at = now.find((p) => p.id === seen); if (at) return <><Card><Pad><Button small variant="text" icon={ArrowLeft} onClick={() => see('')}>{t('Toda a mentoria')}</Button></Pad><ul><PersonRow who={at.person} why={about(at)}><Button small icon={MessageCircle} onClick={() => void chat(at.person.id)}>{t('Conversar')}</Button></PersonRow></ul></Card><Path p={at} /></>;
  return <>{boss && <Card><Pad><Switch label={t('Mentoria nesta comunidade')} hint={data.running ? plural(data.running, 'mentoria a decorrer', 'mentorias a decorrer') : t('Os membros adultos podem oferecer-se para ajudar outros e pedir ajuda.')} checked={data.on} onChange={(on) => turn.mutate({ id: g.id, on })} /></Pad></Card>}
    {asks.length > 0 && <Card><Pad><Heading>{t('Querem aprender contigo')}</Heading></Pad><ul>{asks.map((p) => <PersonRow key={p.id} who={p.person} why={p.note}><Button small variant="yes" disabled={reply.isPending} onClick={() => reply.mutate({ ask: p.id, on: true })}>{t('Aceitar')}</Button><Button small disabled={reply.isPending} onClick={() => reply.mutate({ ask: p.id, on: false })}>{t('Recusar')}</Button></PersonRow>)}</ul></Card>}
    {now.length > 0 && <Card><Pad><Heading>{t('As tuas mentorias')}</Heading></Pad><ul>{now.map((p) => { const soon = p.sessions.find((k) => !k.past), done = p.goals.filter((k) => k.done).length; return <PersonRow key={p.id} who={p.person} why={<>{about(p)}{(soon || p.goals.length > 0) && <small style={{ display: 'block' }}>{[soon && moment(soon.at), p.goals.length > 0 && t('{n} de {all} objetivos', { n: done, all: p.goals.length })].filter(Boolean).join(' · ')}</small>}</>}><Button small variant="soft" onClick={() => see(p.id)}>{t('Ver o plano')}</Button></PersonRow>; })}</ul></Card>}
    {(data.on || sent.length > 0) && <Card><Pad><Stack gap={8}><Heading action={data.can && data.on && <Button small variant={data.mine ? 'secondary' : 'primary'} icon={data.mine ? Pencil : GraduationCap} onClick={offer}>{data.mine ? t('A minha oferta') : t('Ser mentor')}</Button>}>{t('Quem pode ajudar')}</Heading>{!data.can && <Text kind="muted">{t('A mentoria é só para adultos.')}</Text>}{data.mine && <Text kind="muted">{t('Estás a oferecer: {what}', { what: data.mine.about })}</Text>}</Stack></Pad>
      {offers.length ? <ul>{offers.map((o) => <PersonRow key={o.person.id} who={o.person} why={<>{o.about}<small style={{ display: 'block' }}>{o.free ? plural(o.free, 'lugar livre', 'lugares livres') : t('Sem lugares por agora')}</small></>}>{o.asked ? <Line gap={8}><Text as="span" kind="small">{t('À espera')}</Text><Button small disabled={end.isPending} onClick={() => end.mutate({ ask: sent.find((s) => s.person.id === o.person.id)!.id })}>{t('Retirar')}</Button></Line> : data.can && <Button small variant="soft" disabled={!o.free} onClick={() => show((close) => <Request id={g.id} who={o.person} about={o.about} onClose={close} />)}>{t('Pedir')}</Button>}</PersonRow>)}</ul> : <Empty icon={GraduationCap} title={data.offers.length ? t('Para já, não há mais ninguém') : data.mine ? t('Para já, só tu te ofereceste') : t('Ainda ninguém se ofereceu')}>{data.can && !data.mine ? t('Há alguma coisa que saibas fazer bem? Começa tu.') : undefined}</Empty>}</Card>}
    {!data.on && !boss && !sent.length && <Card><Empty icon={GraduationCap} title={t('A mentoria está desligada')}>{t('É a administração da comunidade que a liga.')}</Empty></Card>}</>;
}
