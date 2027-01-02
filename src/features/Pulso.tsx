// O que espera por ti, no cimo do Início. Só entra o que pede resposta ou o que não se vê noutro sítio do mesmo ecrã:
// as histórias contam-se na fila delas, os anos no cartão de hoje e, com o menu aberto ao lado, as comunidades já lá têm o número.
// A ordem é a da urgência (`pulso-contas.ts`): o que tem hora passa à frente, e o primeiro cartão é o maior.
import { AudioLines, CalendarDays, Clock3, Phone, X, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useGet } from '../api/queries';
import { commandScore, rest, resting, used } from '../lib/commandUsage';
import { t } from '../lib/i18n';
import { useWide } from '../lib/view';
import { Avatar, Go, Icon } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { toast } from '../ui/toast';
import { joined } from './call-state';
import { INK } from './ink';
import { taste, waitingForMe, type PulsoItem } from './pulso-contas';
import './pulso.css';

const SIGN: Partial<Record<PulsoItem['kind'], LucideIcon>> = { chamada: Phone, encontro: CalendarDays, convite: CalendarDays }, LATER = 4 * 36e5;
const usePulso = () => ({ pulse: useGet('getPulse'), groups: useGet('getGroups'), events: useGet('getEvents', { when: 'futuros' }), now: useGet('getNow'), plans: useGet('getPlans'), chats: useGet('getChats'), people: useGet('getPeople') });
/** As publicações só aparecem depois de se saber se há fila, e a fila só entra com elas: assim nunca empurra o que já lá está. Numa rede lenta não se espera mais do que isto, e então ela já não entra nesta visita: o que lá estaria continua nas notificações. */
export function usePulsoReady(rest: boolean) {
  const all = Object.values(usePulso()), [late, setLate] = useState(false), ready = rest && all.every((q) => !q.isPending);
  useEffect(() => { if (ready) return; const wait = setTimeout(() => setLate(true), 1500); return () => clearTimeout(wait); }, [ready]);
  return { ready: ready || late, late };
}
function Lead({ k }: { k: PulsoItem }) {
  const sign = SIGN[k.kind]; if (sign) return <i><Icon as={sign} size={20} /></i>;
  if (k.kind === 'comunidade') return <Avatar who={k.who![0]!} size={40} square />;
  const faces = <Faces who={k.who!.slice(0, 2)} size={40} />; return k.kind === 'sala' ? <span className="u-sala">{faces}<Icon as={AudioLines} size={16} /></span> : faces;
}
export function Pulso() {
  const beside = useWide(761), column = useWide(1081), { pulse: { data: pulse }, groups: { data: groups }, events: { data: events }, now: { data: now }, plans: { data: plans }, chats: { data: chats }, people: { data: people } } = usePulso(), at = joined.use(), [time, tick] = useState(Date.now);
  // As horas andam com a página aberta: de meio em meio minuto volta a ver o que já não pode esperar.
  useEffect(() => { const k = setInterval(() => { if (!document.hidden) tick(Date.now()); }, 30_000); return () => clearInterval(k); }, []);
  if (!pulse || !groups || !events) return null;
  const voice = now?.voice?.room === at?.id ? undefined : now?.voice;
  const list = waitingForMe({ pulse, groups: beside ? [] : groups, events, voice, plans, chats, people: column ? [] : people }, time, (k) => taste(commandScore(`pulso:${k}`), commandScore(`depois:${k}`))).filter((k) => !resting(k.id, time)).slice(0, beside ? 3 : 4);
  if (!list.length) return null;
  const later = (k: PulsoItem) => { used(`depois:${k.kind}`); rest(k.id, Date.now() + LATER); tick(Date.now()); toast(t('Fica para depois. Volto a lembrar-te daqui a 4 horas.')); };
  return <ul className="u-fila" style={INK} aria-label={t('À tua espera')}>{list.map((k) => <li key={k.id} data-ja={k.now || undefined}>
    <Go to={k.to} onClick={() => used(`pulso:${k.kind}`)}><Lead k={k} /><span><b>{k.name}</b><small>{k.now && <Icon as={Clock3} size={14} />}{k.say}</small></span></Go>
    <button type="button" aria-label={t('Deixar para depois: {name}', { name: k.name })} data-dica={t('Deixar para depois')} onClick={() => later(k)}><Icon as={X} size={16} /></button>
  </li>)}</ul>;
}
