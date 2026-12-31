// Capas ao alto: os vídeos em cartaz, na cor de cada um e com a primeira frase. Servem o que vem a seguir e a página de um som.
import { Heart, Play } from 'lucide-react';
import type { Post } from '../../core/types';
import { t } from '../lib/i18n';
import { count, firstName, span } from '../lib/util';
import { Avatar, Go, Icon } from '../ui/controls';
import './capas.css';
import { paper } from './paper';

export const toneOf = (p: Post) => p.words?.tone ?? p.author.tone;
const say = (p: Post) => p.sensitive ? p.warn || t('Pode incomodar alguém') : p.words?.lines[0] || p.text || t('Vídeo de {name}', { name: firstName(p.author.name) });
function Inside({ p, tag }: { p: Post; tag?: string | undefined }) {
  const m = p.media.find((k) => k.kind === 'video');
  return <>{tag && <em>{tag}</em>}<strong>{say(p)}</strong><span className="c-pe"><Avatar who={p.author} size={24} /><b>{firstName(p.author.name)}</b><small>{p.likes ? <><Icon as={Heart} size={14} />{count(p.likes)}</> : m?.dur ? span(m.dur) : <Icon as={Play} size={14} filled />}</small></span></>;
}
/** Com `go`, cada capa salta para o vídeo na própria lista; sem ele, abre-o. */
export const Capas = ({ posts, go, first, small }: { posts: Post[]; go?: (i: number) => void; /** O que se escreve na primeira. */ first?: string; small?: boolean }) => <ul className="c-capas" data-estreita={small || undefined}>{posts.map((p, i) => { const look = { className: `c-capa ${paper(toneOf(p)).paper}`, 'aria-label': `${p.author.name}: ${say(p)}` }, tag = i ? undefined : first; return <li key={p.id}>{go ? <button type="button" {...look} onClick={() => go(i)}><Inside p={p} tag={tag} /></button> : <Go to={`/videos?v=${p.id}`} {...look}><Inside p={p} tag={tag} /></Go>}</li>; })}</ul>;
