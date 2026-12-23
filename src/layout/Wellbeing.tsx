import { Coffee, Hourglass, Moon, ShieldAlert } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { useEffect, useState } from 'react';
import { useMe, useMethods } from '../api/queries';
import { t } from '../lib/i18n';
import { minutes } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { Button, GoButton, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Line, Text } from '../ui/kit';
import { spent } from './live';

const s = stylex.create({
  strip: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 12px', paddingBlock: 10, paddingInline: { default: 40, [bp.phone]: 16 }, backgroundColor: c.soft, color: c.ink, fontSize: 14, fontWeight: 550 }, grow: { flexGrow: 1, flexBasis: 220 },
});
/** Limites que a própria pessoa escolheu, e os que um responsável definiu. */
export function Wellbeing() {
  const me = useMe(), { since, used } = spent.use(), [later, setLater] = useState(0), [rest, setRest] = useState(false), today = Math.max(used, me.usedToday), over = !me.minor && me.limit > 0 && today >= (me.limit + later) * 60, every = me.settings.pausa;
  useEffect(() => { if (!every) return; const k = setInterval(() => { if (Date.now() - spent.get().since > every * 60_000) { setRest(true); spent.set((o) => ({ ...o, since: Date.now() })); } }, 20_000); return () => clearInterval(k); }, [every, since]);
  if (over) return <Dialog title={t('O teu tempo de hoje acabou')} onClose={() => setLater((n) => n + 15)} foot={<><Button onClick={() => setLater((n) => n + 15)}>{t('Mais 15 minutos')}</Button><Button variant="primary" onClick={() => setLater(1440)}>{t('Ignorar por hoje')}</Button></>}><Line gap={16} top><Icon as={Hourglass} size={30} /><Text>{t('Pediste para te avisarmos ao fim de {n}. Já cá estás há {m} hoje.', { n: minutes(me.limit), m: minutes(Math.round(today / 60)) })}</Text></Line></Dialog>;
  if (rest) return <Dialog title={t('Hora de uma pausa')} onClose={() => setRest(false)} foot={<Button variant="primary" onClick={() => setRest(false)}>{t('Já descansei')}</Button>}><Line gap={16} top><Icon as={Coffee} size={30} /><Text>{t('Estás aqui há {n} seguidos. Levanta-te, bebe água, olha para longe. Isto não foge.', { n: minutes(every) })}</Text></Line></Dialog>;
  return null;
}
/** Faixas no topo: conta por autorizar, descanso definido por um responsável, email por confirmar. */
export function Strips({ online }: { online: boolean }) {
  const me = useMe(), { server } = useMethods();
  return (
    <>
      {!online && <div role="status" {...stylex.props(s.strip)}><span {...stylex.props(s.grow)}>{server ? t('Sem ligação. Vês o que já estava guardado; o resto segue assim que voltar.') : t('Sem ligação.')}</span></div>}
      {me.blockedNow && <div role="status" {...stylex.props(s.strip)}><Icon as={me.guard === 'ativa' ? Moon : ShieldAlert} size={19} /><span {...stylex.props(s.grow)}>{t(me.blockedNow)}</span>{me.guard !== 'ativa' && <GoButton small to="/definicoes/familia">{me.guard === 'pedido' ? t('Ver pedido') : t('Pedir autorização')}</GoButton>}</div>}
    </>
  );
}
