// Cada pessoa com histórias: a cara, com um traço por história, e o nome. A capa só aparece ao lado da história aberta e ao escolher destaques.
import * as stylex from '@stylexjs/stylex';
import { MapPin, Music, Star } from 'lucide-react';
import { useEffect, type CSSProperties, type ReactNode } from 'react';
import type { Reel, Story } from '../../../core/types';
import { TRACKS } from '../../lib/audio';
import { t } from '../../lib/i18n';
import { ago, firstName } from '../../lib/util';
import { Avatar, Icon, PAPERS } from '../../ui/controls';
import { bigFloor, floorOf } from '../../ui/floor';
import { Photo, Still } from '../../ui/media';
import { ground, loadFont, textLook } from './looks';
import './cover.css';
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
export function Face({ story, who }: { story: Story; who: Reel['author'] }) { const paper = stylex.props(PAPERS[story.tone] ?? PAPERS[0]); return <span className={`j-capa j-so ${paper.className ?? ''}`} data-mar={story.media ? undefined : 'capa'} style={story.media ? undefined : { ...ground(story.tone, true), ...bigFloor(floorOf(who), 'var(--w) * .64') }}><Cover story={story} /></span>; }
/** Um gradiente que acaba na cor em que começa, para o aro fechar sem emenda. */
const RING = { novo: ['#8fdcff', '#4a8cff', '#2f55f5', '#4a8cff', '#8fdcff'], ouro: ['#ffe08a', '#f2a90f', '#fff6cf', '#e09200', '#ffe08a'], visto: ['var(--visto)'] };
/** Aro com um traço por história: azul está por ver, dourado é só para amigos chegados, cinzento já se viu. */
export function halo(stories: Story[]) {
  const list = stories.length > 12 ? [...stories.slice(-12)] : stories, step = 360 / list.length, gap = list.length > 1 ? 9 : 0;
  // Começa vazio meio intervalo, para o de cima ficar igual aos outros.
  return `conic-gradient(#0000 ${gap / 2}deg, ${list.map((x, i) => { const tones = RING[x.seen ? 'visto' : x.audience === 'proximos' ? 'ouro' : 'novo'], from = i * step + gap / 2, size = step - gap; return `${tones.length > 1 ? tones.map((k, n) => `${k} ${from + (size * n) / (tones.length - 1)}deg`).join(', ') : `${tones[0]} ${from}deg ${from + size}deg`}, #0000 0 ${from + size + gap}deg`; }).join(', ')})`;
}
export function Window({ reel, onClick, label, big }: { reel: Reel; onClick: () => void; label?: string; /** Ao lado da história aberta. */ big?: boolean }) {
  const { author, stories } = reel, next = stories.find((x) => !x.seen) ?? stories.at(-1)!, paper = stylex.props(PAPERS[next.tone] ?? PAPERS[0]), name = author.friendship === 'eu' ? t('A tua') : firstName(author.name);
  return (
    <button type="button" className="j-janela" data-janela={big ? undefined : author.id} data-visto={reel.seen || undefined} data-grande={big || undefined} aria-label={label ?? (reel.seen ? t('História de {name}, já vista', { name: author.name }) : t('História de {name}, por ver', { name: author.name }))} onClick={onClick}>
      {big && <span className={`j-capa ${paper.className ?? ''}`} data-mar={next.media ? undefined : 'capa'} style={next.media ? undefined : { ...ground(next.tone, true), ...bigFloor(floorOf(author), 'var(--w) * .64') }}><Cover story={next} /></span>}
      <span className="j-aro" data-ouro={stories.some((x) => !x.seen && x.audience === 'proximos') || undefined} style={{ '--aro': halo(stories) } as CSSProperties}><Avatar who={author} size={big ? 48 : 64} /></span>
      <span className="j-nome"><b>{name}</b>{reel.close && <Icon as={Star} size={12} filled />}{big && <small>{ago(next.at)}</small>}</span>
    </button>
  );
}
