// Tudo o que ajuda a chegar bem a um encontro: o que saber antes de ir, com quem se vai e o «já cá estou».
import { Accessibility, Car, CloudRain, HeartHandshake, MapPin, MapPinCheck, MapPinned, UserRoundX, UsersRound, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { EventView } from '../../../core/types';
import type { Out } from '../../api/backend';
import { useDo } from '../../api/queries';
import { t } from '../../lib/i18n';
import { firstName, plural } from '../../lib/util';
import { ask } from '../../ui/ask';
import { Avatar, Button, Card, Heading, Icon } from '../../ui/controls';
import { Chips, Line, Pad, Progress, Row, Stack, Switch, Text } from '../../ui/kit';
import { INK } from '../ink';
import './chegada.css';

type Meeting = Out<'getEvent'>;
/** Abre uma hora antes e fecha quando acaba: até lá não ocupa lugar. */
export function Cheguei({ e }: { e: Meeting }) {
  const go = useDo('checkIn'), early = Date.now() < e.at; if (e.cancelled || e.days || Date.now() <= e.at - 36e5 || Date.now() >= e.end) return null;
  return <div className="e-agora" style={INK}><i><Icon as={e.mineHere ? MapPinCheck : MapPin} size={24} /></i><span><b>{e.mineHere ? t('Já cá estás. Aproveita!') : early ? t('Está quase a começar') : t('Está a acontecer agora')}</b><small>{e.here > 0 ? plural(e.here, 'pessoa já chegou', 'pessoas já chegaram') : t('Quando chegares, diz aqui. Quem vai fica a saber.')}</small></span><Button variant={e.mineHere ? 'secondary' : 'yes'} aria-pressed={e.mineHere} disabled={go.isPending} onClick={() => go.mutate({ id: e.id, on: !e.mineHere })}>{e.mineHere ? t('Afinal ainda não') : t('Cheguei')}</Button></div>;
}
const Bit = ({ icon, name, children }: { icon: LucideIcon; name: string; children: ReactNode }) => <li><i><Icon as={icon} size={20} /></i><div><b>{name}</b>{children}</div></li>;
/** O que convém saber antes de dizer que sim. */
export function Saber({ e }: { e: EventView }) {
  const hidden = !e.canEdit && e.mine !== 'vou' && !e.cancelled && e.end > Date.now(), min = !e.cancelled && e.at > Date.now() ? e.minimum ?? 0 : 0; if (!hidden && !min && !e.access && !e.rain) return null;
  return <ul className="e-saber" style={INK} aria-label={t('Bom saber')}>
    {hidden && <Bit icon={MapPinned} name={t('O sítio exato aparece quando confirmares')}><span>{t('Se ainda não conheces o grupo, combina num lugar público.')}</span></Bit>}
    {min > 0 && <Bit icon={UsersRound} name={e.going >= min ? t('Já há gente que chegue') : e.days ? t('Precisa de {n}', { n: plural(min, 'pessoa', 'pessoas') }) : min - e.going === 1 ? t('Falta uma pessoa para acontecer') : t('Faltam {n} pessoas para acontecer', { n: min - e.going })}>{!e.days && <Progress label={t('Pessoas que vão, do mínimo de {n}', { n: min })} value={e.going / min} />}<span>{e.days ? t('Até uma hora antes. Se faltar gente, não se faz e toda a gente é avisada.') : t('O mínimo é {n}, até uma hora antes.', { n: min })}</span></Bit>}
    {e.rain && <Bit icon={CloudRain} name={t('Se chover')}><span>{e.rain}</span></Bit>}
    {e.access && <Bit icon={Accessibility} name={t('Acessos, crianças e cães')}><span>{e.access}</span></Bit>}
  </ul>;
}
/** Depois do sim: com quem se vai e como se chega. Cada escolha diz o que faz antes de ser feita. */
export function Ida({ e }: { e: Meeting }) {
  const change = useDo('tripOptions', { also: ['posts'] }), rides = e.guests.filter((g) => g.ride && g.person.friendship !== 'eu'), alone = e.guests.filter((g) => g.solo), missing = e.guests.filter((g) => g.absent), going = e.mine === 'vou' && !e.cancelled && !e.days && e.at > Date.now();
  if (!going && !rides.length && !alone.length && !missing.length) return null;
  const top = Math.max(e.plus ?? 1, e.guest ? e.n ?? 1 : 0), mates = e.guest ? e.n ?? 1 : 0;
  const update = (patch: { guest?: boolean; n?: number; solo?: boolean; ride?: string }) => change.mutate({ id: e.id, guest: !!e.guest, ...(mates > 1 && patch.guest === undefined && { n: mates }), solo: !!e.solo, ride: e.ride ?? '', ...patch });
  const write = async () => { const ride = await ask({ title: t('Boleias'), text: t('Só quem vai lê esta nota. Evita moradas e números de telefone.'), field: { label: t('O que ofereces ou procuras'), value: e.ride, max: 100 }, yes: t('Guardar') }); if (ride !== false) update({ ride }); };
  return <Card label={t('Chegar lá')}><Pad><Stack gap={12}><Heading>{going || e.end > Date.now() ? t('Chegar lá') : t('Como correu a chegada')}</Heading>
    {going && <>{top > 1 ? <Stack gap={8}><Text kind="strong">{t('Quantas pessoas levas contigo?')}</Text><Chips label={t('Quantas pessoas levas contigo?')} disabled={change.isPending} value={String(mates)} onChange={(k) => update(Number(k) > 1 ? { guest: true, n: Number(k) } : { guest: k === '1' })} options={Array.from({ length: top + 1 }, (_, k) => [String(k), k ? `+${k}` : t('Ninguém')] as const)} /><Text kind="small">{e.seats ? t('Cada uma ocupa um lugar em teu nome.') : t('Contam em teu nome.')}</Text></Stack> : top > 0 && <Switch label={t('Levo alguém comigo')} hint={e.seats ? t('Guarda mais um lugar em teu nome.') : t('Conta mais uma pessoa em teu nome.')} checked={!!e.guest} disabled={change.isPending} onChange={(guest) => update({ guest })} />}
      {!e.canEdit && <Switch label={t('Vou só, gostava que me recebessem')} hint={t('Avisa {name}, para dar por ti à chegada. Mais ninguém vê.', { name: firstName(e.host.name) })} checked={!!e.solo} disabled={change.isPending} onChange={(solo) => update({ solo })} />}
      <Line between gap={8}><Text as="span" kind="body"><strong style={{ display: 'block' }}>{t('Boleia')}</strong><Text as="span" kind="muted">{e.ride || t('Ofereces lugar ou procuras quem te leve?')}</Text></Text><Button small icon={Car} disabled={change.isPending} onClick={() => void write()}>{e.ride ? t('Mudar') : t('Escrever')}</Button></Line></>}
    </Stack></Pad>{(rides.length > 0 || alone.length > 0 || missing.length > 0) && <ul>{rides.map((g) => <Row key={`b${g.person.id}`} flat lead={<Avatar who={g.person} size={40} />} title={firstName(g.person.name)} sub={g.ride} to={`/perfil/${g.person.handle}`} />)}
      {alone.map((g) => <Row key={`s${g.person.id}`} flat lead={<span className="e-bola" style={INK}><Icon as={HeartHandshake} size={20} /></span>} title={t('{name} vem só', { name: firstName(g.person.name) })} sub={t('Pede companhia à chegada.')} to={`/perfil/${g.person.handle}`} />)}
      {missing.length > 0 && <Row flat lead={<span className="e-bola" style={INK}><Icon as={UserRoundX} size={20} /></span>} title={missing.length === 1 ? t('Uma pessoa não registou a chegada') : t('{n} pessoas não registaram a chegada', { n: missing.length })} sub={missing.slice(0, 6).map((g) => firstName(g.person.name)).join(', ')} />}</ul>}</Card>;
}
