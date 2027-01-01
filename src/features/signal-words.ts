// Cada sinal de uma publicação diz-se onde se age sobre ele: o que me toca no cimo, a conversa junto dos comentários.
import type { Post } from '../../core/types';
import { t } from '../lib/i18n';
import { count, plural } from '../lib/util';

/** «5 novos», ao lado do número de comentários. */
export const freshWords = (p: Post) => (p.signals?.fresh ? plural(p.signals.fresh, 'novo', 'novos') : '');
/** Junto de «Ver os N comentários»: gente a comentar agora diz mais do que os que entraram desde a última visita. */
export const threadWords = (p: Post): { text: string; live?: boolean } | undefined => (p.signals?.talking ? { text: t('{n} pessoas a comentar agora', { n: count(p.signals.talking) }), live: true } : p.signals?.fresh ? { text: freshWords(p) } : undefined);
