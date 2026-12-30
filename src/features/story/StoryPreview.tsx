import { Eye, Play } from 'lucide-react';
import type { Reel } from '../../../core/types';
import { t } from '../../lib/i18n';
import { Icon } from '../../ui/controls';
import { floor, floorOf } from '../../ui/floor';
import { Photo } from '../../ui/media';
import { headline } from '../Stories';

/** A capa nunca reproduz vídeo, abre o visor ou regista uma visualização.
 * Uma história de visualização única não revela sequer o texto na faixa. */
export function StoryPreview({ reel, saveData }: { reel: Reel; saveData: boolean }) {
  const story = reel.stories.find(s => !s.seen) ?? reel.stories.at(-1);
  if (!story) return null;
  const media = story.once ? undefined : story.media;
  const photo = !saveData && media?.kind === 'foto' && !story.ink?.length && !story.frame && !story.stickers.length ? media : undefined;
  const picture = photo?.id ?? (!saveData && !story.once ? reel.author.photo : undefined);
  const words = story.once ? t('Ver uma vez') : headline(story);
  const kind = media?.kind === 'video' ? t('Vídeo') : story.ink?.length ? t('Desenho') : media ? t('Fotografia') : '';
  return (
    <span className="j-postal" data-mar="capa" style={floor(floorOf(reel.author), .64)}
      data-tom={story.tone} data-imagem={!!picture || undefined} aria-hidden="true">
      {picture ? <><Photo id={picture} tom={photo?.tom} filter={photo?.filter} />{!photo && <b className="j-legenda">{[kind, words].filter(Boolean).join(' · ') || t('História')}</b>}</> : <>
        {story.once ? <Icon as={Eye} size={16} /> : media?.kind === 'video' && <Icon as={Play} size={16} />}
        <span>{words || kind || t('História')}</span>
      </>}
    </span>
  );
}
