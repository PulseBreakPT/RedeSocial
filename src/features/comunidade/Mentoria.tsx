// Mentoria: quem sabe oferece-se, quem quer aprender pede, e o resto combina-se numa conversa entre os dois.
import { GraduationCap, MessageCircle, Pencil } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { Mentors } from '../../../core/mentoria';
import type { Group, Person } from '../../../core/types';
import { useDo, useGet } from '../../api/queries';
import { t } from '../../lib/i18n';
import { plural } from '../../lib/util';
import { ask } from '../../ui/ask';
import { Area, Button, Card, Empty, Heading } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Line, Pad, Select, Stack, Switch, Text } from '../../ui/kit';
import { show } from '../../ui/modal';
import { RowsSkeleton } from '../../ui/Skeleton';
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
export default function Mentoria({ g }: { g: Group }) {
  const { data, error } = useGet('getMentors', { id: g.id }), go = useNavigate(), chat = useOpenChat(), boss = g.role === 'dono' || g.role === 'admin', turn = useDo('setMentoring'), reply = useDo('answerMentor', { also: ['chats'], done: (r) => { if (r.chat) void go(`/mensagens/${r.chat}`); } }), end = useDo('endMentor');
  if (error) return <Failed error={error} />; if (!data) return <Card><RowsSkeleton /></Card>;
  const asks = data.pairs.filter((p) => p.state === 'pedido' && p.role === 'mentor'), sent = data.pairs.filter((p) => p.state === 'pedido' && p.role === 'aprende'), now = data.pairs.filter((p) => p.state === 'ativa'), offer = () => show((close) => <Offer id={g.id} {...(data.mine && { old: data.mine })} onClose={close} />);
  const stop = async (id: string, name: string) => { if (await ask({ title: t('Terminar a mentoria com {name}?', { name }), text: t('A conversa entre os dois fica onde está.'), yes: t('Terminar') })) end.mutate({ ask: id }); };
  return <>{boss && <Card><Pad><Switch label={t('Mentoria nesta comunidade')} hint={data.running ? plural(data.running, 'mentoria a decorrer', 'mentorias a decorrer') : t('Os membros adultos podem oferecer-se para ajudar outros e pedir ajuda.')} checked={data.on} onChange={(on) => turn.mutate({ id: g.id, on })} /></Pad></Card>}
    {asks.length > 0 && <Card><Pad><Heading>{t('Querem aprender contigo')}</Heading></Pad><ul>{asks.map((p) => <PersonRow key={p.id} who={p.person} why={p.note}><Button small variant="yes" disabled={reply.isPending} onClick={() => reply.mutate({ ask: p.id, on: true })}>{t('Aceitar')}</Button><Button small disabled={reply.isPending} onClick={() => reply.mutate({ ask: p.id, on: false })}>{t('Recusar')}</Button></PersonRow>)}</ul></Card>}
    {now.length > 0 && <Card><Pad><Heading>{t('As tuas mentorias')}</Heading></Pad><ul>{now.map((p) => <PersonRow key={p.id} who={p.person} why={p.role === 'mentor' ? t('Aprende contigo: {what}', { what: p.note }) : t('Ajuda-te com: {what}', { what: p.note })}><Button small icon={MessageCircle} onClick={() => void chat(p.person.id)}>{t('Conversar')}</Button><Button small onClick={() => void stop(p.id, p.person.name)}>{t('Terminar')}</Button></PersonRow>)}</ul></Card>}
    {(data.on || sent.length > 0) && <Card><Pad><Stack gap={8}><Heading action={data.can && data.on && <Button small variant={data.mine ? 'secondary' : 'primary'} icon={data.mine ? Pencil : GraduationCap} onClick={offer}>{data.mine ? t('A minha oferta') : t('Ser mentor')}</Button>}>{t('Quem pode ajudar')}</Heading>{!data.can && <Text kind="muted">{t('A mentoria é só para adultos.')}</Text>}{data.mine && <Text kind="muted">{t('Estás a oferecer: {what}', { what: data.mine.about })}</Text>}</Stack></Pad>
      {data.offers.length ? <ul>{data.offers.map((o) => <PersonRow key={o.person.id} who={o.person} why={<>{o.about}<small style={{ display: 'block' }}>{o.free ? plural(o.free, 'lugar livre', 'lugares livres') : t('Sem lugares por agora')}</small></>}>{o.asked ? <Line gap={8}><Text as="span" kind="small">{o.asked === 'ativa' ? t('É quem te ajuda') : t('À espera')}</Text>{o.asked === 'pedido' && <Button small disabled={end.isPending} onClick={() => end.mutate({ ask: sent.find((s) => s.person.id === o.person.id)!.id })}>{t('Retirar')}</Button>}</Line> : data.can && <Button small variant="primary" disabled={!o.free} onClick={() => show((close) => <Request id={g.id} who={o.person} about={o.about} onClose={close} />)}>{t('Pedir')}</Button>}</PersonRow>)}</ul> : <Empty icon={GraduationCap} title={data.mine ? t('Para já, só tu te ofereceste') : t('Ainda ninguém se ofereceu')}>{data.can && !data.mine ? t('Há alguma coisa que saibas fazer bem? Começa tu.') : undefined}</Empty>}</Card>}
    {!data.on && !boss && !sent.length && <Card><Empty icon={GraduationCap} title={t('A mentoria está desligada')}>{t('É a administração da comunidade que a liga.')}</Empty></Card>}</>;
}
