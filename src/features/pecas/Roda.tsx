// Fotografias em roda: a do meio de frente, as outras a virar-se para o lado à medida que passam.
import { ChevronLeft, ChevronRight, Heart } from 'lucide-react';
import { useRef } from 'react';
import type { Post } from '../../../core/types';
import { t } from '../../lib/i18n';
import { count } from '../../lib/util';
import { Avatar, Go, Icon, IconButton } from '../../ui/controls';
import { Photo } from '../../ui/media';
import { still } from '../../ui/motion';
import { INK } from '../ink';
import './pecas.css';

export const cabeNaRoda = (p: Post) => !p.sensitive && p.media.some((m) => m.kind === 'foto');
export function Roda({ posts, to = 'destaque' }: { posts: Post[]; to?: string }) {
  const rail = useRef<HTMLUListElement>(null), go = (d: number) => { const el = rail.current; el?.scrollBy({ left: d * ((el.children[0] as HTMLElement | undefined)?.offsetWidth ?? 240), behavior: still() ? 'auto' : 'smooth' }); };
  return <div className="pc-roda" style={INK}><ul ref={rail} aria-label={t('Fotografias em destaque')}>{posts.map((p) => { const m = p.media.find((k) => k.kind === 'foto')!; return <li key={p.id}><Go to={`/p/${p.id}?de=${to}`} aria-label={t('Fotografia de {name}', { name: p.author.name })}><Photo id={m.id} tom={m.tom} alt={m.alt ?? ''} filter={m.filter} /><span className="pc-pe"><Avatar who={p.author} size={32} /><b>{p.author.name}</b>{!!p.likes && <span><Icon as={Heart} size={15} filled />{count(p.likes)}</span>}</span></Go></li>; })}</ul>
    <div className="pc-setas"><IconButton label={t('Anteriores')} icon={ChevronLeft} onClick={() => go(-1)} /><IconButton label={t('Seguintes')} icon={ChevronRight} onClick={() => go(1)} /></div></div>;
}
