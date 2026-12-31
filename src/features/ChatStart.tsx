// O lado direito das mensagens quando ainda não há conversa aberta: começar uma, ver quem está por cá e responder a quem espera.
import * as stylex from '@stylexjs/stylex';
import { Coffee, CornerUpLeft, MessagesSquare, SquarePen, UsersRound } from 'lucide-react';
import { useNavigate } from 'react-router';
import type { Chat } from '../../core/types';
import { rpc } from '../api/backend';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { firstName } from '../lib/util';
import { night } from '../theme/themes';
import { Avatar, Button, Go, GoButton, Icon } from '../ui/controls';
import { toast } from '../ui/toast';
import { ChatFace, LastIcon } from './ChatFace';
import { gistOf, stamp } from './chat-lib';
import { INK } from './ink';

const waits = (k: Chat) => k.kind === 'privada' && !k.archived && !k.muted && !k.locked && !k.request && !k.closed && !!k.last && !k.last.mine && !k.last.deleted && !k.last.call && k.last.kind !== 'sistema';
export function ChatStart({ chats, start }: { chats: Chat[] | undefined; start: () => void }) {
  const { data } = useGet('getPeople'), navigate = useNavigate(), here = data?.filter((p) => p.friendship === 'amigo' && p.online).slice(0, 8) ?? [], waiting = chats?.filter(waits).slice(0, 4) ?? [];
  const open = (who: string) => void rpc('openChat', { who }).then((x) => navigate(`/mensagens/${x.id}`), (e: Error) => toast(e.message));
  return <div className="i-sala" style={INK}>
    <section className={`i-abre ${stylex.props(night).className ?? ''}`} style={INK}>
      <div><span className="i-marca"><Icon as={MessagesSquare} size={32} /></span><span><h2>{t('Com quem queres falar?')}</h2><p>{t('Escolhe uma conversa ou começa outra.')}</p></span></div>
      <div className="i-comecar"><Button variant="primary" icon={SquarePen} onClick={start}>{t('Nova conversa')}</Button><Button icon={Coffee} onClick={() => void import('./Cafe').then((m) => m.openCafe())}>{t('Café?')}</Button><GoButton icon={UsersRound} to="/amigos">{t('Ver amigos')}</GoButton></div>
      {here.length > 0 && <><h3>{t('Estão por cá agora')}</h3><ul>{here.map((p) => <li key={p.id}><button type="button" aria-label={t('Falar com {name}, que está por cá', { name: p.name })} onClick={() => open(p.id)}><Avatar who={p} size={48} presence /><b>{firstName(p.name)}</b></button></li>)}</ul></>}
    </section>
    {waiting.length > 0 && <section className="i-esperam"><h3>{t('Esperam por ti')}</h3><ul>{waiting.map((k) => <li key={k.id}><Go to={`/mensagens/${k.id}`}><span className="i-topo-de"><ChatFace chat={k} size={48} presence /><span><strong>{k.name}</strong><time>{stamp(k.last!.at)}</time></span></span><span className="i-disse"><LastIcon chat={k} />{gistOf(k.last!)}</span><span className="i-responder"><Icon as={CornerUpLeft} size={16} />{t('Responder')}</span></Go></li>)}</ul></section>}
  </div>;
}
