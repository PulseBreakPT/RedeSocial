// O que tens em comum com esta pessoa, no perfil dela. Só o que já podias ver noutro sítio, e sem nada em comum não aparece.
import { CalendarDays, Camera, HeartHandshake, MapPin, Sparkles, UsersRound, type LucideIcon } from 'lucide-react';
import type { Profile } from '../../core/types';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { Go, Icon } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { INK } from './ink';
import './pulso.css';
import { named } from './named';
import { SideCard } from './people';
import { howLong } from './social';
import { topicWord } from './topic';

/** As mesmas linhas no princípio de uma conversa entre dois amigos, sem repetir o nome nem as caras que já lá estão. */
export function NovosAmigos({ who, short }: { who: string; short?: boolean }) {
  const { data: k } = useGet('getCommon', { who }); if (!k) return null;
  const list: [LucideIcon, string][] = [...(k.since ? [[HeartHandshake, howLong(k.since).text === 'Desde hoje' ? t('Desde hoje') : t('Amigos há {time}', { time: howLong(k.since).text })] as [LucideIcon, string]] : []), ...(k.groups ? [[UsersRound, k.groups.n === 1 ? t('Têm em comum {name}', { name: k.groups.names[0]! }) : t('Pertencem às mesmas {n} comunidades', { n: k.groups.n })] as [LucideIcon, string]] : []), ...(k.topics ? [[Sparkles, t('Falam de {what}', { what: k.topics.slice(0, 3).map(topicWord).join(', ') })] as [LucideIcon, string]] : []), ...(k.event ? [[CalendarDays, t('Estiveram no mesmo encontro: {name}', { name: k.event.name })] as [LucideIcon, string]] : []), ...(k.city ? [[MapPin, t('São de {city}', { city: k.city })] as [LucideIcon, string]] : [])];
  return <>{list.slice(0, short ? 2 : 4).map(([icon, text]) => <li key={text}><Icon as={icon} size={16} />{text}</li>)}</>;
}
export default function EmComum({ who }: { who: Pick<Profile, 'id' | 'handle'> }) {
  const { data: k } = useGet('getCommon', { who: who.id }); if (!k || !Object.keys(k).some((n) => n !== 'unseen')) return null;
  const long = k.since ? howLong(k.since) : undefined;
  const list: ([LucideIcon, string, (string | undefined)?] | undefined)[] = [
    long && [HeartHandshake, long.text === 'Desde hoje' ? t('Amigos desde hoje') : t('Amigos há {time}', { time: long.text }), `/nos/${who.handle}`],
    k.groups && [UsersRound, k.groups.n === 1 ? t('Também está em {name}', { name: k.groups.names[0]! }) : t('Pertencem às mesmas {n} comunidades', { n: k.groups.n }), k.groups.n === 1 ? `/grupos/${k.groups.id}` : undefined],
    k.event && [CalendarDays, t('Estiveram no mesmo encontro: {name}', { name: k.event.name }), `/eventos/${k.event.id}`],
    k.topics && [Sparkles, `${plural(k.topics.length, 'interesse em comum', 'interesses em comum')}: ${k.topics.slice(0, 3).map(topicWord).join(', ')}`],
    k.city ? [MapPin, t('Também é de {city}', { city: k.city })] : undefined,
    k.photos ? [Camera, plural(k.photos, 'fotografia em conjunto', 'fotografias em conjunto')] : undefined,
  ];
  return <SideCard title={t('O que têm em comum')}><ul className="u-comum" style={INK}>
    {k.followers && <li><span><Faces who={k.followers.who.slice(0, 2)} size={24} />{t(k.followers.n === 1 ? '{names} segue este perfil' : '{names} seguem este perfil', { names: named(k.followers.who, k.followers.n) })}</span></li>}
    {list.filter((l) => !!l).map(([icon, text, to]) => { const inner = <><i><Icon as={icon} size={20} /></i>{text}</>; return <li key={text}>{to ? <Go to={to}>{inner}</Go> : <span>{inner}</span>}</li>; })}
  </ul></SideCard>;
}
