// Os primeiros dias: um passo de cada vez até haver gente com quem falar. Salta-se ou dispensa-se quando se quiser.
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Out } from '../api/backend';
import { q, useDo, useGetIf, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { feel } from '../lib/touch';
import { firstName } from '../lib/util';
import { Avatar, Button, Card, GoButton, Heading, IconButton } from '../ui/controls';
import { Fim } from '../ui/Fim';
import { Chips, Line, Pad, Row, Stack, Text } from '../ui/kit';
import { CityField } from './CityField';
import { JoinButton } from './join';
import { FriendButton } from './people';
import { because } from './shared';
import { TOPICS, topicName } from './topic';

type Step = NonNullable<Out<'getStart'>>['next'];
const SAY: Record<Step, [string, string]> = {
  interesses: ['De que gostas?', 'Escolhe pelo menos três, para te apresentarmos gente e conversas a teu gosto. Mudas quando quiseres.'],
  terra: ['De que terra és?', 'Para dares com vizinhos e encontros por perto. Aparece no teu perfil.'],
  pessoas: ['Quem é a tua gente?', 'Com três pessoas, o Início já parece a tua rua.'],
  comunidade: ['Onde te sentes em casa?', 'Há sempre um canto onde se gosta do mesmo que tu.'],
  conversa: ['Mete conversa', 'Há gente à espera de resposta. Uma frase chega para começar.'],
};
/** Fica aberta até sair da página, mesmo que o feed se volte a desenhar. */
let wide = false;
/** O que faltava da última vez, e a quem. O último passo costuma dar-se noutra página. */
let left: { who: string; last: boolean } | undefined;
export function Start() {
  const [open, setOpen] = useState(wide), [skip, setSkip] = useState<Step[]>([]), { data } = useQuery({ ...q('getStart', { skip }), refetchOnMount: 'always', placeholderData: (old) => old }), settle = useDo('settle');
  const me = useMe(), [done, setDone] = useState(false);
  useEffect(() => { if (data) left = { who: me.id, last: data.steps.every((k) => data.done[k] || k === data.next) }; else if (data === null && left) { if (left.who === me.id && left.last) { setDone(true); feel('certo'); } left = undefined; } }, [data, me.id]);
  const bye = () => { left = undefined; settle.mutate(undefined); };
  if (!data) return done ? <Card label={t('Para te sentires em casa')}><Fim title={t('Já és cá de casa, {name}', { name: firstName(me.name) })} onClose={() => setDone(false)}>{t('Os primeiros passos estão dados. O resto é conversa.')}</Fim></Card> : null; const { next } = data, [title, about] = SAY[next], n = data.steps.filter((k) => data.done[k]).length;
  return <Card label={t('Para te sentires em casa')}><Pad>{!open ? <Line between gap={8}><span><Text as="span" kind="strong">{t(title)}</Text><Text as="span" kind="muted">{n ? t('{n} de {total} já feitos', { n, total: data.steps.length }) : t('Para te sentires em casa')}</Text></span><Line gap={2}><Button small onClick={() => { wide = true; setOpen(true); }}>{t('Começar')}</Button><IconButton label={t('Já me oriento')} icon={X} size={18} onClick={bye} /></Line></Line> : <Stack gap={12}>
    <Stack gap={4}><Heading small action={<IconButton label={t('Já me oriento')} icon={X} size={18} onClick={bye} />}>{t(title)}</Heading><Text kind="muted">{t(about)}</Text></Stack>
    <Body key={next} d={data} />
    <Line between gap={8}><Text as="span" kind="small">{n ? t('{n} de {total} já feitos', { n, total: data.steps.length }) : t('Para te sentires em casa')}</Text><Button small variant="text" onClick={() => setSkip([...skip, next])}>{t('Agora não')}</Button></Line>
  </Stack>}</Pad></Card>;
}
function Body({ d }: { d: NonNullable<Out<'getStart'>> }) {
  const [on, setOn] = useState<string[]>(d.temas), [city, setCity] = useState(d.city), like = useDo('setInterests', { also: ['people', 'groups', 'me'] }), save = useDo('updateProfile', { also: ['people'] }), { data: groups } = useGetIf(d.next === 'comunidade', 'getGroups');
  if (d.next === 'interesses') return <><Chips label={t('De que gostas?')} value={on} onChange={(k) => setOn(on.includes(k) ? on.filter((o) => o !== k) : [...on, k])} options={Object.keys(TOPICS).map((k) => [k, topicName(k)])} /><div><Button variant="primary" disabled={on.length < 3 || like.isPending} onClick={() => like.mutate({ topics: on.filter((k) => k in TOPICS) as never })}>{t('Continuar')}</Button></div></>;
  if (d.next === 'terra') return <form onSubmit={(e) => { e.preventDefault(); if (city.trim()) save.mutate({ city: city.trim() }); }}><Stack gap={8}><CityField label={t('A tua terra')} value={city} onChange={setCity} /><div><Button type="submit" variant="primary" disabled={!city.trim() || save.isPending}>{t('Continuar')}</Button></div></Stack></form>;
  if (d.next === 'pessoas') return d.people.length ? <><ul>{d.people.map((p) => <Row key={p.id} flat lead={<Avatar who={p} size={48} />} title={p.name} sub={p.club ? t('Também está em {name}', { name: p.club }) : because(p.why as never) ?? ([p.work, p.city].filter(Boolean).join(', ') || `@${p.handle}`)} to={`/perfil/${p.handle}`}><FriendButton who={p} small /></Row>)}</ul><div><GoButton small to="/amigos?ver=sugestoes">{t('Ver mais pessoas')}</GoButton></div></> : <div><GoButton to="/amigos?ver=sugestoes">{t('Chama quem conheces')}</GoButton></div>;
  if (d.next === 'comunidade') { const list = groups?.filter((g) => !g.joined && !g.circle && g.state === 'fora').slice(0, 3) ?? []; return <><ul>{list.map((g) => <Row key={g.id} flat lead={<Avatar who={g} size={48} square />} title={g.name} sub={because(g.why) ?? g.about} to={`/grupos/${g.id}`}><JoinButton group={g} small /></Row>)}</ul><div><GoButton small to="/grupos?ver=descobrir">{t('Ver todas')}</GoButton></div></>; }
  return d.talks.length ? <ul>{d.talks.map((k) => <Row key={k.id} flat lead={<Avatar who={k.person} size={48} />} title={k.first ? t('{name} ainda não teve resposta', { name: firstName(k.person.name) }) : k.person.name} sub={k.text} to={`/p/${k.id}`}><GoButton small variant="soft" to={`/p/${k.id}`}>{t('Responder')}</GoButton></Row>)}</ul> : <div><GoButton to="/explorar">{t('Explorar')}</GoButton></div>;
}
