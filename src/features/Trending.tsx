// O que anda na boca do povo, na coluna do lado: por ordem, com as caras de quem está a falar disso.
import type { Face } from '../../core/types';
import { plural } from '../lib/util';
import { Go } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { INK } from './ink';
import './trending.css';

export interface Trend { tag: string; posts: number; people: number; who: Face[]; /** Um nome de que se fala sem etiqueta. */ word?: string }
export const trendName = (x: Pick<Trend, 'tag' | 'word'>) => x.word ?? `#${x.tag}`, trendTo = (x: Pick<Trend, 'tag' | 'word'>) => (x.word ? `/pesquisa?q=${encodeURIComponent(x.word)}` : `/etiqueta/${encodeURIComponent(x.tag)}`);
export const Trending = ({ trends }: { trends: Trend[] }) => <ol className="a-alta" style={INK}>{trends.slice(0, 5).map((x, i) => <li key={x.tag}><Go to={trendTo(x)}><span aria-hidden className="a-lugar">{i + 1}</span><span className="a-diz"><b>{trendName(x)}</b><small>{plural(x.posts, 'publicação', 'publicações')}</small></span><Faces who={x.who} of={x.people} size={24} /></Go></li>)}</ol>;
