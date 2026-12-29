import { toLocal } from '../lib/util';

/** Um dia de calendário mantém a hora mostrada, mesmo que o dia tenha 23 ou 25 horas. */
export const calendarShift = (value: string, days: number) => {
  const date = new Date(`${value.slice(0, 10)}T12:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return `${date.toISOString().slice(0, 10)}${value.slice(10)}`;
};
export type Occurrence = '' | 'primeira' | 'segunda';
/** Só as horas que correspondem exatamente ao relógio local podem ser marcadas. */
export const eventCandidates = (value: string) => {
  const at = +new Date(value);
  if (!Number.isFinite(at) || toLocal(at) !== value) return [];
  const offset = new Date(at).getTimezoneOffset();
  // Na mudança de hora, são possíveis dois instantes para os mesmos algarismos.
  const candidates = [at, ...[-1, 1].map((n) => at + (new Date(at + n * 864e5).getTimezoneOffset() - offset) * 60000)];
  return [...new Set(candidates.filter((k) => toLocal(k) === value))].sort((a, b) => a - b);
};
const sameMoment = (value: string, original?: number) => original !== undefined && toLocal(original) === value;
export const needsOccurrence = (value: string, original?: number) => !sameMoment(value, original) && eventCandidates(value).length > 1;
/** Ao editar, conserva o instante original, incluindo a segunda ocorrência de uma hora repetida. */
export const eventMoment = (value: string, original?: number, pick: Occurrence = '') => {
  if (sameMoment(value, original)) return original!;
  const candidates = eventCandidates(value);
  // Date avançaria uma hora inexistente ou escolheria a primeira hora repetida automaticamente.
  return candidates.length > 1 ? pick === 'primeira' ? candidates[0]! : pick === 'segunda' ? candidates.at(-1)! : NaN : candidates[0] ?? NaN;
};
