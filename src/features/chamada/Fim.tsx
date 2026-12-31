// Depois de desligar: o que aconteceu, e o que se pode fazer a seguir. Nada segue sem a pessoa carregar.
import { CalendarClock, MessageCircle, Phone, PhoneIncoming, Video } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import type { Chat, Person, Room } from '../../../core/types';
import { rpc } from '../../api/backend';
import { fire } from '../../api/queries';
import { t } from '../../lib/i18n';
import { session } from '../../lib/rtc';
import { firstName, minutes } from '../../lib/util';
import { Avatar, Icon } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { show } from '../../ui/modal';
import { toast } from '../../ui/toast';
import { call, joined, ringing } from '../call-state';
import { ChatFace } from '../ChatFace';
import { INK } from '../ink';
import { openPlanCall } from '../PlannedCalls';
import './chamada.css';

export type End = 'feita' | 'ninguem' | 'agora-nao' | 'caiu' | 'segue';
export interface Last { room: Room; /** A outra pessoa, ou quem lá estava. */ others: Person[]; chat?: Chat | undefined; /** Fui eu que desliguei. */ byMe: boolean; /** Segundos à conversa, desde que alguém atendeu. */ secs: number; /** Segundos a tocar. */ rang: number; /** Quando acabou, a ligação estava em baixo. */ lost: boolean; small: boolean }
const RING = 40, GIVE_UP = 10;
/** Como acabou. Quem desiste ao fim de dois toques sabe bem o que fez: aí não se mostra nada. */
export function outcome({ met, byMe, rang, lost, open, one }: { met: boolean; byMe: boolean; rang: number; lost: boolean; /** A sala continua com gente. */ open: boolean; /** Era só para uma pessoa. */ one: boolean }): End | null {
  if (open && (byMe || lost)) return 'segue'; if (met) return lost && !byMe ? 'caiu' : 'feita';
  if (byMe) return rang >= GIVE_UP ? 'ninguem' : null; return one && rang < RING ? 'agora-nao' : 'ninguem';
}
const QUICK = ['Liga-me quando puderes.', 'Era só para saber de ti.', 'Falamos amanhã?'];
export async function ended(x: Last) {
  const met = x.others.length > 0; let left = 0;
  // Num grupo ou numa chamada por ligação, a conversa pode continuar sem mim.
  if (x.room.link || x.chat?.isGroup) try { const now = await rpc('getRoom', { id: x.room.id }); left = now.ended ? 0 : now.members.filter((m) => m.person.friendship !== 'eu').length; } catch { /* já fechou */ }
  const how = outcome({ met, byMe: x.byMe, rang: x.rang, lost: x.lost, open: left > 0, one: !!x.chat && !x.chat.isGroup }); if (!how || session.get() || ringing.get()) return;
  const name = x.chat?.isGroup || x.room.link ? x.room.title : firstName(x.others[0]?.name ?? x.chat?.name ?? x.room.title), [title, sub] = words(how, name, x, left);
  // Quem já andava noutra página não leva com uma janela à frente do que está a fazer.
  if (x.small || !x.room.chat) { if (how !== 'segue') toast(`${title} ${sub}`.trim(), x.room.chat ? { to: `/mensagens/${x.room.chat}` } : {}); else toast(title, { long: true, action: { label: t('Voltar a entrar'), run: () => back(x) } }); return; }
  show((close) => <Fim x={x} how={how} title={title} sub={sub} onClose={close} />);
}
const back = (x: Last) => call({ kind: 'chamada', video: x.room.video, ...(x.room.link ? { link: x.room.link } : { room: x.room.id }) });
const lasted = (secs: number) => (secs < 60 ? t('Falaram menos de um minuto.') : t('Estiveram {time} à conversa.', { time: minutes(Math.round(secs / 60)) }));
const words = (how: End, name: string, x: Last, left: number): [string, string] => how === 'segue' ? [x.lost && !x.byMe ? t('A tua ligação caiu.') : t('Saíste da chamada.'), left === 1 ? t('Ficou lá uma pessoa.') : t('Ficaram lá {n} pessoas.', { n: left })]
  : how === 'caiu' ? [t('A chamada caiu.'), `${lasted(x.secs)} ${t('Dá para continuar de onde ficaram.')}`] : how === 'feita' ? [t('Chamada terminada.'), lasted(x.secs)]
    : how === 'agora-nao' ? [t('{name} não pode atender agora.', { name }), t('Podes deixar uma mensagem ou combinar outra hora.')] : [x.chat?.isGroup ? t('Ninguém atendeu.') : t('{name} não atendeu.', { name }), t('Podes deixar uma mensagem ou combinar outra hora.')];
function Fim({ x, how, title, sub, onClose }: { x: Last; how: End; title: string; sub: string; onClose: () => void }) {
  // Se entretanto toca outra vez, ou se já se está noutra chamada, isto deixa de interessar.
  const busy = joined.use(), rings = ringing.use(); useEffect(() => { if (busy || rings) onClose(); }, [!!busy, !!rings]); // eslint-disable-line react-hooks/exhaustive-deps
  const chat = x.room.chat!, navigate = useNavigate(), [sent, setSent] = useState(false), again = { icon: x.room.video ? Video : Phone, name: how === 'caiu' ? t('Voltar a ligar') : t('Ligar outra vez'), run: () => call({ kind: 'chamada', chat, video: x.room.video }) }, talk = how === 'ninguem' || how === 'agora-nao';
  const acts = [how === 'segue' ? { icon: PhoneIncoming, name: t('Voltar a entrar'), run: () => back(x) } : again, { icon: CalendarClock, name: how === 'feita' ? t('Marcar a próxima') : t('Marcar para depois'), run: () => openPlanCall(chat) }];
  return <Dialog quiet title={t('Chamada')} onClose={onClose}><div className="ch-fim" style={INK}>
    {x.chat ? <ChatFace chat={x.chat} size={128} /> : x.others[0] && <Avatar who={x.others[0]} size={128} />}<h3>{title}</h3><p>{sub}</p>
    {talk && !sent && <div role="group" aria-label={t('Deixar uma mensagem')} className="ch-frases">{QUICK.map((q) => <button key={q} type="button" onClick={() => { setSent(true); fire('sendMessage', { chat, text: t(q) }); toast(t('A mensagem já seguiu.')); }}>{t(q)}</button>)}</div>}
    <div className="ch-seguir">{acts.map((a) => <button key={a.name} type="button" onClick={() => { onClose(); a.run(); }}><i><Icon as={a.icon} size={24} /></i>{a.name}</button>)}<button type="button" onClick={() => { onClose(); void navigate(`/mensagens/${chat}`); }}><i><Icon as={MessageCircle} size={24} /></i>{t('Abrir a conversa')}</button></div>
  </div></Dialog>;
}
