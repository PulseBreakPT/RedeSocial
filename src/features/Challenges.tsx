// Desafios de comunidade: participa quem quer, com uma publicação. Não há vencedores, pontos nem prémios.
import './desafios.css';
import { BookOpen, Camera, Check, Footprints, Images, Palette, Plus, UserPlus, UsersRound, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { Group } from '../../core/types';
import type { Out } from '../api/backend';
import { useDo, useGet } from '../api/queries';
import { openComposer } from '../layout/composer-state';
import { t } from '../lib/i18n';
import { firstName, plural } from '../lib/util';
import { useView } from '../lib/view';
import { ask } from '../ui/ask';
import { Area, Button, Card, Empty, Field, GoButton, Heading, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Faces } from '../ui/Faces';
import { Chips, Line, Pad, Stack, Tag, Text, Wrong } from '../ui/kit';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { Words } from '../ui/WordsField';
import { INK } from './ink';
import { pickPeople } from './pick';
import { Posts } from './PostList';
import { Shots } from './shared';
import { With } from './people';

type Challenge = Out<'getChallenges'>[number];
const KINDS: Record<Challenge['kind'], [string, LucideIcon]> = { fotografia: ['Fotografia', Camera], criatividade: ['Criatividade', Palette], desporto: ['Desporto', Footprints], conhecimento: ['Conhecimento', BookOpen] };
const left = (c: Challenge) => { const d = Math.ceil((c.until - Date.now()) / 864e5); return c.over ? t('Terminou') : d <= 1 ? t('Último dia') : t('Mais {n}', { n: plural(d, 'dia', 'dias') }); };
const WAYS = { so: 'Cada um por si', dois: 'A dois', equipa: 'Em equipa' } as const;
export const openChallenge = (g: Group) => show((close) => <Form g={g} onClose={close} />);
function Form({ g, onClose }: { g: Group; onClose: () => void }) {
  const [title, setTitle] = useState(''), [about, setAbout] = useState(''), [kind, setKind] = useState<Challenge['kind']>('fotografia'), [days, setDays] = useState('7'), [way, setWay] = useState<keyof typeof WAYS>('so'), [steps, setSteps] = useState<string[]>([]), [error, setError] = useState(''), save = useDo('saveChallenge', { quiet: true, done: onClose }), lone = steps.length === 1;
  return <Dialog title={t('Novo desafio')} onClose={onClose} foot={<Button type="submit" form="desafio" variant="primary" disabled={title.trim().length < 3 || lone || save.isPending}>{t('Lançar')}</Button>}><form id="desafio" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate({ group: g.id, title: title.trim(), about: about.trim(), kind, days: Number(days), ...(steps.length > 1 && { steps }), ...(way !== 'so' && { mode: way }) }, { onError: (k) => setError(k.message) }); }}><Stack gap={12}>
    <Field label={t('O desafio')} required maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} /><Area label={t('Como se participa')} maxLength={500} value={about} onChange={(e) => setAbout(e.target.value)} />
    <Chips label={t('Tipo')} value={kind} onChange={setKind} options={(Object.keys(KINDS) as Challenge['kind'][]).map((k) => [k, t(KINDS[k][0]), KINDS[k][1]])} /><Chips label={t('Quanto tempo')} value={days} onChange={setDays} options={[['3', t('Três dias')], ['7', t('Uma semana')], ['14', t('Duas semanas')], ['30', t('Um mês')]]} />
    <Chips label={t('Com quem')} value={way} onChange={setWay} options={(Object.keys(WAYS) as (keyof typeof WAYS)[]).map((k) => [k, t(WAYS[k])] as const)} />
    <Words label={t('Etapas, se quiseres dividir o desafio')} hint={lone ? t('Junta pelo menos mais uma.') : t('Uma de cada vez, pela ordem em que se fazem.')} value={steps} onChange={setSteps} max={10} length={60} />
    <Text kind="small">{t('Entra quem quiser, é só publicar. Aqui não há prémios nem classificações.')}</Text><Wrong>{error}</Wrong>
  </Stack></form></Dialog>;
}
const publish = (c: Challenge, step?: number) => openComposer(c.kind === 'fotografia' ? 'foto' : 'texto', { group: { id: c.group.id, name: c.group.name }, challenge: { id: c.id, title: step === undefined ? c.title : c.steps![step]!.text, ...(step !== undefined && { step }) } });
/** As etapas, por ordem. Carregar numa publica para ela; as que já estão levam um visto. */
function Steps({ c }: { c: Challenge }) {
  const can = c.joined && !c.over;
  return <ol className="dz-etapas" style={INK}>{c.steps!.map((k, n) => { const inner = <><i aria-hidden data-feita={k.done || undefined}>{k.done ? <Icon as={Check} size={16} /> : n + 1}</i><span><b>{k.text}</b><small>{k.done ? (c.team && c.team.people.length > 1 ? t('Feita pela tua equipa') : t('Já fizeste')) : k.n ? plural(k.n, 'pessoa já fez', 'pessoas já fizeram') : t('Ainda por fazer')}</small></span>{can && !k.done && <Icon as={Plus} size={20} />}</>; return <li key={n}>{can ? <button type="button" aria-label={t(k.done ? 'Publicar outra vez: {name}' : 'Publicar a etapa: {name}', { name: k.text })} onClick={() => publish(c, n)}>{inner}</button> : <div>{inner}</div>}</li>; })}</ol>;
}
/** Com quem faço este desafio, quem falta responder e quem me chamou. */
function Team({ c }: { c: Challenge }) {
  const call = useDo('callTeam', { ok: t('Convite enviado.') }), answer = useDo('answerTeam'), leave = useDo('leaveTeam'), { data } = useGet('getMembers', { id: c.group.id }), team = c.team, two = c.mode === 'dois', full = team && team.room <= 0, busy = [...(team?.people ?? []), ...(team?.asked ?? [])].map((p) => p.id);
  const pick = () => pickPeople({ title: two ? t('Com quem o fazes?') : t('Quem entra na equipa?'), yes: t('Convidar'), min: 1, max: team ? team.room : two ? 1 : 4, hint: t('Só quem é da comunidade. Cada pessoa decide se quer entrar.'), from: (data ?? []).filter((m) => m.state === 'membro' && m.person.friendship !== 'eu' && !busy.includes(m.person.id)).map((m) => m.person), onDone: (who) => call.mutate({ id: c.id, who }) });
  return <div className="dz-equipa" style={INK}>
    {c.calls?.map((k) => <p key={k.id}><Faces who={k.people} size={32} /><span><b>{t('{name} quer fazer contigo', { name: firstName(k.people[0]!.name) })}</b></span><span className="dz-gestos"><Button small variant="yes" disabled={answer.isPending} onClick={() => answer.mutate({ id: c.id, team: k.id, on: true })}>{t('Bora')}</Button><Button small disabled={answer.isPending} onClick={() => answer.mutate({ id: c.id, team: k.id, on: false })}>{t('Agora não')}</Button></span></p>)}
    {team && busy.length > 1 ? <p><Faces who={[...team.people, ...team.asked]} size={32} /><span><b>{team.people.length > 1 ? (two ? t('A tua dupla') : t('A tua equipa')) : t('À espera de resposta')}</b><small>{[...team.people.map((p) => (p.friendship === 'eu' ? t('tu') : firstName(p.name))), ...team.asked.map((p) => t('{name}, por responder', { name: firstName(p.name) }))].join(' · ')}</small></span>{!full && <Button small icon={UserPlus} disabled={!data || call.isPending} onClick={pick}>{t('Chamar mais')}</Button>}<Button small variant="text" disabled={leave.isPending} onClick={() => void ask({ title: t('Sair da equipa?'), text: t('O que publicaste fica. Podes juntar-te a outra equipa.'), yes: t('Sair') }).then((ok) => { if (ok) leave.mutate({ id: c.id }); })}>{t('Sair')}</Button></p>
      : !c.calls?.length && <p><span><b>{two ? t('Este faz-se a dois') : t('Este faz-se em equipa')}</b><small>{two ? t('Chama alguém da comunidade.') : t('Chama até quatro pessoas da comunidade.')}</small></span><Button small variant="soft" icon={UserPlus} disabled={!data || call.isPending} onClick={pick}>{t('Chamar')}</Button></p>}
  </div>;
}
function One({ c, see, detail, focus }: { c: Challenge; see?: () => void; detail?: boolean; focus?: boolean }) {
  const end = useDo('endChallenge'), [name, icon] = KINDS[c.kind], done = c.steps?.filter((k) => k.done).length ?? 0, rich = !!c.steps || !!c.mode;
  return <Stack gap={8}><Line gap={8} wrap><Tag icon={icon}>{t(name)}</Tag>{c.mode && <Tag icon={UsersRound}>{t(WAYS[c.mode])}</Tag>}<Tag>{left(c)}</Tag></Line><Text kind="strong">{c.title}</Text>{c.about && <Text>{c.about}</Text>}
    {c.steps && !detail && <Text kind="muted">{done ? t('{n} de {all} etapas feitas', { n: done, all: c.steps.length }) : plural(c.steps.length, 'etapa', 'etapas')}</Text>}
    {c.n > 0 ? <With who={c.who} of={c.n} say={c.n === 1 ? t('participou') : t('participaram')} /> : !c.over && !c.mine && <Text kind="muted">{t('Ainda ninguém participou.')}</Text>}
    {detail && c.mode && !c.over && c.joined && <Team c={c} />}{detail && c.steps && <Steps c={c} />}
    <Line gap={8} wrap>{!see && !detail ? <GoButton small to={`/grupos/${c.group.id}?ver=desafios&desafio=${c.id}`}>{t('Ver em {name}', { name: c.group.name })}</GoButton> : <>{!c.over && c.joined && !c.steps && <Button small variant={c.mine ? 'secondary' : 'primary'} onClick={() => publish(c)}>{c.mine ? t('Participar outra vez') : t('Participar')}</Button>}{see && (c.n > 0 || c.mine || rich) && <Button small variant={c.steps && !c.over ? 'primary' : 'secondary'} autoFocus={focus} onClick={see}>{rich && !c.over ? t('Abrir o desafio') : t('Ver participações')}</Button>}{!c.over && c.canEnd && <Button small variant="danger" onClick={async () => { if (await ask({ title: t('Acabar o desafio?'), text: t('As participações ficam.'), bad: true, yes: t('Terminar') })) end.mutate({ id: c.id }); }}>{t('Terminar')}</Button>}</>}</Line></Stack>;
}
/** As fotografias de todos, pela ordem das etapas. */
function Album({ c }: { c: Challenge }) {
  const { data } = useGet('getChallengeAlbum', { id: c.id }); if (!data) return <Card><RowsSkeleton /></Card>;
  return data.length ? <Card label={t('Álbum do desafio')}><Pad><Stack gap={16}>{data.map((k) => <Stack key={k.name} gap={8}>{k.name ? <Heading small>{k.name}</Heading> : data.length > 1 && <Heading small>{t('Mais fotografias')}</Heading>}<Shots list={k.shots} /></Stack>)}</Stack></Pad></Card> : <Card><Empty icon={Images} title={t('O álbum ainda está vazio')}>{t('Vai-se enchendo com as fotografias de quem participa.')}</Empty></Card>;
}
/** O separador da comunidade: os que decorrem, os que acabaram e o que cada pessoa publicou. */
export function Challenges({ g }: { g: Group }) {
  const { data } = useGet('getChallenges', { group: g.id }), [seen, setSeen] = useView<string>('desafio', ''), [backTo, setBackTo] = useState<string>(), [show2, setShow] = useState<'posts' | 'album'>(), at = data?.find((c) => c.id === seen), can = g.joined && (!g.askPost || (g.role && g.role !== 'membro')), make = can && <Button small icon={Plus} onClick={() => openChallenge(g)}>{t('Lançar desafio')}</Button>;
  useEffect(() => { if (!at && backTo) setBackTo(undefined); }, [at, backTo]);
  if (!data) return null;
  // Acabado o desafio, o que fica é o álbum: é por ele que se abre.
  const many = (at?.shots ?? 0) > 1, view = many ? show2 ?? (at!.over ? 'album' : 'posts') : 'posts';
  if (at) return <><Card><Pad><Stack gap={12}><div><Button small variant="text" autoFocus onClick={() => { setBackTo(at.id); setSeen(''); setShow(undefined); }}>{t('Todos os desafios')}</Button></div><One c={at} detail />{many && <Chips label={t('O que queres ver')} value={view} onChange={setShow} options={[['posts', t('Publicações')], ['album', t('Álbum, {n}', { n: at.shots }), Images]]} />}</Stack></Pad></Card>{view === 'album' ? <Album c={at} /> : <Posts input={{ group: g.id, challenge: at.id }} empty={<Empty icon={KINDS[at.kind][1]} title={t('Ainda ninguém participou.')} />} />}</>;
  return !data.length ? <Card><Empty icon={Camera} title={t('Ainda não há desafios')} action={make}>{t('Uma fotografia por dia, uma receita da avó, dez quilómetros numa semana. Lança uma ideia para fazerem todos.')}</Empty></Card> : <Card><Pad><Stack gap={16}><Heading action={make}>{t('Desafios')}</Heading>{data.map((c) => <One key={c.id} c={c} focus={backTo === c.id} see={() => setSeen(c.id)} />)}</Stack></Pad></Card>;
}
/** Em Comunidades, os que estão a decorrer. */
export function Running() { const list = useGet('getChallenges', {}).data?.slice(0, 3); return !!list?.length && <Card label={t('Desafios a decorrer')}><Pad><Stack gap={16}><Heading>{t('Desafios a decorrer')}</Heading>{list.map((c) => <One key={c.id} c={c} />)}</Stack></Pad></Card>; }
