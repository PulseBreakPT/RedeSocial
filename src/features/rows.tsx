import { coverStyle, defaultCover } from './coverArt';
import * as stylex from '@stylexjs/stylex';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { Group } from '../../core/types';
import { t } from '../lib/i18n';
import { ago, plural } from '../lib/util';
import { Avatar, PAPERS } from '../ui/controls';
import { floor, floorOf } from '../ui/floor';
import { Line, Menu, type Items } from '../ui/kit';
import { Photo } from '../ui/media';
import { JoinButton, PRIVACY, With } from './people';
import { INK } from './ink';
import './rows.css';
import '../ui/canto.css';

export { INK };
export const Clubs = ({ children, big }: { children: ReactNode; /** A primeira em destaque. */ big?: boolean }) => <ul className="r-clubes" data-destaque={big || undefined} style={INK}>{children}</ul>;
/** Uma comunidade: nas minhas, a última coisa que lá se disse; nas outras, do que se trata e a porta de entrada. */
export function Club({ group: g, tools }: { group: Group; tools?: Items | undefined }) {
  const to = `/grupos/${g.id}`;
  return <li className="r-clube">
    <Link to={to} viewTransition className={`r-capa ${stylex.props(PAPERS[g.tone] ?? PAPERS[0]).className}`} {...(!g.cover && { 'data-mar': 'capa', style: coverStyle(g.floor ?? defaultCover(true), true) ?? floor(floorOf(g), 1.2) })}>{g.cover && <span className="r-capa-foto"><Photo id={g.cover} /></span>}<span className="r-cara"><Avatar who={g} size={48} square /></span><span><span className="r-titulo">{g.name}</span><span className="r-conta">{t(PRIVACY[g.privacy])}, {plural(g.members, 'membro', 'membros')}</span></span>{!!g.fresh && <span className="r-novas">{plural(g.fresh, 'nova', 'novas')}</span>}</Link>
    <div className="r-corpo">{g.joined && g.latest ? <Link to={`/p/${g.latest.id}`} viewTransition className="r-dito"><Avatar who={g.latest.who} size={32} /><span><small><b>{g.latest.who.name}</b>, {ago(g.latest.at)}</small><span className="r-duas">{g.latest.text || t('Publicou')}</span></span></Link> : <span className="r-duas">{g.about || g.topic}</span>}
      <With who={g.friends} say={g.friends.length === 1 ? t('está cá') : t('estão cá')} />{!g.joined && <Line gap={4}><JoinButton group={g} small />{tools && <Menu label={t('Opções de {name}', { name: g.name })} size={18} items={tools} />}</Line>}</div>
  </li>;
}
