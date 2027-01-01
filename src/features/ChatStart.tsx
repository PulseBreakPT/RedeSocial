// O lado direito das mensagens quando ainda não há conversa aberta: começar uma e ver quem está por cá. Quem espera resposta já está na lista, mesmo ao lado.
import * as stylex from '@stylexjs/stylex';
import { Coffee, MessagesSquare, SquarePen, UsersRound } from 'lucide-react';
import { useNavigate } from 'react-router';
import { rpc } from '../api/backend';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { firstName } from '../lib/util';
import { deckTheme } from '../theme/themes';
import { Avatar, Button, GoButton, Icon } from '../ui/controls';
import { toast } from '../ui/toast';
import { INK } from './ink';

export function ChatStart({ start }: { start: () => void }) {
  const { data } = useGet('getPeople'), navigate = useNavigate(), here = data?.filter((p) => p.friendship === 'amigo' && p.online).slice(0, 8) ?? [];
  const open = (who: string) => void rpc('openChat', { who }).then((x) => navigate(`/mensagens/${x.id}`), (e: Error) => toast(e.message));
  return <div className="i-sala" style={INK}>
    <section className={`i-abre ${stylex.props(deckTheme).className ?? ''}`} style={INK}>
      <div><span className="i-marca"><Icon as={MessagesSquare} size={32} /></span><span><h2>{t('Com quem queres falar?')}</h2><p>{t('Escolhe uma conversa ou começa outra.')}</p></span></div>
      <div className="i-comecar"><Button variant="primary" icon={SquarePen} onClick={start}>{t('Nova conversa')}</Button><Button icon={Coffee} onClick={() => void import('./Cafe').then((m) => m.openCafe())}>{t('Café?')}</Button><GoButton icon={UsersRound} to="/amigos">{t('Ver amigos')}</GoButton></div>
      {here.length > 0 && <><h3>{t('Estão por cá agora')}</h3><ul>{here.map((p) => <li key={p.id}><button type="button" aria-label={t('Falar com {name}, que está por cá', { name: p.name })} onClick={() => open(p.id)}><Avatar who={p} size={48} presence /><b>{firstName(p.name)}</b></button></li>)}</ul></>}
    </section>
  </div>;
}
