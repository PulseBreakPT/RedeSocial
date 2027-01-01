import * as stylex from '@stylexjs/stylex';
import { Bookmark, Captions, ChevronDown, ChevronUp, Clapperboard, Ellipsis, EllipsisVertical, FastForward, Heart, MessageCircle, Music, PanelRight, PictureInPicture2, Play, Plus, RotateCcw, SendHorizontal, Users, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import type { MediaUse, Person, Post } from '../../core/types';
import { rpc } from '../api/backend';
import { keepPost, useGetIf, useMe, usePages } from '../api/queries';
import { reactTo } from '../api/reactionQueue';
import { Comments, openComments } from '../features/Comments';
import { Capas, toneOf } from '../features/Capas';
import { INK } from '../features/ink';
import { paper } from '../features/paper';
import { Duo } from '../features/Duo';
import { FollowButton, With } from '../features/people';
import { pickPeople } from '../features/pick';
import { ReactButton, RepostMenu, SoundLink, usePostMenu, Verified } from '../features/PostCard';
import { Failed, useMore } from '../features/PostList';
import { openShare } from '../features/ShareDialog';
import { Words } from '../features/Words';
import { setMuted, useMuted, useTrack } from '../lib/audio';
import { t } from '../lib/i18n';
import { borrowed, caught, mini, phrase, resume, shrink, still as stillOf } from '../lib/mini';
import { saving, usePrefs } from '../lib/prefs';
import { useSeen } from '../lib/seen';
import { useHabit } from '../lib/view';
import { ago, calm, count, firstName, plural, span } from '../lib/util';
import { openComposer } from '../layout/composer-state';
import { night } from '../theme/themes';
import { bp } from '../theme/tokens.stylex';
import { Avatar, Button, Empty, Go, Icon, IconButton, reach } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { Menu, Sr, Tag } from '../ui/kit';
import { Segments } from '../ui/Segments';
import { Follow, Video } from '../ui/media';
import { toast } from '../ui/toast';
import { Rich } from '../ui/Rich';
import { feel } from '../lib/touch';
import './videos.css';

const s = stylex.create({
  page: { position: 'relative', flexGrow: { default: 1, [bp.compact]: 0, [bp.short]: 1 }, minHeight: 0, height: { default: 'calc(100dvh - 68px)', [bp.compact]: 'calc(100dvh - 64px - env(safe-area-inset-top))', [bp.phone]: '100dvh', [bp.short]: 'auto' }, paddingBottom: { default: 0, [bp.compact]: 'calc(82px + env(safe-area-inset-bottom))', [bp.short]: 0 }, backgroundColor: '#0f1117', color: '#ffffff' },
  list: { height: '100%', overflowY: 'auto', scrollSnapType: 'y mandatory', scrollbarWidth: 'none', overscrollBehavior: 'contain' }, slide: { position: 'relative', height: '100%', display: 'grid', placeItems: 'center', scrollSnapAlign: 'start', scrollSnapStop: 'always', paddingBlock: { default: 16, [bp.compact]: 0 } },
  frame: { position: 'relative', overflow: 'hidden', height: '100%', aspectRatio: { default: '9/16', [bp.phone]: 'auto', [bp.short]: 'auto' }, width: { default: 'auto', [bp.phone]: '100%', [bp.short]: '100%' }, maxWidth: '100%', borderRadius: { default: 16, [bp.compact]: 0 }, backgroundColor: '#14171f' }, fill: { width: '100%', height: '100%' },
  shade: { position: 'absolute', insetInline: 0, bottom: 0, height: '52%', pointerEvents: 'none', backgroundImage: 'linear-gradient(transparent, #0f1117a6 40%, #0f1117d9)' }, info: { position: 'absolute', left: 16, right: { default: 76, [bp.short]: 400 }, bottom: { default: 40, '@media (max-height: 700px)': 14, [bp.short]: 66 }, display: 'grid', gap: { default: 8, '@media (max-height: 700px)': 4 } }, by: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }, name: { fontWeight: 700, fontSize: 16, color: '#ffffff' }, text: { fontSize: 16, lineHeight: 1.45, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }, open: { WebkitLineClamp: 14 }, music: { display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: { default: 28, [bp.compact]: 40 }, color: '#ffffff', fontSize: 13, fontWeight: 600, textDecorationLine: { default: 'none', ':hover': 'underline' }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: '#ffffff', borderRadius: 6 }, pair: { position: 'absolute', zIndex: 3, top: 14, left: { default: 22, [bp.phone]: 10 }, display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, paddingLeft: 8, borderRadius: 24, backgroundColor: '#14171fcc', color: '#ffffff', fontSize: 14, fontWeight: 600 },
  // Com o telemóvel deitado não há altura para a coluna: as ações passam a uma fila por cima da barra.
  side: { position: 'absolute', right: { default: 8, [bp.short]: 72 }, bottom: { default: 32, [bp.short]: 66 }, display: 'grid', gridAutoFlow: { default: 'row', [bp.short]: 'column' }, gap: { default: 8, '@media (max-height: 700px)': 2 }, justifyItems: 'center', '::before': { content: '""', position: 'absolute', zIndex: -1, inset: '-48px -8px -32px -24px', pointerEvents: 'none', backgroundImage: 'linear-gradient(270deg, #0f1117a6 50%, transparent)', maskImage: 'linear-gradient(transparent, #000 64px)' }, isolation: 'isolate' }, roomy: { display: { default: 'grid', '@media (max-height: 700px)': 'none', [bp.phone]: 'none' } }, act: { position: 'relative', display: 'grid', placeItems: 'center', width: 52, height: { default: 48, '@media (max-height: 700px)': 44 }, borderRadius: 12, color: '#ffffff', backgroundColor: { default: 'transparent', ':hover': '#ffffff26' }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: '#ffffff', filter: 'drop-shadow(0 1px 3px #0f1117b3)' }, n: { fontSize: 12, fontWeight: 600, marginTop: -6, textShadow: '0 1px 3px #0f1117' }, kept: { color: '#f3bd6b' }, 
  track: { position: 'absolute', zIndex: 2, insetInline: 0, bottom: -7, width: '100%', margin: 0, height: 18, accentColor: '#ffffff', cursor: 'pointer' }, fast: { position: 'absolute', zIndex: 3, top: { default: 20, [bp.phone]: 72 }, left: '50%', translate: '-50%', display: 'flex', alignItems: 'center', gap: 8, paddingInline: 13, borderRadius: 99, backgroundColor: '#14171fcc', color: '#ffffff', fontWeight: 700 },
  tool: { backgroundColor: { default: '#14171fb3', ':hover': '#14171f', [bp.phone]: 'transparent' }, color: '#ffffff' }, nav: { position: 'absolute', zIndex: 3, right: 22, bottom: 24, display: { default: 'grid', [bp.compact]: 'none' }, gap: 8 }, tap: { position: 'absolute', inset: 0 }, empty: { height: '100%', display: 'grid', placeItems: 'center', color: '#ffffff' },
});

/** A velocidade escolhida vale para os vídeos seguintes, até se sair da página. */
let tempo = 1;
/** Linha do tempo de um vídeo. Arrasta-se para ir a qualquer parte. */
function Track({ frame, m }: { frame: RefObject<HTMLDivElement | null>; m: MediaUse }) {
  const [at, setAt] = useState(0), [held, setHeld] = useState(false), from = m.from ?? 0, len = Math.max(0.1, (m.to ?? m.dur ?? 0) - from), film = () => frame.current?.querySelector('video');
  useEffect(() => { const v = film(); if (!v) return; const go = () => setAt(Math.max(0, v.currentTime - from)); v.addEventListener('timeupdate', go); return () => v.removeEventListener('timeupdate', go); });
  return <>{held && <output className="z-minuto">{span(at)}<small>{span(len)}</small></output>}<input type="range" data-tempo aria-label={t('Posição')} aria-valuetext={span(at)} onPointerDown={() => setHeld(true)} onPointerUp={() => setHeld(false)} onPointerCancel={() => setHeld(false)} min={0} max={len} step={0.05} value={Math.min(len, at)} onChange={(e) => { const v = film(); if (v) v.currentTime = from + Number(e.target.value); setAt(Number(e.target.value)); }} {...stylex.props(s.track)} /></>;
}
const side = (({ className, ...rest }) => ({ ...rest, className: `z-lado ${className ?? ''}` }))(stylex.props(s.side));
type SlideProps = { post: Post; talk: () => void; /** A conversa deste vídeo está aberta ao lado. */ talking: boolean; on: boolean; near: boolean; pair: boolean; pal?: Person | undefined; /** Com a poupança de dados, só toca depois de um toque. */ start: boolean };
export function Slide(props: SlideProps) {
  const me = useMe(), m = props.post.media.find(k => k.kind === 'video');
  // O estado do player pertence a esta conta, publicação, ficheiro e recorte.
  // Se algum mudar, desmonta-o. Não recuperar uma janela pequena antiga noutro contexto.
  const key = JSON.stringify([me.id, props.post.id, m?.id, m?.from ?? 0, m?.to ?? m?.dur]);
  const [context, setContext] = useState({key, allowMini:true});
  if(context.key !== key) setContext({key, allowMini:false});
  return <SlideSession key={key} {...props} me={me} video={m} allowMini={context.key === key && context.allowMini} />;
}
function SlideSession({ post, on, near, start, pair, pal, talk, talking, me, video, allowMini }: SlideProps & {me: ReturnType<typeof useMe>; video: Post['media'][number] | undefined; allowMini: boolean}) {
  const ref = useRef<HTMLElement>(null), [paused, setPaused] = useState(!start), navigate = useNavigate(), two = post.duet !== undefined, lent = borrowed(post), [all, setAll] = useState(false), menu = usePostMenu(post), last = useRef(0), frame = useRef<HTMLDivElement>(null), press = useRef<{ k?: ReturnType<typeof setTimeout>; fast: boolean; x: number; y: number }>({ fast: false, x: 0, y: 0 }), [fast, setFast] = useState(false), film = () => frame.current?.querySelector('video');
  // A janela de vídeo pode ser desmontada quando sai do ecrã. Guarda só o
  // último instante deste ficheiro/corte nesta lista, sem armazenamento ou rede.
  const watched = useRef<number | undefined>(undefined);
  const from = video?.from ?? 0, to = video?.to ?? video?.dur;
  const [rate, setRate] = useState(tempo), [said, setSaid] = useHabit<'' | 'sim' | 'nao'>('legendas', '', ['', 'sim', 'nao']), words = said ? said === 'sim' : me.settings.legendas, plain = !!video && !two && !post.words;
  const speed = (n: number) => { tempo = n; setRate(n); const v = film(); if (v) v.playbackRate = n; }, tools = () => (plain ? [{ label: t('Recomeçar'), icon: RotateCcw, run: () => { const v = film(); if (v) { v.currentTime = video.from ?? 0; void v.play().catch(() => {}); } } }, ...[0.5, 1, 1.5, 2].map((n) => ({ label: t('Velocidade {n}×', { n }), icon: FastForward, on: rate === n, run: () => speed(n) })), !!video.captions?.length && { label: words ? t('Esconder legendas') : t('Mostrar legendas'), icon: Captions, on: words, run: () => setSaid(words ? 'nao' : 'sim') }] : []);
  const small = () => { const v = film(); shrink(post, v ? Math.max(0, v.currentTime - (video?.from ?? 0)) : phrase(frame.current), stillOf(v)); void navigate('/', { viewTransition: true }); }, again = allowMini && resume.get()?.id === post.id ? resume.get() : null;
  const candidate = watched.current ?? (again ? caught(again) : 0), restoreAt = !Number.isFinite(candidate) || candidate < 0 || (to !== undefined && to > from && candidate >= to - from) ? 0 : candidate;
  const remember = (e: React.SyntheticEvent<HTMLDivElement>) => {
    const v = e.target;
    if (!plain || !video || !(v instanceof HTMLVideoElement) || v !== film()) return;
    const at = v.currentTime - from;
    if (!Number.isFinite(at) || at < 0) return;
    const end = to ?? (Number.isFinite(v.duration) ? v.duration : undefined);
    // O player volta ao princípio ao passar o fim do recorte.
    watched.current = end !== undefined && end > from && v.currentTime >= end ? 0 : at;
  };
  useSeen(ref, post.id, post.author.id !== me.id); useTrack(post.music, on && !paused);
  useEffect(() => { if (!on) { setPaused(!start); setAll(false); } }, [on, start]);
  // Dois toques seguidos dão gosto; um toque pára e retoma.
  // O coração nasce onde o dedo tocou. Num vídeo teu não acontece nada, e uma reação já dada não se troca.
  const [heart, setHeart] = useState<{ n: number; x: number; y: number }>(), love = (e: React.MouseEvent) => { if (post.author.id === me.id) return; const r = frame.current!.getBoundingClientRect(), hand = e.detail > 0; setHeart((h) => ({ n: (h?.n ?? 0) + 1, x: hand ? e.clientX - r.left : r.width / 2, y: hand ? e.clientY - r.top : r.height / 2 })); feel('toque'); if (!post.mine) reactTo(post, 'gosto'); };
  const tap = (e: React.MouseEvent) => { const now = Date.now(); if (now - last.current < 320) { love(e); setPaused(false); } else setPaused((p) => !p); last.current = now; };
  // Manter o dedo acelera para o dobro; ao largar volta ao normal. Dois toques num vídeo a sério também dão gosto.
  const slow = () => { clearTimeout(press.current.k); const v = film(); if (v) v.playbackRate = tempo; setFast(false); };
  const hold = {
    onPointerDown: (e: React.PointerEvent) => { if (e.button || (e.target as HTMLElement).closest('a, input, button:not([data-toque])')) return; press.current = { fast: false, x: e.clientX, y: e.clientY, k: setTimeout(() => { const v = film(); if (!v || v.paused) return; v.playbackRate = 2; press.current.fast = true; setFast(true); feel('toque'); }, 380) }; },
    onPointerMove: (e: React.PointerEvent) => { if (Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 12) clearTimeout(press.current.k); }, onPointerUp: slow, onPointerCancel: slow, onPointerLeave: slow,
    onClickCapture: (e: React.MouseEvent) => { if (press.current.fast) { press.current.fast = false; e.stopPropagation(); e.preventDefault(); return; } if ((e.target as HTMLElement).tagName !== 'VIDEO') return; const now = Date.now(); if (now - last.current < 320) { love(e); void film()?.play().catch(() => {}); } last.current = now; },
  };
  const hand = async () => { if (!pal) return; try { const { id: chat } = await rpc('openChat', { who: pal.id }); await rpc('sendMessage', { chat, text: '', post: post.id }); toast(t('Enviado a {name}.', { name: firstName(pal.name) }), { to: `/mensagens/${chat}` }); } catch (e) { toast((e as Error).message); } };
  return (
    <article ref={ref} aria-label={t('Vídeo de {name}', { name: post.author.name })} {...stylex.props(s.slide)}><div className="z-peca">
      <div ref={frame} onTimeUpdateCapture={remember} onPauseCapture={remember} onSeekedCapture={remember} onPlayCapture={(e) => { if (e.target instanceof HTMLVideoElement && !press.current.fast) e.target.playbackRate = tempo; }} {...hold} {...stylex.props(s.frame)} style={on ? { viewTransitionName: 'filme' } : undefined}>
        {near && (two || post.words ? <><div {...stylex.props(s.fill)}>{two ? <Duo post={post} playing={on && !paused} pile /> : <><Words words={post.words!} begin={again ? again.at % post.words!.lines.length : 0} music={post.music} playing={on && !paused} />{lent && <Follow m={lent} on={on && !paused} />}</>}</div><button type="button" aria-label={paused ? t('Reproduzir') : t('Pausa')} data-toque onClick={tap} {...stylex.props(s.tap)} /></> : video && <Video key={String(on)} start={restoreAt} m={video} auto={on && me.settings.autoplay} loop ratio={false} style={s.fill} captions={words} sound={lent} />)}
        <span {...stylex.props(s.shade)} />{fast && <span role="status" {...stylex.props(s.fast)}><Icon as={FastForward} size={16} filled />2×</span>}{on && paused && (two || !!post.words) && <span aria-hidden className="z-parada"><Icon as={Play} size={40} filled /></span>}{on && heart && <span key={heart.n} aria-hidden className="z-coracao" style={{ left: heart.x, top: heart.y, '--vira': `${[-14, 10, -4][heart.n % 3]}deg` } as CSSProperties}><Icon as={Heart} size={96} filled /></span>}{on && video && !two && !post.words && <Track frame={frame} m={video} />}
        <div {...stylex.props(s.info)}>
          <div {...stylex.props(s.by)}><Go to={`/perfil/${post.author.handle}`} aria-hidden tabIndex={-1}><Avatar who={post.author} size={48} /></Go><span className="z-quem"><Go to={`/perfil/${post.author.handle}`} style={[s.name, reach]}>{post.author.name}</Go><Verified on={post.author.verified} /><small>{ago(post.at)}</small></span>{!post.author.following && post.author.friendship !== 'amigo' && post.author.id !== me.id && <FollowButton who={post.author} small />}</div>
          {post.text && <div className="z-texto"><p onClick={() => setAll(!all)} {...stylex.props(s.text, all && s.open)}><Rich text={post.text} inherit /></p>{(post.text.length > 110 || post.text.split('\n').length > 3) && <button type="button" aria-expanded={all} onClick={() => setAll(!all)}>{all ? t('Ver menos') : t('Ver mais')}</button>}</div>}
          {pair && <span {...stylex.props(s.by)}>{post.why[0] && <Tag>{t(post.why[0])}</Tag>}{pal && post.author.id !== pal.id && <Button small icon={SendHorizontal} onClick={() => void hand()}>{t('Mostrar a {name}', { name: firstName(pal.name) })}</Button>}</span>}{!post.friendsWho.length && post.signals?.watched && <span data-viram {...stylex.props(s.by)}><Faces who={post.signals.watched.who} size={24} />{plural(post.signals.watched.n, 'amigo viu isto', 'amigos viram isto')}</span>}{!!post.friendsWho.length && <span className="x-claro"><With deck who={post.friendsWho} of={post.likes ?? undefined} say={post.friendsWho.length === 1 ? t('gostou') : t('gostaram')} /></span>}{(post.sound || post.ai) && <span className="z-musica"><SoundLink post={post} style={s.music} />{post.ai && <span>{t('Feito com IA')}</span>}</span>}
        </div>
      </div>
        <div {...side}>
          <ReactButton post={post} look={s.act} bare />{!!post.likes && <span {...stylex.props(s.n)}>{count(post.likes)}</span>}
          <button type="button" aria-label={t('Comentários')} aria-expanded={talking} onClick={talk} {...stylex.props(s.act)}><Icon as={MessageCircle} size={28} /></button>{post.commentCount > 0 && <span {...stylex.props(s.n)}>{count(post.commentCount)}</span>}
          <RepostMenu post={post} look={s.act} bare />{post.reposts > 0 && <span {...stylex.props(s.n)}>{count(post.reposts)}</span>}
          <button type="button" aria-label={t('Enviar')} onClick={() => openShare(post)} {...stylex.props(s.act)}><Icon as={SendHorizontal} size={27} /></button>
          <button type="button" aria-label={post.saved ? t('Tirar dos guardados') : t('Guardar')} aria-pressed={post.saved} onClick={() => keepPost(post, !post.saved)} {...stylex.props(s.act, post.saved && s.kept)}><Icon as={Bookmark} size={27} filled={post.saved} /></button>
          <button type="button" aria-label={t('Janela pequena')} data-dica={t('Continuar numa janela pequena')} onClick={small} {...stylex.props(s.act, s.roomy)}><Icon as={PictureInPicture2} size={25} /></button>
          <Menu label={t('Mais opções')} items={() => [...tools(), (innerHeight <= 700 || innerWidth <= 640) && { label: t('Janela pequena'), icon: PictureInPicture2, run: small }, ...menu()]} trigger={(open, x) => <button type="button" aria-label={t('Mais opções')} aria-haspopup="menu" aria-expanded={x} onClick={open} {...stylex.props(s.act)}><Icon as={EllipsisVertical} size={25} /></button>} />
        {post.sound && <Go to={`/som/${post.sound.id}`} className="z-disco" data-parado={!on || paused ? '' : undefined} {...{ 'aria-label': t('Ver o som deste vídeo') }}><Avatar who={post.sound.author ?? post.author} size={28} /></Go>}
        </div></div>
    </article>
  );
}
/** Ao lado do vídeo, num ecrã largo: a conversa dele ou o que vem a seguir. */
function Beside({ post, next, tab, setTab, go }: { post: Post; next: Post[]; tab: 'fala' | 'seguir'; setTab: (v: 'fala' | 'seguir' | '') => void; go: (i: number) => void }) {
  const [foot, setFoot] = useState<HTMLElement | null>(null), n = post.commentCount;
  return <aside data-breu className={`z-fala ${stylex.props(night).className ?? ''}`} style={INK} aria-label={tab === 'fala' ? t('Comentários') : t('A seguir')}><header><Segments label={t('O que mostrar')} value={tab} onChange={setTab} options={[['fala', n ? `${t('Comentários')} (${count(n)})` : t('Comentários')], ['seguir', t('A seguir')]]} /><IconButton label={t('Fechar o painel')} icon={X} onClick={() => setTab('')} /></header>
    {tab === 'fala' ? <><div className="z-rolo"><Comments post={post} foot={foot} /></div><footer><div ref={setFoot} className="k-pe" /></footer></> : <div className="z-rolo">{next.length ? <Capas small posts={next} go={go} /> : <Empty icon={Clapperboard} title={t('Chegaste ao último')}>{t('Quando houver mais, aparecem aqui.')}</Empty>}</div>}</aside>;
}
const SHOW: ['' | 'amigos' | 'recentes' | 'guardados', () => string][] = [['', () => t('Para ti')], ['amigos', () => t('Amigos')], ['recentes', () => t('Recentes')], ['guardados', () => t('Guardados')]];
export default function Videos() {
  const [params] = useSearchParams(), other = params.get('com') ?? undefined, first = params.get('v') ?? undefined, { data: two } = useGetIf(other, 'getPair', { who: other ?? '' }), pal = two?.person, navigate = useNavigate(), savingData = saving(usePrefs()), start = useMe().settings.autoplay && !savingData;
  const [only, setOnly] = useState<'' | 'amigos' | 'recentes' | 'guardados'>(''), pick = (v: typeof only) => { setOnly(v); setAt(0); box.current?.scrollTo({ top: 0 }); };
  const q = usePages('getShorts', { ...(only && !other && { only }), ...(other && { with: other }), ...(first && { first }) }), posts = q.data?.pages.flatMap((p) => p.items) ?? [], [at, setAt] = useState(0), box = useRef<HTMLDivElement>(null), mark = useMore(q, posts.length, '1200px'), muted = useMuted();
  const [side, setSide] = useHabit<'fala' | 'seguir' | ''>('videos-lado', 'seguir', ['fala', 'seguir', '']), now = posts[at], jump = (i: number) => box.current?.scrollTo({ top: i * box.current.clientHeight, behavior: calm() ? 'auto' : 'smooth' });
  useEffect(() => { document.title = `${t('Vídeos')}, Lusorae`; mini.set(null); return () => resume.set(null); }, []);
  const go = (d: number) => { const el = box.current; if (el) el.scrollTo({ top: Math.max(0, at + d) * el.clientHeight, behavior: calm() ? 'auto' : 'smooth' }); };
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest('input, textarea, dialog, [role=menu]')) return; if (e.key === 'ArrowDown') { e.preventDefault(); go(1); } if (e.key === 'ArrowUp') { e.preventDefault(); go(-1); } if (e.key.toLowerCase() === 's') setMuted(!muted); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); });
  if (q.error) return <Failed error={q.error} retry={() => void q.refetch()} />;
  return (
    <div {...stylex.props(s.page)}><h1><Sr>{pal ? t('Vídeos para ti e {name}', { name: firstName(pal.name) }) : t('Vídeos')}</Sr></h1>
      {other && <div {...stylex.props(s.pair)}>{pal ? <Avatar who={pal} size={32} /> : <Icon as={Users} />}<span>{pal ? t('Tu e {name}', { name: firstName(pal.name) }) : t('Vídeos a dois')}{!!two?.topics.length && <small style={{ display: 'block', fontWeight: 500 }}>{t('Em comum: {list}', { list: two.topics.slice(0, 3).join(', ') })}</small>}</span><Go to="/videos" aria-label={t('Voltar a todos os vídeos')} style={s.act}><Icon as={X} size={20} /></Go></div>}
      <div className="z-tudo"><div className="z-palco">{now && <span aria-hidden className={`z-luz ${paper(toneOf(now)).paper}`} />}
        {!other && <div role="group" aria-label={t('Que vídeos mostrar')} className="z-abas">{SHOW.map(([k, name]) => <button key={k} type="button" aria-pressed={only === k} onClick={(e) => { e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calm() ? 'auto' : 'smooth' }); pick(k); }}>{name()}</button>)}</div>}
      <div className="z-topo">
        <IconButton label={muted ? t('Ligar o som') : t('Desligar o som')} icon={muted ? VolumeX : Volume2} style={s.tool} onClick={() => setMuted(!muted)} />
        {!other && <span className="z-comp"><IconButton label={t('Criar vídeo')} icon={Plus} style={s.tool} onClick={() => openComposer('frases')} /></span>}
        {!side && <span className="z-comp z-largo"><IconButton label={t('Mostrar o que vem a seguir')} icon={PanelRight} style={s.tool} onClick={() => setSide('seguir')} /></span>}<Menu label={t('Mais nos vídeos')} items={[!other && { label: t('Criar vídeo'), icon: Plus, run: () => openComposer('frases') }, !other && { label: t('Ver a dois'), note: t('Escolhemos o que agrada aos dois.'), icon: Users, run: () => pickPeople({ title: t('Ver vídeos com…'), hint: t('Escolhemos o que agrada aos dois.'), yes: t('Ver'), min: 1, max: 1, onDone: ([who]) => void navigate(`/videos?com=${who}`) }) }, { label: t('Sons mais usados'), icon: Music, run: () => void import('../features/Sounds').then((m) => m.openSounds(), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.'))) }]} trigger={(open, x) => <IconButton label={t('Mais nos vídeos')} aria-haspopup="menu" aria-expanded={x} icon={Ellipsis} style={s.tool} onClick={open} />} />
      </div>
      {q.data && !posts.length ? <div {...stylex.props(s.empty, night)}><Empty icon={Clapperboard} title={only ? t('Por aqui não há nada, para já') : t('Ainda não há vídeos')} action={only ? <Button variant="primary" onClick={() => pick('')}>{t('Ver todos')}</Button> : <Button variant="primary" onClick={() => openComposer('frases')}>{t('Criar o primeiro')}</Button>}>{only ? undefined : t('Grava um, escolhe um que já tenhas ou faz um só com palavras.')}</Empty></div> :
        <div ref={box} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollTop / Math.max(1, e.currentTarget.clientHeight)))} {...stylex.props(s.list)}>{posts.map((p, i) => <Slide key={p.id} post={p} on={i === at} near={Math.abs(i - at) < 2} start={start && (!i || i%20!==0)} pair={!!other} pal={pal} talking={side === 'fala' && i === at && innerWidth >= 1240} talk={() => (innerWidth >= 1240 ? setSide(side === 'fala' ? '' : 'fala') : openComments(p))} />)}<div ref={mark} />{posts.length > 0 && !q.hasNextPage && !q.isFetching && <section {...stylex.props(s.slide)}><div className="z-fim"><Faces who={[...new Map(posts.map((p) => [p.author.id, p.author])).values()].slice(0, 5)} size={64} on="deck" /><h2>{t('Já viste tudo')}</h2><p>{t('Aparecem aqui os próximos vídeos dos teus amigos e das tuas comunidades.')}</p><Button variant="primary" icon={Plus} onClick={() => openComposer('frases')}>{t('Criar vídeo')}</Button><Button icon={RotateCcw} onClick={() => jump(0)}>{t('Voltar ao princípio')}</Button></div></section>}</div>}
      <div {...stylex.props(s.nav)}><IconButton label={t('Vídeo anterior')} icon={ChevronUp} style={s.tool} disabled={at === 0} onClick={() => go(-1)} /><IconButton label={t('Vídeo seguinte')} icon={ChevronDown} style={s.tool} disabled={at >= posts.length - 1} onClick={() => go(1)} /></div>
      </div>{side && now && <Beside key={side === 'fala' ? now.id : 'seguir'} post={now} next={posts.slice(at + 1, at + 9)} tab={side} setTab={setSide} go={(i) => go(i + 1)} />}</div>
    </div>
  );
}
