import * as stylex from '@stylexjs/stylex';
import { Moon, ShieldAlert } from 'lucide-react';
import { useMe, useMethods } from '../api/queries';
import { t } from '../lib/i18n';
import { bp, c } from '../theme/tokens.stylex';
import { GoButton, Icon } from '../ui/controls';

const s = stylex.create({
  strip: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 12px', paddingBlock: 10, paddingInline: { default: 40, [bp.phone]: 16 }, backgroundColor: c.soft, color: c.ink, fontSize: 14, fontWeight: 550 }, grow: { flexGrow: 1, flexBasis: 220 },
});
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
