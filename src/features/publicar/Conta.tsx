// Quanto falta para o limite: um anel que só aparece perto do fim e que passa a número quando já interessa contar.
import { t } from '../../lib/i18n';
import { Sr } from '../../ui/kit';
import './conta.css';

/** Só se diz em voz alta ao passar por estas marcas, para não falar a cada letra. */
const MARKS = [0, 20, 100, 300];
export function Conta({ n, max }: { n: number; max: number }) {
  const left = max - n, near = Math.min(300, max * 0.15); if (n < max * 0.8) return null;
  const mark = MARKS.find((k) => left <= k);
  return <span className="cp-conta" data-perto={left <= near || undefined} data-fim={left <= 20 || undefined}>
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="10" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - Math.min(100, (n / max) * 100)} /></svg>
    {left <= near && <b aria-hidden>{left}</b>}<span role="status">{mark !== undefined && <Sr>{mark ? t('Faltam menos de {n} letras', { n: mark + 1 }) : t('Chegaste ao limite de letras')}</Sr>}</span>
  </span>;
}
