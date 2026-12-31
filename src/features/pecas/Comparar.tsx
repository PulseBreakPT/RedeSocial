import { useState, type CSSProperties, type ReactNode } from 'react';
import { t } from '../../lib/i18n';
import './pecas.css';

/** Antes e depois na mesma moldura, com uma divisória que se arrasta. As setas também a movem. */
export function Comparar({ before, after }: { before: ReactNode; after: ReactNode }) {
  const [at, setAt] = useState(50);
  return <div className="pc-compara" style={{ '--x': `${at}%` } as CSSProperties}><div>{after}</div><div aria-hidden>{before}</div><span aria-hidden data-lado="antes">{t('Antes')}</span><span aria-hidden data-lado="depois">{t('Depois')}</span><i aria-hidden /><input type="range" min={0} max={100} value={at} aria-label={t('Comparar antes e depois')} aria-valuetext={t('{n}% do original à vista', { n: at })} onChange={(e) => setAt(Number(e.target.value))} /></div>;
}
