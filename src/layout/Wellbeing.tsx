import { Coffee, Hourglass } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { minutes } from '../lib/util';
import { Button, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Line, Text } from '../ui/kit';
import { spent } from './live';

/** Limites que a própria pessoa escolheu, e os que um responsável definiu. */
export function Wellbeing() {
  const me = useMe(), { since, used } = spent.use(), [later, setLater] = useState(0), [rest, setRest] = useState(false), today = Math.max(used, me.usedToday), over = !me.minor && me.limit > 0 && today >= (me.limit + later) * 60, every = me.settings.pausa;
  useEffect(() => { if (!every) return; const k = setInterval(() => { if (Date.now() - spent.get().since > every * 60_000) { setRest(true); spent.set((o) => ({ ...o, since: Date.now() })); } }, 20_000); return () => clearInterval(k); }, [every, since]);
  if (over) return <Dialog title={t('Por hoje já chega')} onClose={() => setLater((n) => n + 15)} foot={<><Button onClick={() => setLater((n) => n + 15)}>{t('Mais 15 minutos')}</Button><Button variant="primary" onClick={() => setLater(1440)}>{t('Hoje não me avises mais')}</Button></>}><Line gap={16} top><Icon as={Hourglass} size={30} /><Text>{t('Pediste para te avisarmos ao fim de {n}. Já cá estás há {m} hoje.', { n: minutes(me.limit), m: minutes(Math.round(today / 60)) })}</Text></Line></Dialog>;
  if (rest) return <Dialog title={t('Que tal uma pausa?')} onClose={() => setRest(false)} foot={<Button variant="primary" onClick={() => setRest(false)}>{t('Já descansei')}</Button>}><Line gap={16} top><Icon as={Coffee} size={30} /><Text>{t('Estás aqui há {n} seguidos. Levanta-te, bebe água, apanha um bocado de ar. Isto não foge.', { n: minutes(every) })}</Text></Line></Dialog>;
  return null;
}
