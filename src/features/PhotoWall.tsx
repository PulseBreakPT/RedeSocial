// As fotografias e os vídeos de alguém numa parede de quadrados encostados, três a três. De quem são já se sabe: só se vê a imagem.
import * as stylex from '@stylexjs/stylex';
import { EyeOff, Heart, Images, MessageCircle, Play } from 'lucide-react';
import type { Post } from '../../core/types';
import { t } from '../lib/i18n';
import { clip, count, plural } from '../lib/util';
import { Go, Icon, PAPERS } from '../ui/controls';
import { Photo, Still } from '../ui/media';
import { INK } from './ink';
import './photo-wall.css';

/** O que é sensível para quem está a ver vem tapado, tal como na lista. */
function Shot({ post }: { post: Post }) {
  const of = post.repostOf ?? post, shut = of.sensitive, film = of.short || of.media[0]?.kind === 'video', first = of.media.find((m) => m.kind === 'foto' || m.kind === 'video');
  const said = shut ? of.warn || t('Pode incomodar alguém') : of.text || of.words?.lines[0] || first?.alt || (film ? t('Vídeo') : first ? t('Fotografia') : t('Publicação de {name}', { name: of.author.name })), reactions = !!of.likes && plural(of.likes, 'reação', 'reações'), talk = of.commentCount > 0 && plural(of.commentCount, 'comentário', 'comentários');
  return <li><Go to={`/p/${post.id}`} aria-label={[clip(said, 120), reactions, talk].filter(Boolean).join(', ')}>
    {shut ? <span className="x-tapado"><Icon as={EyeOff} size={24} /><small>{said}</small></span> : first ? <span className="x-imagem">{first.kind === 'foto' ? <Photo id={first.id} alt="" {...(first.filter && { filter: first.filter })} tom={first.tom} /> : <Still m={first} />}</span> : <span className={`x-dizer ${stylex.props(PAPERS[of.words?.tone ?? of.author.tone]).className ?? ''}`}>{clip(said, 60)}</span>}
    {!shut && (of.media.length > 1 || (film && !first)) && <i aria-hidden><Icon as={first ? Images : Play} size={16} /></i>}
    {!shut && (reactions || talk) && <span className="x-conta" aria-hidden>{!!of.likes && <span><Icon as={Heart} size={14} filled />{count(of.likes)}</span>}{of.commentCount > 0 && <span><Icon as={MessageCircle} size={14} />{count(of.commentCount)}</span>}</span>}
  </Go></li>;
}
export const PhotoWall = ({ posts }: { posts: Post[] }) => <ul className="x-parede" style={INK}>{posts.map((p) => <Shot key={p.id} post={p} />)}</ul>;
