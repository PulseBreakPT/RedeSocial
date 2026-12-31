// As portas ficam leves. O seletor de destinatários só chega após a ação de partilha.
import { Copy } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { Post } from '../../core/types';
import { t } from '../lib/i18n';
import { copy } from '../lib/util';
import { Button } from '../ui/controls';
import { Sr } from '../ui/kit';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import { beforeShare, linkOf } from './PostCard';

const openPanel = (url: string, post?: string, title?: string, door?: { post?: string }, seen?: Post) => import('./SharePanel').then(
  ({ Share }) => show((close) => <Share url={url} post={post} title={title} door={door} seen={seen} onClose={close} />),
  () => toast(t('Não deu para abrir. Vê se tens rede e tenta outra vez.')),
);
export const openShare = async (post: Post) => await beforeShare(post) && await openPanel(linkOf(post), post.id, undefined, post.audience === 'publico' && post.status === 'publicado' && !post.group && post.author.friendship === 'eu' ? { post: post.id } : undefined, post);
export const openShareLink = (url: string, title: string, /** É o meu perfil: posso abri-lo a quem não tem conta. */ mine?: boolean) => void openPanel(url, undefined, title, mine ? {} : undefined);
/** Copia e transforma-se num visto durante dois segundos. */
export function CopyButton({ text, small, children }: { text: string; small?: boolean; children: ReactNode }) {
  const [ok, setOk] = useState(false); useEffect(() => { if (!ok) return; const k = setTimeout(() => setOk(false), 2000); return () => clearTimeout(k); }, [ok]);
  return <><Button {...(small && { small })} icon={Copy} done={ok} onClick={() => void copy(text).then((v) => (v ? setOk(true) : toast(text)))}>{ok ? t('Copiada') : children}</Button><span role="status">{ok && <Sr>{t('Ligação copiada.')}</Sr>}</span></>;
}
