// O que liga quem está a ver a quem é visto, num só olhar: há quanto tempo, onde se cruzam e uma frase para começar.
import { Building2, CalendarDays, Cake, ChevronRight, Luggage, MapPin, Shuffle, Sparkles, UsersRound, type LucideIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ProfileView } from '../../../core/profileView';
import type { Out } from '../../api/backend';
import { useGetIf, useMe } from '../../api/queries';
import { locale, t } from '../../lib/i18n';
import { firstName, fold, plural, shortDay } from '../../lib/util';
import { Avatar, Card, Go, Icon, IconButton } from '../../ui/controls';
import { INK } from '../ink';
import { useSay } from '../montra/gente';
import { howLong } from '../social';
import './ligacao.css';

type Us = Out<'getUs'>; type Idea = Out<'suggestPeople'>[number]; type Fact = { icon: LucideIcon; text: string; to?: string };
type Seen = Pick<ProfileView, 'id' | 'name' | 'handle' | 'note' | 'hooks' | 'trip' | 'city' | 'work' | 'birthday' | 'canMessage' | 'memorial'>;
/** Dias até ao próximo aniversário, a partir de «MM-DD». */
export function daysTo(date: string, now = new Date()) { const [m = 1, d = 1] = date.split('-').map(Number), today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), next = new Date(today.getFullYear(), m - 1, d); if (next < today) next.setFullYear(next.getFullYear() + 1); return Math.round((+next - +today) / 864e5); }
/** Só o que já está à vista dos dois: o perfil que se abriu, os encontros e as comunidades onde estão ambos, e a razão por que se sugeriram. */
export function facts(who: Seen, mine: { city?: string | undefined }, us?: Us, idea?: Idea, now = Date.now()): Fact[] {
  const out: Fact[] = [], next = us?.events.filter((e) => e.at > now && !e.days).sort((a, b) => a.at - b.at)[0], club = us?.groups[0], days = who.birthday && !who.memorial ? daysTo(who.birthday, new Date(now)) : 99;
  if (days < 15) out.push({ icon: Cake, text: days === 0 ? t('Faz anos hoje') : days === 1 ? t('Faz anos amanhã') : t('Faz anos daqui a {n} dias', { n: days }), to: '/aniversarios' });
  if (next) out.push({ icon: CalendarDays, text: t('Vão os dois a {name}, {when}', { name: next.name, when: shortDay(next.at) }), to: `/eventos/${next.id}` });
  else if (us?.met) out.push({ icon: CalendarDays, text: t('Estiveram juntos em {name}', { name: us.met.name }), to: `/eventos/${us.met.id}` });
  if (club) out.push({ icon: UsersRound, text: us!.groups.length > 1 ? t('Os dois em {name} e mais {n}', { name: club.name, n: us!.groups.length - 1 }) : t('Os dois em {name}', { name: club.name }), to: `/grupos/${club.id}` });
  else if (idea?.club) out.push({ icon: UsersRound, text: t('Os dois em {name}', { name: idea.club }) });
  if (who.city && mine.city && fold(who.city) === fold(mine.city)) out.push({ icon: MapPin, text: t('São da mesma terra, {city}', { city: who.city }) });
  if (who.trip) out.push({ icon: Luggage, text: t('Vai estar em {city}', { city: who.trip.city }) });
  if (idea?.all.includes('encontro')) out.push({ icon: CalendarDays, text: t('Já estiveram no mesmo encontro') });
  if (idea?.all.includes('interesses')) out.push({ icon: Sparkles, text: t('Gostam das mesmas coisas') });
  if (idea?.all.includes('trabalho')) out.push({ icon: Building2, text: t('Fazem o mesmo') });
  return out.slice(0, 4);
}
/** Frases para puxar conversa, a partir do que a própria pessoa escreveu no perfil. */
export function openers(who: Seen) {
  const n = firstName(who.name), hook = who.hooks[0];
  return [who.note && t('Vi a tua nota: “{text}”. Conta mais!', { text: who.note.text }), hook && t('Gostei do que disseste sobre “{q}”. Porquê?', { q: hook.q }), who.trip && t('Vi que vais viajar. Diz quando chegas!'), who.city && t('Se eu fosse à tua terra, o que é que não podia perder?'), who.work && t('Como é o teu dia a dia no trabalho, {name}?', { name: n }), t('{name}, que tal combinarmos qualquer coisa?', { name: n }), t('Olá, {name}! Que tens feito?', { name: n })].filter((k): k is string => !!k);
}
export function Ligacao({ who }: { who: ProfileView }) {
  const me = useMe(), say = useSay(), friend = who.friendship === 'amigo', { data: us } = useGetIf(friend, 'getUs', { who: who.id }), { data: ideas } = useGetIf(!friend, 'suggestPeople'), [turn, setTurn] = useState(0);
  const list = useMemo(() => facts(who, me, us, ideas?.find((p) => p.id === who.id)), [who, me, us, ideas]), lines = who.canMessage && !who.memorial ? openers(who) : [], name = firstName(who.name), shown = lines.map((_, i) => lines[(i + turn) % lines.length]!).slice(0, 3);
  if (!friend && !list.length && !shown.length) return null;
  return <Card label={friend ? t('Tu e {name}', { name }) : t('O que vos liga')}><div className="ps-ligacao" style={INK}>
    {friend ? <Go to={`/nos/${who.id}`} className="ps-dois"><span><Avatar who={me} size={40} /><Avatar who={who} size={40} /></span><span><b>{t('Tu e {name}', { name })}</b><small>{us ? t('Amigos desde {when}', { when: new Date(us.since).toLocaleDateString(locale, { month: 'long', year: 'numeric' }) }) + (howLong(us.since).left > 0 && howLong(us.since).left < 31 ? t(', quase a fazer {n}', { n: plural(howLong(us.since).turn, 'ano', 'anos') }) : '') : t('O que foram deixando um ao outro')}</small></span><Icon as={ChevronRight} size={18} /></Go> : <h2>{list.length > 0 ? t('O que vos liga') : t('Para puxar conversa')}</h2>}
    {list.length > 0 && <ul>{list.map((f) => <li key={f.text}>{f.to ? <Go to={f.to}><Icon as={f.icon} size={18} />{f.text}</Go> : <span><Icon as={f.icon} size={18} />{f.text}</span>}</li>)}</ul>}
    {shown.length > 0 && <div className="ps-falas" role="group" aria-label={t('Para puxar conversa')} data-fluxo="">{shown.map((k) => <button key={k} type="button" aria-label={t('Escrever a {name}: {text}', { name: who.name, text: k })} onClick={() => void say(who.id, k)}>{k}</button>)}{lines.length > 3 && <IconButton label={t('Outras frases')} icon={Shuffle} size={18} onClick={() => setTurn(turn + 3)} />}</div>}
  </div></Card>;
}
