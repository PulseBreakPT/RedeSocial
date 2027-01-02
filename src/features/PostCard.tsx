import './posts.css';
import { lives } from '../lib/lives';
import { useWide } from '../lib/view';
import { named } from './named';
import { freshWords, threadWords } from './signal-words';
import * as stylex from '@stylexjs/stylex';
import { Bot, CornerUpLeft, Flame, Ellipsis, ClipboardCopy, Settings2, Volume2, Archive, BadgeCheck, Ban, BellRing, Bookmark, BookmarkPlus, ChartNoAxesColumn, CircleCheck, Clapperboard, Clock, Columns2, Copy, EyeOff, Flag, Globe, Heart, Info, Lock, MessageCircle, MessageSquareWarning, Music, PenLine, Pin, PinOff, Plus, Quote, Repeat2, ScrollText, SendHorizontal, Star, ThumbsDown, Trash2, type LucideIcon, UserRound, UsersRound, VolumeX, X, BookMarked, HatGlasses } from 'lucide-react';
import { lazy, memo, Suspense, useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import type { Fim } from '../../core/fim';
import type { Audience, Comment, Post, Reaction } from '../../core/types';
import { joined } from './call-state';
import { fire, keepPost, touch, useDo, useMe } from '../api/queries';
import { reactTo } from '../api/reactionQueue';
import { myFace, myPost } from '../lib/anon';
import { t } from '../lib/i18n';
import { borrowed, shrink } from '../lib/mini';
import { KINDS, REACTION, topKinds } from '../lib/reactions';
import { lupa } from '../ui/lupa';
import { Rola } from '../ui/Rola';
import { TRACKS } from '../lib/audio';
import { useSeen } from '../lib/seen';
import { hidePost, later } from '../lib/later';
import { absolute, ago, clock, copy, count, firstName, fullDate, plural } from '../lib/util';
import { openComposer } from '../layout/composer-state';
import { bp, c, font } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Figure, Go, GoButton, IconButton, Icon, reach } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { LiquidHeart } from '../ui/LiquidHeart';
import { Line, Menu, Sr, Tag, Text, type Items } from '../ui/kit';
import { Gallery } from '../ui/media';
import { Rich } from '../ui/Rich';
import { toast } from '../ui/toast';
import { Duo } from './Duo';
import { Quoted } from './Quoted';
import { openReport } from './Report';
import { openShare } from './ShareDialog';
import { Words } from './Words';
import { feel } from '../lib/touch';
import { wary } from '../ui/wary';
import { parting } from '../ui/motion';
import { arco } from '../ui/arco';

const pop = stylex.keyframes({ '0%': { transform: 'scale(.6)' }, '55%': { transform: 'scale(1.28)' }, '100%': { transform: 'scale(1)' } });
const up = stylex.keyframes({ from: { opacity: 0, transform: 'scale(.7) translateY(8px)' } });
const throb = stylex.keyframes({ '0%': { scale: '1' }, '35%': { scale: '.88' }, '75%': { scale: '1.2' }, '100%': { scale: '1' } });
const burst = stylex.keyframes({ '0%': { opacity: 0, transform: 'scale(.3)' }, '30%': { opacity: 1, transform: 'scale(1.15)' }, '45%, 65%': { opacity: 1, transform: 'scale(1)' }, '100%': { opacity: 0, transform: 'scale(1.3)' } });
const PAD = 16;
const focus = { outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link } as const;
/** O cartão tem largura para os nomes dos botões. */
const ROOM = '@container (min-width: 560px)';
const s = stylex.create({
  state: { display: 'inline-block', maxWidth: '18ch', overflow: 'hidden', marginInlineStart: 8, paddingInline: 8, borderRadius: 99, backgroundColor: c.hover, color: c.second, fontSize: 12, fontWeight: 500, lineHeight: '20px', whiteSpace: 'nowrap', textOverflow: 'ellipsis', verticalAlign: 'middle' },
  card: { display: 'flex', flexDirection: 'column', scrollMarginTop: 80 }, body: { position: 'relative', containerType: 'inline-size', touchAction: 'manipulation' }, burst: { position: 'absolute', zIndex: 3, inset: 0, display: 'grid', placeItems: 'center', color: c.like, pointerEvents: 'none', opacity: 0, animationName: burst, animationDuration: '800ms' }, sheet: { viewTransitionName: 'ficha' },
  reason: { minHeight: 36, maxWidth: '100%', overflowWrap: 'anywhere', textAlign: 'left' },
  lead: { width: 'fit-content', display: 'flex', alignItems: 'center', gap: 8, paddingInline: PAD, paddingTop: 12, color: c.muted, fontSize: 13, fontWeight: 600 },
  head: { position: 'relative', display: 'flex', alignItems: 'flex-start', marginInline: PAD, marginTop: 8, paddingLeft: 60 }, headIn: { marginTop: 8 }, face: { position: 'absolute', zIndex: 1, left: 0, top: 0, borderRadius: '50%' },
  who: { flexGrow: 1, minWidth: 0, minHeight: 48, alignContent: 'center', overflowWrap: 'anywhere', lineHeight: 1.35 }, end: { display: 'flex', flexShrink: 0, marginRight: -12, marginBlock: -12 },
  name: { fontFamily: font.big, fontWeight: 700, fontSize: 16, letterSpacing: '-.025em', textDecorationLine: { default: 'none', ':hover': 'underline' } },
  meta: { display: 'block', color: c.muted, fontSize: 13 },
  link: { textDecorationLine: { default: 'none', ':hover': 'underline' }, color: c.second, fontWeight: 600 }, plainLink: { color: c.muted, textDecorationLine: { default: 'none', ':hover': 'underline' } }, aud: { display: 'inline-block', verticalAlign: '-2px' }, badge: { display: 'inline-block', verticalAlign: '-3px', color: c.link, marginLeft: 4 },
  text: { paddingInline: PAD, paddingTop: 8, fontSize: 16, lineHeight: 1.4, color: c.ink, whiteSpace: 'pre-line', textWrap: 'pretty', overflowWrap: 'anywhere', maxWidth: 740 }, clamp: { display: '-webkit-box', WebkitLineClamp: 8, WebkitBoxOrient: 'vertical', overflow: 'hidden', paddingBottom: 0 },
  // Frases curtas ganham corpo de título: num feed sem imagens é a escrita que marca o ritmo.
  mid: { fontFamily: font.big, fontSize: 20, fontWeight: 500, lineHeight: 1.42, letterSpacing: '-.02em' }, big: { fontFamily: font.big, fontSize: { default: 31, [bp.phone]: 25 }, fontWeight: 700, lineHeight: 1.22, letterSpacing: '-.045em', textWrap: 'balance' },
  block: { paddingInline: PAD, paddingTop: 12 }, tags: { display: 'flex', flexWrap: 'wrap', gap: 8, paddingInline: PAD, paddingTop: 8 }, small: { minHeight: 32, fontSize: 14, fontWeight: 600, color: c.link, textAlign: 'left', ...focus, outlineOffset: 2 },
  poll: { display: 'grid', gap: 8, paddingInline: PAD, paddingTop: 12 }, tagWord: { color: c.second, fontWeight: 600 }, added: { display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', gap: 4 },
  option: { position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 44, paddingInline: 16, borderRadius: 12, borderWidth: 1, borderStyle: 'solid', borderColor: { default: c.edge, ':hover': c.field }, backgroundColor: c.paper, color: c.ink, fontSize: 16, fontWeight: 500, textAlign: 'left', ...focus, outlineOffset: 2 },
  mine: { borderColor: { default: c.link, ':hover': c.link }, fontWeight: 700 }, fillMine: { backgroundColor: c.soft },
  fill: (pct: string) => ({ position: 'absolute', inset: 0, translate: `calc(${pct} - 100%) 0`, backgroundColor: c.hover, transitionProperty: 'translate', transitionDuration: '440ms' }),
  above: { position: 'relative' }, pct: { position: 'relative', fontSize: 20 },
  frame: { display: 'block', overflow: 'hidden', borderRadius: 12, borderWidth: 1, borderStyle: 'solid', borderColor: { default: c.edge, ':hover': c.field }, ...focus, outlineOffset: 2 }, frameIn: { display: 'grid', gap: 4, padding: 16, lineHeight: 1.4 }, site: { color: c.muted, fontSize: 13 }, title: { fontWeight: 700, fontSize: 16 },
  date: { display: 'grid', placeItems: 'center', flexShrink: 0, width: 54, height: 58, borderRadius: 12, backgroundColor: c.hover, fontFamily: font.big, fontWeight: 700, fontSize: 20, lineHeight: 1 }, month: { fontFamily: font.body, fontSize: 12, fontWeight: 600, color: c.muted },
  note: { marginInline: PAD, marginTop: 12, padding: 16, borderRadius: 12, backgroundColor: c.inset, fontSize: 14, lineHeight: 1.5, display: 'grid', gap: 4 },
  cover: { display: 'grid', justifyItems: 'center', gap: 12, marginInline: PAD, marginTop: 12, paddingBlock: 32, paddingInline: 16, borderRadius: 16, backgroundColor: c.inset, textAlign: 'center' },
  words: { marginTop: 12, aspectRatio: { default: '4/3', [bp.phone]: '1' } },
  thread: { display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 40 }, sound: { display: 'inline-flex', alignItems: 'center', gap: 8, maxWidth: '100%', minHeight: 32, color: { default: c.muted, ':hover': c.ink }, fontSize: 13, fontWeight: 600 },
  spacer: { flexGrow: 1 },
  // Com largura, os botões dizem o que fazem e as contas passam para a linha de cima.
  word: { display: { default: 'none', [ROOM]: 'inline' } }, num: { display: { default: 'inline', [ROOM]: 'none' } },
  countButton: { display: 'inline-flex', alignItems: 'center', gap: 8, color: c.muted, fontSize: 13, textDecorationLine: { default: 'none', ':hover': 'underline' }, minHeight: 36, textAlign: 'left', ...focus, outlineOffset: 2 }, kinds: { display: 'inline-flex', flexShrink: 0, paddingLeft: 8 }, kind: { display: 'grid', marginLeft: -8, padding: 2, borderRadius: '50%', backgroundColor: c.wash },
  // Quem dos teus reagiu, com a cara à frente, e o comentário que mais interessa.
  social: { display: 'flex', alignItems: 'center', gap: 12, paddingInline: PAD, paddingTop: 8 }, who2: { minWidth: 0, display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 32, color: c.muted, fontSize: 14, textAlign: 'left', textDecorationLine: { default: 'none', ':hover': 'underline' }, ...focus, outlineOffset: 2 }, strong: { color: c.ink, fontWeight: 700 }, news: { color: c.link, fontWeight: 600 }, live: { display: 'inline-flex', alignItems: 'center', gap: 4, color: c.live }, beat: { width: 8, height: 8, borderRadius: '50%', backgroundColor: c.live }, liked: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  peek: { display: 'flex', alignItems: 'flex-start', gap: 8, width: '100%', paddingInline: PAD, paddingTop: 8, paddingBottom: 12, textAlign: 'left', ...focus, outlineOffset: -4 }, said: { display: 'block', width: 'fit-content', maxWidth: '100%', paddingBlock: 8, paddingInline: 12, borderRadius: 16, backgroundColor: c.inset, fontSize: 16, lineHeight: 1.4, overflowWrap: 'anywhere' }, saidText: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }, more: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingTop: 4, paddingLeft: 12, color: c.muted, fontSize: 13, fontWeight: 600 },
  follow: { color: c.link, fontSize: 14, fontWeight: 700, minHeight: 24, textDecorationLine: { default: 'none', ':hover': 'underline' }, ...focus, outlineOffset: 2 },
  invite: { display: { default: 'flex', [bp.phone]: 'none' }, alignItems: 'center', gap: 8, width: '100%', paddingInline: PAD, paddingBlock: '4px 12px', textAlign: 'left', ...focus, outlineOffset: -4 }, inviteBox: { flexGrow: 1, paddingBlock: 8, paddingInline: 16, borderRadius: 16, backgroundColor: c.inset, color: c.muted, fontSize: 14 },
  bar: { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginInline: PAD, marginTop: 8, paddingBlock: 2, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule },
  act: { /* Ao toque responde em 44 pontos. */ position: 'relative', '::before': { content: '""', position: 'absolute', inset: '-4px 0' }, display: 'flex', flexShrink: 0, alignItems: 'center', justifyContent: 'center', gap: 8, minWidth: 44, minHeight: 36, paddingInline: 12, borderRadius: 99, fontSize: 14, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: { default: c.muted, ':hover': c.ink }, backgroundColor: { default: 'transparent', ':hover': c.hover }, transitionProperty: 'background-color, color', transitionDuration: '220ms', ...focus, outlineOffset: -2, touchAction: 'manipulation', WebkitTouchCallout: 'none', userSelect: 'none' },
  felt: { color: c.ink, fontWeight: 700 }, loved: { color: { default: c.like, ':hover': c.like }, fontWeight: 700 }, kept: { color: { default: c.saved, ':hover': c.saved }, fontWeight: 700 }, spread: { color: { default: c.link, ':hover': c.link }, fontWeight: 700 }, pop: { animationName: pop, animationDuration: '440ms' }, throb: { animationName: throb, animationDuration: '620ms' },
  picker: { position: 'absolute', zIndex: 4, left: 0, bottom: 'calc(100% - 2px)', display: 'flex', gap: 2, padding: 4, borderRadius: 99, backgroundColor: c.paper, boxShadow: c.float, borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, animationName: up, animationDuration: '260ms', transformOrigin: '28px 100%' }, pickerEnd: { left: 'auto', right: 0, transformOrigin: '100% 100%' },
  react: { display: 'grid', placeItems: 'center', width: { default: 44, [bp.phone]: 46 }, height: 44, borderRadius: '50%', color: { default: c.second, ':hover': c.like }, backgroundColor: { default: 'transparent', ':hover': c.hover }, transitionProperty: 'scale', transitionDuration: '180ms', ...focus, outlineOffset: -2 }, reactOn: { backgroundColor: c.hover }, rise: { animationFillMode: 'backwards' },
});

export const AUDIENCE: Record<Audience, [string, LucideIcon]> = { publico: ['Público', Globe], amigos: ['Amigos', UsersRound], proximos: ['Amigos próximos', Star], eu: ['Só eu', Lock] };
export const Verified = ({ on }: { on?: boolean }) => (on ? <span role="img" aria-label={t('Conta verificada')} data-dica={t('Conta verificada')} {...stylex.props(s.badge, reach)}><Icon as={BadgeCheck} size={16} /></span> : null);
export const linkOf = (p: Post) => absolute(`/p/${p.id}`);

export function Poll({ id, poll, pals = 0 }: { id: string; poll: NonNullable<Post['poll']>; /** Amigos meus que já votaram, quando se vê quem votou. */ pals?: number }) {
  const vote = useDo('vote', { also: ['chats'] }), add = useDo('addOption', { ok: t('A opção já lá está.') }), drop = useDo('dropOption'), [sel, setSel] = useState<string[]>([]), done = poll.mine.length > 0, shown = done || poll.closed;
  return (
    <div role="group" aria-label={t('Sondagem')} {...stylex.props(s.poll)}>
      {poll.options.map((o) => {
        const pct = `${poll.total ? Math.round((o.votes / poll.total) * 100) : 0}%`, mine = poll.mine.includes(o.id) || sel.includes(o.id);
        const row = (
          <button key={o.id} type="button" aria-pressed={mine} disabled={poll.closed} onClick={() => { if (poll.multi && !done) setSel(sel.includes(o.id) ? sel.filter((x) => x !== o.id) : [...sel, o.id]); else if (!poll.mine.includes(o.id)) vote.mutate({ id, options: poll.multi ? [...poll.mine, o.id] : [o.id] }); else if (poll.multi) vote.mutate({ id, options: poll.mine.filter((x) => x !== o.id) }); }} {...stylex.props(s.option, mine && s.mine)}>
            {shown && poll.total >= 10 && <span data-enche data-onda={o.votes > 0 && o.votes < poll.total ? '' : undefined} {...stylex.props(s.fill(pct), mine && s.fillMine)} />}<span {...stylex.props(s.above)}>{o.label}</span>{shown && <Figure style={s.pct}>{poll.total < 10 ? o.votes : pct}</Figure>}
          </button>
        );
        return o.drop ? <span key={o.id} {...stylex.props(s.added)}>{row}<IconButton label={t('Tirar a opção {name}', { name: o.label })} icon={X} size={18} disabled={drop.isPending} onClick={() => drop.mutate({ id, option: o.id })} /></span> : row;
      })}
      {poll.grow && !poll.closed && poll.options.length < 12 && <span><Button small variant="text" icon={Plus} disabled={add.isPending} onClick={async () => { const label = await ask({ title: t('Juntar uma opção'), text: t('Toda a gente a vê, sem o teu nome.'), field: { label: t('Opção'), min: 1, max: 60 }, yes: t('Juntar') }); if (label) add.mutate({ id, label }); }}>{t('Juntar opção')}</Button></span>}
      {poll.multi && !done && !poll.closed && <Button small variant="primary" disabled={!sel.length} onClick={() => vote.mutate({ id, options: sel })}>{t('Votar')}</Button>}
      {pals > 0 && <Text kind="small"><strong {...stylex.props(s.strong)}>{plural(pals, 'amigo teu já votou', 'amigos teus já votaram')}</strong></Text>}
      <Text kind="small">{poll.open && shown && poll.total > 0 ? <button type="button" onClick={() => more((m) => m.openVoters(id))} {...stylex.props(s.small)}>{plural(poll.total, 'voto', 'votos')}</button> : plural(poll.total, 'voto', 'votos')}{`, ${poll.open ? t('vê-se quem votou') : t('votos anónimos')}`}{poll.closed ? `, ${t('terminada')}` : <>{poll.extra && `, ${t('empatou e ganhou mais uma hora')}`}{done ? `, ${t('podes mudar o teu')}` : `, ${poll.multi ? t('podes escolher várias') : t('vota para ver o resultado')}`}{poll.until && `, ${t('até {when}', { when: fullDate(poll.until) })}`}</>}</Text>
    </div>
  );
}

/** Um encontro dentro de uma publicação. Com o dia por escolher, leva aos votos; cheio, põe na espera. */
export function EventCard({ event }: { event: NonNullable<Post['event']> }) {
  const go = useDo('rsvp'), d = new Date(event.at), on = event.mine === 'vou' || event.mine === 'espera';
  return <div {...stylex.props(s.frame)}><div {...stylex.props(s.frameIn)}><Line gap={12}><span {...stylex.props(s.date)}><span>{d.getDate()}</span><span {...stylex.props(s.month)}>{d.toLocaleDateString(document.documentElement.lang || 'pt-PT', { month: 'short' }).replace('.', '')}</span></span><span {...stylex.props(s.who)}><Go to={`/eventos/${event.id}`} style={s.name}>{event.name}</Go><Text as="span" kind="muted">{[event.days ? t('Dia por escolher') : clock(event.at), event.place].filter(Boolean).join(', ')}</Text><Text as="span" kind="small">{event.cancelled ? t('Cancelado') : [plural(event.going, 'pessoa vai', 'pessoas vão'), event.free === 0 && t('Está cheio')].filter(Boolean).join(', ')}</Text></span>{event.cancelled || event.end < Date.now() ? null : event.days ? <GoButton small variant={event.days.some((k) => k.mine) ? 'secondary' : 'primary'} to={`/eventos/${event.id}`}>{t('Ver os dias')}</GoButton> : <Button small variant={on ? 'secondary' : 'yes'} aria-pressed={on} onClick={() => go.mutate({ id: event.id, state: on ? 'nao' : 'vou' })}>{event.queue ? t('{n}.º à espera', { n: event.queue }) : on ? t('Vou') : event.free === 0 ? t('Esperar vaga') : t('Eu vou')}</Button>}</Line></div></div>;
}

/** De onde vem o som de um vídeo. Leva à página onde estão os outros que o usam. */
export const SoundLink = ({ post, style }: { post: Post; style: stylex.StyleXStyles }) => post.sound ? <Go to={`/som/${post.sound.id}`} style={style}><Icon as={Music} size={15} /><span>{post.sound.music ? t(TRACKS[post.sound.music]?.name ?? 'Música') : post.sound.original ? t('Som original') : t('Som de {name}', { name: post.sound.author.name })}{post.sound.uses > 0 && `, ${plural(post.sound.uses, 'vídeo com este som', 'vídeos com este som')}`}</span></Go> : null;
/** Tudo o que a publicação leva dentro: texto, multimédia, sondagem, ligação, evento e citação. */
export function PostBody({ post, full, auto }: { post: Post; full?: boolean; auto?: boolean }) {
  const me = useMe(), [shown, setShown] = useState(!post.sensitive || me.settings.sensivel), [all, setAll] = useState(!!full), [other, setOther] = useState<string>(), alone = !post.text.includes('\n') && !post.media.length && !post.link && !post.quote, short = alone && post.text.length < 80, mid = alone && !short && post.text.length < 170, long = post.text.length > 620 || post.text.split('\n').length > 9;
  const two = post.duet !== undefined && (!!post.words || !!post.short), [busy, setBusy] = useState(false), translate = async () => { setBusy(true); try { setOther(await (await import('../lib/translate')).translate(post.text, undefined, post.lang, post.id)); } catch (e) { toast((e as Error).message); } setBusy(false); };
  const foreign = post.lang && post.lang !== document.documentElement.lang.slice(0, 2);
  return (
    <>
      {post.text && (shown || !post.warn) && <p data-texto data-breve={short || undefined} {...stylex.props(s.text, short && s.big, mid && s.mid, long && !all && s.clamp)}><Rich text={other ?? post.text} /></p>}
      {long && !all && <div {...stylex.props(s.block)} style={{ paddingTop: 2 }}><button type="button" onClick={() => setAll(true)} {...stylex.props(s.small)}>{t('Ver mais')}</button></div>}
      {foreign && post.text && <div {...stylex.props(s.block)} style={{ paddingTop: 2 }}><button type="button" onClick={() => (other ? setOther(undefined) : void translate())} {...stylex.props(s.small)}>{other ? t('Ver original') : busy ? t('A traduzir…') : t('Traduzir')}</button></div>}
      {shown ? <>{post.media.length > 0 && !two && <Gallery media={post.media} of={post} auto={auto} sound={borrowed(post)} onSmall={(at, face) => shrink(post, at, face, `/p/${post.id}`)} />}{two ? <div data-media {...stylex.props(s.words)}><Duo post={post} playing={false} /></div> : post.words && <div data-media {...stylex.props(s.words)}><Words words={post.words} music={post.music} playing={false} /></div>}{post.sound && <div {...stylex.props(s.block)} style={{ paddingTop: 8 }}><SoundLink post={post} style={s.sound} /></div>}</> : (post.media.length > 0 || post.words || post.warn) && <div {...stylex.props(s.cover)}><Icon as={EyeOff} size={26} /><Text kind="strong">{post.warn ?? t('Pode incomodar alguém')}</Text><Text kind="muted">{post.warn ? t('Quem publicou quis avisar antes.') : t('Quem publicou, ou a moderação, avisa que isto pode incomodar.')}</Text><Button onClick={() => setShown(true)}>{t('Mostrar')}</Button></div>}
      {(post.survey || post.pendingPlace) && <Suspense fallback={null}><BodyAsk post={post} look={stylex.props(s.block).className} /></Suspense>}
      {post.poll && <Poll id={post.id} poll={post.poll} pals={post.signals?.voted ?? 0} />}
      {post.link && !post.media.length && <div {...stylex.props(s.block)}><a href={post.link.url} target="_blank" rel="noopener noreferrer nofollow" {...wary(post.link.url)} {...stylex.props(s.frame, s.frameIn)}><span {...stylex.props(s.site)}>{post.link.site}</span><span {...stylex.props(s.title)}>{post.link.title}</span>{post.link.text && <Text as="span" kind="muted">{post.link.text}</Text>}</a></div>}
      {post.event && <div {...stylex.props(s.block)}><EventCard event={post.event} /></div>}
      {post.quote !== undefined && <div {...stylex.props(s.block)}><Quoted post={post.quote} /></div>}
      {post.note && <aside {...stylex.props(s.note)}><Line gap={8}><Icon as={MessageSquareWarning} size={17} /><Text as="span" kind="strong">{t('Contexto da comunidade')}</Text></Line><p>{post.note.text}</p><a href={post.note.source} target="_blank" rel="noopener noreferrer nofollow" {...stylex.props(s.link)}>{t('Ver fonte')}</a></aside>}
    </>
  );
}

/** O que se abre a partir de uma publicação vem só quando é preciso. */
type More = typeof import('./PostMore');
const Ending = lazy(() => import('./Ending'));
const fimOf = (p: Post) => (p as Post & { fim?: Fim }).fim;
const NameAsk = lazy(() => import('./PostAsk').then((m) => ({ default: m.NameAsk }))), BodyAsk = lazy(() => import('./PostAsk').then((m) => ({ default: m.BodyAsk })));
const Word = lazy(() => import('./Word'));
const Comments = lazy(() => import('./Comments').then((m) => ({ default: m.Comments })));
const offline = () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.'));
const more = (go: (m: More) => void) => void import('./PostMore').then(go, offline);
type Extra = typeof import('./PostExtra');
const extra = (go: (m: Extra) => void) => void import('./PostExtra').then(go, offline);
/** Um nível do menu cujas linhas só se descarregam ao entrar. */
const deeper = (go: (m: Extra) => Items) => import('./PostExtra').then(go, (): Items => { offline(); return []; });
export const openHidden = () => extra((m) => m.openHidden());
export const openReactors = (id: string) => more((m) => m.openReactors(id));

/** Ações de uma publicação, conforme quem a vê. */
export function usePostMenu(p: Post): () => Items {
  const me = useMe(), mine = myPost(p, me.id), veil = !!p.veiled, inside = mine || p.co.some((x) => x.id === me.id), set = useDo('setPost', { also: ['people'] }), del = useDo('deletePost', { ok: t('Publicação apagada.'), also: ['people'] }), bond = useDo('setLink', { also: ['posts'] }), untag = useDo('untag', { ok: t('Já não apareces nesta publicação.') });
  const act = (what: Parameters<typeof set.mutate>[0]['do'], ok: string) => ({ run: () => set.mutate({ id: p.id, do: what }, { onSuccess: () => toast(ok) }) });
  return () => [
    { tile: true, label: t('Copiar ligação'), icon: Copy, run: () => void copy(linkOf(p)).then((ok) => toast(ok ? t('Ligação copiada.') : linkOf(p))) }, { tile: true, label: t('Coleções'), icon: BookmarkPlus, run: () => more((m) => m.openBoxes(p)) }, p.status === 'publicado' && { tile: true, label: t('Lembrar-me'), note: p.remind ? t('Marcado para {when}', { when: fullDate(p.remind) }) : undefined, icon: BellRing, on: !!p.remind, run: () => more((m) => m.openRemind(p)) }, !!p.text && 'speechSynthesis' in window && { tile: true, label: t('Ouvir'), icon: Volume2, run: () => more((m) => m.listen(p)) },
    mine && !veil && p.status === 'publicado' && !p.short && { label: p.chain ? t('Continuar o fio') : t('Continuar num fio'), note: p.chain ? undefined : t('Junta outra parte a esta publicação'), icon: ScrollText, run: () => openComposer('texto', { after: p }) },
    p.canDuet && { label: t('Fazer um dueto'), note: t('O teu vídeo ao lado deste'), icon: Columns2, run: () => openComposer('frases', { duet: p }) }, p.sound && (p.canDuet || !p.sound.original) && { label: t('Usar este som'), icon: Music, run: () => openComposer('frases', { sound: p }) },
    joined.get()?.talk && (p.words || p.media.some((m) => m.kind === 'video')) && { label: t('Ver em conjunto na chamada'), icon: Clapperboard, run: () => { const at = joined.get()!; fire('watchTogether', { id: at.id, post: p.id, playing: true, pos: 0 }); joined.set({ ...at, small: false }); } },
    mine && { label: t('Editar'), icon: PenLine, run: () => openComposer('texto', { edit: p }) },
    mine && !veil && p.status === 'publicado' && (p.pinned ? { label: t('Soltar do perfil'), icon: PinOff, ...act('desafixar', t('Já não está fixada.')) } : { label: t('Fixar no perfil'), icon: Pin, ...act('fixar', t('Fixada no teu perfil.')) }),
    mine && !p.group && !p.chain?.n && { label: t('Quem pode ver'), note: t(AUDIENCE[p.audience][0]), icon: AUDIENCE[p.audience][1], more: () => deeper((m) => m.audienceItems(p)) },
    mine && { label: t('Mais ajustes'), note: veil ? t('Comentários e reações') : t('Comentários, reações, marcar pessoas, duplicar…'), icon: Settings2, more: () => deeper((m) => m.adjustItems(p)) },
    mine && p.poll && !p.poll.closed && p.status === 'publicado' && { label: t('Fechar a sondagem'), icon: ChartNoAxesColumn, run: () => extra((m) => void m.endPoll(p, () => set.mutate({ id: p.id, do: 'encerrar' }, { onSuccess: () => toast(t('A sondagem já está fechada.')) }))) },
    mine && !veil && p.status === 'publicado' && { label: t('Arquivar'), icon: Archive, ...act('arquivar', t('Está arquivada. Agora só tu a vês.')) },
    mine && (p.status === 'arquivado' || p.status === 'rascunho' || p.status === 'agendado') && { label: t('Publicar agora'), icon: SendHorizontal, ...act('publicar', t('Já está publicada.')) },
    p.status === 'publicado' && !veil && !p.repostOf && !p.chain && !p.event && !p.short && !p.daily && p.audience !== 'eu' && (fimOf(p)?.state ?? 'fechado') === 'fechado' && (mine ? { label: t('Contar como acabou'), icon: CircleCheck, run: () => openComposer('texto', { after: p, fim: true }) } : { label: t('Quero saber como acabou'), note: t('Avisamos-te quando houver final'), icon: BellRing, run: () => fire('askEnding', { id: p.id, on: true }) }),
    !mine && !veil && p.status === 'publicado' && { label: t('Porque estou a ver isto?'), icon: Info, run: () => more((m) => m.openWhy(p)) },
    !mine && { label: t('Não me interessa'), icon: ThumbsDown, run: () => { fire('notInterested', { id: p.id }); toast(t('Vais ver menos coisas destas.'), { action: { label: t('Voltar atrás'), run: () => { fire('notInterested', { id: p.id, undo: true }); touch('posts'); } } }); } },
    !mine && !veil && { label: t('Silenciar {name}', { name: firstName(p.author.name) }), note: t('Deixas de ver o que publica, sem que saiba'), icon: VolumeX, run: () => bond.mutate({ who: p.author.id, kind: 'silencia', on: true }, { onSuccess: () => toast(t('Já não vês. Se mudares de ideias, está nas definições.'), { action: { label: t('Só por 7 dias'), run: () => bond.mutate({ who: p.author.id, kind: 'silencia', on: true, days: 7 }) } }) }) },
    !mine && (p.co.some((x) => x.id === me.id) || p.media.some((m) => m.people?.some((x) => x.person.id === me.id))) && { label: t('Tirar o meu nome'), icon: UserRound, run: () => untag.mutate({ id: p.id }) },
    p.group && p.canModerate && (p.pinned ? { label: t('Soltar do topo da comunidade'), icon: PinOff, ...act('soltarDoGrupo', t('Já não está no topo.')) } : { label: t('Fixar no topo da comunidade'), icon: Pin, ...act('fixarNoGrupo', t('Fixada no topo.')) }),
    !mine && p.canSlow && p.status === 'publicado' && { label: t('Abrandar os comentários'), icon: Clock, on: !!p.slow, run: () => void import('./comunidade/Equipa').then((m) => m.openPace(p.id, p.slow), offline) },
    p.group && p.canModerate && p.status === 'publicado' && { label: t('Guardar num guia'), note: t('Para a comunidade a voltar a encontrar'), icon: BookMarked, run: () => void import('./comunidade/Guias').then((m) => m.openGuides(p), offline) },
    { label: t('Outras opções'), note: t('Copiar texto, ver quem republicou…'), icon: Ellipsis, more: [
    !!p.text && { label: t('Copiar texto'), icon: ClipboardCopy, run: () => void copy(p.text).then((ok) => toast(ok ? t('Texto copiado.') : t('Não deu para copiar.'))) }, p.saved && { label: p.savedNote ? t('Mudar a tua nota') : t('Escrever uma nota para ti'), note: t('Só tu a lês'), icon: PenLine, run: () => more((m) => m.openMine(p)) },
    p.quote?.author.id === me.id && {label:'Retirar a minha publicação desta citação', icon: Quote, run:async()=>{if(await ask({title:'Retirar a citação?',text:'As palavras da outra pessoa ficam.',yes:'Retirar'})) fire('detachQuote',{id:p.id});}},
    p.reposts > 0 && { label: t('Ver quem republicou'), icon: Repeat2, run: () => more((m) => m.openReposts(p)) },
    p.audience === 'publico' && { label: t('Notas da comunidade'), icon: MessageSquareWarning, run: () => more((m) => m.openNotes(p)) },
    ] },
    inside || !p.group ? false : p.canModerate && { label: t('Tirar da comunidade'), icon: Ban, danger: true, run: async () => { const reason=await ask({title:'Tirar esta publicação?',field:{label:'Razão a enviar ao autor',min:4,max:300},yes:'Tirar',danger:true}); if(reason) del.mutate({id:p.id,reason}); } },
    !mine && { label: t('Denunciar'), icon: Flag, danger: true, run: () => openReport('publicacao', p.id, veil ? undefined : p.author) },
    mine && { label: t('Apagar'), icon: Trash2, danger: true, run: async () => { if (!location.pathname.endsWith(`/p/${p.id}`)) return later(t('Publicação apagada.'), () => fire('deletePost', { id: p.id }), hidePost(p.id)); if (await ask({ title: t('Apagar publicação?'), text: t('Desaparece para toda a gente, com os comentários e as reações. Depois não dá para voltar atrás.'), yes: t('Apagar'), danger: true })) del.mutate({ id: p.id }); } },
  ];
}

const away = parting();
/** A reação que está por baixo do dedo, com alguma folga para cima e para baixo. */
const under = (box: HTMLElement | null, x: number, y: number) => { const r = box?.getBoundingClientRect(); return !box || !r || y < r.top - 40 || y > r.bottom + 72 || x < r.left - 12 || x > r.right + 12 ? undefined : [...box.children].find((k) => { const b = k.getBoundingClientRect(); return x >= b.left && x <= b.right; }) as HTMLButtonElement | undefined; };
/** Botão de reação: um toque dá gosto; manter premido, ou parar em cima, mostra as outras. */
export function ReactButton({ post, look, plain, bare }: { post: Post; look?: stylex.StyleXStyles; /** Sem o número, que já está escrito por cima. */ plain?: boolean; bare?: boolean }) {
  const [open, setOpen] = useState(false), [beat, setBeat] = useState(false), hold = useRef<ReturnType<typeof setTimeout>>(undefined), long = useRef(false), [label, icon] = REACTION[post.mine ?? 'gosto'];
  // Com o dedo não é preciso levantar: mantém-se premido, escorrega-se até à reação e larga-se em cima dela.
  const box = useRef<HTMLSpanElement>(null), picker = useCallback((el: HTMLSpanElement | null) => { box.current = el; const off = away(el); return () => { box.current = null; off(); }; }, []), over = useRef<HTMLElement>(undefined), btn = useRef<HTMLButtonElement>(null);
  useEffect(() => { const el = btn.current, keep = (e: TouchEvent) => { if (long.current && e.cancelable) e.preventDefault(); }; el?.addEventListener('touchmove', keep, { passive: false }); return () => el?.removeEventListener('touchmove', keep); }, []);
  const slide = (x: number, y: number) => { const k = under(box.current, x, y); if (box.current) lupa(box.current, k && x); if (k && k !== over.current) feel('toque'); over.current = k; };
  const give = (k?: Reaction) => { setOpen(false); setBeat(!!k); reactTo(post, k); if (k) feel('toque'); };
  return (
    <span style={{ display: 'contents' }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') { clearTimeout(hold.current); hold.current = setTimeout(() => setOpen(false), 280); } }} onPointerEnter={() => clearTimeout(hold.current)} onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); } }} onBlur={(e) => { if (open && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      {open && <span ref={picker} role="group" aria-label={t('Reações')} onPointerMove={(e) => lupa(e.currentTarget, e.clientX)} onPointerLeave={(e) => lupa(e.currentTarget)} {...stylex.props(s.picker, bare && s.pickerEnd)}>{KINDS.filter((k) => k !== 'riso' || !post.tender).map((k, i) => <button key={k} type="button" aria-label={t(REACTION[k][0])} data-dica={t(REACTION[k][0])} aria-pressed={post.mine === k} onClick={(e) => { const svg = e.currentTarget.querySelector('svg'); if (post.mine === k || !arco(svg, btn.current?.querySelector('svg'), () => setBeat(true))) give(post.mine === k ? undefined : k); else { give(k); setBeat(false); } }} {...stylex.props(s.react, post.mine === k && s.reactOn)}><span {...stylex.props(s.pop, s.rise)} style={{ animationDelay: `${i * 35}ms` }}><Icon as={REACTION[k][1]} size={36} /></span></button>)}</span>}
      <button ref={btn} type="button" data-gostar aria-pressed={!!post.mine} aria-label={!bare && post.likes ? t(label) + ', ' + plural(post.likes, 'reação', 'reações') : t(label)} aria-expanded={open} aria-haspopup="true" {...stylex.props(look ?? s.act, !!post.mine && (post.mine === 'gosto' ? s.loved : s.felt))}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') { clearTimeout(hold.current); hold.current = setTimeout(() => setOpen(true), 550); } }} onPointerDown={(e) => { long.current = false; if (e.pointerType !== 'mouse') hold.current = setTimeout(() => { long.current = true; setOpen(true); feel('agarra'); }, 380); }} onPointerMove={(e) => { if (long.current && open) slide(e.clientX, e.clientY); }} onPointerUp={(e) => { if (e.pointerType !== 'mouse') clearTimeout(hold.current); over.current?.click(); over.current = undefined; }} onPointerCancel={() => { clearTimeout(hold.current); over.current = undefined; }} onContextMenu={(e) => { if (long.current) e.preventDefault(); }}
        onKeyDown={(e) => { if (e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); } }} onClick={() => { clearTimeout(hold.current); if (!long.current) give(post.mine ? undefined : 'gosto'); }}>
        {!post.mine || post.mine === 'gosto' ? <span key="gosto" {...stylex.props(beat && !!post.mine && s.throb)}><LiquidHeart on={!!post.mine} size={bare ? 28 : 24} /></span> : <span key={post.mine} {...stylex.props(beat && s.pop)}><Icon as={icon} size={bare ? 28 : 24} /></span>}{!bare && <><span data-acao {...stylex.props(s.word)}>{t(label)}</span>{!plain && !!post.likes && <span data-quantidade {...stylex.props(s.num)}><Rola n={post.likes} text={count(post.likes)} /></span>}</>}
      </button>
    </span>
  );
}

export async function beforeShare(post:Post) {
  const date = post.link?.published;
  if (!post.link) return true;
  const age = date && Date.now()-date > 30*86400000 ? 'Artigo de '+new Date(date).toLocaleDateString('pt-PT')+'. ' : '';
  return (await ask({title:'Já leste a ligação?',text:age+post.link.title,yes:'Já li, continuar',no:'Voltar à publicação'})) !== false;
}
export function RepostMenu({ post, look, plain, bare }: { post: Post; look?: stylex.StyleXStyles; /** Sem o número, que já está escrito por cima. */ plain?: boolean; bare?: boolean }) {
  const go = useDo('repost', { also: ['people'] }), can = post.audience === 'publico';
  if (post.veiled) return null;
  if (!can) return bare ? null : <button type="button" aria-disabled aria-label={t('Republicar')} data-dica={t('Só as públicas se republicam')} onClick={() => toast(t('Só dá para republicar publicações públicas.'))} {...stylex.props(s.act)} style={{ opacity: 0.5 }}><Icon as={Repeat2} size={24} /><span data-acao {...stylex.props(s.word)}>{t('Republicar')}</span></button>;
  return <Menu label={t('Republicar')} items={[{ label: post.reposted ? t('Desfazer republicação') : t('Republicar'), note: post.reposted ? undefined : t('Quem te segue vê-a já'), icon: Repeat2, run: async () => {
    if (!post.reposted && !await beforeShare(post)) return;
    if (!post.reposted && post.reposts>=2) { toast('Acrescenta palavras tuas.'); openComposer('texto',{quote:post}); return; }
    go.mutate({ id: post.id, on: !post.reposted }, { onSuccess: () => toast(post.reposted ? t('Já não a estás a republicar.') : t('Já a passaste a quem te segue.')) }); } }, { label: t('Citar'), note: t('Republica com as tuas palavras'), icon: Quote, run: async () => { if(await beforeShare(post)) openComposer('texto', { quote: post }); } }]} trigger={(open, on) => <button type="button" aria-haspopup="menu" aria-expanded={on} aria-label={post.reposted ? t('Republicado') : t('Republicar')} data-dica={t('Republicar')} onClick={open} {...stylex.props(look ?? s.act, post.reposted && s.spread)}><Icon as={Repeat2} size={bare ? 28 : 24} />{!bare && <><span data-acao {...stylex.props(s.word)}>{t('Republicar')}</span>{!plain && post.reposts > 0 && <span data-quantidade {...stylex.props(s.num)}><Rola n={post.reposts} text={count(post.reposts)} /></span>}</>}</button>} />;
}

/** “Beatriz Sá e mais 2”, ou “Tu e mais 3” quando também reagiste. */
function Liked({ post, friend }: { post: Post; friend: string | undefined }) {
  // Dois nomes dizem mais do que um: «Ana, Pedro e mais 46».
  const other = post.friendsWho.find((p) => p.name !== friend || post.mine), two = !!other && (post.likes ?? 0) > 1 && (!!post.mine || !!friend), lead = post.mine ? t('Tu') : two ? firstName(friend!) : friend, rest = (post.likes ?? 0) - 1 - Number(two);
  return lead ? <span {...stylex.props(s.liked)}><strong {...stylex.props(s.strong)}>{two && !rest ? t('{a} e {b}', { a: lead, b: firstName(other.name) }) : two ? `${lead}, ${firstName(other.name)}` : lead}</strong>{rest > 0 && ` ${t('e mais {n}', { n: count(rest) })}`}</span> : <span>{plural(post.likes ?? 0, 'reação', 'reações')}</span>;
}
/** Gostar do comentário que se vê no feed, sem abrir a conversa. As outras reações estão lá dentro. */
function FirstLike({ item }: { item: Comment }) {
  const [now, setNow] = useState<boolean>(), on = now ?? !!item.mine, likes = item.likes + Number(on) - Number(!!item.mine);
  useEffect(() => setNow(undefined), [item.mine, item.likes]);
  return <button type="button" data-gosto-vez aria-pressed={on} aria-label={[t('Gosto do comentário de {name}', { name: item.author.name }), !item.hideLikes && likes > 0 && plural(likes, 'reação', 'reações')].filter(Boolean).join(', ')} onClick={() => { setNow(!on); if (!on) feel('toque'); fire('react', { id: item.id, ...(!on && { kind: 'gosto' as const }) }); }}><LiquidHeart on={on} size={18} />{!item.hideLikes && likes > 0 && <span>{count(likes)}</span>}</button>;
}
/** O que já faz outra coisa ao ser tocado: ali a ficha não se abre. */
const BUSY = 'a, button, input, textarea, select, label, form, video, audio, canvas, summary, dialog, [data-fica]';
export const PostCard = memo(function PostCard({ post: outer, full, chained, again }: { post: Post; full?: boolean; /** Já há outra desta pessoa mais acima: não se repete o que nos liga. */ again?: boolean | undefined; /** Dentro de um fio: `true` se houver mais por baixo. */ chained?: boolean }) {
  const p = outer.repostOf ?? outer, me = useMe(), mine = myPost(p, me.id), who = p.veiled?.who, ref = useRef<HTMLElement>(null), [open, setOpen] = useState(!!full), [write, setWrite] = useState(false), [loved, setLoved] = useState(0), first = p.top.find(c => !c.folded && !c.hidden), friend = p.friendsWho[0], menu = usePostMenu(p), follow = useDo('follow', { also: ['posts'] }), kinds = topKinds(p.counts), told = !!p.likes || (p.likes === null && !!p.mine) || (mine && p.views > 0);
  // No perfil já se disse em cima se está cá ou em direto: as publicações não o repetem uma a uma.
  const lit = lives.use(), home = location.pathname.startsWith('/perfil/'), air = home ? undefined : lit[p.author.id], beside = useWide(1081);
  // Carregar em qualquer parte livre abre a ficha, pela ligação da hora: assim a transição e o Ctrl+clique são os mesmos.
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined); useEffect(() => () => clearTimeout(wait.current), []);
  const enter = (e: MouseEvent<HTMLElement>) => {
    const at = e.target as HTMLElement; clearTimeout(wait.current);
    if (full || e.defaultPrevented || e.detail > 1 || !e.currentTarget.contains(at) || at.closest(BUSY) || getSelection()?.toString()) return;
    const { ctrlKey, metaKey, shiftKey } = e, go = () => ref.current?.querySelector('[data-abrir] a')?.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey, metaKey, shiftKey }));
    // Ao toque espera-se um instante, porque dois toques são um gosto.
    if (matchMedia('(hover: none), (pointer: coarse)').matches) wait.current = setTimeout(go, 260); else go();
  };
  /** No telemóvel os comentários sobem numa folha; na página da publicação vai-se ao campo; no resto abrem aqui mesmo. */
  const talk = (say: boolean) => { const at = full && document.querySelector<HTMLElement>('.k-barra textarea'); if (at) at.focus(); else if (!full && matchMedia('(max-width: 640px)').matches) void import('./Comments').then((m) => m.openComments(p, say), offline); else { setWrite(say); setOpen(!open); } };
  // Só quando se reage aqui e agora; o que já vinha reagido não pede nada.
  const [moved, setMoved] = useState(false), had = useRef(p.mine); useEffect(() => { if (!had.current && p.mine) setMoved(true); if (!p.mine) setMoved(false); had.current = p.mine; }, [p.mine]);
  useSeen(ref, p.id, !mine);
  if (outer.repostOf === null) return <Card as="article"><div {...stylex.props(s.lead)} style={{ paddingBottom: 12 }}><Icon as={Repeat2} size={16} />{t('{name} republicou algo que já não está cá', { name: outer.author.name })}</div></Card>;
  // De quem ainda não se conhece, o motivo vem à frente.
  // No Início, um amigo que já lá andou é a melhor razão para parar. Se não houver nenhum, fica o motivo de sempre, e só no que vem de fora.
  const said = !full && outer.why.length > 0 && !mine ? p.talkers?.friends ?? 0 : 0, pal = said ? p.talkers!.who[0] : undefined;
  // Quem reagiu já vem nomeado por baixo: aqui só entra quem comentou.
  const other = p.talkers?.who[1], reason = pal && (said > 1 ? t('{name} e {n} comentaram isto', { name: firstName(pal.name), n: said === 2 && other ? firstName(other.name) : t('mais {n} amigos', { n: said - 1 }) }) : t('{name} comentou isto', { name: pal.name }));
  // Com o fio à vista por baixo, o que há de novo na conversa diz-se lá, e não duas vezes.
  const sign = p.signals, toMe = !full && !outer.repostOf && p.status === 'publicado' ? sign?.toMe ?? 0 : 0, hot = !full && !outer.repostOf && !reason && !toMe ? sign?.hot ?? 0 : 0, thread = !open && !!first && p.commentCount > 1, now = threadWords(p), news = thread ? '' : freshWords(p), tally = p.commentCount > 0 && (open || !first);
  // Na página da própria pessoa ou da comunidade, e quando a linha de cima já traz amigos, a ligação está dita.
  // O estado do dia fica ao lado do nome, uma vez por pessoa. Com os contactos à vista ao lado, já lá está.
  const state = !again && !full && !p.veiled && !mine && !(beside && location.pathname === '/') && !home ? p.author.note?.text : undefined;
  const known = !again && p.known && !p.veiled && !reason && !location.pathname.startsWith('/perfil/') && !(p.known.group && location.pathname.endsWith(`/grupos/${p.known.group.id}`)) ? p.known : undefined;
  const hint = !reason && !toMe && !hot && outer.part === 'novos' ? outer.why.find((w) => w !== 'É recente') : undefined, [audience, icon] = AUDIENCE[p.audience], label = p.group ? 'Publicação da comunidade' : audience, Aud = p.group ? UsersRound : icon;
  return (
    <article ref={ref} data-p={outer.id}
      aria-label={t('Publicação de {name}', { name: p.author.name })} onClick={enter} style={{ display: 'contents', cursor: full ? undefined : 'pointer' }}>
      <Card as="div" style={[s.card, full && s.sheet]} {...(full && { 'data-ficha': '' })}>
        {outer.repostOf && <Go to={`/perfil/${outer.author.handle}`} style={s.lead}><Icon as={Repeat2} size={16} />{outer.author.id === me.id ? t('Republicaste') : t('{name} republicou', { name: outer.author.name })}</Go>}
        {toMe > 0 && <button type="button" data-para-mim onClick={() => talk(false)} {...stylex.props(s.lead, s.reason, s.news)}><Icon as={CornerUpLeft} size={16} />{plural(toMe, 'resposta nova para ti', 'respostas novas para ti')}</button>}{hot > 0 && <div data-quente {...stylex.props(s.lead)}><Icon as={Flame} size={16} />{t('{n} reações na última hora', { n: count(hot) })}</div>}{reason && !toMe && !outer.repostOf && <button type="button" data-amigos onClick={() => talk(false)} {...stylex.props(s.lead, s.reason)}><Faces who={p.talkers!.who.slice(0, Math.min(said, 2))} />{reason}</button>}
        {hint && <button type="button" data-dica={t('Porque vejo isto?')} onClick={() => more((m) => m.openWhy(p))} {...stylex.props(s.lead, s.reason)}><Icon as={Info} size={15} />{t(hint)}</button>}
        {p.pinned && !outer.repostOf && <div {...stylex.props(s.lead)}><Icon as={Pin} size={15} />{t('Fixada')}</div>}
        {p.veiled?.mine && <div {...stylex.props(s.lead)}><Icon as={HatGlasses} size={15} />{t('Publicaste sem nome')}</div>}{who && <div {...stylex.props(s.lead)}><Icon as={HatGlasses} size={15} /><span>{t('Só a equipa vê quem foi:')} <Go to={`/perfil/${who.handle}`} style={s.link}>{who.name}</Go></span></div>}
        {p.status !== 'publicado' && <div {...stylex.props(s.lead)}><Icon as={p.status === 'agendado' ? Clock : Archive} size={15} />{p.status === 'agendado' ? t('Sai {when}', { when: fullDate(p.at) }) + (p.every ? `, ${t('e repete-se')}` : '') : t({ rascunho: 'Rascunho', arquivado: 'Arquivada', pendente: 'À espera de aprovação', removido: 'Removida pela moderação', publicado: '' }[p.status])}{p.reason && `, ${p.reason}`}</div>}
        {p.status === 'pendente' && p.canModerate && <Line gap={8} style={s.lead}>{p.awaitingReview?<Text kind="small">Segunda opinião pedida</Text>:<Button small onClick={()=>fire('requestPeerReview',{id:p.id})}>Segunda opinião</Button>}<Button small variant="yes" onClick={() => fire('setPost', { id: p.id, do: 'aprovar' })}>{t('Aprovar')}</Button><Button variant="no" small onClick={async()=>{const reason=await ask({title:'Recusar publicação',field:{label:'Razão a enviar ao autor',min:4,max:300}});if(reason) fire('setPost',{id:p.id,do:'recusar',reason});}}>{t('Recusar')}</Button></Line>}
        <header {...stylex.props(s.head, (!!outer.repostOf || p.pinned || !!hint || !!reason || !!toMe || !!hot || !!who || !!p.veiled?.mine) && s.headIn)}>
          <Go to={air ? `/direto/${air}` : `/perfil/${p.author.handle}`} aria-label={t(air ? 'Ver o direto de {name}' : 'Perfil de {name}', { name: p.author.name })} style={s.face}><Avatar who={p.author} size={full ? 48 : 40} presence={!home} /></Go>
          <div data-autor {...stylex.props(s.who)}>
            <Go to={`/perfil/${p.author.handle}`} style={s.name}>{p.author.name}</Go><Verified on={p.author.verified} />{p.co.map((x, i) => <span key={x.id}> {i === p.co.length - 1 ? t('e') : ','} <Go to={`/perfil/${x.handle}`} style={s.name}>{x.name}</Go></span>)}{!mine && !p.veiled && p.author.friendship !== 'amigo' && !p.author.following && <>{'\u2002'}<button type="button" aria-label={t('Seguir {name}', { name: p.author.name })} disabled={follow.isPending} onClick={() => follow.mutate({ who: p.author.id, on: true }, { onSuccess: () => toast(t('Estás a seguir {name}.', { name: firstName(p.author.name) })) })} {...stylex.props(s.follow, reach)}>{p.author.followsMe ? t('Seguir também') : t('Seguir')}</button></>}{state && <span data-estado {...stylex.props(s.state)}>{state}</span>}{' '}
            <span data-quando {...stylex.props(s.meta)}>
              {full && !p.place && !p.group && !p.veiled && <span>@{p.author.handle} · </span>}<span data-abrir><Go to={`/p/${p.id}`} data-dica={fullDate(p.at)} style={[s.plainLink, reach]}>{ago(p.at)}</Go></span>
              {p.edited && <>{'\u2002'}<button type="button" onClick={() => more((m) => m.openEdits(p))} {...stylex.props(s.plainLink)}>{t('editada')}</button></>}
              {'\u2002'}{p.group && !location.pathname.endsWith(`/grupos/${p.group.id}`) ? <Go to={`/grupos/${p.group.id}`} style={[s.link, reach]}>{p.group.name}</Go> : <span role="img" aria-label={t(label)} data-dica={t(label)} {...stylex.props(s.aud, reach)}><Icon as={Aud} size={13} /></span>}
              {p.tag && <>{'\u2002'}<span {...stylex.props(s.tagWord)}>{t(p.tag === 'novo' ? 'novo por cá' : 'dos mais ativos')}</span></>}{p.place && <>{'\u2002'}<span>{p.place}</span></>}{p.chain && chained !== undefined && <>{'\u2002'}<span>{t('{n} de {total}', { n: p.chain.n + 1, total: p.chain.total })}</span></>}
            </span>
            {known && <span data-comum {...stylex.props(s.meta)}>{known.friends ? plural(known.friends, 'amigo em comum', 'amigos em comum') : known.followers ? t(known.followers.n === 1 ? '{names} segue este perfil' : '{names} seguem este perfil', { names: named(known.followers.who, known.followers.n) }) : t('Também está em {name}', { name: known.group!.name })}</span>}
          </div>
          <span {...stylex.props(s.end)}><Menu label={t('Mais opções')} items={menu} /></span>
        </header>
        <div data-conteudo onDoubleClick={(e) => { if (p.status !== 'publicado' || !matchMedia('(hover: none), (pointer: coarse)').matches || (e.target as HTMLElement).closest('a, button, input, textarea, video')) return; setLoved(loved + 1); feel('toque'); if (!p.mine) reactTo(p, 'gosto'); }} {...stylex.props(s.body)}>{loved > 0 && <span key={loved} aria-hidden {...stylex.props(s.burst)}><Icon as={Heart} size={96} filled /></span>}
          <div>
          {p.daily && <div {...stylex.props(s.tags)}><Text as="span" kind="small">{t('Pergunta do dia')}: {t(p.daily.text)}</Text></div>}
          {p.asked && !location.search.includes(p.asked.id) && <div {...stylex.props(s.tags)}><Text as="span" kind="small"><Go to={`/pergunta?feita=${p.asked.id}`}>{t('Em resposta a')}: {p.asked.text}</Go></Text></div>}
          {p.challenge && p.group && <div {...stylex.props(s.tags)}><Text as="span" kind="small">{t('Desafio')}: {p.challenge.title}{p.challenge.step && ` · ${p.challenge.step}`}</Text></div>}
          {(p.question || p.ai) && <div {...stylex.props(s.tags)}>{p.question && <Tag blue={p.answered} icon={p.answered ? CircleCheck : undefined}>{p.answered ? t('Pergunta respondida') : t('Pergunta')}</Tag>}{p.ai && <Tag icon={Bot}>{t('Feito com IA')}</Tag>}</div>}
          <PostBody post={p} full={full} auto={me.settings.autoplay} />{outer.same ? <div {...stylex.props(s.block)} style={{ paddingTop: 4 }}><Text as="span" kind="small">{outer.same === 1 ? t('Mais uma pessoa partilhou esta ligação') : t('Mais {n} pessoas partilharam esta ligação', { n: outer.same })}</Text></div> : null}{p.turned && <div {...stylex.props(s.block)} style={{ paddingTop: 4 }}><button type="button" onClick={() => more((m) => m.openEdits(p))} {...stylex.props(s.link, s.thread)}><Icon as={PenLine} size={17} />{t('Mudou depois de reagires. Ver o que mudou')}</button></div>}{p.chain && chained === undefined && <div {...stylex.props(s.block)} style={{ paddingTop: 4 }}><Go to={`/p/${p.id}`} style={[s.link, s.thread]}><Icon as={ScrollText} size={17} />{p.chain.n ? t('Parte {n} de {total}. Ver o fio', { n: p.chain.n + 1, total: p.chain.total }) : t('Ver o fio, {n}', { n: plural(p.chain.total, 'parte', 'partes') })}</Go></div>}
        {(p.coAsked || p.tagAsked) && <Suspense fallback={null}><NameAsk post={p} look={stylex.props(s.note).className} /></Suspense>}
        {fimOf(p) && p.status === 'publicado' && <Suspense fallback={null}><Ending post={p} fim={fimOf(p)!} full={!!full} /></Suspense>}
        {/* Os números dizem-se aqui, uma vez. Com o fio à vista por baixo, é lá que se contam os comentários. */}
        {(told || tally || p.reposts > 0) && <div data-reacoes {...stylex.props(s.social)}>
          {p.likes === null ? p.mine && <span {...stylex.props(s.who2)}>{t('Reações escondidas')}</span> : p.likes > 0 && <button type="button" onClick={() => openReactors(p.id)} {...stylex.props(s.who2)}><Faces who={p.friendsWho.slice(0, 3)} /><span {...stylex.props(s.kinds)}>{kinds.map((k) => <span key={k} {...stylex.props(s.kind)}><Icon as={REACTION[k][1]} size={20} /></span>)}</span><Sr>{t('Ver reações')} </Sr><Liked post={p} friend={friend?.name} /></button>}
          <span {...stylex.props(s.spacer)} />
          {tally && <button type="button" data-n-comentarios onClick={() => talk(false)} {...stylex.props(s.countButton)}>{plural(p.commentCount, 'comentário', 'comentários')}{news && <b {...stylex.props(s.news)}> · {news}</b>}</button>}{p.reposts > 0 && <button type="button" onClick={() => more((m) => m.openReposts(p))} {...stylex.props(s.countButton)}>{plural(p.reposts, 'republicação', 'republicações')}</button>}
          {mine && p.views > 0 && <span data-dica={plural(p.views, 'visualização', 'visualizações')} {...stylex.props(s.countButton)}><Icon as={ChartNoAxesColumn} size={15} />{count(p.views)}<Sr>{t(p.views === 1 ? 'visualização' : 'visualizações')}</Sr></span>}
        </div>}
        <div data-interacoes role="group" aria-label={t('Ações da publicação')} {...stylex.props(s.bar)}>
          {p.status === 'publicado' && <>
            <button type="button" data-comentar aria-label={p.commentCount ? t('Comentar') + ' · ' + plural(p.commentCount, 'comentário', 'comentários') + (sign?.spoke ? ' · ' + t('já comentaste') : '') : t('Comentar')} data-dica={sign?.spoke ? t('Já comentaste') : t('Comentar')} data-tecla="C" aria-expanded={open} onClick={() => talk(true)} {...stylex.props(s.act, !!sign?.spoke && s.felt)}><Icon as={MessageCircle} size={22} filled={!!sign?.spoke} /><span data-acao {...stylex.props(s.word)}>{t('Comentar')}</span></button>
            <ReactButton post={p} plain />
            <RepostMenu post={p} plain />
            <button type="button" aria-label={t('Enviar')} data-dica={t('Enviar')} onClick={() => openShare(p)} {...stylex.props(s.act)}><Icon as={SendHorizontal} size={22} /><span data-acao {...stylex.props(s.word)}>{t('Enviar')}</span></button>
            <button type="button" data-guardar aria-pressed={p.saved} aria-label={p.saved ? t('Tirar dos guardados') : t('Guardar')} data-dica={p.saved ? (sign?.saved ? t('Guardaste {when}', { when: ago(sign.saved).toLowerCase() }) : t('Tirar dos guardados')) : t('Guardar')} data-tecla="S" onClick={() => keepPost(p, !p.saved)} {...stylex.props(s.act, p.saved && s.kept)}><Icon as={Bookmark} size={22} filled={p.saved} /><span data-acao {...stylex.props(s.word)}>{p.saved ? t('Guardado') : t('Guardar')}</span></button>
          </>}
        </div>
        {sign?.saved && p.saved && location.pathname.startsWith('/guardados') && <div data-guardei {...stylex.props(s.lead)}><Icon as={Bookmark} size={16} />{t('Guardaste {when}', { when: ago(sign.saved).toLowerCase() })}</div>}
        {p.savedNote && <button type="button" aria-label={t('Mudar a tua nota')} onClick={() => more((m) => m.openMine(p))} {...stylex.props(s.lead)}><Icon as={PenLine} size={15} /><span>{p.savedNote}</span></button>}</div>
        {moved && !open && !full && p.canComment && !mine && <Suspense fallback={null}><Word post={p} write={() => { setMoved(false); void import('./Comments').then((m) => m.openComments(p, true), offline); }} done={() => setMoved(false)} /></Suspense>}
        {!open && first && p.status === 'publicado' && <div data-vez><button type="button" data-resposta aria-expanded={false} onClick={() => { talk(false); ref.current?.querySelector<HTMLElement>('[data-comentar]')?.focus({ preventScroll: true }); }} {...stylex.props(s.peek)}><Avatar who={first.author} size={24} /><span><span {...stylex.props(s.said)}><strong>{first.author.name}</strong>{first.author.id === p.author.id && <small>{t('Autor')}</small>}<span {...stylex.props(s.saidText)}>{first.text || t('Enviou um anexo')}</span></span>{p.commentCount > 1 && <span {...stylex.props(s.more)}>{!reason && <Faces who={p.talkers?.who.filter((k) => k.id !== first.author.id).slice(0, 3) ?? []} />}{t('Ver os {n} comentários', { n: count(p.commentCount) })}{now && <b data-fio {...stylex.props(s.news, now.live && s.live)}>{now.live && <i aria-hidden {...stylex.props(s.beat)} />}{now.text}</b>}</span>}</span></button>
          {p.canComment && <button type="button" data-a-quem aria-label={t('Responder a {name}', { name: first.author.name })} onClick={() => void import('./Comments').then(m => m.openComments(p, true, first), offline)}>{t('Responder')}</button>}{first.author.id !== me.id && !first.own && <FirstLike key={first.id} item={first} />}
        </div>}
        {!open && p.canComment && p.status === 'publicado' && <button type="button" data-responder onClick={() => talk(true)} {...stylex.props(s.invite)}><Avatar who={myFace(p, me)} size={32} /><span {...stylex.props(s.inviteBox)}>{p.question && !p.answered ? t('Sabes a resposta?') : p.commentCount ? t('O que tens a dizer?') : t('Diz tu a primeira palavra')}</span></button>}
        {open && p.status === 'publicado' && <div data-fica style={{ cursor: 'auto' }}><Suspense fallback={null}><Comments post={p} focus={write && !full} full={full} /></Suspense></div>}</div>
      </Card>
    </article>
  );
});
