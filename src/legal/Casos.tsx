import type { LucideIcon } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { INK } from '../features/ink';
import { deckTheme } from '../theme/themes';
import { Go, Icon } from '../ui/controls';
import './leitura.css';

export type Caso = [icon: LucideIcon, name: string, sub: string, to: string];
/** O caminho certo para cada situação, antes do texto. Um número de telefone abre a chamada. */
export const Casos = ({ title, list }: { title: string; list: Caso[] }) => <section className={`l-casos ${stylex.props(deckTheme).className}`} style={INK} aria-label={title} data-calado><h2>{title}</h2><div>{list.map(([icon, name, sub, to]) => { const inside = <><i><Icon as={icon} size={20} /></i><span><b>{name}</b><small>{sub}</small></span></>; return to.startsWith('tel:') ? <a key={to} href={to}>{inside}</a> : <Go key={to} to={to}>{inside}</Go>; })}</div></section>;
