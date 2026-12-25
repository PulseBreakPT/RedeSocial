// O que anda na boca do povo: por ordem, com as caras de quem está a falar disso.
import { Plus } from 'lucide-react';
import { useState } from 'react';
import type { Face } from '../../core/types';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { Button, Go } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { INK } from './ink';
import './trending.css';

export function Trending({ trends, small }: { trends: { tag: string; posts: number; people: number; who: Face[] }[]; /** Na coluna do lado. */ small?: boolean }) {
  const [all, setAll] = useState(false), n = all ? 12 : 5;
  return <><ol className={small ? 'a-alta a-curta' : 'a-alta'} style={INK}>{trends.slice(0, n).map((x, i) => <li key={x.tag}><Go to={`/etiqueta/${encodeURIComponent(x.tag)}`}><span aria-hidden className="a-lugar">{i + 1}</span><span className="a-diz"><b>#{x.tag}</b><small>{plural(x.posts, 'publicação', 'publicações')}{!small && ` · ${plural(x.people, 'pessoa a falar disto', 'pessoas a falar disto')}`}</small></span><Faces who={x.who} of={x.people} size={small ? 24 : 32} /></Go></li>)}</ol>{!small && !all && trends.length > n && <p style={{ padding: '0 16px 16px' }}><Button small variant="text" icon={Plus} onClick={() => setAll(true)}>{t('Mostrar mais')}</Button></p>}</>;
}
