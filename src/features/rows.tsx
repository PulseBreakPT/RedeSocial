import { coverStyle } from './coverArt';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { Group } from '../../core/types';
import { t } from '../lib/i18n';
import { ago, plural } from '../lib/util';
import { Avatar } from '../ui/controls';
import { Line, Menu, type Items } from '../ui/kit';
import { Photo } from '../ui/media';
import { crowdSays, groupCrowd, groupKind } from './groupWords';
import { JoinButton } from './join';
import { With } from './people';
import { INK } from './ink';
import './rows.css';
import '../ui/canto.css';

export { INK };
export const Clubs = ({ children, big, ...rest }: { children: ReactNode; /** A primeira em destaque. */ big?: boolean; 'data-chegam'?: string }) => <ul {...rest} className="r-clubes" data-destaque={big || undefined} style={INK}>{children}</ul>;
/** Uma comunidade, num cartão claro como os outros: a cor dela fica na cara, e só há capa quando há imagem. Nas minhas, a última coisa que lá se disse; nas outras, do que se trata e a porta de entrada. */
export function Club({ group: g, tools }: { group: Group; tools?: Items | undefined }) {
  const to = `/grupos/${g.id}`, art = coverStyle(g.floor ?? -1);
  return <li className="r-clube">
    <Link to={to} viewTransition className="r-capa">{g.cover ? <span className="r-vista"><Photo id={g.cover} /></span> : art && <span className="r-vista" style={art} />}
      <Avatar who={g} size={48} square /><span className="r-nomes"><span className="r-titulo">{g.name}</span><span className="r-conta">{groupKind(g)}, {groupCrowd(g)}</span></span>{!!g.fresh && <span className="r-novas">{plural(g.fresh, 'nova', 'novas')}</span>}</Link>
    <div className="r-corpo">{g.joined && g.latest ? <Link to={`/p/${g.latest.id}`} viewTransition className="r-dito"><Avatar who={g.latest.who} size={32} /><span><small><b>{g.latest.who.name}</b>, {ago(g.latest.at)}</small><span className="r-duas">{g.latest.text || t('Publicou')}</span></span></Link> : <span className="r-duas">{g.about || g.topic}</span>}
      <div className="r-fundo"><With who={g.friends} say={crowdSays(g)} />{!g.joined && <Line gap={4}><JoinButton group={g} small />{tools && <Menu label={t('Opções de {name}', { name: g.name })} size={18} items={tools} />}</Line>}</div></div>
  </li>;
}
