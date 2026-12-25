// As linhas e os cartões das páginas principais: amigos, comunidades, notificações e festas.
import * as stylex from '@stylexjs/stylex';
import { Heart, MessageCircle, Star, UserRoundX, UsersRound } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router';
import type { Group, Person } from '../../core/types';
import { useDo } from '../api/queries';
import { t } from '../lib/i18n';
import { ago, plural } from '../lib/util';
import { c } from '../theme/tokens.stylex';
import { Avatar, Icon, PAPERS } from '../ui/controls';
import { floor, floorOf } from '../ui/floor';
import { Line, Menu, type Items } from '../ui/kit';
import { Photo } from '../ui/media';
import { FriendButton, introduce, JoinButton, PRIVACY, useFriend, useOpenChat, useWave, waves, With } from './people';
import { Verified } from './PostCard';
import './rows.css';

/** As cores do tema, com nome, para as folhas de estilo à parte. */
export const INK = { '--ink': c.ink, '--second': c.second, '--muted': c.muted, '--wash': c.wash, '--paper': c.paper, '--inset': c.inset, '--hover': c.hover, '--edge': c.edge, '--link': c.link, '--soft': c.soft, '--act': c.act, '--on-act': c.onAct } as CSSProperties;
export const Mates = ({ children, label }: { children: ReactNode; label?: string }) => <ul className="r-gente" style={INK} aria-label={label}>{children}</ul>;

/** Um amigo numa linha: a cara, o que tem para dizer agora e a conversa a um toque. */
export function Mate({ who, say, top }: { who: Person; /** Está no topo da minha lista. */ top?: boolean; /** Em vez do trabalho e da terra. */ say?: string | undefined }) {
  const chat = useOpenChat(), wave = useWave(), bond = useDo('setLink'), { leave } = useFriend(who), friend = who.friendship === 'amigo', about = [who.work, who.city].filter(Boolean).join(' · ') || `@${who.handle}`;
  return <li data-gente className="r-pessoa"><Link to={`/perfil/${who.handle}`} aria-hidden tabIndex={-1} viewTransition><Avatar who={who} size={48} presence /></Link>
    <div className="r-meio"><Link to={`/perfil/${who.handle}`} className="r-nome" viewTransition>{who.name}</Link><Verified on={who.verified} />{who.note && !say ? <span className="r-nota">{who.note.text}</span> : <span className="r-sub">{say ?? about}</span>}{!who.note && !say && friend && !who.online && !!who.lastSeen && <span className="r-sub">{t('Visto {when}', { when: ago(who.lastSeen) })}</span>}</div>
    <div className="r-atos">{friend ? <><button type="button" className="r-falar" data-dica={t('Mensagem')} aria-label={t('Mensagem a {name}', { name: who.name })} onClick={() => void chat(who.id)}><Icon as={MessageCircle} size={20} /></button><Menu label={t('Opções de {name}', { name: who.name })} size={18} items={[...waves(who, wave), { label: who.close ? t('Tirar dos amigos próximos') : t('Juntar aos amigos próximos'), icon: Star, on: who.close, run: () => bond.mutate({ who: who.id, kind: 'proximo', on: !who.close }) }, top !== undefined && { label: top ? t('Tirar do topo') : t('Pôr no topo'), icon: Heart, on: top, run: () => bond.mutate({ who: who.id, kind: 'favorito', on: !top }) }, { label: t('Apresentar a outro amigo'), icon: UsersRound, run: () => introduce(who) }, { label: t('Deixar de ser amigo'), icon: UserRoundX, danger: true, run: () => void leave() }]} /></> : <FriendButton who={who} small />}</div>
  </li>;
}

export const Clubs = ({ children }: { children: ReactNode }) => <ul className="r-clubes" style={INK}>{children}</ul>;
/** Uma comunidade: nas minhas, a última coisa que lá se disse; nas outras, do que se trata e a porta de entrada. */
export function Club({ group: g, tools }: { group: Group; tools?: Items | undefined }) {
  const to = `/grupos/${g.id}`;
  return <li className="r-clube">
    <Link to={to} viewTransition className={`r-capa ${stylex.props(PAPERS[g.tone] ?? PAPERS[0]).className}`} {...(!g.cover && { 'data-mar': 'capa', style: floor(floorOf(g), 1.2) })}>{g.cover && <span className="r-capa-foto"><Photo id={g.cover} /></span>}<span className="r-cara"><Avatar who={g} size={48} square /></span><span><span className="r-titulo">{g.name}</span><span className="r-conta">{t(PRIVACY[g.privacy])} · {plural(g.members, 'membro', 'membros')}</span></span>{!!g.fresh && <span className="r-novas">{plural(g.fresh, 'nova', 'novas')}</span>}</Link>
    <div className="r-corpo">{g.joined && g.latest ? <Link to={`/p/${g.latest.id}`} viewTransition className="r-dito"><Avatar who={g.latest.who} size={32} /><span><small><b>{g.latest.who.name}</b> · {ago(g.latest.at)}</small><span className="r-duas">{g.latest.text || t('Publicou')}</span></span></Link> : <span className="r-duas">{g.about || g.topic}</span>}
      <With who={g.friends} say={g.friends.length === 1 ? t('está cá') : t('estão cá')} />{!g.joined && <Line gap={4}><JoinButton group={g} small />{tools && <Menu label={t('Opções de {name}', { name: g.name })} size={18} items={tools} />}</Line>}</div>
  </li>;
}
