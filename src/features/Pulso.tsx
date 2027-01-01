// O que espera por ti, no cimo do Início. Só entra o que pede resposta ou o que não se vê noutro sítio do mesmo ecrã:
// as histórias contam-se na fila delas, os anos no cartão de hoje e, com o menu aberto ao lado, as comunidades já lá têm o número.
import { AudioLines, CalendarDays } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { firstName, plural } from '../lib/util';
import { useWide } from '../lib/view';
import { Avatar, Go, Icon } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { joined } from './call-state';
import { INK } from './ink';
import { named } from './named';
import './pulso.css';

const Item = ({ to, lead, name, say }: { to: string; lead: ReactNode; name: string; say: string }) => <li><Go to={to}>{lead}<span><b>{name}</b><small>{say}</small></span></Go></li>;
const usePulso = () => ({ pulse: useGet('getPulse'), groups: useGet('getGroups'), events: useGet('getEvents', { when: 'futuros' }), now: useGet('getNow') });
/** As publicações só aparecem depois de se saber se há fila, e a fila só entra com elas: assim nunca empurra o que já lá está. Numa rede lenta não se espera mais do que isto, e então ela já não entra nesta visita: o que lá estaria continua nas notificações. */
export function usePulsoReady(rest: boolean) {
  const { pulse, groups, events, now } = usePulso(), [late, setLate] = useState(false), ready = rest && [pulse, groups, events, now].every((q) => !q.isPending);
  useEffect(() => { if (ready) return; const wait = setTimeout(() => setLate(true), 1500); return () => clearTimeout(wait); }, [ready]);
  return { ready: ready || late, late };
}
export function Pulso() {
  const beside = useWide(761), { pulse: { data: p }, groups: { data: groups }, events: { data: events }, now: { data: now } } = usePulso(), at = joined.use();
  if (!p || !groups || !events) return null;
  const clubs = beside ? [] : groups.filter((g) => g.joined && !!g.fresh), asks = events.filter((e) => e.mine === 'convidado' && !e.cancelled), [ask] = asks, [club] = clubs, r = p.replied, v = now?.voice?.room === at?.id ? undefined : now?.voice;
  if (!r && !ask && !club && !v) return null;
  return <ul className="u-fila" style={INK} aria-label={t('À tua espera')}>
    {v && <Item to={`/direto/${v.room}`} lead={<span className="u-sala"><Faces who={v.who.slice(0, 2)} size={40} /><Icon as={AudioLines} size={16} /></span>} name={t(v.n === 1 ? '{names} está numa sala' : '{names} estão numa sala', { names: named(v.who, v.n) })} say={t('Entrar em «{name}»', { name: v.name })} />}
    {r && <Item to={r.href} lead={<Faces who={r.who.slice(0, 2)} size={40} />} name={t(r.n === 1 ? '{names} respondeu-te' : '{names} responderam-te', { names: named(r.who, r.n) })} say={r.href.startsWith('/p/') ? t('Ver a conversa') : t('Ver nas notificações')} />}
    {ask && <Item to={asks.length === 1 ? `/eventos/${ask.id}` : '/eventos?ver=convites'} lead={<i><Icon as={CalendarDays} size={20} /></i>} name={asks.length === 1 ? ask.name : plural(asks.length, 'convite por responder', 'convites por responder')} say={asks.length === 1 ? t('{name} espera a tua resposta', { name: firstName(ask.host.name) }) : asks.map((e) => e.name).join(', ')} />}
    {club && <Item to={clubs.length === 1 ? `/grupos/${club.id}` : '/grupos'} lead={<Avatar who={club} size={40} square />} name={clubs.length === 1 ? club.name : plural(clubs.length, 'comunidade com novidades', 'comunidades com novidades')} say={clubs.length === 1 ? plural(club.fresh!, 'publicação nova', 'publicações novas') : clubs.map((g) => g.name).join(', ')} />}
  </ul>;
}
