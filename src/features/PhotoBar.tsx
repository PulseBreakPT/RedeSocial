// A conversa de uma fotografia aberta em grande: de quem é, e gostar, comentar, enviar ou guardar sem ter de a fechar.
import * as stylex from '@stylexjs/stylex';
import { Bookmark, MessageCircle, SendHorizontal } from 'lucide-react';
import { Link } from 'react-router';
import type { Post } from '../../core/types';
import { keepPost } from '../api/queries';
import { t } from '../lib/i18n';
import { ago, count } from '../lib/util';
import { night } from '../theme/themes';
import { Avatar, Icon } from '../ui/controls';
import { toast } from '../ui/toast';
import { ReactButton } from './PostCard';

const offline = () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.'));
export const PhotoBy = ({ post }: { post: Post }) => <Link className="l-quem" to={post.veiled ? `/p/${post.id}` : `/perfil/${post.author.handle}`}><Avatar who={post.author} size={32} /><span><b>{post.author.name}</b><small>{ago(post.at)}</small></span></Link>;
export function PhotoBar({ post }: { post: Post }) {
  return <div data-breu role="group" aria-label={t('Conversa desta fotografia')} className={`l-acoes ${stylex.props(night).className ?? ''}`}>
    <ReactButton post={post} />
    {(post.canComment || post.commentCount > 0) && <button type="button" aria-label={t('Comentários')} aria-haspopup="dialog" onClick={() => void import('./Comments').then((m) => m.openComments(post), offline)}><Icon as={MessageCircle} size={24} />{post.commentCount > 0 && count(post.commentCount)}</button>}
    <button type="button" aria-label={t('Enviar')} onClick={() => void import('./ShareDialog').then((m) => m.openShare(post), offline)}><Icon as={SendHorizontal} size={24} /></button>
    <button type="button" className="l-guarda" aria-pressed={post.saved} aria-label={post.saved ? t('Tirar dos guardados') : t('Guardar')} onClick={() => keepPost(post, !post.saved)}><Icon as={Bookmark} size={24} filled={post.saved} /></button>
  </div>;
}
