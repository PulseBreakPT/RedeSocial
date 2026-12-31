// Mosaico do Explorar. Sem fotografias, é a escrita que enche o azulejo: cada publicação é um cartaz.
import * as stylex from '@stylexjs/stylex';
import { CalendarDays, ChartNoAxesColumn, CircleHelp, Clapperboard, EyeOff, Heart, Images, MessageCircle } from 'lucide-react';
import { useId, type CSSProperties } from 'react';
import type { Post } from '../../core/types';
import { t } from '../lib/i18n';
import { saving } from '../lib/prefs';
import { clip, count, firstName } from '../lib/util';
import { bp, c, font } from '../theme/tokens.stylex';
import { Avatar, Go, Icon, PAPERS } from '../ui/controls';
import { Photo } from '../ui/media';

const s = stylex.create({
  grid: { display: 'grid', gridTemplateColumns: { default: 'repeat(3, minmax(0, 1fr))', [bp.phone]: 'repeat(2, minmax(0, 1fr))' }, gridAutoRows: { default: 204, [bp.phone]: 184 }, gridAutoFlow: 'dense', gap: { default: 12, [bp.phone]: 8 }, paddingInline: { default: 24, [bp.phone]: 16 }, paddingBottom: 24 },
  low: { gridAutoRows: { default: 148, [bp.phone]: 172 } }, few: { WebkitLineClamp: 4 }, big: { gridRow: { default: 'span 2', [bp.phone]: 'span 1' } }, cell: { gridColumn: { default: 'span var(--c3)', [bp.phone]: 'span var(--c2)' } },
  tile: { position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12, width: '100%', height: '100%', padding: 16, borderRadius: 16, transitionProperty: 'scale', transitionDuration: '320ms', scale: { default: null, ':active': 0.98 }, outlineWidth: { default: 0, ':focus-visible': 3 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 },
  calm: { backgroundColor: c.hover, color: c.ink }, deck: { backgroundColor: c.deck, color: c.ink, boxShadow: `inset 0 0 0 1px ${c.deck3}` },
  text: { fontFamily: font.big, fontSize: { default: 16, [bp.phone]: 16 }, fontWeight: 700, lineHeight: 1.25, letterSpacing: '-.03em', overflowWrap: 'anywhere', paddingRight: 20, paddingBottom: '.12em', display: '-webkit-box', WebkitLineClamp: 5, WebkitBoxOrient: 'vertical', overflow: 'hidden' }, long: { fontSize: 16, fontWeight: 600, letterSpacing: '-.015em', lineHeight: 1.35 }, bigText: { fontSize: { default: 20, [bp.phone]: 16 }, lineHeight: 1.35, letterSpacing: '-.03em', WebkitLineClamp: { default: 6, [bp.phone]: 4 } }, wideText: { fontSize: { default: 20, [bp.phone]: 16 }, lineHeight: 1.2, letterSpacing: '-.045em' }, huge: { fontSize: { default: 31, [bp.phone]: 20 } }, brief: { fontSize: { default: 20, [bp.phone]: 16 }, lineHeight: 1.2, letterSpacing: '-.04em' }, broad: { fontSize: { default: 25, [bp.phone]: 20 }, lineHeight: 1.15 }, tall: { fontSize: { default: 25, [bp.phone]: 20 }, lineHeight: 1.25 }, close: { fontSize: { default: 16, [bp.phone]: 16 }, lineHeight: 1.2 },
  // O destaque traz a sondagem à vista: convida a entrar e votar.
  poll: { position: 'relative', flexGrow: 1, display: { default: 'grid', [bp.phone]: 'none' }, alignContent: 'end', gap: 8 }, option: { paddingBlock: 8, paddingInline: 14, borderRadius: 12, fontSize: 14, fontWeight: 600, backgroundColor: c.deck2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  photo: { position: 'absolute', inset: 0 }, shade: { position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(transparent 35%, #0f1117b3 70%, #0f1117e6)' }, onPhoto: { color: '#ffffff' }, chip: { top: 8, right: 8, padding: 4, borderRadius: 8, opacity: 1, backgroundColor: '#0f1117b3' },
  kind: { position: 'absolute', top: 14, right: 14, opacity: 0.75 }, foot: { position: 'relative', display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }, name: { flexGrow: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, n: { display: 'inline-flex', alignItems: 'center', gap: 4, fontVariantNumeric: 'tabular-nums' },
});
const kindOf = (p: Post) => p.short || p.words || p.media[0]?.kind === 'video' ? Clapperboard : p.media.length > 1 ? Images : p.poll ? ChartNoAxesColumn : p.event ? CalendarDays : p.question ? CircleHelp : undefined;
/** Quantas casas ocupa cada azulejo, para não ficar nenhuma por encher com `cols` colunas: os largos só entram onde cabem e o último fecha a fila. */
export const spans = (n: number, cols: number) => {
  if (n < 3) return Array.from({ length: n }, () => cols);
  // Com três colunas, os dois primeiros a seguir ao destaque ficam ao lado dele.
  const list = cols === 3 ? [2, 1, 1] : [2]; let at = 0;
  for (let i = list.length; i < n; i++) { const left = cols - at, take = i === n - 1 ? left : i % 7 === 5 && left > 1 ? 2 : 1; list.push(take); at = (at + take) % cols; }
  return list;
};
/** Todos do mesmo tamanho, e o último fecha a fila. */
const even = (n: number, cols: number) => Array.from({ length: n }, (_, i) => (i === n - 1 ? cols - (i % cols) : 1));
function Tile({ post, at, to, c3, c2, illustrate, lead }: { /** O primeiro vem em grande. */ lead: boolean; illustrate: boolean; post: Post; at: number; to: string; /** Casas que ocupa com três colunas, e com duas no telemóvel. */ c3: number; c2: number }) {
  // O que pode incomodar vem tapado, tal como na lista: nem imagem, nem descrição, nem texto.
  const shut = post.sensitive, photo = shut ? undefined : post.media.find((m) => m.kind === 'foto'), alt = photo?.alt?.trim(), descriptionId = useId(), text = shut ? post.warn || t('Pode incomodar alguém') : post.text || post.words?.lines[0] || post.event?.name || alt || t('Publicação de {name}', { name: post.author.name }), name = clip(text, 120), kind = shut ? EyeOff : kindOf(post), big = at === 0 && lead;
  const kindOfTile = shut ? 'tapado' : photo ? 'foto' : post.words ? 'palavras' : post.poll ? 'sondagem' : 'texto';
  const picture = big && illustrate && kindOfTile === 'texto' && !post.media.length && !kind && !saving();
  return <li {...stylex.props(s.cell, big && c3 < 3 && s.big)} style={{ '--c3': c3, '--c2': c2 } as CSSProperties}>
    <Go to={to} data-azulejo={kindOfTile} data-ilustrar={picture || undefined} aria-label={`${post.author.name}: ${name}`} aria-describedby={alt && alt !== name ? descriptionId : undefined} data-mar={photo || shut ? undefined : post.words ? 'capa' : big ? '' : undefined} style={[s.tile, photo ? s.onPhoto : shut ? s.calm : post.words ? PAPERS[post.words.tone] ?? PAPERS[0] : big ? s.deck : s.calm]}>
      {alt && alt !== name && <span id={descriptionId} hidden>{alt}</span>}
      {photo && <><span {...stylex.props(s.photo)}><Photo id={photo.id} alt={alt} filter={photo.filter} /></span><span {...stylex.props(s.shade)} /></>}
      {photo ? <span /> : <span data-excerto {...stylex.props(s.text, big ? [s.bigText, text.length < 60 ? s.huge : text.length < 130 && s.tall] : c3 > 1 ? [s.wideText, text.length < 70 && s.broad] : c2 > 1 && text.length < 80 ? s.close : text.length > 90 ? s.long : text.length < 45 && s.brief, !lead && s.few)}>{text}</span>}
      {big && !photo && !shut && post.poll && <span {...stylex.props(s.poll)}>{post.poll.options.slice(0, 3).map((o) => <span key={o.id} {...stylex.props(s.option)}>{o.label}</span>)}</span>}
      {kind && <span {...stylex.props(s.kind, !!photo && s.chip)}><Icon as={kind} size={18} /></span>}
      <span data-autor-azulejo {...stylex.props(s.foot)}><Avatar who={post.author} size={24} /><span {...stylex.props(s.name)}>{firstName(post.author.name)}</span>{!!post.likes && <span {...stylex.props(s.n)}><Icon as={Heart} size={15} />{count(post.likes)}</span>}{post.commentCount > 0 && <span {...stylex.props(s.n)}><Icon as={MessageCircle} size={15} />{count(post.commentCount)}</span>}</span>
    </Go>
  </li>;
}
/** O que se vê vem antes do que se lê, sem trocar o resto da ordem. */
export const imagensPrimeiro = (posts: Post[]) => { const seen = (p: Post) => Number(!p.sensitive && p.media.some((m) => m.kind === 'foto' || m.kind === 'video')); return [...posts].sort((a, b) => seen(b) - seen(a)); };
export const Mosaic = ({ posts, discover, to = (p) => `/p/${p.id}` }: { posts: Post[]; discover?: 'destaque' | 'lista'; to?: (p: Post) => string }) => { const top = posts[0], lead = !!top && !top.sensitive && (top.media.some((m) => m.kind === 'foto') || !!top.words), fill = lead ? spans : even, wide = fill(posts.length, 3), slim = fill(posts.length, 2); return <ul data-mosaico={discover} data-fluxo {...stylex.props(s.grid, !lead && s.low)}>{posts.map((p, i) => <Tile key={p.id} lead={lead} illustrate={discover === 'destaque'} post={p} at={i} to={to(p)} c3={wide[i]!} c2={slim[i]!} />)}</ul>; };
