// Perguntas feitas por pessoas: as dos amigos, a de cada comunidade e as propostas para a pergunta de toda a gente.
import './perguntas.css';
import { ArrowLeft, Check, CircleQuestionMark, MessageCircleQuestion, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import type { Out } from '../../core/index';
import { useDo, useGet } from '../api/queries';
import { openComposer } from '../layout/composer-state';
import { t } from '../lib/i18n';
import { firstName, plural } from '../lib/util';
import { ask } from '../ui/ask';
import { Area, Avatar, Button, Card, Empty, Go, Icon, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Line, Pad, Stack, Text } from '../ui/kit';
import { Secao } from '../ui/Linhas';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { INK } from './ink';
import { Failed, Posts } from './PostList';

type Ref = { id: string; name: string }; type One = Out<'getAsks'>['list'][number];
type To = 'amigos' | 'todos' | 'grupo';
const SAYS: Record<To, [title: string, sub: string, yes: string, hint: string]> = {
  amigos: ['Perguntar aos amigos', 'Fica aberta 24 horas e só os teus amigos a veem. Uma por dia chega.', 'Perguntar', 'Por exemplo: qual foi o melhor almoço da semana?'],
  todos: ['Propor uma pergunta', 'Se for escolhida, um dia toda a gente a recebe, e pode aparecer com o teu nome.', 'Propor', 'Uma coisa que dê vontade de responder a quem não te conhece.'],
  grupo: ['Propor uma pergunta', 'Quem cuida da comunidade escolhe. Sai uma por dia.', 'Propor', 'Por exemplo: o que andas a aprender agora?'],
};
export const openAsk = (to: To, group?: Ref) => show((close) => <Make to={to} group={group} onClose={close} />);
function Make({ to, group, onClose }: { to: To; group?: Ref | undefined; onClose: () => void }) {
  const [text, setText] = useState(''), [title, sub, yes, hint] = SAYS[to], go = useDo('askPeople', { ok: t(to === 'amigos' ? 'Já perguntaste. Avisamos-te quando alguém responder.' : 'Obrigado, já cá está a tua pergunta.'), done: onClose });
  return <Dialog title={t(title)} onClose={onClose} foot={<Button variant="primary" disabled={text.trim().length < 8 || go.isPending} onClick={() => go.mutate({ text, to, ...(group && { group: group.id }) })}>{t(yes)}</Button>}><Stack><Text kind="muted">{t(sub)}</Text><Area label={t('A tua pergunta')} hint={t(hint)} maxLength={140} value={text} onChange={(e) => setText(e.target.value)} autoFocus /></Stack></Dialog>;
}
const reply = (q: Pick<One, 'id' | 'text'>, group?: Ref) => openComposer('texto', { asked: { id: q.id, text: q.text }, ...(group && { group }) });
/** Uma pergunta em linha: quem a fez, o que pergunta e quantas pessoas já lá estão. */
function Ask({ q, group }: { q: One; group?: Ref | undefined }) {
  const drop = useDo('dropAsk', { ok: t('A pergunta já saiu.') });
  return <li className="pg-uma">{q.by ? <Avatar who={q.by} size={40} /> : <span className="pg-sinal"><Icon as={CircleQuestionMark} size={20} /></span>}<div><small>{q.own ? t('Perguntaste tu') : q.by ? t('{name} pergunta', { name: firstName(q.by.name) }) : t('Pergunta de hoje')}</small><Go to={`/pergunta?feita=${q.id}`}><b>{q.text}</b></Go>{q.n > 0 && <small>{plural(q.n, 'resposta', 'respostas')}</small>}</div><p>{!q.mine && q.open && !q.own && <Button small icon={Pencil} onClick={() => reply(q, group)}>{t('Responder')}</Button>}{q.own && <IconButton label={t('Tirar a pergunta')} icon={Trash2} size={18} disabled={drop.isPending} onClick={() => void ask({ title: t('Tirar esta pergunta?'), text: t('As respostas ficam com quem as escreveu.'), yes: t('Tirar'), danger: true }).then((ok) => { if (ok) drop.mutate({ id: q.id }); })} />}</p></li>;
}
/** Na página da pergunta do dia: o que se pergunta entre amigos e o que propus para todos. */
export default function Amigos() {
  const { data } = useGet('getAsks', {}), drop = useDo('dropAsk', { ok: t('Já não está proposta.') }); if (!data) return null; const own = data.list.some((q) => q.own);
  return <Secao soft title={t('Entre amigos')} action={!own && <Button small variant="text" icon={Plus} onClick={() => openAsk('amigos')}>{t('Perguntar')}</Button>}>
    <ul className="pg-lista" style={INK}>{data.list.map((q) => <Ask key={q.id} q={q} />)}{!data.list.length && <li className="pg-vazio">{t('Hoje ainda ninguém perguntou nada. Que tal começares tu?')}</li>}
      {data.sent.map((q) => <li key={q.id} className="pg-uma"><span className="pg-sinal"><Icon as={MessageCircleQuestion} size={20} /></span><div><small>{q.state === 'fila' ? t('Foi escolhida e está quase a sair') : t('Proposta para toda a gente')}</small><b>{q.text}</b></div><p><IconButton label={t('Tirar a proposta')} icon={X} size={18} onClick={() => drop.mutate({ id: q.id })} /></p></li>)}
      <li className="pg-mais"><button type="button" onClick={() => openAsk('todos')}><Icon as={Plus} size={18} />{t('Propor a pergunta de um dia destes')}</button></li></ul>
  </Secao>;
}
/** A pergunta de hoje numa comunidade. Sem nenhuma, só a equipa vê o convite para pôr a primeira. */
export function DaCasa({ group, open }: { group: Ref; open?: boolean }) {
  const { data } = useGet('getAsks', { group: group.id }), navigate = useNavigate();
  useEffect(() => { if (open) { openLine(group); void navigate(`/grupos/${group.id}`, { replace: true }); } }, [open]);
  if (!data?.list.length) return null;
  return <Card label={t('Pergunta da comunidade')}><ul className="pg-lista" style={INK}>{data.list.map((q) => <Ask key={q.id} q={q} group={group} />)}</ul></Card>;
}
export const openLine = (group: Ref) => show((close) => <LineUp group={group} onClose={close} />);
/** A fila: o que se propôs, o que já foi aceite e a ordem por que sai. */
function LineUp({ group, onClose }: { group: Ref; onClose: () => void }) {
  const { data, error } = useGet('getAsks', { group: group.id }), pick = useDo('pickAsk'), drop = useDo('dropAsk'), busy = pick.isPending || drop.isPending;
  return <Dialog title={t('Perguntas da comunidade')} onClose={onClose} foot={<Button variant="primary" icon={Plus} onClick={() => openAsk('grupo', group)}>{data?.team ? t('Juntar uma pergunta') : t('Propor uma pergunta')}</Button>}>
    {error ? <Failed error={error} /> : !data ? <RowsSkeleton /> : <div className="pg-fila" style={INK}>
      <Text kind="muted">{data.team ? t('Sai uma por dia, pela ordem da lista. Quando a lista acaba, deixa de haver pergunta.') : t('Propõe uma coisa de que gostavas de falar por aqui. A equipa escolhe e sai uma por dia.')}</Text>
      {data.waiting.length > 0 && <section><h3>{t('Propostas')}</h3><ul>{data.waiting.map((q) => <li key={q.id}><span><b>{q.text}</b>{q.by && <small>{q.by.name}</small>}</span><IconButton label={t('Aceitar')} icon={Check} disabled={busy} onClick={() => pick.mutate({ id: q.id, on: true })} /><IconButton label={t('Recusar')} icon={X} disabled={busy} onClick={() => pick.mutate({ id: q.id, on: false })} /></li>)}</ul></section>}
      {data.line.length > 0 && <section><h3>{t('A seguir')}</h3><ol>{data.line.map((q) => <li key={q.id}><span><b>{q.text}</b>{q.by && <small>{q.by.name}</small>}</span><IconButton label={t('Tirar da lista')} icon={X} disabled={busy} onClick={() => drop.mutate({ id: q.id })} /></li>)}</ol></section>}
      {data.sent.length > 0 && <section><h3>{t('O que propuseste')}</h3><ul>{data.sent.map((q) => <li key={q.id}><span><b>{q.text}</b><small>{q.state === 'fila' ? t('Aceite, está na lista') : t('À espera da equipa')}</small></span><IconButton label={t('Tirar a proposta')} icon={X} disabled={busy} onClick={() => drop.mutate({ id: q.id })} /></li>)}</ul></section>}
    </div>}
  </Dialog>;
}
/** Uma pergunta e as respostas que posso ler. */
export function Feita({ id, back }: { id: string; back: () => void }) {
  const { data: q, error } = useGet('getAsk', { id }); if (error) return <Card><Empty icon={MessageCircleQuestion} title={t('Não dá para abrir')} action={<Button icon={ArrowLeft} onClick={back}>{t('Ver a pergunta do dia')}</Button>}>{error.message}</Empty></Card>; if (!q) return <Card><RowsSkeleton /></Card>; const group = 'group' in q ? q.group : undefined;
  return <><Card><Pad><div className="pg-feita" style={INK}>{q.by && <Line gap={8}><Avatar who={q.by} size={32} /><Text kind="muted">{q.own ? t('Perguntaste tu') : t('{name} pergunta', { name: q.by.name })}{group && <>, <Go to={`/grupos/${group.id}`}>{group.name}</Go></>}</Text></Line>}<h2>{q.text}</h2>{q.open && !q.own && <Button variant="primary" icon={Pencil} onClick={() => reply(q, group)}>{q.mine ? t('Responder outra vez') : t('Responder')}</Button>}</div></Pad></Card><Posts input={{ ask: id, ...(group && { group: group.id }) }} empty={<Empty icon={MessageCircleQuestion} title={q.own ? t('Ainda ninguém respondeu') : t('Ainda ninguém respondeu. Começa tu')} />} /></>;
}
