import type { MouseEvent } from 'react';
import { trick, type Trick } from '../../core/ligacoes';
import { t } from '../lib/i18n';
import { ask } from './ask';

const WHY: Record<Trick['why'], string> = { escondida: 'O endereço esconde o sítio para onde vai, que é {host}.', numeros: 'Em vez de um nome, este endereço só tem números: {host}. Um sítio de confiança não costuma fazer isso.', letras: 'O endereço usa letras que se confundem com outras: {host}.', parecida: 'Vai para {host}, que não é {as}, embora pareça.' };
/** Põe-se numa ligação para fora: se o endereço enganar, diz-se antes de abrir. As outras abrem como sempre. */
export const wary = (url: string) => {
  const stop = (e: MouseEvent) => { const k = trick(url); if (!k || e.button > 1) return; e.preventDefault(); e.stopPropagation(); void ask({ title: t('Atenção a esta ligação'), text: `${t(WHY[k.why], { host: k.host, as: k.as ?? '' })} ${t('Não escrevas lá palavras-passe nem códigos.')}`, yes: t('Abrir na mesma'), no: t('Não abrir'), bad: true }).then((ok) => { if (ok !== false) window.open(url, '_blank', 'noopener,noreferrer'); }); };
  return { onClick: stop, onAuxClick: stop };
};
