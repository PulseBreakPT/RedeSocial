import { saving } from '../lib/prefs';
import type { CoverKey } from '../../core/covers';
import { mini } from './mini';
import './subjects.css';
import { BookOpen, Camera, Clapperboard, CookingPot, Cpu, Dumbbell, Gamepad2, Hash, Leaf, Music, Sprout, TramFront, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { Card, Go, Heading, Icon } from '../ui/controls';
import { Pad } from '../ui/kit';
import { INK } from './ink';
import { paper } from './paper';
import { topicName } from './topic';

const scenes = new Map<string, CoverKey>([
  ['', 'ria'], ['comida', 'cafes-papel'], ['viagens', 'esplanada'], ['natureza', 'ria'],
  ['fotografia', 'barco-azul'], ['musica', 'janelas'], ['casa', 'cadeira-papel'],
  ['livros', 'cadeira-azul'], ['tecnologia', 'grafite'], ['cinema', 'andorinha-grafite'],
  ['desporto', 'barco-papel'], ['jogos', 'azul'], ['comboios', 'andorinha-azul'],
]);
const SUBJECT: Record<string, LucideIcon> = { comida: CookingPot, musica: Music, livros: BookOpen, viagens: TramFront, desporto: Dumbbell, natureza: Leaf, fotografia: Camera, cinema: Clapperboard, jogos: Gamepad2, casa: Sprout, tecnologia: Cpu };
/** Os assuntos de que se fala. Com `pick` filtra ali mesmo; sem ele, leva ao Explorar já filtrado. */
export function Subjects({ on, pick, title = t('Por assunto'), action, slim }: { /** Numa só fila, por cima do que se está a ver. */ slim?: boolean; on?: string; pick?: (k: string) => void; title?: string; action?: ReactNode }) {
  const { data } = useGet('getExplore'); if ((data?.topics.length ?? 0) < 3) return null;
  const pictures = !saving() || undefined;
  const art = (key: string) => pictures && <img alt="" src={mini(scenes.get(key) ?? 'calcada')} width={240} height={112} loading="lazy" decoding="async" />;
  if (slim) return <ul className="x-temas" data-postais={pictures} style={INK} aria-label={title}>{pick && <li><button type="button" aria-pressed={!on} onClick={() => pick('')}>{art('')}<b>{t('De tudo')}</b></button></li>}{data!.topics.map((k, i) => { const sea = paper(i, 0, .4), inner = <>{art(k)}<i className={sea.paper} style={sea.style}><Icon as={SUBJECT[k] ?? Hash} size={16} /></i><b>{topicName(k)}</b></>; return <li key={k}>{pick ? <button type="button" aria-pressed={on === k} onClick={() => pick(on === k ? '' : k)}>{inner}</button> : <Go to={`/explorar?assunto=${encodeURIComponent(k)}`}>{inner}</Go>}</li>; })}</ul>;
  return <Card><Pad><Heading action={action}>{title}</Heading></Pad><ul className="x-assuntos" style={INK} data-postais={pictures}>{data!.topics.map((k, i) => { const sea = paper(i, i % 5, 1.2), inner = <>{art(k)}<Icon as={SUBJECT[k] ?? Hash} size={24} /><b>{topicName(k)}</b></>; return <li key={k}>{pick ? <button type="button" aria-pressed={on === k} data-mar="capa" style={sea.style} className={sea.paper} onClick={() => pick(on === k ? '' : k)}>{inner}</button> : <Go to={`/explorar?assunto=${encodeURIComponent(k)}`} data-mar="capa" className={sea.paper} ground={sea.style}>{inner}</Go>}</li>; })}</ul></Card>;
}
