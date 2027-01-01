// A sala dos canais em ecrã largo: a casa e os canais à esquerda, a conversa ao meio e quem lá anda à direita.
import * as stylex from '@stylexjs/stylex';
import { CalendarDays, LayoutGrid, UsersRound } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Group, GroupMember } from '../../core/types';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { ago } from '../lib/util';
import { useWide } from '../lib/view';
import { night } from '../theme/themes';
import { Avatar, Go, Icon } from '../ui/controls';
import { groupCrowd } from './groupWords';
import { INK } from './ink';
import './grouprooms.css';

const ROLE = { dono: 'Dono', admin: 'Administra', moderador: 'Modera', membro: '' } as const;
const Person = ({ m }: { m: GroupMember }) => <li><Go to={`/perfil/${m.person.handle}`}><Avatar who={m.person} size={40} presence /><span><b>{m.person.name}</b><small>{ROLE[m.role] ? t(ROLE[m.role]) : m.person.online ? t('Está por cá') : m.person.lastSeen ? t('Visto {when}', { when: ago(m.person.lastSeen) }) : `@${m.person.handle}`}</small></span></Go></li>;
/** Quem está por cá primeiro. A lista respeita a privacidade de cada um, por isso pode não trazer toda a gente. */
function Crowd({ g }: { g: Group }) {
  const { data, error } = useGet('getMembers', { id: g.id }), all = error ? [] : (data ?? []).filter((m) => m.state === 'membro'), here = all.filter((m) => m.person.online), rest = all.filter((m) => !m.person.online).slice(0, 40);
  return <aside className="s-gente" aria-label={t('Quem anda por cá')}>{([[t('Por cá agora'), here], [t('Restantes'), rest]] as const).map(([name, l]) => l.length > 0 && <section key={name}><h3>{name}<i>{l.length}</i></h3><ul>{l.map((m) => <Person key={m.person.id} m={m} />)}</ul></section>)}</aside>;
}
const DOORS = [['?ver=publicacoes', 'Publicações', LayoutGrid], ['?ver=eventos', 'Eventos', CalendarDays], ['?ver=membros', 'Membros', UsersRound]] as const;
export function GroupRooms({ g, list, children }: { g: Group | undefined; list: ReactNode; /** Sem conversa aberta, no telemóvel a lista ocupa o ecrã todo. */ children: ReactNode }) {
  const people = useWide(1360), look = stylex.props(night).className;
  return <div className="s-casa" style={INK} data-gente={(people && !!g) || undefined} data-lista={!children || undefined}>
    <nav data-canais className={`s-canais ${look}`} style={INK} aria-label={t('Canais')}>{g && <>
      <Go to={`/grupos/${g.id}?ver=publicacoes`}><span className="s-topo"><Avatar who={g} size={48} square /><span><h1>{g.name}</h1><small>{groupCrowd(g)}</small></span></span></Go>
      <div className="s-portas">{DOORS.map(([to, label, icon]) => <Go key={label} to={`/grupos/${g.id}${to}`}><Icon as={icon} size={20} /><span>{t(label)}</span></Go>)}</div>
      {list}</>}</nav>
    {children}
    {people && g && <Crowd g={g} />}
  </div>;
}
