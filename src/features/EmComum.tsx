// O que tens em comum com esta pessoa, no perfil dela. Só o que já podias ver noutro sítio, e sem nada em comum não aparece.
import { CalendarDays, Camera, HeartHandshake, MapPin, Newspaper, Sparkles, UsersRound, type LucideIcon } from 'lucide-react';
import type { Profile } from '../../core/types';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { Card, Go, Icon } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { INK } from './ink';
import './pulso.css';
import { named } from './named';
import { howLong } from './social';
import { topicWord } from './topic';

export default function EmComum({ who }: { who: Pick<Profile, 'id' | 'handle'> }) {
  const { data: k } = useGet('getCommon', { who: who.id }); if (!k || !Object.keys(k).length) return null;
  const long = k.since ? howLong(k.since) : undefined;
  const list: ([LucideIcon, string, (string | undefined)?] | undefined)[] = [
    long && [HeartHandshake, long.text === 'Desde hoje' ? t('Amigos desde hoje') : t('Amigos há {time}', { time: long.text }), `/nos/${who.handle}`],
    k.groups && [UsersRound, k.groups.n === 1 ? t('Também está em {name}', { name: k.groups.names[0]! }) : t('Pertencem às mesmas {n} comunidades', { n: k.groups.n }), k.groups.n === 1 ? `/grupos/${k.groups.id}` : undefined],
    k.event && [CalendarDays, t('Estiveram no mesmo encontro: {name}', { name: k.event.name }), `/eventos/${k.event.id}`],
    k.topics && [Sparkles, `${plural(k.topics.length, 'interesse em comum', 'interesses em comum')}: ${k.topics.slice(0, 3).map(topicWord).join(', ')}`],
    k.city ? [MapPin, t('Também é de {city}', { city: k.city })] : undefined,
    k.photos ? [Camera, plural(k.photos, 'fotografia em conjunto', 'fotografias em conjunto')] : undefined,
    k.unseen ? [Newspaper, plural(k.unseen, 'publicação por ver', 'publicações por ver')] : undefined,
  ];
  return <Card label={t('O que têm em comum')}><ul className="u-comum" style={INK}>
    {k.followers && <li><span><Faces who={k.followers.who} of={k.followers.n} />{t(k.followers.n === 1 ? '{names} segue este perfil' : '{names} seguem este perfil', { names: named(k.followers.who, k.followers.n) })}</span></li>}
    {list.filter((l) => !!l).map(([icon, text, to]) => { const inner = <><Icon as={icon} size={18} />{text}</>; return <li key={text}>{to ? <Go to={to}>{inner}</Go> : <span>{inner}</span>}</li>; })}
  </ul></Card>;
}
