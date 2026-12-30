// Uma publicação enviada numa conversa: quem a fez em cima, a imagem, o texto e a conversa que já lá vai.
import * as stylex from '@stylexjs/stylex';
import { BarChart3, EyeOff, Heart, MessageCircle, Play } from 'lucide-react';
import type { Message } from '../../core/types';
import { useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { ago, count } from '../lib/util';
import { bp } from '../theme/tokens.stylex';
import { Avatar, Go, Icon } from '../ui/controls';
import { Verified } from './PostCard';
import { Gallery } from '../ui/media';

const cut = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const;
const s = stylex.create({
  box: { width: { default: 300, [bp.phone]: 256 }, maxWidth: '100%' }, gone: { paddingBlock: 8, paddingInline: 13 },
  head: { display: 'flex', alignItems: 'center', gap: 8, paddingBlock: 10, paddingInline: 12, outlineOffset: -2 }, who: { flexGrow: 1, minWidth: 0, lineHeight: 1.25 }, name: { display: 'flex', alignItems: 'center', gap: 4, fontSize: 14, fontWeight: 700 }, cut, when: { ...cut, display: 'block', fontSize: 12, opacity: 0.75 },
  // A galeria traz uma margem em cima, para as publicações do Início.
  media: { marginTop: -14 }, foot: { display: 'grid', gap: 8, paddingBlock: 10, paddingInline: 12, outlineOffset: -2 }, tight: { paddingTop: 0 }, text: { display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden', fontSize: 14, lineHeight: 1.4, overflowWrap: 'anywhere' },
  facts: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 4, fontSize: 12, fontWeight: 600, opacity: 0.8 }, fact: { display: 'inline-flex', alignItems: 'center', gap: 4 },
});
export function SharedPost({ post }: { post: Message['post'] }) {
  const me = useMe();
  if (!post) return <p {...stylex.props(s.gone)}>{t('Esta publicação já não está cá.')}</p>;
  // O aviso de quem publicou vale também aqui: vê-se a imagem só depois de abrir a publicação.
  const shut = post.sensitive && !me.settings.sensivel, looks = shut ? [] : post.media.filter((m) => m.kind === 'foto' || m.kind === 'video').slice(0, 1), more = shut ? 0 : post.media.length - looks.length, likes = post.likes ?? 0, to = `/p/${post.id}`, words = post.text || post.words?.lines.join(' ');
  return (
    <div data-partilhada {...stylex.props(s.box)}>
      <Go to={to} style={s.head}><Avatar who={post.author} size={32} /><span {...stylex.props(s.who)}><span {...stylex.props(s.name)}><span {...stylex.props(s.cut)}>{post.author.name}</span><Verified on={post.author.verified} /></span><span {...stylex.props(s.when)}>{post.group ? `${post.group.name}, ${ago(post.at)}` : ago(post.at)}</span></span></Go>
      {looks.length > 0 && <div {...stylex.props(s.media)}><Gallery media={looks} /></div>}
      <Go to={to} style={[s.foot, !looks.length && s.tight]}>
        {shut ? <span {...stylex.props(s.fact)}><Icon as={EyeOff} size={16} />{post.warn ?? t('Pode incomodar alguém')}</span> : words && <span {...stylex.props(s.text)}>{words}</span>}
        <span {...stylex.props(s.facts)}>
          {likes > 0 && <span {...stylex.props(s.fact)} aria-label={likes === 1 ? t('1 reação') : t('{n} reações', { n: likes })}><Icon as={Heart} size={14} />{count(likes)}</span>}
          {post.commentCount > 0 && <span {...stylex.props(s.fact)} aria-label={post.commentCount === 1 ? t('1 comentário') : t('{n} comentários', { n: post.commentCount })}><Icon as={MessageCircle} size={14} />{count(post.commentCount)}</span>}
          {!shut && post.poll && <span {...stylex.props(s.fact)}><Icon as={BarChart3} size={14} />{t('Sondagem')}</span>}{!shut && post.words && <span {...stylex.props(s.fact)}><Icon as={Play} size={14} />{t('Vídeo')}</span>}
          {more > 0 && <span>{more === 1 ? t('E mais 1') : t('E mais {n}', { n: more })}</span>}<span>{t('Ver publicação')}</span>
        </span>
      </Go>
    </div>
  );
}
