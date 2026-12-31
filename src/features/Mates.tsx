import { Heart, MessageCircle, Star, UserRoundX, UsersRound } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { Person } from '../../core/types';
import { useDo } from '../api/queries';
import { ago } from '../lib/util';
import { t } from '../lib/i18n';
import { Avatar, Icon } from '../ui/controls';
import { Menu } from '../ui/kit';
import { FriendButton, introduce, useFriend, useOpenChat, useWave, waves } from './people';
import { INK } from './ink';
import { Verified } from './PostCard';
import './mates.css';
import '../ui/canto.css';

export const Mates = ({ children, label }: { children: ReactNode; label?: string }) => <ul className="r-gente" style={INK} aria-label={label}>{children}</ul>;

/** Um amigo numa linha: a cara, o que tem para dizer agora e a conversa a um toque. */
export function Mate({ who, say, top, on, onPick }: { who: Person; /** Com a ficha ao lado: abre-a em vez de sair da página. */ onPick?: (() => void) | undefined; on?: boolean; /** Está no topo da minha lista. */ top?: boolean; /** Em vez do trabalho e da terra. */ say?: string | undefined }) {
  const chat = useOpenChat(), wave = useWave(), bond = useDo('setLink'), { leave } = useFriend(who), friend = who.friendship === 'amigo', about = [who.work, who.city].filter(Boolean).join(', ') || `@${who.handle}`;
  return <li data-gente className="r-pessoa">{onPick && <button type="button" className="y-pega" aria-pressed={!!on} aria-label={t('Ver a ficha de {name}', { name: who.name })} onClick={onPick} />}<Link to={`/perfil/${who.handle}`} aria-hidden tabIndex={-1} viewTransition><Avatar who={who} size={96} presence /></Link>
    <div className="r-meio"><Link to={`/perfil/${who.handle}`} className="r-nome" viewTransition>{who.name}</Link><Verified on={who.verified} />{who.note && !say ? <span className="r-nota">{who.note.text}</span> : <span className="r-sub">{say ?? about}</span>}{!who.note && !say && friend && !who.online && !!who.lastSeen && <span className="r-sub">{t('Visto {when}', { when: ago(who.lastSeen) })}</span>}</div>
    <div className="r-atos">{friend ? <><button type="button" className="r-falar" data-dica={t('Mensagem')} aria-label={t('Mensagem a {name}', { name: who.name })} onClick={() => void chat(who.id)}><Icon as={MessageCircle} size={20} /></button><Menu label={t('Opções de {name}', { name: who.name })} size={18} items={[...waves(who, wave), { label: who.close ? t('Tirar dos amigos próximos') : t('Juntar aos amigos próximos'), icon: Star, on: who.close, run: () => bond.mutate({ who: who.id, kind: 'proximo', on: !who.close }) }, top !== undefined && { label: top ? t('Tirar do topo') : t('Pôr no topo'), icon: Heart, on: top, run: () => bond.mutate({ who: who.id, kind: 'favorito', on: !top }) }, { label: t('Apresentar a outro amigo'), icon: UsersRound, run: () => introduce(who) }, { label: t('Deixar de ser amigo'), icon: UserRoundX, danger: true, run: () => void leave() }]} /></> : <FriendButton who={who} small />}</div>
  </li>;
}
