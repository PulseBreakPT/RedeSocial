// O que várias páginas usam dos encontros, sem trazerem o formulário atrás.
import type { EventView } from '../../core/types';
import { locale, t } from '../lib/i18n';
import { plural } from '../lib/util';
import { toast } from '../ui/toast';
import type { PlanStart } from './Plan';

export const openPlan = (start: PlanStart = {}) => void import('./Plan').then((m) => m.openPlan(start), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.')));
export const EVERY = { semana: 'Todas as semanas', quinzena: 'De 15 em 15 dias', mes: 'Todos os meses' } as const;
export const seatsLeft = (e: Pick<EventView, 'seats' | 'free' | 'waiting'>) => (!e.seats ? undefined : e.free ? plural(e.free, 'lugar livre', 'lugares livres') : e.waiting ? t('Cheio, com {n} à espera', { n: e.waiting }) : t('Está cheio'));
/** «De 20 a 28 de dezembro», ou só o dia. */
export function between(from: string, to: string) { const d = (k: string) => new Date(`${k}T12:00`), long = (k: string) => d(k).toLocaleDateString(locale, { day: 'numeric', month: 'long' }); return from === to ? long(from) : t('de {a} a {b}', { a: from.slice(0, 7) === to.slice(0, 7) ? String(d(from).getDate()) : long(from), b: long(to) }); }
