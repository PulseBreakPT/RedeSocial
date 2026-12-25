// O que ainda falta no teu perfil, em cartões: cada um abre logo o que é preciso para o fazer.
import { Briefcase, Camera, Check, MapPin, PenLine, Quote, X, type LucideIcon } from 'lucide-react';
import type { Me } from '../../core/types';
import { openComposer } from '../layout/composer-state';
import { t } from '../lib/i18n';
import { useHabit } from '../lib/view';
import { Card, Heading, Icon, IconButton } from '../ui/controls';
import { Pad } from '../ui/kit';
import { INK } from './ink';
import './plus.css';

export function Nook({ me, posts, edit }: { me: Me; posts: number; edit: () => void }) {
  const [seen, setSeen] = useHabit<'sim' | 'nao'>('cantinho', 'sim', ['sim', 'nao']);
  const all: [LucideIcon, string, string, boolean, () => void][] = [
    [Camera, t('A tua cara'), t('Para te reconhecerem logo'), !!me.photo, edit], [Quote, t('Uma frase tua'), t('O que dirias à porta de casa'), !!me.bio, edit], [MapPin, t('A tua terra'), t('Aproxima-te de quem é de lá'), !!me.city, edit], [Briefcase, t('O que fazes'), t('Dá sempre conversa'), !!me.work, edit], [PenLine, t('A primeira publicação'), t('Um olá já chega'), posts > 0, () => openComposer('texto')],
  ], done = all.filter((k) => k[3]).length;
  if (seen === 'nao' || done === all.length) return null;
  return <Card label={t('Compõe o teu cantinho')}><Pad><Heading action={<IconButton label={t('Deixar para depois')} icon={X} size={18} onClick={() => setSeen('nao')} />}>{t('Compõe o teu cantinho')}</Heading><div className="x-passo" style={INK} role="img" aria-label={t('{n} de {total} já feitos', { n: done, total: all.length })}>{all.map((k) => <i key={k[1]} data-feito={k[3] || undefined} />)}</div></Pad>
    <ul className="x-canto" style={INK}>{[...all].sort((a, b) => Number(a[3]) - Number(b[3])).map(([icon, name, why, ok, run]) => <li key={name}><button type="button" disabled={ok} onClick={run}><span><Icon as={ok ? Check : icon} /></span><b>{name}</b><small>{ok ? t('Já está') : why}</small></button></li>)}</ul></Card>;
}
