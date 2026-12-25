// Pedir uma mão à equipa: ajuda, contas perdidas e dados pessoais. As respostas aparecem aqui.
import { LifeBuoy } from 'lucide-react';
import { useState } from 'react';
import { TOPICS } from '../../core/lista';
import type { In } from '../api/backend';
import { useDo, useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { ago, shortDay } from '../lib/util';
import { ask } from '../ui/ask';
import { Area, Button, Card, Heading } from '../ui/controls';
import { Line, Pad, Select, Stack, Switch, Tag, Text } from '../ui/kit';

type Kind = In<'askHelp'>['kind']; const KIND: Record<Kind, string> = { apoio: 'Uma dúvida ou um problema', recuperacao: 'A minha conta ou alguém que se faz passar por mim', privacidade: 'Os meus dados pessoais' }, STATE: Record<string, string> = { aberto: 'Já o temos', espera: 'À espera da tua resposta', resolvido: 'Resolvido', recusado: 'Não foi possível' };
export function Help() {
  const { data: d } = useGet('getMyHelp'), [kind, setKind] = useState<Kind>('apoio'), topics = Object.entries(TOPICS[kind]) as [string, string][], [topic, setTopic] = useState('conta'), [text, setText] = useState(''), send = useDo('askHelp', { ok: t('Já temos o teu pedido. A resposta chega às notificações.'), done: () => setText('') }), say = useDo('replyHelp', { ok: t('Enviado.') }), join = useDo('answerInvite', { also: ['me'] }), set = useDo('updateSettings', { also: ['me'] }), about = topics.some(([k]) => k === topic) ? topic : topics[0]![0];
  const reply = async (id: string) => { const v = await ask({ title: t('Responder à equipa'), field: { label: t('Mensagem'), long: true, min: 2, max: 2000 }, yes: t('Enviar') }); if (v) say.mutate({ id, text: v }); };
  return <>{d?.invite && <Card><Pad><Stack gap={14}><div><Heading>{t('Queres fazer parte da equipa?')}</Heading><Text kind="muted">{t('Convidaram-te para ajudar a cuidar do Largo. Vais ver denúncias e decidir com calma e respeito. Tudo o que fizeres fica registado.')}</Text></div><Line gap={8} wrap><Button variant="primary" disabled={join.isPending} onClick={() => join.mutate({ yes: true })}>{t('Aceitar')}</Button><Button disabled={join.isPending} onClick={() => join.mutate({ yes: false })}>{t('Agora não')}</Button></Line></Stack></Pad></Card>}
    <Card><Pad><Stack gap={16}><div><Heading>{t('Pedir ajuda')}</Heading><Text kind="muted">{t('Conta-nos o que se passa. Quem responde é uma pessoa da equipa.')}</Text></div><Select label={t('É sobre')} value={kind} onChange={(k) => { setKind(k); setTopic(Object.keys(TOPICS[k])[0]!); }} options={(Object.keys(KIND) as Kind[]).map((k) => [k, t(KIND[k])])} /><Select label={t('Assunto')} value={about} onChange={setTopic} options={topics.map(([k, n]) => [k, t(n)])} /><Area label={t('O que se passa?')} hint={t('Nunca escrevas a tua palavra-passe nem envies documentos.')} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} /><div><Button variant="primary" icon={LifeBuoy} disabled={send.isPending || text.trim().length < 10} onClick={() => send.mutate({ kind, topic: about, text: text.trim() })}>{t('Enviar pedido')}</Button></div></Stack></Pad></Card>
    <Card><Pad><Stack gap={18}><Heading>{t('Os teus pedidos')}</Heading>{d?.items.length ? d.items.map((k) => <Stack key={k.id} gap={8}><Line between wrap><Text kind="strong">{t(k.title)}</Text><Tag blue={k.state === 'espera'}>{t(STATE[k.state] ?? k.state)}</Tag></Line><Text>{k.text}</Text><Text kind="muted">{ago(k.at)}{k.due && k.state !== 'resolvido' && ` · ${t('respondemos até {day}', { day: shortDay(k.due) })}`}</Text>{k.talk.map((m, i) => <Text key={i}><strong>{m.mine ? t('Tu:') : t('A equipa:')}</strong> {m.text}</Text>)}<div><Button small variant={k.state === 'espera' ? 'primary' : 'secondary'} onClick={() => void reply(k.id)}>{k.state === 'espera' ? t('Responder') : t('Acrescentar')}</Button></div></Stack>) : <Text kind="muted">{t('Ainda não pediste ajuda.')}</Text>}</Stack></Pad></Card>
    <Card><Pad><Switch label={t('Quero experimentar novidades')} hint={t('Vês algumas funções antes de toda a gente. Podem ter falhas.')} checked={!!d?.tests} disabled={!d} onChange={(testes) => set.mutate({ testes })} /></Pad></Card></>;
}
