import './subjects.css';
import { BookOpen, Camera, Clapperboard, CookingPot, Disc3, Shirt, Tractor, Car, Castle, Cpu, Dumbbell, Gamepad2, GraduationCap, Hash, House, Leaf, Music, Palette, PartyPopper, PawPrint, Sprout, TramFront, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { Card, Go, Heading, Icon } from '../ui/controls';
import { Pad } from '../ui/kit';
import { INK } from './ink';
import { topicName } from './topic';

const SUBJECT: Record<string, LucideIcon> = { comida: CookingPot, musica: Music, livros: BookOpen, viagens: TramFront, desporto: Dumbbell, natureza: Leaf, fotografia: Camera, cinema: Clapperboard, jogos: Gamepad2, casa: Sprout, tecnologia: Cpu, familia: House, animais: PawPrint, festas: PartyPopper, artes: Palette, historia: Castle, estudos: GraduationCap, motores: Car, danca: Disc3, moda: Shirt, campo: Tractor };
/** Os assuntos de que se fala. Com `pick` filtra ali mesmo; sem ele, leva ao Explorar já filtrado. */
export function Subjects({ on, pick, title = t('Por assunto'), action, slim }: { /** Numa só fila, por cima do que se está a ver. */ slim?: boolean; on?: string; pick?: (k: string) => void; title?: string; action?: ReactNode }) {
  const { data } = useGet('getExplore'); if ((data?.topics.length ?? 0) < 3) return null;
  if (slim) return <ul className="x-temas" style={INK} aria-label={title}>{pick && <li><button type="button" aria-pressed={!on} onClick={() => pick('')}><b>{t('De tudo')}</b></button></li>}{data!.topics.map(k => { const inner = <><i><Icon as={SUBJECT[k] ?? Hash} size={16} /></i><b>{topicName(k)}</b></>; return <li key={k}>{pick ? <button type="button" aria-pressed={on === k} onClick={() => pick(on === k ? '' : k)}>{inner}</button> : <Go to={`/explorar?assunto=${encodeURIComponent(k)}`}>{inner}</Go>}</li>; })}</ul>;
  return <Card><Pad><Heading action={action}>{title}</Heading></Pad><ul className="x-assuntos" style={INK}>{data!.topics.map(k => { const inner = <><Icon as={SUBJECT[k] ?? Hash} size={24} /><b>{topicName(k)}</b></>; return <li key={k}>{pick ? <button type="button" aria-pressed={on === k} onClick={() => pick(on === k ? '' : k)}>{inner}</button> : <Go to={`/explorar?assunto=${encodeURIComponent(k)}`}>{inner}</Go>}</li>; })}</ul></Card>;
}
