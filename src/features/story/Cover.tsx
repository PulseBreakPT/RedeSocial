// A capa só aparece ao lado da história aberta e ao escolher destaques.
import * as stylex from '@stylexjs/stylex';
import { MapPin, Music } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import type { Reel, Story } from '../../../core/types';
import { TRACKS } from '../../lib/audio';
import { t } from '../../lib/i18n';
import { Icon, PAPERS } from '../../ui/controls';
import { bigFloor, floorOf } from '../../ui/floor';
import { Photo, Still } from '../../ui/media';
import { ground, loadFont, textLook } from './looks';
import { StoryButton } from './StoryButton';
export { halo } from './StoryButton';
import '../../ui/canto.css';

type Shown = Story['stickers'][number];
const ACTS = new Set(['sondagem', 'quiz', 'pergunta', 'escala', 'contagem', 'junta']);
/** O que se pode fazer nesta história, em miniatura. Só se toca nele depois de abrir. */
function Act({ k }: { k: Shown }): ReactNode {
  if (k.kind === 'sondagem') return <span className="j-par">{k.options?.slice(0, 2).map((o) => <i key={o}>{o}</i>)}</span>;
  if (k.kind === 'quiz') return <span className="j-letras">{k.options?.map((o, i) => <i key={o}>{'ABCD'[i]}</i>)}</span>;
  if (k.kind === 'pergunta') return <span className="j-caixa">{t('Responde')}</span>;
  if (k.kind === 'escala') return <span className="j-regua"><i>{k.emoji || '😍'}</i></span>;
  if (k.kind === 'junta') return <span className="j-caixa" data-azul>{t('Junta o teu')}</span>;
  const left = Math.max(0, Math.floor(((k.at ?? 0) - Date.now()) / 60000)), d = Math.floor(left / 1440), h = Math.floor((left % 1440) / 60), cells: [number, string][] = d ? [[d, 'd'], [h, 'h']] : [[h, 'h'], [left % 60, 'm']];
  return <span className="j-conta">{cells.map(([n, unit]) => <i key={unit}>{n}<small>{unit}</small></i>)}</span>;
}
function Cover({ story }: { story: Story }) {
  const m = story.media, words = story.stickers.find((k) => k.kind === 'texto'), act = story.stickers.find((k) => ACTS.has(k.kind)), emoji = story.stickers.find((k) => k.kind === 'emoji')?.text, place = story.stickers.find((k) => k.kind === 'local')?.text, said = words?.text || story.text || act?.text || '', look = textLook(words ?? {}), n = said.length;
  // A letra da história chega depois da página; até lá, lê-se na do site.
  useEffect(() => { if (!words?.font) return; const wait = setTimeout(() => loadFont(words.font), 600); return () => clearTimeout(wait); }, [words?.font]);
  if (story.once) return <span className="j-dentro"><span className="j-frase" data-n="2">{t('Para ver uma vez')}</span></span>;
  return <>
    {m && <span className="j-foto">{m.kind === 'video' ? <Still m={m} /> : <Photo id={m.id} filter={m.filter} />}</span>}
    <span className="j-dentro" data-foto={m ? '' : undefined}>
      {said ? <span className="j-frase" data-n={n < 14 ? 1 : n < 26 ? 2 : n < 52 ? 3 : 4}><span style={{ ...look.box, rotate: `${Math.max(-5, Math.min(5, words?.turn ?? 0))}deg` }}><span style={look.ink}>{said}</span></span></span> : emoji && !m && <span className="j-emoji">{emoji}</span>}
      {act ? <Act k={act} /> : place ? <span className="j-chip"><Icon as={MapPin} size={13} /><span>{place}</span></span> : story.music ? <span className="j-chip"><Icon as={Music} size={13} /><span>{t(TRACKS[story.music]?.name ?? '')}</span></span> : said && emoji && !m && <span className="j-emoji" data-ao-lado>{emoji}</span>}
    </span>
  </>;
}
/** Só a capa, para escolher entre histórias. */
export function Face({ story, who, side }: { story: Story; who: Reel['author']; side?: boolean }) { const paper = stylex.props(PAPERS[story.tone] ?? PAPERS[0]); return <span className={`j-capa ${side ? '' : 'j-so'} ${paper.className ?? ''}`} data-mar={story.media ? undefined : 'capa'} style={story.media ? undefined : { ...ground(story.tone, true), ...bigFloor(floorOf(who), 'var(--w) * .64') }}><Cover story={story} /></span>; }

/** A faixa do início partilha o botão, sem importar o desenho das capas. */
export function Window({ reel, onClick, label }: { reel: Reel; onClick: () => void; label: string }) {
  const next = reel.stories.find(x => !x.seen) ?? reel.stories.at(-1)!;
  return <StoryButton reel={reel} onClick={onClick} label={label} time={next.at}>
    <Face story={next} who={reel.author} side />
  </StoryButton>;
}
