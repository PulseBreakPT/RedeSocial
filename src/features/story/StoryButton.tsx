import { Eye, Star } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import type { Reel, Story } from '../../../core/types';
import { t } from '../../lib/i18n';
import { ago, firstName, plural } from '../../lib/util';
import * as stylex from '@stylexjs/stylex';
import { Avatar, Icon, PAPERS } from '../../ui/controls';
import { Sr } from '../../ui/kit';
import './cover.css';

/** Um gradiente que acaba na cor em que começa, para o aro fechar sem emenda. */
const RING = { novo: ['var(--novo, #2a5cea)'], ouro: ['#ffe08a', '#f2a90f', '#fff6cf', '#e09200', '#ffe08a'], visto: ['var(--visto)'] };
/** Aro com um traço por história: azul está por ver, dourado é só para amigos chegados, cinzento já se viu. */
export function halo(stories: Story[]) {
  const list = stories.length > 12 ? [...stories.slice(-12)] : stories, step = 360 / list.length, gap = list.length > 1 ? 9 : 0;
  // Começa vazio meio intervalo, para o de cima ficar igual aos outros.
  return `conic-gradient(#0000 ${gap / 2}deg, ${list.map((x, i) => { const tones = RING[x.seen ? 'visto' : x.audience === 'proximos' ? 'ouro' : 'novo'], from = i * step + gap / 2, size = step - gap; return `${tones.length > 1 ? tones.map((k, n) => `${k} ${from + (size * n) / (tones.length - 1)}deg`).join(', ') : `${tones[0]} ${from}deg ${from + size}deg`}, #0000 0 ${from + size + gap}deg`; }).join(', ')})`;
}
export function StoryButton({ reel, onClick, label, time, children }: {
  reel: Reel; onClick: () => void; label?: string; time?: number; children?: ReactNode;
}) {
  const { author, stories } = reel, big = time !== undefined, own = author.friendship === 'eu', views = own ? Math.max(0, ...stories.map((k) => k.views ?? 0)) : 0, name = own ? t('A tua') : firstName(author.name);
  const status = reel.seen ? t('História de {name}, já vista', { name: author.name }) : t('História de {name}, por ver', { name: author.name });
  const description = [status, reel.close && t('Amigos chegados')].filter(Boolean).join(' · ');
  return (
    <button type="button" className={`j-janela ${big ? '' : stylex.props(PAPERS[author.tone] ?? PAPERS[0]).className}`} data-janela={big ? undefined : author.id} data-visto={reel.seen || undefined} data-grande={big || undefined} aria-label={label ?? (big ? description : undefined)} onClick={onClick}>
      <span className="j-aro" aria-hidden={!big || undefined} data-ouro={stories.some((x) => !x.seen && x.audience === 'proximos') || undefined} style={{ '--aro': halo(stories) } as CSSProperties}><Avatar who={author} size={big ? 48 : 40} /></span>
      <span className="j-nome" aria-hidden={!big && author.friendship !== 'eu' || undefined}><b>{name}</b>{!big && views > 0 && <small role="img" aria-label={plural(views, 'pessoa viu', 'pessoas viram')}><Icon as={Eye} size={12} />{views}</small>}{reel.close && <Icon as={Star} size={12} filled />}{big && <small>{ago(time)}</small>}</span>
      {!big && <Sr>{description}</Sr>}
      {children}
    </button>
  );
}
