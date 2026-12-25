import * as stylex from '@stylexjs/stylex';
import { Bookmark, Captions, ChevronDown, ChevronUp, Clapperboard, EllipsisVertical, FastForward, MessageCircle, Music, PictureInPicture2, Plus, RotateCcw, SendHorizontal, SlidersHorizontal, Users, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import type { MediaUse, Person, Post } from '../../core/types';
import { rpc } from '../api/backend';
import { keepPost, reactTo, useGetIf, useMe, usePages } from '../api/queries';
import { Comments } from '../features/Comments';
import { Duo } from '../features/Duo';
import { FollowButton } from '../features/people';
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
import { calm, count, firstName } from '../lib/util';
import { openComposer } from '../layout/composer-state';
import { night } from '../theme/themes';
import { bp, font } from '../theme/tokens.stylex';
import { Avatar, Button, Empty, Go, Icon, IconButton, reach } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Menu, Sr, Tag } from '../ui/kit';
import { Follow, Video } from '../ui/media';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import { Rich } from '../ui/Rich';
import { feel } from '../lib/touch';

const s = stylex.create({
  page: { position: 'relative', flexGrow: { default: 1, [bp.compact]: 0, [bp.short]: 1 }, minHeight: 0, height: { default: 'calc(100dvh - 68px)', [bp.compact]: 'calc(100dvh - 64px - env(safe-area-inset-top))', [bp.phone]: '100dvh', [bp.short]: 'auto' }, paddingBottom: { default: 0, [bp.compact]: 'calc(82px + env(safe-area-inset-bottom))', [bp.short]: 0 }, backgroundColor: '#131112', color: '#ffffff' },
  list: { height: '100%', overflowY: 'auto', scrollSnapType: 'y mandatory', scrollbarWidth: 'none', overscrollBehavior: 'contain' }, slide: { position: 'relative', height: '100%', display: 'grid', placeItems: 'center', scrollSnapAlign: 'start', scrollSnapStop: 'always', paddingBlock: { default: 16, [bp.compact]: 0 } },
  frame: { position: 'relative', overflow: 'hidden', height: '100%', aspectRatio: { default: '9/16', [bp.phone]: 'auto', [bp.short]: 'auto' }, width: { default: 'auto', [bp.phone]: '100%', [bp.short]: '100%' }, maxWidth: '100%', borderRadius: { default: 16, [bp.compact]: 0 }, backgroundColor: '#1f1b1c' }, fill: { width: '100%', height: '100%' },
  shade: { position: 'absolute', insetInline: 0, bottom: 0, height: '46%', pointerEvents: 'none', backgroundImage: 'linear-gradient(transparent, #131112a6 40%, #131112d9)' }, info: { position: 'absolute', left: 16, right: { default: 76, [bp.short]: 400 }, bottom: { default: 40, '@media (max-height: 700px)': 14, [bp.short]: 66 }, display: 'grid', gap: { default: 8, '@media (max-height: 700px)': 4 } }, by: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }, name: { fontWeight: 700, fontSize: 16, color: '#ffffff' }, text: { fontSize: 16, lineHeight: 1.45, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }, open: { WebkitLineClamp: 14 }, music: { display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: { default: 28, [bp.compact]: 40 }, color: '#ffffff', fontSize: 13, fontWeight: 600, textDecorationLine: { default: 'none', ':hover': 'underline' }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: '#ffffff', borderRadius: 6 }, pair: { position: 'absolute', zIndex: 3, top: 14, left: { default: 22, [bp.phone]: 10 }, display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, paddingLeft: 8, borderRadius: 24, backgroundColor: '#1f1b1ccc', color: '#ffffff', fontSize: 14, fontWeight: 600 },
  // Com o telemóvel deitado não há altura para a coluna: as ações passam a uma fila por cima da barra.
  side: { position: 'absolute', right: { default: 8, [bp.short]: 72 }, bottom: { default: 32, [bp.short]: 66 }, display: 'grid', gridAutoFlow: { default: 'row', [bp.short]: 'column' }, gap: { default: 8, '@media (max-height: 700px)': 2 }, justifyItems: 'center', '::before': { content: '""', position: 'absolute', zIndex: -1, inset: '-48px -8px -32px -24px', pointerEvents: 'none', backgroundImage: 'linear-gradient(270deg, #131112a6 50%, transparent)', maskImage: 'linear-gradient(transparent, #000 64px)' }, isolation: 'isolate' }, roomy: { display: { default: 'grid', '@media (max-height: 700px)': 'none' } }, act: { position: 'relative', display: 'grid', placeItems: 'center', width: 52, height: { default: 48, '@media (max-height: 700px)': 44 }, borderRadius: 12, color: '#ffffff', backgroundColor: { default: 'transparent', ':hover': '#ffffff26' }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: '#ffffff', filter: 'drop-shadow(0 1px 3px #131112b3)' }, n: { fontSize: 12, fontWeight: 600, marginTop: -6, textShadow: '0 1px 3px #131112' }, kept: { color: '#f3bd6b' }, 
  track: { position: 'absolute', zIndex: 2, insetInline: 0, bottom: -7, width: '100%', margin: 0, height: 18, accentColor: '#ffffff', cursor: 'pointer' }, fast: { position: 'absolute', zIndex: 3, top: { default: 20, [bp.phone]: 72 }, left: '50%', translate: '-50%', display: 'flex', alignItems: 'center', gap: 8, paddingInline: 13, borderRadius: 99, backgroundColor: '#1f1b1ccc', color: '#ffffff', fontWeight: 700 },
  // No telemóvel não há barra por cima: o nome da página e as ferramentas pousam no próprio vídeo.
  wide: { display: { default: 'flex', [bp.phone]: 'none' } },
  roof: { display: { default: 'none', [bp.phone]: 'block' }, position: 'absolute', zIndex: 2, insetInline: 0, top: 0, height: 120, paddingTop: 'calc(18px + env(safe-area-inset-top))', paddingLeft: 16, pointerEvents: 'none', backgroundImage: 'linear-gradient(#131112d9, transparent)', fontFamily: font.big, fontSize: 25, fontWeight: 700, letterSpacing: '-.05em', lineHeight: 1.2 },
  top: { position: 'absolute', zIndex: 3, top: { default: 14, [bp.phone]: 'calc(10px + env(safe-area-inset-top))' }, right: { default: 22, [bp.phone]: 10 }, display: 'grid', gridAutoFlow: { default: 'row', [bp.phone]: 'column' }, gap: 8 }, tool: { backgroundColor: { default: '#1f1b1cb3', ':hover': '#1f1b1c', [bp.phone]: 'transparent' }, color: '#ffffff' }, nav: { position: 'absolute', zIndex: 3, right: 22, bottom: 24, display: { default: 'grid', [bp.compact]: 'none' }, gap: 8 }, tap: { position: 'absolute', inset: 0 }, empty: { height: '100%', display: 'grid', placeItems: 'center', color: '#ffffff' },
});

/** A velocidade escolhida vale para os vídeos seguintes, até se sair da página. */
let tempo = 1;
/** Linha do tempo de um vídeo. Arrasta-se para ir a qualquer parte. */
function Track({ frame, m }: { frame: RefObject<HTMLDivElement | null>; m: MediaUse }) {
  const [at, setAt] = useState(0), from = m.from ?? 0, len = Math.max(0.1, (m.to ?? m.dur ?? 0) - from), film = () => frame.current?.querySelector('video');
  useEffect(() => { const v = film(); if (!v) return; const go = () => setAt(Math.max(0, v.currentTime - from)); v.addEventListener('timeupdate', go); return () => v.removeEventListener('timeupdate', go); });
  return <input type="range" aria-label={t('Posição')} min={0} max={len} step={0.05} value={Math.min(len, at)} onChange={(e) => { const v = film(); if (v) v.currentTime = from + Number(e.target.value); setAt(Number(e.target.value)); }} {...stylex.props(s.track)} />;
}
function Slide({ post, on, near, start, pair, pal }: { post: Post; on: boolean; near: boolean; pair: boolean; pal?: Person | undefined; /** Com a poupança de dados, só toca depois de um toque. */ start: boolean }) {
  const me = useMe(), ref = useRef<HTMLElement>(null), [paused, setPaused] = useState(!start), navigate = useNavigate(), two = post.duet !== undefined, lent = borrowed(post), [all, setAll] = useState(false), menu = usePostMenu(post), video = post.media.find((m) => m.kind === 'video'), last = useRef(0), frame = useRef<HTMLDivElement>(null), press = useRef<{ k?: ReturnType<typeof setTimeout>; fast: boolean; x: number; y: number }>({ fast: false, x: 0, y: 0 }), [fast, setFast] = useState(false), film = () => frame.current?.querySelector('video');
  const [rate, setRate] = useState(tempo), [said, setSaid] = useHabit<'' | 'sim' | 'nao'>('legendas', '', ['', 'sim', 'nao']), words = said ? said === 'sim' : me.settings.legendas, plain = !!video && !two && !post.words;
  const speed = (n: number) => { tempo = n; setRate(n); const v = film(); if (v) v.playbackRate = n; }, tools = () => (plain ? [{ label: t('Recomeçar'), icon: RotateCcw, run: () => { const v = film(); if (v) { v.currentTime = video.from ?? 0; void v.play().catch(() => {}); } } }, ...[0.5, 1, 1.5, 2].map((n) => ({ label: t('Velocidade {n}×', { n }), icon: FastForward, on: rate === n, run: () => speed(n) })), !!video.captions?.length && { label: words ? t('Esconder legendas') : t('Mostrar legendas'), icon: Captions, on: words, run: () => setSaid(words ? 'nao' : 'sim') }] : []);
  const small = () => { const v = film(); shrink(post, v ? Math.max(0, v.currentTime - (video?.from ?? 0)) : phrase(frame.current), stillOf(v)); void navigate('/', { viewTransition: true }); }, again = resume.get()?.id === post.id ? resume.get() : null;
  useSeen(ref, post.id, post.author.id !== me.id); useTrack(post.music, on && !paused);
  useEffect(() => { if (!on) { setPaused(!start); setAll(false); } }, [on, start]);
  // Dois toques seguidos dão gosto; um toque pára e retoma.
  const tap = () => { const now = Date.now(); if (now - last.current < 320) { if (!post.mine) reactTo(post, 'gosto'); setPaused(false); } else setPaused((p) => !p); last.current = now; };
  // Manter o dedo acelera para o dobro; ao largar volta ao normal. Dois toques num vídeo a sério também dão gosto.
  const slow = () => { clearTimeout(press.current.k); const v = film(); if (v) v.playbackRate = tempo; setFast(false); };
  const hold = {
    onPointerDown: (e: React.PointerEvent) => { if (e.button || (e.target as HTMLElement).closest('a, input, button:not([data-toque])')) return; press.current = { fast: false, x: e.clientX, y: e.clientY, k: setTimeout(() => { const v = film(); if (!v || v.paused) return; v.playbackRate = 2; press.current.fast = true; setFast(true); feel('toque'); }, 380) }; },
    onPointerMove: (e: React.PointerEvent) => { if (Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 12) clearTimeout(press.current.k); }, onPointerUp: slow, onPointerCancel: slow, onPointerLeave: slow,
    onClickCapture: (e: React.MouseEvent) => { if (press.current.fast) { press.current.fast = false; e.stopPropagation(); e.preventDefault(); return; } if ((e.target as HTMLElement).tagName !== 'VIDEO') return; const now = Date.now(); if (now - last.current < 320 && !post.mine) { reactTo(post, 'gosto'); void film()?.play().catch(() => {}); } last.current = now; },
  };
  const hand = async () => { if (!pal) return; try { const { id: chat } = await rpc('openChat', { who: pal.id }); await rpc('sendMessage', { chat, text: '', post: post.id }); toast(t('Enviado a {name}.', { name: firstName(pal.name) }), { to: `/mensagens/${chat}` }); } catch (e) { toast((e as Error).message); } };
  return (
    <article ref={ref} aria-label={t('Vídeo de {name}', { name: post.author.name })} {...stylex.props(s.slide)}>
      <div ref={frame} onPlayCapture={(e) => { if (e.target instanceof HTMLVideoElement && !press.current.fast) e.target.playbackRate = tempo; }} {...hold} {...stylex.props(s.frame)} style={on ? { viewTransitionName: 'filme' } : undefined}>
        {near && (two || post.words ? <><div {...stylex.props(s.fill)}>{two ? <Duo post={post} playing={on && !paused} pile /> : <><Words words={post.words!} begin={again ? again.at % post.words!.lines.length : 0} music={post.music} playing={on && !paused} />{lent && <Follow m={lent} on={on && !paused} />}</>}</div><button type="button" aria-label={paused ? t('Reproduzir') : t('Pausa')} data-toque onClick={tap} {...stylex.props(s.tap)} /></> : video && <Video key={String(on)} start={again ? caught(again) : 0} m={video} auto={on && me.settings.autoplay} loop ratio={false} style={s.fill} captions={words} sound={lent} />)}
        <span {...stylex.props(s.shade)} />{fast && <span role="status" {...stylex.props(s.fast)}><Icon as={FastForward} size={16} filled />2×</span>}{on && video && !two && !post.words && <Track frame={frame} m={video} />}
        <div {...stylex.props(s.info)}>
          <div {...stylex.props(s.by)}><Go to={`/perfil/${post.author.handle}`} aria-hidden tabIndex={-1}><Avatar who={post.author} size={40} /></Go><span><Go to={`/perfil/${post.author.handle}`} style={[s.name, reach]}>{post.author.name}</Go><Verified on={post.author.verified} /></span>{!post.author.following && post.author.friendship !== 'amigo' && post.author.id !== me.id && <FollowButton who={post.author} small />}</div>
          {post.text && <p onClick={() => setAll(!all)} {...stylex.props(s.text, all && s.open)}><Rich text={post.text} inherit /></p>}
          {pair && <span {...stylex.props(s.by)}>{post.why[0] && <Tag>{t(post.why[0])}</Tag>}{pal && post.author.id !== pal.id && <Button small icon={SendHorizontal} onClick={() => void hand()}>{t('Mostrar a {name}', { name: firstName(pal.name) })}</Button>}</span>}<span><SoundLink post={post} style={s.music} />{post.ai && <span {...stylex.props(s.music)}> · {t('Feito com IA')}</span>}</span>
        </div>
        <div {...stylex.props(s.side)}>
          <ReactButton post={post} look={s.act} bare />{!!post.likes && <span {...stylex.props(s.n)}>{count(post.likes)}</span>}
          <button type="button" aria-label={t('Comentários')} onClick={() => show((close) => <Dialog title={t('Comentários')} onClose={close}><Comments post={post} /></Dialog>)} {...stylex.props(s.act)}><Icon as={MessageCircle} size={28} /></button>{post.commentCount > 0 && <span {...stylex.props(s.n)}>{count(post.commentCount)}</span>}
          <RepostMenu post={post} look={s.act} bare />{post.reposts > 0 && <span {...stylex.props(s.n)}>{count(post.reposts)}</span>}
          <button type="button" aria-label={t('Enviar')} onClick={() => openShare(post)} {...stylex.props(s.act)}><Icon as={SendHorizontal} size={27} /></button>
          <button type="button" aria-label={post.saved ? t('Tirar dos guardados') : t('Guardar')} aria-pressed={post.saved} onClick={() => keepPost(post, !post.saved)} {...stylex.props(s.act, post.saved && s.kept)}><Icon as={Bookmark} size={27} filled={post.saved} /></button>
          <button type="button" aria-label={t('Janela pequena')} data-dica={t('Continuar numa janela pequena')} onClick={small} {...stylex.props(s.act, s.roomy)}><Icon as={PictureInPicture2} size={25} /></button>
          <Menu label={t('Mais opções')} items={() => [...tools(), innerHeight <= 700 && { label: t('Janela pequena'), icon: PictureInPicture2, run: small }, ...menu()]} trigger={(open, x) => <button type="button" aria-label={t('Mais opções')} aria-haspopup="menu" aria-expanded={x} onClick={open} {...stylex.props(s.act)}><Icon as={EllipsisVertical} size={25} /></button>} />
        </div>
      </div>
    </article>
  );
}
const SHOW: ['' | 'amigos' | 'recentes' | 'guardados', () => string][] = [['', () => t('Para ti')], ['amigos', () => t('Amigos')], ['recentes', () => t('Recentes')], ['guardados', () => t('Guardados')]];
export default function Videos() {
  const [params] = useSearchParams(), other = params.get('com') ?? undefined, first = params.get('v') ?? undefined, { data: two } = useGetIf(other, 'getPair', { who: other ?? '' }), pal = two?.person, navigate = useNavigate(), start = !saving(usePrefs());
  const [only, setOnly] = useState<'' | 'amigos' | 'recentes' | 'guardados'>(''), pick = (v: typeof only) => { setOnly(v); setAt(0); box.current?.scrollTo({ top: 0 }); };
  const q = usePages('getShorts', { ...(only && !other && { only }), ...(other && { with: other }), ...(first && { first }) }), posts = q.data?.pages.flatMap((p) => p.items) ?? [], [at, setAt] = useState(0), box = useRef<HTMLDivElement>(null), mark = useMore(q, posts.length, '1200px'), muted = useMuted();
  useEffect(() => { document.title = `${t('Vídeos')} · Largo`; mini.set(null); return () => resume.set(null); }, []);
  const go = (d: number) => { const el = box.current; if (el) el.scrollTo({ top: Math.max(0, at + d) * el.clientHeight, behavior: calm() ? 'auto' : 'smooth' }); };
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest('input, textarea, dialog, [role=menu]')) return; if (e.key === 'ArrowDown') { e.preventDefault(); go(1); } if (e.key === 'ArrowUp') { e.preventDefault(); go(-1); } if (e.key.toLowerCase() === 's') setMuted(!muted); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); });
  if (q.error) return <Failed error={q.error} retry={() => void q.refetch()} />;
  return (
    <div {...stylex.props(s.page)}><h1><Sr>{pal ? t('Vídeos para ti e {name}', { name: firstName(pal.name) }) : t('Vídeos')}</Sr></h1>
      {other && <div {...stylex.props(s.pair)}>{pal ? <Avatar who={pal} size={32} /> : <Icon as={Users} />}<span>{pal ? t('Tu e {name}', { name: firstName(pal.name) }) : t('Vídeos a dois')}{!!two?.topics.length && <small style={{ display: 'block', fontWeight: 500 }}>{t('Em comum: {list}', { list: two.topics.slice(0, 3).join(', ') })}</small>}</span><Go to="/videos" aria-label={t('Voltar a todos os vídeos')} style={s.act}><Icon as={X} size={20} /></Go></div>}{!other && only && <div {...stylex.props(s.pair, s.wide)}><span>{SHOW.find(([k]) => k === only)![1]()}</span><button type="button" aria-label={t('Voltar a todos os vídeos')} onClick={() => pick('')} {...stylex.props(s.act)}><Icon as={X} size={20} /></button></div>}
      {!other && <span aria-hidden={!only} {...stylex.props(s.roof)}>{only ? SHOW.find(([k]) => k === only)![1]() : t('Vídeos')}</span>}<div {...stylex.props(s.top)}><IconButton label={muted ? t('Ligar o som') : t('Desligar o som')} icon={muted ? VolumeX : Volume2} style={s.tool} onClick={() => setMuted(!muted)} />{!other && <Menu label={t('Que vídeos mostrar')} items={SHOW.map(([k, name]) => ({ label: name(), on: only === k, run: () => pick(k) }))} trigger={(open, x) => <IconButton label={t('Que vídeos mostrar')} aria-haspopup="menu" aria-expanded={x} icon={SlidersHorizontal} style={s.tool} onClick={open} />} />}{!other && <IconButton label={t('Criar vídeo')} icon={Plus} style={s.tool} onClick={() => openComposer('frases')} />}<IconButton label={t('Sons mais usados')} icon={Music} style={s.tool} onClick={() => void import('../features/Sounds').then((m) => m.openSounds(), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.')))} />{!other && <IconButton label={t('Ver a dois')} icon={Users} style={s.tool} onClick={() => pickPeople({ title: t('Ver vídeos com…'), hint: t('Escolhemos o que agrada aos dois.'), yes: t('Ver'), min: 1, max: 1, onDone: ([who]) => void navigate(`/videos?com=${who}`) })} />}</div>
      {q.data && !posts.length ? <div {...stylex.props(s.empty, night)}><Empty icon={Clapperboard} title={only ? t('Por aqui não há nada, para já') : t('Ainda não há vídeos')} action={only ? <Button variant="primary" onClick={() => pick('')}>{t('Ver todos')}</Button> : <Button variant="primary" onClick={() => openComposer('frases')}>{t('Criar o primeiro')}</Button>}>{only ? undefined : t('Grava um, escolhe um que já tenhas ou faz um só com palavras.')}</Empty></div> :
        <div ref={box} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollTop / Math.max(1, e.currentTarget.clientHeight)))} {...stylex.props(s.list)}>{posts.map((p, i) => <Slide key={p.id} post={p} on={i === at} near={Math.abs(i - at) < 2} start={start} pair={!!other} pal={pal} />)}<div ref={mark} /></div>}
      <div {...stylex.props(s.nav)}><IconButton label={t('Vídeo anterior')} icon={ChevronUp} style={s.tool} disabled={at === 0} onClick={() => go(-1)} /><IconButton label={t('Vídeo seguinte')} icon={ChevronDown} style={s.tool} disabled={at >= posts.length - 1} onClick={() => go(1)} /></div>
    </div>
  );
}
