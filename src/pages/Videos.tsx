import * as stylex from '@stylexjs/stylex';
import { Bookmark, ChevronDown, ChevronUp, Clapperboard, EllipsisVertical, MessageCircle, PictureInPicture2, Plus, SendHorizontal, Users, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import type { Post } from '../../core/types';
import { keepPost, reactTo, useGetIf, useMe, usePages } from '../api/queries';
import { Comments } from '../features/Comments';
import { Duo } from '../features/Duo';
import { FollowButton } from '../features/people';
import { ReactButton, RepostMenu, SoundLink, usePostMenu, Verified } from '../features/PostCard';
import { Failed, useMore } from '../features/PostList';
import { openShare } from '../features/ShareDialog';
import { Words } from '../features/Words';
import { setMuted, useMuted, useTrack } from '../lib/audio';
import { t } from '../lib/i18n';
import { borrowed, mini, shrink } from '../lib/mini';
import { saving, usePrefs } from '../lib/prefs';
import { useSeen } from '../lib/seen';
import { calm, count, firstName } from '../lib/util';
import { openComposer } from '../layout/composer-state';
import { bp } from '../theme/tokens.stylex';
import { Avatar, Button, Empty, Go, Icon, IconButton, reach } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Menu, Sr, Tag } from '../ui/kit';
import { Follow, Video } from '../ui/media';
import { show } from '../ui/modal';
import { Rich } from '../ui/Rich';

const s = stylex.create({
  page: { position: 'relative', flexGrow: { default: 1, [bp.compact]: 0 }, minHeight: 0, height: { default: 'calc(100dvh - 68px)', [bp.compact]: 'calc(100dvh - 64px - env(safe-area-inset-top))' }, paddingBottom: { default: 0, [bp.compact]: 'calc(82px + env(safe-area-inset-bottom))' }, backgroundColor: '#131112', color: '#ffffff' },
  list: { height: '100%', overflowY: 'auto', scrollSnapType: 'y mandatory', scrollbarWidth: 'none', overscrollBehavior: 'contain' }, slide: { position: 'relative', height: '100%', display: 'grid', placeItems: 'center', scrollSnapAlign: 'start', scrollSnapStop: 'always', paddingBlock: { default: 16, [bp.compact]: 0 } },
  frame: { position: 'relative', overflow: 'hidden', height: '100%', aspectRatio: { default: '9/16', [bp.phone]: 'auto' }, width: { default: 'auto', [bp.phone]: '100%' }, maxWidth: '100%', borderRadius: { default: 18, [bp.compact]: 0 }, backgroundColor: '#1f1b1c' }, fill: { width: '100%', height: '100%' },
  shade: { position: 'absolute', insetInline: 0, bottom: 0, height: '46%', pointerEvents: 'none', backgroundImage: 'linear-gradient(transparent, #131112d9)' }, info: { position: 'absolute', left: 16, right: 76, bottom: { default: 40, '@media (max-height: 700px)': 14 }, display: 'grid', gap: { default: 9, '@media (max-height: 700px)': 4 } }, by: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }, name: { fontWeight: 700, fontSize: 16, color: '#ffffff' }, text: { fontSize: 15, lineHeight: 1.45, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }, open: { WebkitLineClamp: 14 }, music: { display: 'inline-flex', alignItems: 'center', gap: 7, minHeight: { default: 28, [bp.compact]: 40 }, color: '#ffffff', fontSize: 13, fontWeight: 600, textDecorationLine: { default: 'none', ':hover': 'underline' }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: '#ffffff', borderRadius: 6 }, pair: { position: 'absolute', zIndex: 3, top: 14, left: { default: 22, [bp.phone]: 10 }, display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, paddingLeft: 8, borderRadius: 22, backgroundColor: '#1f1b1ccc', color: '#ffffff', fontSize: 14, fontWeight: 650 },
  side: { position: 'absolute', right: 8, bottom: 32, display: 'grid', gap: { default: 6, '@media (max-height: 700px)': 2 }, justifyItems: 'center' }, roomy: { display: { default: 'grid', '@media (max-height: 700px)': 'none' } }, act: { position: 'relative', display: 'grid', placeItems: 'center', width: 52, height: { default: 48, '@media (max-height: 700px)': 44 }, borderRadius: 12, color: '#ffffff', backgroundColor: { default: 'transparent', ':hover': '#ffffff26' }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: '#ffffff', filter: 'drop-shadow(0 1px 3px #131112b3)' }, n: { fontSize: 12, fontWeight: 650, marginTop: -6, textShadow: '0 1px 3px #131112' }, kept: { color: '#f3bd6b' }, 
  top: { position: 'absolute', zIndex: 3, top: 14, right: { default: 22, [bp.phone]: 10 }, display: 'grid', gap: 8 }, tool: { backgroundColor: { default: '#1f1b1cb3', ':hover': '#1f1b1c' }, color: '#ffffff' }, nav: { position: 'absolute', zIndex: 3, right: 22, bottom: 24, display: { default: 'grid', [bp.compact]: 'none' }, gap: 8 }, tap: { position: 'absolute', inset: 0 }, empty: { height: '100%', display: 'grid', placeItems: 'center', color: '#ffffff' },
});

function Slide({ post, on, near, start, pair }: { post: Post; on: boolean; near: boolean; pair: boolean; /** Com a poupança de dados, só toca depois de um toque. */ start: boolean }) {
  const me = useMe(), ref = useRef<HTMLElement>(null), [paused, setPaused] = useState(!start), navigate = useNavigate(), two = post.duet !== undefined, lent = borrowed(post), [all, setAll] = useState(false), menu = usePostMenu(post), video = post.media.find((m) => m.kind === 'video'), last = useRef(0);
  const small = () => { shrink(post); void navigate('/', { viewTransition: true }); };
  useSeen(ref, post.id, post.author.id !== me.id); useTrack(post.music, on && !paused);
  useEffect(() => { if (!on) { setPaused(!start); setAll(false); } }, [on, start]);
  // Dois toques seguidos dão gosto; um toque pára e retoma.
  const tap = () => { const now = Date.now(); if (now - last.current < 320) { if (!post.mine) reactTo(post, 'gosto'); setPaused(false); } else setPaused((p) => !p); last.current = now; };
  return (
    <article ref={ref} aria-label={t('Vídeo de {name}', { name: post.author.name })} {...stylex.props(s.slide)}>
      <div {...stylex.props(s.frame)}>
        {near && (two || post.words ? <><div {...stylex.props(s.fill)}>{two ? <Duo post={post} playing={on && !paused} pile /> : <><Words words={post.words!} music={post.music} playing={on && !paused} />{lent && <Follow m={lent} on={on && !paused} />}</>}</div><button type="button" aria-label={paused ? t('Reproduzir') : t('Pausa')} onClick={tap} {...stylex.props(s.tap)} /></> : video && <Video key={String(on)} m={video} auto={on && me.settings.autoplay} loop ratio={false} style={s.fill} captions={me.settings.legendas} sound={lent} />)}
        <span {...stylex.props(s.shade)} />
        <div {...stylex.props(s.info)}>
          <div {...stylex.props(s.by)}><Go to={`/perfil/${post.author.handle}`} aria-hidden tabIndex={-1}><Avatar who={post.author} size={38} /></Go><span><Go to={`/perfil/${post.author.handle}`} style={[s.name, reach]}>{post.author.name}</Go><Verified on={post.author.verified} /></span>{!post.author.following && post.author.friendship !== 'amigo' && post.author.id !== me.id && <FollowButton who={post.author} small />}</div>
          {post.text && <p onClick={() => setAll(!all)} {...stylex.props(s.text, all && s.open)}><Rich text={post.text} inherit /></p>}
          {pair && post.why[0] && <span><Tag>{t(post.why[0])}</Tag></span>}<span><SoundLink post={post} style={s.music} />{post.ai && <span {...stylex.props(s.music)}> · {t('Feito com IA')}</span>}</span>
        </div>
        <div {...stylex.props(s.side)}>
          <ReactButton post={post} look={s.act} bare />{!!post.likes && <span {...stylex.props(s.n)}>{count(post.likes)}</span>}
          <button type="button" aria-label={t('Comentários')} onClick={() => show((close) => <Dialog title={t('Comentários')} onClose={close}><Comments post={post} /></Dialog>)} {...stylex.props(s.act)}><Icon as={MessageCircle} size={28} /></button>{post.commentCount > 0 && <span {...stylex.props(s.n)}>{count(post.commentCount)}</span>}
          <RepostMenu post={post} look={s.act} bare />{post.reposts > 0 && <span {...stylex.props(s.n)}>{count(post.reposts)}</span>}
          <button type="button" aria-label={t('Enviar')} onClick={() => openShare(post)} {...stylex.props(s.act)}><Icon as={SendHorizontal} size={27} /></button>
          <button type="button" aria-label={post.saved ? t('Retirar dos guardados') : t('Guardar')} aria-pressed={post.saved} onClick={() => keepPost(post, !post.saved)} {...stylex.props(s.act, post.saved && s.kept)}><Icon as={Bookmark} size={27} filled={post.saved} /></button>
          <button type="button" aria-label={t('Janela pequena')} title={t('Continuar numa janela pequena')} onClick={small} {...stylex.props(s.act, s.roomy)}><Icon as={PictureInPicture2} size={25} /></button>
          <Menu label={t('Mais opções')} items={innerHeight > 700 ? menu : () => [{ label: t('Janela pequena'), icon: PictureInPicture2, run: small }, ...menu()]} trigger={(open, x) => <button type="button" aria-label={t('Mais opções')} aria-haspopup="menu" aria-expanded={x} onClick={open} {...stylex.props(s.act)}><Icon as={EllipsisVertical} size={25} /></button>} />
        </div>
      </div>
    </article>
  );
}
export default function Videos() {
  const [params] = useSearchParams(), other = params.get('com') ?? undefined, first = params.get('v') ?? undefined, { data: pal } = useGetIf(other, 'getProfile', { who: other ?? '' }), start = !saving(usePrefs());
  const q = usePages('getShorts', { ...(other && { with: other }), ...(first && { first }) }), posts = q.data?.pages.flatMap((p) => p.items) ?? [], [at, setAt] = useState(0), box = useRef<HTMLDivElement>(null), mark = useMore(q, posts.length, '1200px'), muted = useMuted();
  useEffect(() => { document.title = `${t('Vídeos')} · Largo`; mini.set(null); }, []);
  const go = (d: number) => { const el = box.current; if (el) el.scrollTo({ top: Math.max(0, at + d) * el.clientHeight, behavior: calm() ? 'auto' : 'smooth' }); };
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest('input, textarea, dialog, [role=menu]')) return; if (e.key === 'ArrowDown') { e.preventDefault(); go(1); } if (e.key === 'ArrowUp') { e.preventDefault(); go(-1); } if (e.key.toLowerCase() === 's') setMuted(!muted); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); });
  if (q.error) return <Failed error={q.error} retry={() => void q.refetch()} />;
  return (
    <div {...stylex.props(s.page)}><h1><Sr>{pal ? t('Vídeos para ti e {name}', { name: firstName(pal.name) }) : t('Vídeos')}</Sr></h1>
      {other && <div {...stylex.props(s.pair)}>{pal ? <Avatar who={pal} size={28} /> : <Icon as={Users} />}<span>{pal ? t('Tu e {name}', { name: firstName(pal.name) }) : t('Vídeos a dois')}</span><Go to="/videos" aria-label={t('Voltar a todos os vídeos')} style={s.act}><Icon as={X} size={20} /></Go></div>}
      <div {...stylex.props(s.top)}><IconButton label={muted ? t('Ligar o som') : t('Desligar o som')} icon={muted ? VolumeX : Volume2} style={s.tool} onClick={() => setMuted(!muted)} /><IconButton label={t('Criar vídeo')} icon={Plus} style={s.tool} onClick={() => openComposer('frases')} /></div>
      {q.data && !posts.length ? <div {...stylex.props(s.empty)}><Empty icon={Clapperboard} title={t('Ainda não há vídeos')} action={<Button variant="primary" onClick={() => openComposer('frases')}>{t('Criar o primeiro')}</Button>}>{t('Grava um, escolhe um ficheiro ou faz um só com palavras.')}</Empty></div> :
        <div ref={box} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollTop / Math.max(1, e.currentTarget.clientHeight)))} {...stylex.props(s.list)}>{posts.map((p, i) => <Slide key={p.id} post={p} on={i === at} near={Math.abs(i - at) < 2} start={start} pair={!!other} />)}<div ref={mark} /></div>}
      <div {...stylex.props(s.nav)}><IconButton label={t('Vídeo anterior')} icon={ChevronUp} style={s.tool} disabled={at === 0} onClick={() => go(-1)} /><IconButton label={t('Vídeo seguinte')} icon={ChevronDown} style={s.tool} disabled={at >= posts.length - 1} onClick={() => go(1)} /></div>
    </div>
  );
}
