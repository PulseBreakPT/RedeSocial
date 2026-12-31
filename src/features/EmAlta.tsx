// Em alta, em grande: o primeiro lugar destaca-se e os outros mostram a parte que lhes cabe.
import { Plus } from 'lucide-react';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { Button, Card, Go, Heading } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { Pad } from '../ui/kit';
import type { Trend } from './Trending';
import './emalta.css';

export function EmAlta({ trends, action }: { trends: Trend[]; action?: ReactNode }) {
  const [all, setAll] = useState(false), n = all ? 12 : 5, top = Math.max(1, ...trends.map((x) => x.posts));
  return <Card data-peca="preto"><Pad><Heading action={action}>{t('Em alta')}</Heading></Pad>
    <ol className="ex-alta">{trends.slice(0, n).map((x, i) => <li key={x.tag}><Go to={`/etiqueta/${encodeURIComponent(x.tag)}`} ground={{ '--parte': x.posts / top } as CSSProperties}><span aria-hidden>{i + 1}</span><span><b>#{x.tag}</b><small>{plural(x.posts, 'publicação', 'publicações')}, {plural(x.people, 'pessoa a falar disto', 'pessoas a falar disto')}</small></span><Faces who={x.who} of={x.people} size={i ? 32 : 40} on="deck" /></Go></li>)}</ol>
    {!all && trends.length > n && <Pad><Button small icon={Plus} onClick={() => setAll(true)}>{t('Mostrar mais')}</Button></Pad>}</Card>;
}
