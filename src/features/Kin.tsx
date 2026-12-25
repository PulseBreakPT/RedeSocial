// Quem adiciona ou segue alguém costuma conhecer quem lhe é próximo: a fila abre-se logo por baixo.
import { useGet, useGetIf } from '../api/queries';
import type { Person } from '../../core/types';
import { X } from 'lucide-react';
import { t } from '../lib/i18n';
import { firstName } from '../lib/util';
import { Card, Heading, IconButton } from '../ui/controls';
import { Pad } from '../ui/kit';
import { PersonCard, Rail } from './people';

export function Kin({ who, onClose }: { who: Person; onClose: () => void }) {
  const { data: theirs } = useGetIf(who.id, 'getLinks', { who: who.id, what: 'amigos' }), { data: some } = useGet('suggestPeople');
  const fresh = (l?: Person[]) => l?.filter((p) => p.friendship === 'nenhum' && p.id !== who.id) ?? [], near = fresh(theirs), rest = fresh(some).filter((p) => !near.some((n) => n.id === p.id)), list = [...near, ...rest].slice(0, 10);
  if (!theirs || !some || !list.length) return null;
  return <div className="c-abre"><Card label={t('Quem também podes conhecer')}><Pad><Heading small action={<IconButton label={t('Fechar')} icon={X} size={18} onClick={onClose} />}>{near.length ? t('Gente próxima de {name}', { name: firstName(who.name) }) : t('Quem também podes conhecer')}</Heading></Pad><Rail>{list.map((p) => <PersonCard key={p.id} who={p} rail />)}</Rail></Card></div>;
}
