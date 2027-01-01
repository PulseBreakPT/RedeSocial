// O que se diz de uma publicação em poucas palavras. Duas coisas no máximo, e só quando há o que dizer.
import type { Post } from '../../core/types';
import { t } from '../lib/i18n';
import { ago, count, plural } from '../lib/util';

/** O que me toca vem primeiro; o que já fiz fica para o fim. `to` diz se tocar ali abre a conversa. */
export function signalWords({ signals: g, poll }: Post): { text: string; mine?: boolean }[] {
  if (!g) return [];
  return [
    g.toMe && { text: plural(g.toMe, 'resposta nova para ti', 'respostas novas para ti'), mine: true },
    g.talking && { text: t('{n} pessoas estão a comentar', { n: count(g.talking) }) },
    g.voted && poll && { text: plural(g.voted, 'amigo teu já votou', 'amigos teus já votaram') },
    g.hot && { text: t('{n} reações na última hora', { n: count(g.hot) }) },
    g.spoke && !g.toMe && { text: t('Já comentaste') },
    g.saved && { text: t('Guardaste {when}', { when: ago(g.saved).toLowerCase() }) },
  ].filter((k): k is { text: string; mine?: boolean } => !!k).slice(0, 2);
}
/** «5 novos», ao lado do número de comentários. */
export const freshWords = (p: Post) => (p.signals?.fresh ? plural(p.signals.fresh, 'novo', 'novos') : '');
