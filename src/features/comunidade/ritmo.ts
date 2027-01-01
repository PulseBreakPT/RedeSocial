import type { Recur } from '../../../core/types';
import { plural } from '../../lib/util';
/** De quanto em quanto tempo volta a sair o que a equipa deixou a repetir-se. */
export const EVERY: Record<Recur, string> = { dia: 'Todos os dias', semana: 'Todas as semanas', quinzena: 'De duas em duas semanas', mes: 'Todos os meses' };
/** Quanto se espera, dito por extenso. */
export const wait = (secs: number) => secs < 60 ? plural(secs, 'segundo', 'segundos') : secs < 3600 ? plural(Math.round(secs / 60), 'minuto', 'minutos') : secs < 86400 ? plural(Math.round(secs / 3600), 'hora', 'horas') : plural(Math.round(secs / 86400), 'dia', 'dias');
