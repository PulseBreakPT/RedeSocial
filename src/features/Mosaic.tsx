// Mosaico do Explorar. Sem fotografias, é a escrita que enche o azulejo: cada publicação é um cartaz.
import * as stylex from '@stylexjs/stylex';
import { CalendarDays, ChartNoAxesColumn, CircleHelp, Clapperboard, Heart, Images, MessageCircle } from 'lucide-react';
import type { Post } from '../../core/types';
import { t } from '../lib/i18n';
import { clip, count, firstName, plural } from '../lib/util';
import { bp, c, font } from '../theme/tokens.stylex';
import { Avatar, Go, Icon, PAPERS } from '../ui/controls';
import { Photo } from '../ui/media';
import { Rail } from './people';

const s = stylex.create({
  grid: { display: 'grid', gridTemplateColumns: { default: 'repeat(3, minmax(0, 1fr))', [bp.phone]: 'repeat(2, minmax(0, 1fr))' }, gridAutoRows: { default: 204, [bp.phone]: 184 }, gridAutoFlow: 'dense', gap: { default: 10, [bp.phone]: 8 }, paddingInline: { default: 24, [bp.phone]: 16 }, paddingBottom: 24 },
  big: { gridColumn: 'span 2', gridRow: { default: 'span 2', [bp.phone]: 'span 1' } }, wide: { gridColumn: 'span 2' },
  tile: { position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10, width: '100%', height: '100%', padding: 16, borderRadius: 16, transitionProperty: 'scale', transitionDuration: '200ms', scale: { default: null, ':active': 0.98 }, outlineWidth: { default: 0, ':focus-visible': 3 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 },
  calm: { backgroundColor: c.hover, color: c.ink }, deck: { backgroundColor: c.deck, color: '#ffffff', boxShadow: `inset 0 0 0 1px ${c.deck2}` }, line: { boxShadow: `inset 0 0 0 1px ${c.edge}`, color: c.ink },
  text: { fontFamily: font.big, fontSize: { default: 17, [bp.phone]: 16 }, fontWeight: 700, lineHeight: 1.25, letterSpacing: '-.03em', overflowWrap: 'anywhere', paddingRight: 22, paddingBottom: '.12em', display: '-webkit-box', WebkitLineClamp: 5, WebkitBoxOrient: 'vertical', overflow: 'hidden' }, long: { fontSize: 15, fontWeight: 600, letterSpacing: '-.015em', lineHeight: 1.35 }, bigText: { fontSize: { default: 34, [bp.phone]: 22 }, lineHeight: 1.15, letterSpacing: '-.05em', WebkitLineClamp: { default: 6, [bp.phone]: 4 } }, wideText: { fontSize: { default: 26, [bp.phone]: 20 }, lineHeight: 1.18, letterSpacing: '-.045em' }, huge: { fontSize: { default: 44, [bp.phone]: 25 } },
  // O destaque traz a sondagem à vista: convida a entrar e votar.
  poll: { position: 'relative', flexGrow: 1, display: { default: 'grid', [bp.phone]: 'none' }, alignContent: 'end', gap: 6 }, option: { paddingBlock: 9, paddingInline: 14, borderRadius: 10, fontSize: 14, fontWeight: 600, backgroundColor: c.deck2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  photo: { position: 'absolute', inset: 0 }, shade: { position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(transparent 45%, #131112cc)' }, onPhoto: { color: '#ffffff' },
  kind: { position: 'absolute', top: 14, right: 14, opacity: 0.75 }, foot: { position: 'relative', display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 650 }, name: { flexGrow: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, n: { display: 'inline-flex', alignItems: 'center', gap: 4, fontVariantNumeric: 'tabular-nums' },
  trend: { display: 'grid', alignContent: 'space-between', gap: 18, height: '100%', minWidth: 138, padding: 14, borderRadius: 14, backgroundColor: { default: c.inset, ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 }, item: { flexShrink: 0, scrollSnapAlign: 'start' },
  tag: { fontFamily: font.big, fontSize: 18, fontWeight: 700, letterSpacing: '-.035em', lineHeight: 1.2 }, tagSub: { color: c.muted, fontSize: 13 },
});
const kindOf = (p: Post) => p.short || p.words || p.media[0]?.kind === 'video' ? Clapperboard : p.media.length > 1 ? Images : p.poll ? ChartNoAxesColumn : p.event ? CalendarDays : p.question ? CircleHelp : undefined;
function Tile({ post, at, to }: { post: Post; at: number; to: string }) {
  const photo = post.media.find((m) => m.kind === 'foto'), text = post.text || post.words?.lines[0] || post.event?.name || t('Publicação de {name}', { name: post.author.name }), kind = kindOf(post), big = at === 0;
  return <li {...stylex.props(big ? s.big : at % 7 === 5 && s.wide)}>
    <Go to={to} aria-label={`${post.author.name}: ${clip(text, 120)}`} data-mar={big && !photo && !post.words ? '' : undefined} style={[s.tile, photo ? s.onPhoto : post.words ? PAPERS[post.words.tone] ?? PAPERS[0] : big || at % 7 === 4 ? s.deck : at % 3 === 2 ? s.line : s.calm]}>
      {photo && <><span {...stylex.props(s.photo)}><Photo id={photo.id} filter={photo.filter} /></span><span {...stylex.props(s.shade)} /></>}
      {photo ? <span /> : <span {...stylex.props(s.text, big ? [s.bigText, text.length < 60 && s.huge] : at % 7 === 5 ? s.wideText : text.length > 90 && s.long)}>{text}</span>}
      {big && !photo && post.poll && <span {...stylex.props(s.poll)}>{post.poll.options.slice(0, 3).map((o) => <span key={o.id} {...stylex.props(s.option)}>{o.label}</span>)}</span>}
      {kind && <span {...stylex.props(s.kind)}><Icon as={kind} size={18} /></span>}
      <span {...stylex.props(s.foot)}><Avatar who={post.author} size={26} /><span {...stylex.props(s.name)}>{firstName(post.author.name)}</span>{!!post.likes && <span {...stylex.props(s.n)}><Icon as={Heart} size={15} />{count(post.likes)}</span>}{post.commentCount > 0 && <span {...stylex.props(s.n)}><Icon as={MessageCircle} size={15} />{count(post.commentCount)}</span>}</span>
    </Go>
  </li>;
}
export const Mosaic = ({ posts, to = (p) => `/p/${p.id}` }: { posts: Post[]; to?: (p: Post) => string }) => <ul {...stylex.props(s.grid)}>{posts.map((p, i) => <Tile key={p.id} post={p} at={i} to={to(p)} />)}</ul>;
/** Etiquetas em alta, em fila. */
export const TrendRail = ({ trends }: { trends: { tag: string; posts: number }[] }) => <Rail>{trends.slice(0, 10).map((x) => <li key={x.tag} {...stylex.props(s.item)}><Go to={`/etiqueta/${encodeURIComponent(x.tag)}`} style={s.trend}><span {...stylex.props(s.tag)}>#{x.tag}</span><span {...stylex.props(s.tagSub)}>{plural(x.posts, 'publicação', 'publicações')}</span></Go></li>)}</Rail>;
