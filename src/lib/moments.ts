import { t } from './i18n';

/** Horas que fazem sentido a partir de agora: logo, amanhã, no fim de semana. */
export function moments(now = Date.now()): [string, number][] {
  const at = (days: number, hour: number) => { const d = new Date(now); d.setDate(d.getDate() + days); return d.setHours(hour, 0, 0, 0); }, h = new Date(now).getHours(), sat = (6 - new Date(now).getDay() + 7) % 7;
  return [...(h < 20 ? [[t('Hoje às 21h'), at(0, 21)] as [string, number]] : []), [t('Amanhã às 9h'), at(1, 9)], [t('Amanhã às 21h'), at(1, 21)], ...(sat > 1 ? [[t('Sábado às 11h'), at(sat, 11)] as [string, number]] : []), [t('Daqui a uma semana'), at(7, h)]];
}
