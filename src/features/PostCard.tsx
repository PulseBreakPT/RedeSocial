import * as stylex from '@stylexjs/stylex';
import { Archive, BadgeCheck, Ban, Bookmark, BookmarkPlus, ChartNoAxesColumn, Clapperboard, Clock, Columns2, Copy, Crown, EyeOff, Flag, Globe, Heart, Info, KeyRound, Lock, MessageCircle, MessageCircleOff, MessageSquareWarning, Music, PenLine, Pin, PinOff, Quote, Repeat2, ScrollText, SendHorizontal, Sparkles, Star, ThumbsDown, Trash2, type LucideIcon, UserRound, UsersRound, VolumeX } from 'lucide-react';
import { memo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { Audience, Post, Reaction } from '../../core/types';
import { joined } from './call-state';
import { fire, keepPost, reactTo, touch, useDo, useGet, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { borrowed, shrink } from '../lib/mini';
import { KINDS, REACTION, topKinds } from '../lib/reactions';
import { TRACKS } from '../lib/audio';
import { useSeen } from '../lib/seen';
import { absolute, ago, clock, copy, count, firstName, fullDate, plural } from '../lib/util';
import { openComposer } from '../layout/composer-state';
import { bp, c, font } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Figure, Go, GoButton, Icon, reach } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Faces } from '../ui/Faces';
import { LiquidHeart } from '../ui/LiquidHeart';
import { Line, Menu, Row, Sr, Stack, Tag, Text, type Items } from '../ui/kit';
import { Gallery } from '../ui/media';
import { show } from '../ui/modal';
import { Rich } from '../ui/Rich';
import { toast } from '../ui/toast';
import { Comments } from './Comments';
import { Duo } from './Duo';
import { openReport } from './Report';
import { openShare } from './ShareDialog';
import { Words } from './Words';

const pop = stylex.keyframes({ '0%': { transform: 'scale(.6)' }, '55%': { transform: 'scale(1.28)' }, '100%': { transform: 'scale(1)' } });
const up = stylex.keyframes({ from: { opacity: 0, transform: 'scale(.7) translateY(8px)' } });
const throb = stylex.keyframes({ '0%': { scale: '1' }, '35%': { scale: '.88' }, '75%': { scale: '1.2' }, '100%': { scale: '1' } });
const burst = stylex.keyframes({ '0%': { opacity: 0, transform: 'scale(.3)' }, '30%': { opacity: 1, transform: 'scale(1.15)' }, '45%, 65%': { opacity: 1, transform: 'scale(1)' }, '100%': { opacity: 0, transform: 'scale(1.3)' } });
const PAD = { default: 24, [bp.phone]: 16 } as const;
const focus = { outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link } as const;
const s = stylex.create({
  card: { display: 'flex', flexDirection: 'column', scrollMarginTop: 80, paddingBottom: { default: 14, [bp.phone]: 8 }, borderTopWidth: { default: 0, ':first-child': 0 }, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: c.rule, borderImageSource: `linear-gradient(90deg, transparent 24px, ${c.rule} 24px calc(100% - 24px), transparent calc(100% - 24px))`, borderImageSlice: 1 }, body: { position: 'relative', paddingLeft: { default: 56, [bp.phone]: 0 }, touchAction: 'manipulation' }, burst: { position: 'absolute', zIndex: 3, inset: 0, display: 'grid', placeItems: 'center', color: c.like, pointerEvents: 'none', opacity: 0, animationName: burst, animationDuration: '800ms' }, sheet: { viewTransitionName: 'ficha' },
  lead: { display: 'flex', alignItems: 'center', gap: 8, paddingInline: PAD, paddingTop: 14, color: c.muted, fontSize: 13, fontWeight: 600 },
  head: { display: 'flex', alignItems: 'center', gap: 12, paddingInline: PAD, paddingTop: { default: 26, [bp.phone]: 20 } }, headIn: { paddingTop: 10 },
  who: { flexGrow: 1, lineHeight: 1.35 }, end: { display: 'flex', alignItems: 'center', marginRight: -10 },
  name: { fontFamily: font.big, fontWeight: 750, fontSize: 16, letterSpacing: '-.025em', textDecorationLine: { default: 'none', ':hover': 'underline' } },
  meta: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0 6px', color: c.muted, fontSize: 13 },
  link: { textDecorationLine: { default: 'none', ':hover': 'underline' }, color: c.second, fontWeight: 600 }, plainLink: { color: c.muted, fontSize: 13, textDecorationLine: { default: 'none', ':hover': 'underline' } }, badge: { display: 'inline-block', verticalAlign: '-3px', color: c.link, marginLeft: 4 },
  text: { paddingInline: PAD, paddingTop: { default: 8, [bp.phone]: 12 }, fontSize: { default: 17, [bp.phone]: 16 }, lineHeight: 1.6, color: c.ink, whiteSpace: 'pre-line', textWrap: 'pretty', overflowWrap: 'anywhere', maxWidth: 740 }, clamp: { display: '-webkit-box', WebkitLineClamp: 8, WebkitBoxOrient: 'vertical', overflow: 'hidden', paddingBottom: 0 },
  // Frases curtas ganham corpo de título: num feed sem imagens é a escrita que marca o ritmo.
  mid: { fontFamily: font.big, fontSize: { default: 21, [bp.phone]: 19 }, fontWeight: 550, lineHeight: 1.4, letterSpacing: '-.02em' }, big: { fontFamily: font.big, fontSize: { default: 32, [bp.phone]: 26 }, fontWeight: 700, lineHeight: 1.18, letterSpacing: '-.045em', textWrap: 'balance' },
  block: { paddingInline: PAD, paddingTop: 14 }, tags: { display: 'flex', flexWrap: 'wrap', gap: 6, paddingInline: PAD, paddingTop: 12 }, small: { minHeight: 30, fontSize: 14, fontWeight: 650, color: c.link, textAlign: 'left', ...focus, outlineOffset: 2 },
  poll: { display: 'grid', gap: 8, paddingInline: PAD, paddingTop: 16 },
  option: { position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 46, paddingInline: 14, borderRadius: 10, borderWidth: 1, borderStyle: 'solid', borderColor: { default: c.edge, ':hover': c.field }, backgroundColor: c.paper, color: c.ink, fontSize: 15, fontWeight: 550, textAlign: 'left', ...focus, outlineOffset: 2 },
  mine: { borderColor: { default: c.link, ':hover': c.link }, fontWeight: 700 }, fillMine: { backgroundColor: c.soft },
  fill: (pct: string) => ({ position: 'absolute', insetBlock: 0, left: 0, width: pct, backgroundColor: c.hover, transitionProperty: 'width', transitionDuration: '400ms' }),
  above: { position: 'relative' }, pct: { position: 'relative', fontSize: 19 },
  frame: { display: 'block', overflow: 'hidden', borderRadius: 12, borderWidth: 1, borderStyle: 'solid', borderColor: { default: c.edge, ':hover': c.field }, ...focus, outlineOffset: 2 }, frameIn: { display: 'grid', gap: 3, padding: 14, lineHeight: 1.4 }, site: { color: c.muted, fontSize: 13 }, title: { fontWeight: 700, fontSize: 15 }, quoteText: { fontSize: 15, lineHeight: 1.5, whiteSpace: 'pre-line', display: '-webkit-box', WebkitLineClamp: 5, WebkitBoxOrient: 'vertical', overflow: 'hidden' },
  date: { display: 'grid', placeItems: 'center', flexShrink: 0, width: 54, height: 58, borderRadius: 10, backgroundColor: c.hover, fontFamily: font.big, fontWeight: 800, fontSize: 22, lineHeight: 1 }, month: { fontFamily: font.body, fontSize: 12, fontWeight: 650, color: c.muted },
  note: { marginInline: PAD, marginTop: 14, padding: 14, borderRadius: 12, backgroundColor: c.inset, fontSize: 14, lineHeight: 1.5, display: 'grid', gap: 4 },
  cover: { display: 'grid', justifyItems: 'center', gap: 10, marginInline: PAD, marginTop: 14, paddingBlock: 30, paddingInline: 20, borderRadius: 14, backgroundColor: c.inset, textAlign: 'center' },
  words: { marginTop: 16, aspectRatio: { default: '4/3', [bp.phone]: '1' } },
  // Num fio, uma linha desce de cara em cara. No telemóvel o texto ocupa essa largura e fica só a contagem.
  chained: { position: 'relative', borderBottomWidth: 0 }, rope: { display: { default: 'block', [bp.phone]: 'none' }, position: 'absolute', left: 45, top: 72, bottom: -14, width: 2, borderRadius: 2, backgroundColor: c.edge },
  thread: { display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 40 }, sound: { display: 'inline-flex', alignItems: 'center', gap: 7, maxWidth: '100%', minHeight: { default: 32, [bp.compact]: 44 }, color: { default: c.muted, ':hover': c.ink }, fontSize: 13, fontWeight: 600 },
  spacer: { flexGrow: 1 },
  countButton: { display: 'inline-flex', alignItems: 'center', gap: 6, color: c.muted, fontSize: 13, marginLeft: 10, textDecorationLine: { default: 'none', ':hover': 'underline' }, minHeight: 36, textAlign: 'left', ...focus, outlineOffset: 2 }, kinds: { display: 'inline-flex', gap: 3, color: c.like },
  // Quem dos teus reagiu, com a cara à frente, e o comentário que mais interessa.
  social: { display: 'flex', alignItems: 'center', gap: 12, paddingInline: PAD, paddingBottom: 4 }, who2: { display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: { default: 36, [bp.compact]: 44 }, color: c.muted, fontSize: 14, textAlign: 'left', textDecorationLine: { default: 'none', ':hover': 'underline' }, ...focus, outlineOffset: 2 }, strong: { color: c.ink, fontWeight: 700 },
  peek: { display: 'flex', alignItems: 'flex-start', gap: 10, width: '100%', paddingInline: PAD, paddingTop: 4, paddingBottom: 12, textAlign: 'left', ...focus, outlineOffset: -4 }, said: { display: 'block', width: 'fit-content', maxWidth: '100%', paddingBlock: 8, paddingInline: 13, borderRadius: '6px 18px 18px 18px', backgroundColor: c.inset, fontSize: 15, lineHeight: 1.4, overflowWrap: 'anywhere' }, saidText: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }, more: { display: 'block', paddingTop: 6, paddingLeft: 13, color: c.muted, fontSize: 13, fontWeight: 600 },
  follow: { color: c.link, fontSize: 14, fontWeight: 700, minHeight: 24, textDecorationLine: { default: 'none', ':hover': 'underline' }, ...focus, outlineOffset: 2 },
  invite: { display: { default: 'flex', [bp.phone]: 'none' }, alignItems: 'center', gap: 10, width: '100%', paddingInline: PAD, paddingBlock: '4px 14px', textAlign: 'left', ...focus, outlineOffset: -4 }, inviteBox: { flexGrow: 1, paddingBlock: 9, paddingInline: 14, borderRadius: 20, backgroundColor: c.inset, color: c.muted, fontSize: 14 },
  bar: { position: 'relative', display: 'flex', alignItems: 'center', gap: 2, marginInline: { default: 13, [bp.phone]: 5 }, paddingTop: 8 },
  act: { display: 'flex', flexShrink: 0, alignItems: 'center', justifyContent: 'center', gap: 6, minWidth: 44, minHeight: 44, paddingInline: 11, borderRadius: 22, fontSize: 14, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: { default: c.muted, ':hover': c.ink }, backgroundColor: { default: 'transparent', ':hover': c.hover }, transitionProperty: 'background-color, color', transitionDuration: '150ms', ...focus, outlineOffset: -2, touchAction: 'manipulation', WebkitTouchCallout: 'none', userSelect: 'none' },
  loved: { color: { default: c.like, ':hover': c.like }, fontWeight: 750 }, kept: { color: { default: c.saved, ':hover': c.saved }, fontWeight: 750 }, spread: { color: { default: c.link, ':hover': c.link }, fontWeight: 750 }, pop: { animationName: pop, animationDuration: '320ms' }, throb: { animationName: throb, animationDuration: '620ms' },
  picker: { position: 'absolute', zIndex: 4, left: 0, bottom: 'calc(100% - 2px)', display: 'flex', gap: 2, padding: 5, borderRadius: 30, backgroundColor: c.paper, boxShadow: c.float, borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, animationName: up, animationDuration: '180ms', transformOrigin: '28px 100%' },
  react: { display: 'grid', placeItems: 'center', width: { default: 44, [bp.phone]: 46 }, height: 44, borderRadius: '50%', color: { default: c.second, ':hover': c.like }, backgroundColor: { default: 'transparent', ':hover': c.hover }, transitionProperty: 'scale', transitionDuration: '120ms', scale: { default: null, ':hover': 1.14 }, ...focus, outlineOffset: -2 }, reactOn: { color: c.like },
});

export const AUDIENCE: Record<Audience, [string, LucideIcon]> = { publico: ['Público', Globe], amigos: ['Amigos', UsersRound], proximos: ['Amigos próximos', Star], subscritores: ['Subscritores', Crown], eu: ['Só eu', Lock] };
export const Verified = ({ on }: { on?: boolean }) => (on ? <span role="img" aria-label={t('Conta verificada')} title={t('Conta verificada')} {...stylex.props(s.badge)}><Icon as={BadgeCheck} size={16} /></span> : null);
export const linkOf = (p: Post) => absolute(`/p/${p.id}`);

export function Poll({ id, poll }: { id: string; poll: NonNullable<Post['poll']> }) {
  const vote = useDo('vote', { also: ['chats'] }), [sel, setSel] = useState<string[]>([]), done = poll.mine.length > 0, shown = done || poll.closed;
  return (
    <div role="group" aria-label={t('Sondagem')} {...stylex.props(s.poll)}>
      {poll.options.map((o) => {
        const pct = `${poll.total ? Math.round((o.votes / poll.total) * 100) : 0}%`, mine = poll.mine.includes(o.id) || sel.includes(o.id);
        return (
          <button key={o.id} type="button" aria-pressed={mine} disabled={poll.closed} onClick={() => { if (poll.multi && !done) setSel(sel.includes(o.id) ? sel.filter((x) => x !== o.id) : [...sel, o.id]); else if (!poll.mine.includes(o.id)) vote.mutate({ id, options: poll.multi ? [...poll.mine, o.id] : [o.id] }); else if (poll.multi) vote.mutate({ id, options: poll.mine.filter((x) => x !== o.id) }); }} {...stylex.props(s.option, mine && s.mine)}>
            {shown && <span {...stylex.props(s.fill(pct), mine && s.fillMine)} />}<span {...stylex.props(s.above)}>{o.label}</span>{shown && <Figure style={s.pct}>{pct}</Figure>}
          </button>
        );
      })}
      {poll.multi && !done && !poll.closed && <Button small variant="primary" disabled={!sel.length} onClick={() => vote.mutate({ id, options: sel })}>{t('Votar')}</Button>}
      <Text kind="small">{plural(poll.total, 'voto', 'votos')}{poll.closed ? ` · ${t('terminada')}` : <>{done ? ` · ${t('podes mudar o teu')}` : ` · ${poll.multi ? t('podes escolher várias') : t('vota para ver o resultado')}`}{poll.until && ` · ${t('até {when}', { when: fullDate(poll.until) })}`}</>}</Text>
    </div>
  );
}

const Quoted = ({ post }: { post: Post | null }) => !post ? <div {...stylex.props(s.frame, s.frameIn)}><Text kind="muted">{t('Esta publicação já não está disponível.')}</Text></div> : (
  <Go to={`/p/${post.id}`} style={s.frame}><span {...stylex.props(s.frameIn)}><Line gap={8}><Avatar who={post.author} size={24} /><span {...stylex.props(s.title)}>{post.author.name}</span><span {...stylex.props(s.site)}>{ago(post.at)}</span></Line>{post.locked ? <Text kind="muted">{t('Conteúdo para subscritores')}</Text> : <span {...stylex.props(s.quoteText)}>{post.text || post.words?.lines.join(' ') || (post.media.length ? t('Fotografia ou vídeo') : post.poll ? t('Sondagem') : '')}</span>}</span></Go>
);

/** Um encontro dentro de uma publicação. Com o dia por escolher, leva aos votos; cheio, põe na espera. */
export function EventCard({ event }: { event: NonNullable<Post['event']> }) {
  const go = useDo('rsvp'), d = new Date(event.at), on = event.mine === 'vou' || event.mine === 'espera';
  return <div {...stylex.props(s.frame)}><div {...stylex.props(s.frameIn)}><Line gap={14}><span {...stylex.props(s.date)}><span>{d.getDate()}</span><span {...stylex.props(s.month)}>{d.toLocaleDateString(document.documentElement.lang || 'pt-PT', { month: 'short' }).replace('.', '')}</span></span><span {...stylex.props(s.who)}><Go to={`/eventos/${event.id}`} style={s.name}>{event.name}</Go><Text as="span" kind="muted">{[event.days ? t('Dia por escolher') : clock(event.at), event.place].filter(Boolean).join(' · ')}</Text><Text as="span" kind="small">{event.cancelled ? t('Cancelado') : [plural(event.going, 'pessoa vai', 'pessoas vão'), event.free === 0 && t('Está cheio')].filter(Boolean).join(' · ')}</Text></span>{event.cancelled || event.end < Date.now() ? null : event.days ? <GoButton small variant={event.days.some((k) => k.mine) ? 'secondary' : 'primary'} to={`/eventos/${event.id}`}>{t('Ver os dias')}</GoButton> : <Button small variant={on ? 'secondary' : 'primary'} aria-pressed={on} onClick={() => go.mutate({ id: event.id, state: on ? 'nao' : 'vou' })}>{event.queue ? t('{n}.º à espera', { n: event.queue }) : on ? t('Vou') : event.free === 0 ? t('Esperar vaga') : t('Eu vou')}</Button>}</Line></div></div>;
}

/** De onde vem o som de um vídeo. Leva à página onde estão os outros que o usam. */
export const SoundLink = ({ post, style }: { post: Post; style: stylex.StyleXStyles }) => post.sound ? <Go to={`/som/${post.sound.id}`} style={style}><Icon as={Music} size={15} /><span>{post.sound.music ? t(TRACKS[post.sound.music]?.name ?? 'Música') : post.sound.original ? t('Som original') : t('Som de {name}', { name: post.sound.author.name })}{post.sound.uses > 0 && ` · ${plural(post.sound.uses, 'vídeo com este som', 'vídeos com este som')}`}</span></Go> : null;
/** Tudo o que a publicação leva dentro: texto, multimédia, sondagem, ligação, evento e citação. */
export function PostBody({ post, full, auto }: { post: Post; full?: boolean; auto?: boolean }) {
  const me = useMe(), [shown, setShown] = useState(!post.sensitive || me.settings.sensivel), [all, setAll] = useState(!!full), [other, setOther] = useState<string>(), alone = !post.text.includes('\n') && !post.media.length && !post.link && !post.quote, short = alone && post.text.length < 80, mid = alone && !short && post.text.length < 170, long = post.text.length > 620 || post.text.split('\n').length > 9;
  const two = post.duet !== undefined && (!!post.words || !!post.short), translate = useDo('assist', { done: (r) => setOther(r.text) });
  const foreign = post.lang && post.lang !== document.documentElement.lang.slice(0, 2);
  if (post.locked) return <div {...stylex.props(s.cover)}><Icon as={KeyRound} size={26} /><Text kind="muted">{t('Esta publicação já não está disponível.')}</Text></div>;
  return (
    <>
      {post.text && <p {...stylex.props(s.text, short && s.big, mid && s.mid, long && !all && s.clamp)}><Rich text={other ?? post.text} /></p>}
      {long && !all && <div {...stylex.props(s.block)} style={{ paddingTop: 2 }}><button type="button" onClick={() => setAll(true)} {...stylex.props(s.small)}>{t('Ver mais')}</button></div>}
      {foreign && post.text && <div {...stylex.props(s.block)} style={{ paddingTop: 2 }}><button type="button" onClick={() => (other ? setOther(undefined) : translate.mutate({ do: 'traduzir', post: post.id, text: post.text, lang: document.documentElement.lang.slice(0, 2) }))} {...stylex.props(s.small)}>{other ? t('Ver original') : translate.isPending ? t('A traduzir…') : t('Traduzir')}</button></div>}
      {shown ? <>{post.media.length > 0 && !two && <Gallery media={post.media} auto={auto} sound={borrowed(post)} onSmall={(at) => shrink(post, at, `/p/${post.id}`)} />}{two ? <div {...stylex.props(s.words)}><Duo post={post} playing={false} /></div> : post.words && <div {...stylex.props(s.words)}><Words words={post.words} music={post.music} playing={false} /></div>}{post.sound && <div {...stylex.props(s.block)} style={{ paddingTop: 8 }}><SoundLink post={post} style={s.sound} /></div>}</> : (post.media.length > 0 || post.words) && <div {...stylex.props(s.cover)}><Icon as={EyeOff} size={26} /><Text kind="strong">{t('Pode ser sensível')}</Text><Text kind="muted">{t('Quem publicou, ou a moderação, marcou este conteúdo.')}</Text><Button onClick={() => setShown(true)}>{t('Mostrar')}</Button></div>}
      {post.poll && <Poll id={post.id} poll={post.poll} />}
      {post.link && !post.media.length && <div {...stylex.props(s.block)}><a href={post.link.url} target="_blank" rel="noopener noreferrer nofollow" {...stylex.props(s.frame, s.frameIn)}><span {...stylex.props(s.site)}>{post.link.site}</span><span {...stylex.props(s.title)}>{post.link.title}</span>{post.link.text && <Text as="span" kind="muted">{post.link.text}</Text>}</a></div>}
      {post.event && <div {...stylex.props(s.block)}><EventCard event={post.event} /></div>}
      {post.quote !== undefined && <div {...stylex.props(s.block)}><Quoted post={post.quote} /></div>}
      {post.note && <aside {...stylex.props(s.note)}><Line gap={8}><Icon as={MessageSquareWarning} size={17} /><Text as="span" kind="strong">{t('Contexto da comunidade')}</Text></Line><p>{post.note.text}</p><a href={post.note.source} target="_blank" rel="noopener noreferrer nofollow" {...stylex.props(s.link)}>{t('Ver fonte')}</a></aside>}
    </>
  );
}

function Reactors({ id, onClose }: { id: string; onClose: () => void }) { const { data, error } = useGet('getReactors', { id }); return <Dialog title={t('Reações')} onClose={onClose}>{error ? <Text>{error.message}</Text> : <ul>{data?.map((r) => <Row key={r.person.id} flat to={`/perfil/${r.person.handle}`} lead={<Avatar who={r.person} size={42} />} title={r.person.name} sub={t(REACTION[r.kind][0])} />)}</ul>}</Dialog>; }
export const openReactors = (id: string) => show((close) => <Reactors id={id} onClose={close} />);
function Edits({ post, onClose }: { post: Post; onClose: () => void }) { const { data } = useGet('getEdits', { id: post.id }); return <Dialog title={t('Histórico de edições')} onClose={onClose}><Stack gap={18}><div><Text kind="small">{t('Agora')}</Text><Text>{post.text}</Text></div>{[...data ?? []].reverse().map((e) => <div key={e.at}><Text kind="small">{t('Até {when}', { when: fullDate(e.at) })}</Text><Text>{e.text || t('(sem texto)')}</Text></div>)}</Stack></Dialog>; }
function Notes({ post, onClose }: { post: Post; onClose: () => void }) {
  const { data } = useGet('getNotes', { post: post.id }), rate = useDo('rateNote', { also: ['posts'] }), add = useDo('addNote', { ok: t('Nota enviada. Aparece quando pessoas sem ligação entre si a acharem útil.') });
  const write = async () => { const text = await ask({ title: t('Escrever uma nota'), text: t('Acrescenta um facto que falta, sem opinião.'), field: { label: t('Nota'), max: 500, min: 20, long: true }, yes: t('Continuar') }); if (!text) return; const source = await ask({ title: t('Qual é a fonte?'), text: t('Uma nota sem fonte não ajuda ninguém.'), field: { label: t('Endereço da fonte'), type: 'url', min: 8, max: 600 }, yes: t('Enviar nota') }); if (source) add.mutate({ post: post.id, text, source }); };
  return <Dialog title={t('Notas da comunidade')} onClose={onClose} foot={<Button variant="primary" icon={PenLine} onClick={write}>{t('Escrever nota')}</Button>}><Stack gap={18}><Text kind="muted">{t('Uma nota só aparece na publicação quando pessoas que não são amigas entre si concordam que ajuda.')}</Text>{data?.map((n) => <Stack key={n.id} gap={6}><Line gap={8} wrap><Tag blue={n.state === 'visivel'}>{t(n.state === 'visivel' ? 'Visível' : n.state === 'recusada' ? 'Recusada' : 'Em avaliação')}</Tag><Text as="span" kind="small">{t('{n} de {total} acham útil', { n: n.useful, total: n.total })}</Text></Line><Text>{n.text}</Text><a href={n.source} target="_blank" rel="noopener noreferrer nofollow" {...stylex.props(s.link)}>{n.source}</a>{!n.mine && <Line gap={8}><Button small aria-pressed={n.vote === 'sim'} onClick={() => rate.mutate({ id: n.id, on: true })}>{n.vote === 'sim' ? t('Achaste útil') : t('É útil')}</Button><Button small aria-pressed={n.vote === 'nao'} onClick={() => rate.mutate({ id: n.id, on: false })}>{n.vote === 'nao' ? t('Achaste que não ajuda') : t('Não ajuda')}</Button></Line>}</Stack>)}{data && !data.length && <Text>{t('Ainda não há notas nesta publicação.')}</Text>}</Stack></Dialog>;
}
function Boxes({ post, onClose }: { post: Post; onClose: () => void }) {
  const { data } = useGet('getBoxes'), make = useDo('saveBox', { done: (b) => { keepPost(post, true, b.id); toast(t('Guardado na nova coleção.')); onClose(); } });
  return <Dialog title={t('Guardar em…')} onClose={onClose} foot={<Button icon={BookmarkPlus} onClick={async () => { const name = await ask({ title: t('Nova coleção'), field: { label: t('Nome'), max: 40, min: 1 }, yes: t('Criar') }); if (name) make.mutate({ name }); }}>{t('Nova coleção')}</Button>}><ul><Row flat title={t('Guardados')} sub={t('Sem coleção')} onClick={() => { keepPost(post, true); onClose(); }} />{data?.map((b) => <Row key={b.id} flat title={b.name} sub={plural(b.count, 'publicação', 'publicações')} onClick={() => { keepPost(post, true, b.id); toast(t('Guardado em {name}.', { name: b.name })); onClose(); }} />)}</ul></Dialog>;
}

/** Ações de uma publicação, conforme quem a vê. */
export function usePostMenu(p: Post): () => Items {
  const me = useMe(), navigate = useNavigate(), mine = p.author.id === me.id, inside = mine || p.co.some((x) => x.id === me.id), set = useDo('setPost', { also: ['people'] }), del = useDo('deletePost', { ok: t('Publicação apagada.'), also: ['people'] }), edit = useDo('editPost'), bond = useDo('setLink', { also: ['posts'] }), untag = useDo('untag', { ok: t('Já não apareces nesta publicação.') });
  const act = (what: Parameters<typeof set.mutate>[0]['do'], ok: string) => ({ run: () => set.mutate({ id: p.id, do: what }, { onSuccess: () => toast(ok) }) });
  return () => [
    mine && p.status === 'publicado' && !p.short && { label: p.chain ? t('Continuar o fio') : t('Continuar num fio'), note: p.chain ? undefined : t('Junta outra parte a esta publicação'), icon: ScrollText, run: () => openComposer('texto', { after: p }) },
    p.canDuet && { label: t('Fazer um dueto'), note: t('O teu vídeo ao lado deste'), icon: Columns2, run: () => openComposer('frases', { duet: p }) }, p.sound && (p.canDuet || !p.sound.original) && { label: t('Usar este som'), icon: Music, run: () => openComposer('frases', { sound: p }) },
    joined.get()?.talk && (p.words || p.media.some((m) => m.kind === 'video')) && { label: t('Ver em conjunto na chamada'), icon: Clapperboard, run: () => { const at = joined.get()!; fire('watchTogether', { id: at.id, post: p.id, playing: true, pos: 0 }); joined.set({ ...at, small: false }); } },
    mine && { label: t('Editar'), icon: PenLine, run: () => openComposer('texto', { edit: p }) },
    mine && p.status === 'publicado' && (p.pinned ? { label: t('Soltar do perfil'), icon: PinOff, ...act('desafixar', t('Já não está fixada.')) } : { label: t('Fixar no perfil'), icon: Pin, ...act('fixar', t('Fixada no teu perfil.')) }),
    mine && { label: p.canComment ? t('Quem pode comentar') : t('Permitir comentários'), icon: MessageCircleOff, run: () => show((close) => <Dialog title={t('Quem pode comentar')} onClose={close}><ul>{([['todos', t('Todos os que veem')], ['amigos', t('Amigos')], ['mencionados', t('Só quem mencionei')], ['ninguem', t('Ninguém')]] as const).map(([v, label]) => <Row key={v} flat title={label} onClick={() => { edit.mutate({ id: p.id, comments: v }, { onSuccess: () => toast(t('Guardado.')) }); close(); }} />)}</ul></Dialog>) },
    mine && { label: p.likes === null ? t('Mostrar reações') : t('Esconder o número de reações'), icon: Heart, run: () => edit.mutate({ id: p.id, hideCounts: p.likes !== null }) },
    mine && p.status === 'publicado' && { label: t('Arquivar'), icon: Archive, ...act('arquivar', t('Arquivada. Só tu a vês.')) },
    mine && (p.status === 'arquivado' || p.status === 'rascunho' || p.status === 'agendado') && { label: t('Publicar agora'), icon: SendHorizontal, ...act('publicar', t('Publicada.')) },
    { label: t('Copiar ligação'), icon: Copy, run: () => void copy(linkOf(p)).then((ok) => toast(ok ? t('Ligação copiada.') : linkOf(p))) },
    { label: t('Guardar numa coleção'), icon: BookmarkPlus, run: () => show((close) => <Boxes post={p} onClose={close} />) },
    p.why.length > 0 && { label: t('Porque estou a ver isto?'), icon: Info, run: () => show((close) => <Dialog title={t('Porque estás a ver isto')} onClose={close} foot={<Button variant="primary" onClick={() => { close(); void navigate('/definicoes/feed'); }}>{t('Afinar o meu feed')}</Button>}><ul>{p.why.map((w) => <Row key={w} flat title={w} />)}</ul></Dialog>) },
    !mine && { label: t('Não me interessa'), icon: ThumbsDown, run: () => { fire('notInterested', { id: p.id }); toast(t('Vais ver menos coisas destas.'), { action: { label: t('Anular'), run: () => { fire('notInterested', { id: p.id, undo: true }); touch('posts'); } } }); } },
    !mine && { label: t('Silenciar {name}', { name: firstName(p.author.name) }), note: t('Deixas de ver o que publica, sem que saiba'), icon: VolumeX, run: () => bond.mutate({ who: p.author.id, kind: 'silencia', on: true }, { onSuccess: () => toast(t('Silenciado. Podes desfazer nas definições.')) }) },
    !mine && (p.co.some((x) => x.id === me.id) || p.media.some((m) => m.people?.some((x) => x.person.id === me.id))) && { label: t('Retirar o meu nome'), icon: UserRound, run: () => untag.mutate({ id: p.id }) },
    p.audience === 'publico' && !p.locked && { label: t('Notas da comunidade'), icon: MessageSquareWarning, run: () => show((close) => <Notes post={p} onClose={close} />) },
    p.group && p.canModerate && (p.pinned ? { label: t('Soltar do topo da comunidade'), icon: PinOff, ...act('soltarDoGrupo', t('Já não está no topo.')) } : { label: t('Fixar no topo da comunidade'), icon: Pin, ...act('fixarNoGrupo', t('Fixada no topo.')) }),
    inside || !p.group ? false : p.canModerate && { label: t('Retirar da comunidade'), icon: Ban, danger: true, run: async () => { if (await ask({ title: t('Retirar esta publicação?'), text: t('Quem publicou é avisado.'), yes: t('Retirar'), danger: true })) del.mutate({ id: p.id }); } },
    !mine && { label: t('Denunciar'), icon: Flag, danger: true, run: () => openReport('publicacao', p.id) },
    mine && { label: t('Apagar'), icon: Trash2, danger: true, run: async () => { if (await ask({ title: t('Apagar publicação?'), text: t('Desaparece para todos, com os comentários e as reações. Não dá para desfazer.'), yes: t('Apagar'), danger: true })) del.mutate({ id: p.id }); } },
  ];
}

/** Botão de reação: um toque dá gosto; manter premido, ou parar em cima, mostra as outras. */
export function ReactButton({ post, look, bare }: { post: Post; look?: stylex.StyleXStyles; bare?: boolean }) {
  const [open, setOpen] = useState(false), [beat, setBeat] = useState(false), hold = useRef<ReturnType<typeof setTimeout>>(undefined), long = useRef(false), [label, icon] = REACTION[post.mine ?? 'gosto'];
  const give = (k?: Reaction) => { setOpen(false); setBeat(!!k); reactTo(post, k); if (k) navigator.vibrate?.(8); };
  return (
    <span style={{ display: 'contents' }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') { clearTimeout(hold.current); hold.current = setTimeout(() => setOpen(false), 280); } }} onPointerEnter={() => clearTimeout(hold.current)} onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); } }} onBlur={(e) => { if (open && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      {open && <span role="group" aria-label={t('Reações')} {...stylex.props(s.picker)}>{KINDS.map((k) => <button key={k} type="button" aria-label={t(REACTION[k][0])} title={t(REACTION[k][0])} aria-pressed={post.mine === k} onClick={() => give(post.mine === k ? undefined : k)} {...stylex.props(s.react, post.mine === k && s.reactOn)}><Icon as={REACTION[k][1]} size={24} /></button>)}</span>}
      <button type="button" aria-pressed={!!post.mine} aria-label={t(label)} title={bare ? undefined : t(label)} aria-haspopup="true" {...stylex.props(look ?? s.act, !!post.mine && s.loved)}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') { clearTimeout(hold.current); hold.current = setTimeout(() => setOpen(true), 550); } }} onPointerDown={(e) => { long.current = false; if (e.pointerType !== 'mouse') hold.current = setTimeout(() => { long.current = true; setOpen(true); navigator.vibrate?.(12); }, 380); }} onPointerUp={(e) => { if (e.pointerType !== 'mouse') clearTimeout(hold.current); }} onPointerCancel={() => clearTimeout(hold.current)} onContextMenu={(e) => { if (long.current) e.preventDefault(); }}
        onKeyDown={(e) => { if (e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); } }} onClick={() => { clearTimeout(hold.current); if (!long.current) give(post.mine ? undefined : 'gosto'); }}>
        {!post.mine || post.mine === 'gosto' ? <span key="gosto" {...stylex.props(beat && !!post.mine && s.throb)}><LiquidHeart on={!!post.mine} size={bare ? 28 : 20} /></span> : <span key={post.mine} {...stylex.props(beat && s.pop)}><Icon as={icon} size={bare ? 28 : 20} /></span>}{!bare && !!post.likes && count(post.likes)}
      </button>
    </span>
  );
}

export function RepostMenu({ post, look, bare }: { post: Post; look?: stylex.StyleXStyles; bare?: boolean }) {
  const go = useDo('repost', { also: ['people'] }), can = post.audience === 'publico' && !post.price;
  if (!can) return bare ? null : <button type="button" disabled title={t('Só dá para republicar publicações públicas')} {...stylex.props(s.act)} style={{ opacity: 0.5 }}><Icon as={Repeat2} size={20} /><Sr>{t('Republicar')}</Sr></button>;
  return <Menu label={t('Republicar')} items={[{ label: post.reposted ? t('Desfazer republicação') : t('Republicar'), note: post.reposted ? undefined : t('Quem te segue vê-a já'), icon: Repeat2, run: () => go.mutate({ id: post.id, on: !post.reposted }, { onSuccess: () => toast(post.reposted ? t('Republicação desfeita.') : t('Republicada.')) }) }, { label: t('Citar'), note: t('Republica com as tuas palavras'), icon: Quote, run: () => openComposer('texto', { quote: post }) }]} trigger={(open, on) => <button type="button" aria-haspopup="menu" aria-expanded={on} aria-label={post.reposted ? t('Republicado') : t('Republicar')} title={t('Republicar')} onClick={open} {...stylex.props(look ?? s.act, post.reposted && s.spread)}><Icon as={Repeat2} size={bare ? 28 : 20} />{!bare && post.reposts > 0 && count(post.reposts)}</button>} />;
}

/** “Beatriz Sá e mais 2”, ou “Tu e mais 3” quando também reagiste. */
function Liked({ post, friend }: { post: Post; friend: string | undefined }) {
  const lead = post.mine ? t('Tu') : friend, rest = (post.likes ?? 0) - 1;
  return lead ? <span><strong {...stylex.props(s.strong)}>{lead}</strong>{rest > 0 && ` ${t('e mais {n}', { n: count(rest) })}`}</span> : <span>{plural(post.likes ?? 0, 'reação', 'reações')}</span>;
}
export const PostCard = memo(function PostCard({ post: outer, full, chained }: { post: Post; full?: boolean; /** Dentro de um fio: `true` se houver mais por baixo. */ chained?: boolean }) {
  const p = outer.repostOf ?? outer, me = useMe(), ref = useRef<HTMLElement>(null), [open, setOpen] = useState(!!full), [write, setWrite] = useState(false), [loved, setLoved] = useState(0), first = p.top[0], friend = p.friendsWho[0], menu = usePostMenu(p), co = useDo('answerCo'), follow = useDo('follow', { also: ['posts'] }), kinds = topKinds(p.counts);
  useSeen(ref, p.id, p.author.id !== me.id);
  if (outer.repostOf === null) return <Card as="article"><div {...stylex.props(s.lead)} style={{ paddingBottom: 14 }}><Icon as={Repeat2} size={16} />{t('{name} republicou algo que já não está disponível', { name: outer.author.name })}</div></Card>;
  const [label, icon] = AUDIENCE[p.audience], Aud = p.group ? UsersRound : icon;
  return (
    <article ref={ref} aria-label={t('Publicação de {name}', { name: p.author.name })} style={{ display: 'contents' }}>
      <Card as="div" style={[s.card, full && s.sheet, chained && s.chained]} {...(full && { 'data-ficha': '' })}>{chained && <span aria-hidden {...stylex.props(s.rope)} />}
        {outer.repostOf && <Go to={`/perfil/${outer.author.handle}`} style={s.lead}><Icon as={Repeat2} size={16} />{outer.author.id === me.id ? t('Republicaste') : t('{name} republicou', { name: outer.author.name })}</Go>}
        {p.pinned && !outer.repostOf && <div {...stylex.props(s.lead)}><Icon as={Pin} size={15} />{t('Fixada')}</div>}
        {p.status !== 'publicado' && <div {...stylex.props(s.lead)}><Icon as={p.status === 'agendado' ? Clock : Archive} size={15} />{p.status === 'agendado' ? t('Sai {when}', { when: fullDate(p.at) }) : t({ rascunho: 'Rascunho', arquivado: 'Arquivada', pendente: 'À espera de aprovação', removido: 'Removida pela moderação', publicado: '' }[p.status])}{p.reason && ` · ${p.reason}`}</div>}
        {p.status === 'pendente' && p.canModerate && <Line gap={8} style={s.lead}><Button small variant="primary" onClick={() => fire('setPost', { id: p.id, do: 'aprovar' })}>{t('Aprovar')}</Button><Button small onClick={() => fire('setPost', { id: p.id, do: 'recusar' })}>{t('Recusar')}</Button></Line>}
        <header {...stylex.props(s.head, (!!outer.repostOf || p.pinned) && s.headIn)}>
          <Go to={`/perfil/${p.author.handle}`} aria-label={t('Perfil de {name}', { name: p.author.name })}><Avatar who={p.author} size={44} presence /></Go>
          <div {...stylex.props(s.who)}>
            <Go to={`/perfil/${p.author.handle}`} style={s.name}>{p.author.name}</Go><Verified on={p.author.verified} />{p.co.map((x, i) => <span key={x.id}> {i === p.co.length - 1 ? t('e') : ','} <Go to={`/perfil/${x.handle}`} style={s.name}>{x.name}</Go></span>)}{p.author.id !== me.id && p.author.friendship !== 'amigo' && !p.author.following && <> <span aria-hidden>·</span> <button type="button" aria-label={t('Seguir {name}', { name: p.author.name })} disabled={follow.isPending} onClick={() => follow.mutate({ who: p.author.id, on: true }, { onSuccess: () => toast(t('Estás a seguir {name}.', { name: firstName(p.author.name) })) })} {...stylex.props(s.follow, reach)}>{t('Seguir')}</button></>}
            <div {...stylex.props(s.meta)}>
              {<Go to={`/p/${p.id}`} title={fullDate(p.at)} style={[s.plainLink, reach]}>{ago(p.at)}</Go>}
              {p.edited && <><span aria-hidden>·</span><button type="button" onClick={() => show((close) => <Edits post={p} onClose={close} />)} {...stylex.props(s.plainLink)}>{t('editada')}</button></>}
              <span aria-hidden>·</span>{p.group ? <Go to={`/grupos/${p.group.id}`} style={[s.link, reach]}>{p.group.name}</Go> : <span role="img" aria-label={t(label)} title={t(label)}><Icon as={Aud} size={13} /></span>}
              {p.place && <><span aria-hidden>·</span><span>{p.place}</span></>}{p.chain && chained !== undefined && <><span aria-hidden>·</span><span>{t('{n} de {total}', { n: p.chain.n + 1, total: p.chain.total })}</span></>}
            </div>
          </div>
          <span {...stylex.props(s.end)}><Menu label={t('Mais opções')} items={menu} /></span>
        </header>
        <div onDoubleClick={(e) => { if (p.status !== 'publicado' || !matchMedia('(hover: none)').matches || (e.target as HTMLElement).closest('a, button, input, textarea, video')) return; setLoved(loved + 1); navigator.vibrate?.(8); if (!p.mine) reactTo(p, 'gosto'); }} {...stylex.props(s.body)}>{loved > 0 && <span key={loved} aria-hidden {...stylex.props(s.burst)}><Icon as={Heart} size={96} filled /></span>}
          {p.daily && <div {...stylex.props(s.tags)}><Text as="span" kind="small">{t('Pergunta do dia')}: {t(p.daily.text)}</Text></div>}
          {(p.question || p.ai) && <div {...stylex.props(s.tags)}>{p.question && <Tag>{t('Pergunta')}</Tag>}{p.ai && <Tag icon={Sparkles}>{t('Feito com IA')}</Tag>}</div>}
          <PostBody post={p} full={full} auto={me.settings.autoplay} />{p.chain && chained === undefined && <div {...stylex.props(s.block)} style={{ paddingTop: 6 }}><Go to={`/p/${p.id}`} style={[s.link, s.thread]}><Icon as={ScrollText} size={17} />{p.chain.n ? t('Parte {n} de {total}. Ver o fio', { n: p.chain.n + 1, total: p.chain.total }) : t('Ver o fio · {n}', { n: plural(p.chain.total, 'parte', 'partes') })}</Go></div>}
        {p.coAsked && <div {...stylex.props(s.note)}><Text kind="strong">{t('{name} convidou-te para assinar esta publicação', { name: firstName(p.author.name) })}</Text><Line gap={8}><Button small variant="primary" onClick={() => co.mutate({ id: p.id, on: true })}>{t('Aceitar')}</Button><Button small onClick={() => co.mutate({ id: p.id, on: false })}>{t('Recusar')}</Button></Line></div>}
        <div {...stylex.props(s.bar)}>
          {p.status === 'publicado' && <>
            <ReactButton post={p} />
            <button type="button" data-comentar aria-label={t('Comentar')} title={t('Comentar')} aria-expanded={open} onClick={() => { setWrite(true); setOpen(!open); }} {...stylex.props(s.act)}><Icon as={MessageCircle} size={20} />{p.commentCount > 0 && count(p.commentCount)}</button>
            <RepostMenu post={p} />
            <button type="button" aria-label={t('Enviar')} title={t('Enviar')} onClick={() => openShare(p)} {...stylex.props(s.act)}><Icon as={SendHorizontal} size={20} /></button>
            <span {...stylex.props(s.spacer)} />
            <button type="button" aria-pressed={p.saved} aria-label={p.saved ? t('Retirar dos guardados') : t('Guardar')} title={t('Guardar')} onClick={() => keepPost(p, !p.saved)} {...stylex.props(s.act, p.saved && s.kept)}><Icon as={Bookmark} size={20} filled={p.saved} /></button>
          </>}
        </div>
        {(!!p.likes || (p.likes === null && p.mine) || (p.author.id === me.id && p.views > 0)) && <div {...stylex.props(s.social)}>
          {p.likes === null ? p.mine && <span {...stylex.props(s.who2)}>{t('Reações escondidas')}</span> : p.likes > 0 && <button type="button" aria-label={t('Ver reações')} onClick={() => openReactors(p.id)} {...stylex.props(s.who2)}><Faces who={p.friendsWho} /><span {...stylex.props(s.kinds)}>{kinds.map((k) => <Icon key={k} as={REACTION[k][1]} size={15} filled={k === 'gosto'} />)}</span><Liked post={p} friend={friend?.name} /></button>}
          <span {...stylex.props(s.spacer)} />
          {p.author.id === me.id && p.views > 0 && <span title={plural(p.views, 'visualização', 'visualizações')} {...stylex.props(s.countButton)}><Icon as={ChartNoAxesColumn} size={15} />{count(p.views)}<Sr>{t('visualizações')}</Sr></span>}
        </div>}
        {!open && first && p.status === 'publicado' && <button type="button" aria-expanded={false} onClick={() => { setWrite(false); setOpen(true); ref.current?.querySelector<HTMLElement>('[data-comentar]')?.focus({ preventScroll: true }); }} {...stylex.props(s.peek)}><Avatar who={first.author} size={32} /><span><span {...stylex.props(s.said)}><strong>{first.author.name}</strong><span {...stylex.props(s.saidText)}>{first.text || t('Enviou um anexo')}</span></span>{p.commentCount > 1 && <span {...stylex.props(s.more)}>{t('Ver os {n} comentários', { n: count(p.commentCount) })}</span>}</span></button>}
        {!open && p.canComment && p.status === 'publicado' && <button type="button" onClick={() => { setWrite(true); setOpen(true); }} {...stylex.props(s.invite)}><Avatar who={me} size={32} /><span {...stylex.props(s.inviteBox)}>{p.commentCount ? t('Escreve um comentário') : t('Sê a primeira pessoa a comentar')}</span></button>}
        {open && p.status === 'publicado' && <Comments post={p} focus={write && !full} />}</div>
      </Card>
    </article>
  );
});
