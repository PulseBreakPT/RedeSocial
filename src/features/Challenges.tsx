// Desafios de comunidade: participa quem quer, com uma publicação. Não há vencedores, pontos nem prémios.
import { BookOpen, Camera, Footprints, Palette, Plus, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { Group } from '../../core/types';
import type { Out } from '../api/backend';
import { useDo, useGet } from '../api/queries';
import { openComposer } from '../layout/composer-state';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { ask } from '../ui/ask';
import { Area, Button, Card, Empty, Field, GoButton, Heading } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, Line, Pad, Stack, Tag, Text, Wrong } from '../ui/kit';
import { show } from '../ui/modal';
import { Posts } from './PostList';
import { With } from './people';

type Challenge = Out<'getChallenges'>[number];
const KINDS: Record<Challenge['kind'], [string, LucideIcon]> = { fotografia: ['Fotografia', Camera], criatividade: ['Criatividade', Palette], desporto: ['Desporto', Footprints], conhecimento: ['Conhecimento', BookOpen] };
const left = (c: Challenge) => { const d = Math.ceil((c.until - Date.now()) / 864e5); return c.over ? t('Terminou') : d <= 1 ? t('Último dia') : t('Mais {n}', { n: plural(d, 'dia', 'dias') }); };
export const openChallenge = (g: Group) => show((close) => <Form g={g} onClose={close} />);
function Form({ g, onClose }: { g: Group; onClose: () => void }) {
  const [title, setTitle] = useState(''), [about, setAbout] = useState(''), [kind, setKind] = useState<Challenge['kind']>('fotografia'), [days, setDays] = useState('7'), [error, setError] = useState(''), save = useDo('saveChallenge', { quiet: true, done: onClose });
  return <Dialog title={t('Novo desafio')} onClose={onClose} foot={<Button type="submit" form="desafio" variant="primary" disabled={title.trim().length < 3 || save.isPending}>{t('Lançar')}</Button>}><form id="desafio" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate({ group: g.id, title: title.trim(), about: about.trim(), kind, days: Number(days) }, { onError: (k) => setError(k.message) }); }}><Stack gap={16}>
    <Field label={t('O desafio')} required maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} /><Area label={t('Como se participa')} maxLength={500} value={about} onChange={(e) => setAbout(e.target.value)} />
    <Chips label={t('Tipo')} value={kind} onChange={setKind} options={(Object.keys(KINDS) as Challenge['kind'][]).map((k) => [k, t(KINDS[k][0]), KINDS[k][1]])} /><Chips label={t('Quanto tempo')} value={days} onChange={setDays} options={[['3', t('Três dias')], ['7', t('Uma semana')], ['14', t('Duas semanas')], ['30', t('Um mês')]]} />
    <Text kind="small">{t('Entra quem quiser, é só publicar. Aqui não há prémios nem classificações.')}</Text><Wrong>{error}</Wrong>
  </Stack></form></Dialog>;
}
function One({ c, see, detail, focus }: { c: Challenge; see?: () => void; detail?: boolean; focus?: boolean }) {
  const end = useDo('endChallenge'), [name, icon] = KINDS[c.kind];
  return <Stack gap={12}><Line gap={8} wrap><Tag icon={icon}>{t(name)}</Tag><Tag>{left(c)}</Tag></Line><Text kind="strong">{c.title}</Text>{c.about && <Text>{c.about}</Text>}{c.n > 0 ? <With who={c.who} of={c.n} say={c.n === 1 ? t('participou') : t('participaram')} /> : !c.over && !c.mine && <Text kind="muted">{t('Ainda ninguém participou.')}</Text>}
    <Line gap={8} wrap>{!see && !detail ? <GoButton small to={`/grupos/${c.group.id}?ver=desafios`}>{t('Ver em {name}', { name: c.group.name })}</GoButton> : <>{!c.over && c.joined && <Button small variant={c.mine ? 'secondary' : 'primary'} onClick={() => openComposer(c.kind === 'fotografia' ? 'foto' : 'texto', { group: { id: c.group.id, name: c.group.name }, challenge: { id: c.id, title: c.title } })}>{c.mine ? t('Participar outra vez') : t('Participar')}</Button>}{see && (c.n > 0 || c.mine) && <Button small autoFocus={focus} onClick={see}>{t('Ver participações')}</Button>}{!c.over && c.canEnd && <Button small variant="danger" onClick={async () => { if (await ask({ title: t('Acabar o desafio?'), text: t('As participações ficam.'), bad: true, yes: t('Terminar') })) end.mutate({ id: c.id }); }}>{t('Terminar')}</Button>}</>}</Line></Stack>;
}
/** O separador da comunidade: os que decorrem, os que acabaram e o que cada pessoa publicou. */
export function Challenges({ g }: { g: Group }) {
  const { data } = useGet('getChallenges', { group: g.id }), [seen, setSeen] = useState<string>(), [backTo, setBackTo] = useState<string>(), at = data?.find((c) => c.id === seen), can = g.joined && (!g.askPost || (g.role && g.role !== 'membro')), make = can && <Button small icon={Plus} onClick={() => openChallenge(g)}>{t('Lançar desafio')}</Button>;
  useEffect(() => { if (!at && backTo) setBackTo(undefined); }, [at, backTo]);
  if (!data) return null; if (at) return <><Card><Pad><Stack gap={16}><div><Button small variant="text" autoFocus onClick={() => { setBackTo(at.id); setSeen(undefined); }}>{t('Todos os desafios')}</Button></div><One c={at} detail /></Stack></Pad></Card><Posts input={{ group: g.id, challenge: at.id }} empty={<Empty icon={KINDS[at.kind][1]} title={t('Ainda ninguém participou.')} />} /></>;
  return !data.length ? <Card><Empty icon={Camera} title={t('Ainda não há desafios')} action={make}>{t('Uma fotografia por dia, uma receita da avó, dez quilómetros numa semana. Lança uma ideia para fazerem todos.')}</Empty></Card> : <Card><Pad><Stack gap={24}><Heading action={make}>{t('Desafios')}</Heading>{data.map((c) => <One key={c.id} c={c} focus={backTo === c.id} see={() => setSeen(c.id)} />)}</Stack></Pad></Card>;
}
/** Em Comunidades, os que estão a decorrer. */
export function Running() { const list = useGet('getChallenges', {}).data?.slice(0, 3); return !!list?.length && <Card label={t('Desafios a decorrer')}><Pad><Stack gap={24}><Heading>{t('Desafios a decorrer')}</Heading>{list.map((c) => <One key={c.id} c={c} />)}</Stack></Pad></Card>; }
