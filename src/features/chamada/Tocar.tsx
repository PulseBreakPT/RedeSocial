// Quando alguém nos liga: no telemóvel sobe do fundo, à mão do polegar; no computador fica ao canto.
import { MessageSquareReply, Phone, PhoneOff, Video } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { rpc } from '../../api/backend';
import { fire, useGetIf, useMe } from '../../api/queries';
import { ring } from '../../lib/audio';
import { t } from '../../lib/i18n';
import { enter } from '../../lib/rtc';
import { firstName } from '../../lib/util';
import { Avatar } from '../../ui/controls';
import { toast } from '../../ui/toast';
import { ringing } from '../call-state';
import { Ato } from './Ato';
import './chamada.css';
import { Luz } from './Palco';

export function Ringing({ id, busy }: { id: string; /** Já estou noutra chamada: toca baixo e avisa-se o que acontece ao atender. */ busy?: boolean }) {
  const { data: room } = useGetIf(id, 'getRoom', { id }), { data: chats } = useGetIf(!!room?.chat, 'getChats'), me = useMe(), navigate = useNavigate(); const loud = !busy && me.settings.som && (me.settings.sossego ?? 0) < Date.now(); useEffect(() => (loud ? ring() : undefined), [loud]); useEffect(() => { const k = setTimeout(() => ringing.set(null), 45_000); return () => clearTimeout(k); }, [id]); useEffect(() => { if (room?.ended) ringing.set(null); }, [room?.ended]);
  const [say, setSay] = useState(false); if (!room || room.ended) return null; const caller = room.host, chat = chats?.find((c) => c.id === room.chat), group = chat?.isGroup ? chat.name : '', there = room.members.filter((m) => m.person.id !== caller.id).length;
  const refuse = () => { ringing.set(null); fire('declineCall', { id }); }, take = (cam?: boolean) => { ringing.set(null); void enter({ room: id, key: Date.now(), ...(cam === false && { cam }) }); };
  const talk = async () => room.chat ?? (await rpc('openChat', { who: caller.id })).id;
  // Recusar com uma palavra: a pessoa fica a saber porquê, sem ter de ir às mensagens.
  const answer = async (text: string) => { refuse(); try { await rpc('sendMessage', { chat: await talk(), text }); toast(t('A mensagem já seguiu para {name}.', { name: firstName(caller.name) })); } catch (e) { toast((e as Error).message); } };
  const write = async () => { refuse(); try { void navigate(`/mensagens/${await talk()}`); } catch (e) { toast((e as Error).message); } };
  return <section role="alertdialog" aria-label={t('{name} está a ligar', { name: caller.name })} className="ch-toca" data-ocupado={busy ? '' : undefined}>
    <Luz who={caller} /><div className="ch-quem"><span className="ch-halo ch-toque"><span aria-hidden /><span aria-hidden /><Avatar who={caller} size={busy ? 48 : 96} /></span><strong>{caller.name}</strong><span role="status">{room.video ? t('Videochamada') : t('Chamada de voz')}{group && `, ${t('para {name}', { name: group })}`}{there > 0 && `, ${there === 1 ? t('já lá está uma pessoa') : t('já lá estão {n} pessoas', { n: there })}`}</span>{busy && <span>{t('Se atenderes, sais da chamada onde estás.')}</span>}</div>
    {say ? <div role="group" aria-label={t('Responder com uma mensagem')} className="ch-frases">{[t('Já te ligo!'), t('Agora não me dá jeito. Ligo-te mais logo.'), t('Podes mandar mensagem?')].map((x) => <button key={x} type="button" onClick={() => void answer(x)}>{x}</button>)}<button type="button" onClick={() => void write()}>{t('Escrever outra coisa…')}</button></div>
      : room.video && <button type="button" className="ch-so-voz" onClick={() => take(false)}>{t('Atender sem câmara')}</button>}
    <div className="ch-resposta"><Ato icon={PhoneOff} label={t('Recusar')} say={t('Recusar')} tom="nao" onClick={refuse} /><Ato icon={MessageSquareReply} label={t('Responder com uma mensagem')} say={t('Mensagem')} aria-expanded={say} onClick={() => setSay(!say)} /><Ato icon={room.video ? Video : Phone} label={t('Atender')} say={t('Atender')} tom="sim" onClick={() => take()} /></div>
  </section>;
}
