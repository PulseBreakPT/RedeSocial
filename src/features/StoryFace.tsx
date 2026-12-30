// A história de quem fala comigo, à volta da cara na lista de conversas.
import * as stylex from '@stylexjs/stylex';
import type { Chat, Reel } from '../../core/types';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { c } from '../theme/tokens.stylex';
import { Avatar } from '../ui/controls';
import { openReels } from './Stories';
import { halo } from './story/StoryButton';

const s = stylex.create({
  box: { position: 'relative', display: 'grid', placeItems: 'center', flexShrink: 0, width: 48, height: 48, '--visto': c.edge },
  ring: (paint: string) => ({ position: 'absolute', inset: 0, borderRadius: '50%', backgroundImage: paint, maskImage: 'radial-gradient(closest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px))' }),
  open: { position: 'absolute', left: 10, top: '50%', translate: '0 -50%', width: 48, height: 48, borderRadius: '50%', cursor: 'pointer', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 },
});
/** Só nas conversas a dois que já aceitei: num pedido ou numa conversa trancada não se mostra nada a mais. */
export function useChatReel(chat: Chat): Reel | undefined {
  const { data } = useGet('getReels', {}), who = chat.isGroup || chat.request || chat.locked ? undefined : chat.people[0]?.id;
  return who ? data?.find((r) => r.author.id === who && r.stories.length > 0) : undefined;
}
export const StoryFace = ({ chat, reel }: { chat: Chat; reel: Reel }) => <span data-historia={reel.seen ? 'vista' : 'nova'} {...stylex.props(s.box)}><span aria-hidden {...stylex.props(s.ring(halo(reel.stories)))} /><Avatar who={chat.people[0] ?? reel.author} size={40} presence /></span>;
/** Fica por cima da cara, ao lado da ligação da linha e não dentro dela. */
export const StoryOpen = ({ reel }: { reel: Reel }) => <button type="button" aria-label={reel.seen ? t('História de {name}, já vista', { name: reel.author.name }) : t('História de {name}, por ver', { name: reel.author.name })} onClick={() => openReels([reel])} {...stylex.props(s.open)} />;
