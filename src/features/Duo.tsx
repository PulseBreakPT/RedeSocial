// Dueto: o vídeo novo e aquele a que responde, a tocar ao mesmo tempo.
import * as stylex from '@stylexjs/stylex';
import type { Post } from '../../core/types';
import { t } from '../lib/i18n';
import { borrowed } from '../lib/mini';
import { bp } from '../theme/tokens.stylex';
import { Go } from '../ui/controls';
import { Video } from '../ui/media';
import { Words } from './Words';

const s = stylex.create({
  box: { display: 'grid', width: '100%', height: '100%', overflow: 'hidden' }, side: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }, pile: { gridTemplateRows: 'repeat(2, minmax(0, 1fr))' },
  half: { position: 'relative', minHeight: 0, overflow: 'hidden', backgroundColor: '#1f1b1c' }, fill: { width: '100%', height: '100%' }, none: { display: 'grid', placeItems: 'center', height: '100%', padding: 20, color: '#c9c3c0', fontSize: 14, textAlign: 'center' },
  by: { position: 'absolute', zIndex: 1, top: { default: 12, [bp.phone]: 10 }, left: 12, maxWidth: 'calc(100% - 24px)', paddingBlock: 3, paddingInline: 8, borderRadius: 12, backgroundColor: '#1f1b1cb3', color: '#ffffff', fontSize: 12, fontWeight: 650, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
});
function Half({ p, playing, tag, high }: { p: Post; playing: boolean; tag: boolean; high?: boolean }) {
  const m = p.media.find((k) => k.kind === 'video');
  return <div {...stylex.props(s.half)}>{p.words ? <Words words={p.words} music={p.music} playing={playing} small {...(high && { high, bare: true })} /> : m && <Video key={String(playing)} m={m} auto={playing} loop ratio={false} style={s.fill} captions={false} sound={borrowed(p)} />}{tag && <Go to={`/perfil/${p.author.handle}`} style={s.by}>{p.author.name}</Go>}</div>;
}
/** `pile` põe um por cima do outro, para o ecrã ao alto. */
export function Duo({ post, playing, pile }: { post: Post; playing: boolean; pile?: boolean }) {
  return <div {...stylex.props(s.box, pile ? s.pile : s.side)}><Half p={post} playing={playing} tag={false} />{post.duet ? <Half p={post.duet} playing={playing} tag {...(pile && { high: true })} /> : <div {...stylex.props(s.half)}><span {...stylex.props(s.none)}>{t('O vídeo original já não está disponível.')}</span></div>}</div>;
}
