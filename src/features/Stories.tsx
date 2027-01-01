// Portas para as histórias. A câmara, o editor e o visor só se descarregam quando alguém abre uma.
import type { Reel, Story } from '../../core/types';
import { rpc } from '../api/backend';
import { t } from '../lib/i18n';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import type { StudioStart } from './story/Studio';

/** O que uma história diz numa linha: o texto dela ou o primeiro autocolante com palavras. */
export const headline = (x: Pick<Story, 'text' | 'stickers'>) => x.text || (x.stickers.find((k) => k.kind === 'texto') ?? x.stickers.find((k) => k.text && k.kind !== 'musica' && k.kind !== 'emoji') ?? x.stickers.find((k) => k.kind === 'emoji'))?.text || '';
const late = <T,>(get: () => Promise<T>, then: (m: T) => void) => void get().then(then, () => toast(t('Não deu para abrir. Vê se tens rede e tenta outra vez.')));
export const openReels = (reels: Reel[], start = 0, done?: () => void) => late(() => import('./story/Viewer'), ({ Viewer }) => show((close) => <Viewer reels={reels} start={start} onClose={() => { close(); done?.(); }} />));
// O percurso da câmara precisa dos dois módulos. Carregá-los em paralelo,
// sem descartar a rejeição da câmara nem abrir um editor que não consegue arrancar.
export const openStoryMaker = (o: StudioStart = {}) => late(
  () => o.link || o.edit || o.answer ? import('./story/Studio') :
    Promise.all([import('./story/Camera'), import('./story/Studio')]).then(([, studio]) => studio),
  ({ Studio }) => show((close) => <Studio {...o} onClose={close} />),
);
export const openHighlights = (edit?: { id: string; name: string }) => late(() => import('./story/Highlights'), ({ Highlights }) => show((close) => <Highlights {...(edit && { edit })} onClose={close} />));
/** Abre as histórias de uma pessoa, a partir do avatar dela. */
export const openStoriesOf = (id: string) => void rpc('getReels', { who: id }).then((l) => { if (l.length) openReels(l); else toast(t('Já viste as histórias todas.')); }, (e: Error) => toast(e.message));
/** As que foram partilhadas com um grupo. */
export const openStoriesIn = (chat: string) => void rpc('getReels', { chat }).then((l) => { if (l.length) openReels(l); else toast(t('Já não há histórias no ar neste grupo.')); }, (e: Error) => toast(e.message));
export const openHighlight = (id: string) => void rpc('getHighlight', { id }).then((h) => (h.stories.length ? openReels([{ author: h.author, stories: h.stories.map((x) => ({ ...x, seen: false })), seen: true, close: false }]) : toast(t('Este destaque já não tem nada.'))), (e: Error) => toast(e.message));
