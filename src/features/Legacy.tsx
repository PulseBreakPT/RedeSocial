// O que acontece à conta se a pessoa faltar: quem trata dela, o que a própria quer e os pedidos sobre outras contas.
import { Flower2, LogOut } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useAuthDo, useDo, useGet, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { ago, firstName, fullDate } from '../lib/util';
import { ask } from '../ui/ask';
import { Area, Avatar, Button, Card, Empty, Heading } from '../ui/controls';
import { Line, Pad, Row, Select, Stack, Tag, Text } from '../ui/kit';
import { pickPeople } from './pick';

const Part = ({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) => <Card><Pad><Stack gap={16}><div><Heading>{title}</Heading>{sub && <Text kind="muted">{sub}</Text>}</div>{children}</Stack></Pad></Card>;
const THEN = [['memoria', 'Ficar em memória'], ['apagar', 'Ser apagada']] as const, STATE = { aberto: 'Em análise', aceite: 'Aceite', recusado: 'Recusado', cancelado: 'Cancelado' } as const;
export function Legacy() {
  const { data, isError, isFetching, refetch } = useGet('getLegacy'), set = useDo('setLegacy', { ok: t('Guardado.') }), stop = useDo('cancelMemorial', { ok: t('Pedido cancelado.') });
  const feedback = isError ? <Part title={t('Contacto de confiança')}><div role="alert"><Text kind="muted">{data ? t('Não foi possível atualizar o contacto de confiança e os pedidos. Estás a ver informação anterior.') : t('Não foi possível carregar o contacto de confiança e os pedidos.')}</Text></div><div><Button small disabled={isFetching} onClick={() => void refetch()}>{t('Tentar novamente')}</Button></div></Part> : !data ? <Part title={t('Contacto de confiança')}><div role="status"><Text kind="muted">{t('A carregar o contacto de confiança e os pedidos…')}</Text></div></Part> : null;
  if (!data) return feedback;
  const { mine, about } = data, choose = () => pickPeople({ title: t('Quem fica com a tua conta?'), yes: t('Escolher'), value: mine ? [mine.person.id] : [], min: 1, max: 1, hint: t('Tem de ser um amigo. Avisamos que escolheste essa pessoa.'), onDone: ([who]) => { if (who) set.mutate({ who, then: mine?.then ?? 'memoria' }); } });
  return <>
    {feedback}
    {about && <Part title={t('Pediram-nos para pôr a tua conta em memória')} sub={t('{name} fez o pedido {when}. Se és tu que estás a ler, foi engano.', { name: about.by.name, when: ago(about.at) })}><div><Button variant="yes" onClick={() => stop.mutate({ id: about.id })}>{t('Estou aqui, cancelar')}</Button></div></Part>}
    <Part title={t('Contacto de confiança')} sub={t('Um amigo que, se um dia faltares, pode deixar uma mensagem no teu perfil. Nunca lê as tuas conversas nem entra na tua conta.')}>
      {mine ? <><ul><Row flat lead={<Avatar who={mine.person} size={48} />} title={mine.person.name} sub={`@${mine.person.handle}`} to={`/perfil/${mine.person.handle}`}><Button small onClick={choose}>{t('Trocar')}</Button><Button small variant="danger" onClick={() => set.mutate({ then: mine.then })}>{t('Retirar')}</Button></Row></ul>
        <Select label={t('A tua conta deve')} hint={mine.then === 'apagar' ? t('Tudo o que publicaste desaparece depois de a equipa confirmar.') : t('O perfil e as publicações ficam como estão, sem que ninguém os possa usar.')} value={mine.then} onChange={(then) => set.mutate({ who: mine.person.id, then })} options={THEN.map(([k, n]) => [k, t(n)] as const)} /><Line between wrap gap={12}><div style={{ flex: '1 1 220px' }}><Text kind="strong">{mine.letter ? t('A tua carta está guardada') : t('Deixar uma carta')}</Text><Text kind="muted">{t('Só {name} a lê, e só se um dia a tua conta ficar em memória.', { name: firstName(mine.person.name) })}</Text></div><Line gap={8}><Button small onClick={async () => { const letter = await ask({ title: t('A tua carta para {name}', { name: firstName(mine.person.name) }), text: t('Escreve o que quiseres dizer. Ninguém fica a saber que a escreveste.'), field: { label: t('Carta'), long: true, max: 2000, min: 1, value: mine.letter }, yes: t('Guardar') }); if (letter) set.mutate({ who: mine.person.id, then: mine.then, letter }); }}>{mine.letter ? t('Ler e mudar') : t('Escrever')}</Button>{mine.letter && <Button small variant="danger" onClick={async () => { if (await ask({ title: t('Apagar a carta?'), yes: t('Apagar'), danger: true })) set.mutate({ who: mine.person.id, then: mine.then, letter: '' }); }}>{t('Apagar')}</Button>}</Line></Line></> : <div><Button variant="primary" onClick={choose}>{t('Escolher um amigo')}</Button></div>}
    </Part>
    {data.letters.length > 0 && <Part title={t('Cartas que te deixaram')}><Stack gap={16}>{data.letters.map((l) => <Stack key={l.id} gap={8}><Text kind="strong">{t('De {name}', { name: l.name })}</Text><p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{l.text}</p></Stack>)}</Stack></Part>}
    {data.trusted.length > 0 && <Part title={t('Pessoas que contam contigo')} sub={t('Não tens de fazer nada agora. Se um dia for preciso, abre o perfil e escolhe Pôr a conta em memória.')}><ul>{data.trusted.map((k) => <Row key={k.person.id} flat lead={<Avatar who={k.person} size={48} />} title={k.person.name} sub={k.memorial ? t('Em memória. Podes escrever a mensagem do perfil.') : `@${k.person.handle}`} to={`/perfil/${k.person.handle}`} />)}</ul></Part>}
    {data.sent.length > 0 && <Part title={t('Pedidos que fizeste')}><Stack gap={16}>{data.sent.map((m) => <Stack key={m.id} gap={8}><Line between wrap><Text as="span" kind="strong">{m.person.name}</Text><Tag blue={m.state === 'aberto'}>{t(STATE[m.state])}</Tag></Line><Text kind="small">{fullDate(m.at)}</Text>{m.answer && <Text>{m.answer}</Text>}{m.state === 'aberto' && <div><Button variant="danger" small onClick={() => stop.mutate({ id: m.id })}>{t('Cancelar o pedido')}</Button></div>}</Stack>)}</Stack></Part>}
  </>;
}
/** O que vê quem entra numa conta que está em memória. */
export function Locked() {
  const me = useMe(), [note, setNote] = useState(''), send = useDo('contestMemorial', { done: () => setNote('') }), out = useAuthDo('logout', { done: () => location.assign(import.meta.env.BASE_URL) }), c = me.contest;
  useEffect(() => { document.title = `${t('Conta em memória')} | Lusorae`; }, []);
  return <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24 }}><div style={{ width: 'min(520px, 100%)' }}><Stack gap={24}>
    <Empty icon={Flower2} title={t('Esta conta está em memória')}>{t('Alguém próximo disse-nos que {name} morreu. O perfil fica guardado e ninguém o pode usar.', { name: firstName(me.name) })}</Empty>
    {c?.state === 'aberto' ? <Text>{t('Recebemos a tua mensagem. Uma pessoa da equipa vai lê-la e responde aqui.')}</Text> : <form onSubmit={(e) => { e.preventDefault(); if (note.trim().length >= 10) send.mutate({ note: note.trim() }); }}><Stack>{c?.state === 'recusado' && c.answer && <Text>{t('Resposta da equipa: {text}', { text: c.answer })}</Text>}<Area label={t('És tu e estás cá? Conta-nos')} hint={t('Pelo menos 10 letras. Uma pessoa vai ler.')} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} /><Button type="submit" variant="primary" disabled={note.trim().length < 10 || send.isPending}>{t('Foi engano')}</Button></Stack></form>}
    <Button variant="danger" icon={LogOut} onClick={() => out.mutate({})}>{t('Sair')}</Button>
  </Stack></div></main>;
}
