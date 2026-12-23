import * as stylex from '@stylexjs/stylex';
import { Bookmark, Globe, Heart, MessageCircle, SendHorizontal, Share2, Trash2, UsersRound } from 'lucide-react';
import { Fragment, memo, useId, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { useAddComment, useCommentLike, useLike, useMe, useSave, useSend, useVote } from '../api/queries';
import { deletePost } from '../api/server';
import type { Post } from '../api/types';
import { ago, clock, plural } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { Avatar, Button, Card, Figure, Go, Icon, IconButton, inputStyle } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { toast } from '../ui/toast';
import { ShareDialog } from './ShareDialog';

const pop = stylex.keyframes({ '0%': { transform: 'scale(.6)' }, '55%': { transform: 'scale(1.28)' }, '100%': { transform: 'scale(1)' } });
const PAD = { default: 24, [bp.phone]: 16 } as const;
const s = stylex.create({
  card: { display: 'flex', flexDirection: 'column' },
  head: { display: 'flex', alignItems: 'center', gap: 12, paddingInline: PAD, paddingTop: { default: 20, [bp.phone]: 16 } },
  who: { flexGrow: 1, lineHeight: 1.35 },
  name: { fontWeight: 700, fontSize: 15, letterSpacing: '-.005em', textDecorationLine: { default: 'none', ':hover': 'underline' } },
  meta: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0 6px', color: c.muted, fontSize: 13 },
  link: { textDecorationLine: { default: 'none', ':hover': 'underline' }, color: c.second, fontWeight: 600 },
  text: { paddingInline: PAD, paddingTop: 14, fontSize: 16, lineHeight: 1.55, color: c.ink, whiteSpace: 'pre-line', textWrap: 'pretty' },
  // Frases curtas ganham corpo de título: num feed sem imagens é a escrita que marca o ritmo.
  big: { fontFamily: 'Manrope, "DM Sans", sans-serif', fontSize: { default: 24, [bp.phone]: 21 }, fontWeight: 700, lineHeight: 1.3, letterSpacing: '-.025em' },
  photo: { width: '100%', maxHeight: 640, marginTop: 16, objectFit: 'cover', backgroundColor: c.inset },
  poll: { display: 'grid', gap: 8, paddingInline: PAD, paddingTop: 16 },
  option: {
    position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 46, paddingInline: 14, borderRadius: 10, borderWidth: 1, borderStyle: 'solid',
    borderColor: { default: c.edge, ':hover': c.field }, backgroundColor: c.paper, fontSize: 15, fontWeight: 550, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2,
  },
  mine: { borderColor: { default: c.link, ':hover': c.link }, fontWeight: 700 },
  fillMine: { backgroundColor: c.soft },
  fill: (pct: string) => ({ position: 'absolute', insetBlock: 0, left: 0, width: pct, backgroundColor: c.hover, transitionProperty: 'width', transitionDuration: '400ms' }),
  above: { position: 'relative' },
  pct: { position: 'relative', fontSize: 19 },
  total: { color: c.muted, fontSize: 13 },
  counts: { display: 'flex', alignItems: 'center', gap: 16, paddingInline: PAD, paddingTop: 14, paddingBottom: 10, color: c.muted, fontSize: 13 },
  spacer: { flexGrow: 1 },
  countButton: { display: 'inline-flex', alignItems: 'center', color: c.muted, textDecorationLine: { default: 'none', ':hover': 'underline' }, minHeight: 28 },
  bar: { display: 'grid', gridTemplateColumns: { default: 'repeat(4, minmax(0, 1fr))', [bp.phone]: 'repeat(4, auto)' }, gap: { default: 4, [bp.phone]: 0 }, marginInline: { default: 16, [bp.phone]: 6 }, paddingBlock: 5, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule },
  act: {
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: { default: 8, [bp.phone]: 5 }, minHeight: 44, borderRadius: 10, fontSize: { default: 14, [bp.phone]: 13 }, fontWeight: 600, color: { default: c.muted, ':hover': c.ink },
    backgroundColor: { default: 'transparent', ':hover': c.hover }, transitionProperty: 'background-color, color', transitionDuration: '150ms',
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2,
  },
  loved: { color: { default: c.like, ':hover': c.like }, fontWeight: 750 },
  kept: { color: { default: c.saved, ':hover': c.saved }, fontWeight: 750 },
  mention: { color: c.link, fontWeight: 600, textDecorationLine: { default: 'none', ':hover': 'underline' } },
  tally: { display: 'inline-flex', alignItems: 'center', gap: 6 },
  heart: { color: c.like },
  pop: { animationName: pop, animationDuration: '320ms' },
  comments: { display: 'grid', gap: 14, paddingInline: PAD, paddingBlock: '14px 18px', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule },
  comment: { display: 'flex', gap: 10 },
  bubble: { width: 'fit-content', maxWidth: '100%', paddingBlock: 8, paddingInline: 13, borderRadius: 14, backgroundColor: c.hover, fontSize: 15, lineHeight: 1.45 },
  commentName: { fontSize: 13, fontWeight: 700 },
  commentMeta: { display: 'flex', alignItems: 'center', gap: 12, paddingInline: 13, color: c.muted, fontSize: 13 },
  small: { minHeight: 28, fontWeight: 650, color: { default: c.muted, ':hover': c.ink } },
  smallOn: { color: { default: c.like, ':hover': c.like } },
  form: { display: 'flex', alignItems: 'center', gap: 10 },
  input: { borderRadius: 22, minHeight: 44, backgroundColor: c.inset, borderColor: { default: 'transparent', ':hover': c.field, ':focus-visible': c.link } },
  confirm: { display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 },
  sr: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' },
});

/** @nomes passam a ligações para o perfil. */
export function Rich({ text }: { text: string }) {
  return text.split(/(@[a-z0-9_.]{3,20})/gi).map((part, i) =>
    i % 2 ? <Go key={i} to={`/perfil/${part.slice(1).toLowerCase()}`} style={s.mention}>{part}</Go> : <Fragment key={i}>{part}</Fragment>);
}

function Poll({ post }: { post: Post }) {
  const vote = useVote(), poll = post.poll!, total = poll.options.reduce((t, o) => t + o.votes, 0);
  return (
    <div role="group" aria-label="Sondagem" {...stylex.props(s.poll)}>
      {poll.options.map((o) => {
        const pct = `${total ? Math.round((o.votes / total) * 100) : 0}%`, mine = poll.mine === o.id;
        return (
          <button key={o.id} type="button" aria-pressed={mine} onClick={() => !mine && vote.mutate({ id: post.id, option: o.id })} {...stylex.props(s.option, mine && s.mine)}>
            {poll.mine && <span {...stylex.props(s.fill(pct), mine && s.fillMine)} />}
            <span {...stylex.props(s.above)}>{o.label}</span>{poll.mine && <Figure style={s.pct}>{pct}</Figure>}
          </button>
        );
      })}
      <p {...stylex.props(s.total)}>{plural(total, 'voto', 'votos')}{poll.mine ? ' · podes mudar o teu' : ' · vota para ver o resultado'}</p>
    </div>
  );
}

function Comments({ post, all, focusRef }: { post: Post; all: boolean; focusRef: React.RefObject<HTMLInputElement | null> }) {
  const me = useMe(), add = useAddComment(post.id), like = useCommentLike(), id = useId();
  const [text, setText] = useState(''), [open, setOpen] = useState(all);
  const shown = open ? post.comments : post.comments.slice(-2), hiddenCount = post.comments.length - shown.length;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim() && !add.isPending) add.mutate(text, { onSuccess: () => { setText(''); setOpen(true); } });
  };
  return (
    <div {...stylex.props(s.comments)}>
      {hiddenCount > 0 && <button type="button" onClick={() => setOpen(true)} {...stylex.props(s.small)}>Ver {plural(hiddenCount, 'comentário anterior', 'comentários anteriores')}</button>}
      {shown.map((x) => (
        <div key={x.id} {...stylex.props(s.comment)}>
          <Avatar who={x.author} size={34} />
          <div>
            <div {...stylex.props(s.bubble)}><Go to={`/perfil/${x.author.id}`} style={[s.name, s.commentName]}>{x.author.name}</Go><p><Rich text={x.text} /></p></div>
            <div {...stylex.props(s.commentMeta)}>
              <span>{ago(x.at)}</span>
              <button type="button" aria-pressed={x.liked} onClick={() => like.mutate({ id: post.id, comment: x.id, on: !x.liked })} {...stylex.props(s.small, x.liked && s.smallOn)}>{x.liked ? 'Gostas' : 'Gosto'}{x.likes > 0 && ` · ${x.likes}`}</button>
              <button type="button" onClick={() => { setText(`@${x.author.id} `); focusRef.current?.focus(); }} {...stylex.props(s.small)}>Responder</button>
            </div>
          </div>
        </div>
      ))}
      <form onSubmit={submit} {...stylex.props(s.form)}>
        <Avatar who={me} size={34} />
        <label htmlFor={id} {...stylex.props(s.sr)}>Escreve um comentário</label>
        <input id={id} ref={focusRef} value={text} maxLength={500} autoComplete="off" onChange={(e) => setText(e.target.value)} placeholder="Escreve um comentário" {...stylex.props(inputStyle, s.input)} />
        {text.trim() && <IconButton label="Enviar comentário" icon={SendHorizontal} type="submit" disabled={add.isPending} />}
      </form>
    </div>
  );
}

export const PostCard = memo(function PostCard({ post, full = false }: { post: Post; full?: boolean }) {
  const like = useLike(), save = useSave(), remove = useSend(deletePost, 'posts', 'notices');
  const [comments, setComments] = useState(full), [sharing, setSharing] = useState(false), [asking, setAsking] = useState(false);
  const field = useRef<HTMLInputElement>(null), mine = post.author.friendship === 'eu';
  const big = !post.photo && !post.poll && post.text.length <= 90;
  // O campo tem de existir antes de receber o foco, senão perdem-se as primeiras letras.
  const talk = () => { flushSync(() => setComments(true)); field.current?.focus(); };
  return (
    <Card as="article" label={`Publicação de ${post.author.name}`} style={s.card}>
      <header {...stylex.props(s.head)}>
        <Go to={`/perfil/${post.author.id}`} aria-label={`Perfil de ${post.author.name}`}><Avatar who={post.author} size={44} presence /></Go>
        <div {...stylex.props(s.who)}>
          <Go to={`/perfil/${post.author.id}`} style={s.name}>{post.author.name}</Go>
          <div {...stylex.props(s.meta)}>
            {post.group && <><Go to={`/grupos/${post.group.id}`} style={s.link}>{post.group.name}</Go><span aria-hidden>·</span></>}
            <Go to={`/publicacao/${post.id}`} title={new Date(post.at).toLocaleString('pt-PT')} style={s.countButton}>{ago(post.at)}{full && `, às ${clock(post.at)}`}</Go><span aria-hidden>·</span>
            <span title={post.audience === 'amigos' ? 'Só amigos' : 'Público'}><Icon as={post.audience === 'amigos' ? UsersRound : Globe} size={14} /><span {...stylex.props(s.sr)}>{post.audience === 'amigos' ? 'Só amigos' : 'Público'}</span></span>
          </div>
        </div>
        {mine && <IconButton label="Apagar publicação" icon={Trash2} size={19} onClick={() => setAsking(true)} />}
      </header>
      {post.text && <p {...stylex.props(s.text, big && s.big)}><Rich text={post.text} /></p>}
      {post.photo && <img src={post.photo} alt={`Fotografia publicada por ${post.author.name}`} loading="lazy" onDoubleClick={() => like.mutate({ id: post.id, on: true })} {...stylex.props(s.photo)} />}
      {post.poll && <Poll post={post} />}
      <div {...stylex.props(s.counts)}>
        {post.likes ? <span {...stylex.props(s.tally)}><Icon as={Heart} size={15} filled style={s.heart} />{plural(post.likes, 'gosto', 'gostos')}</span> : <span>Sê a primeira pessoa a gostar</span>}<span {...stylex.props(s.spacer)} />
        {post.comments.length > 0 && <button type="button" aria-expanded={comments} onClick={() => setComments(full || !comments)} {...stylex.props(s.countButton)}>{plural(post.comments.length, 'comentário', 'comentários')}</button>}
      </div>
      <div {...stylex.props(s.bar)}>
        <button type="button" aria-pressed={post.liked} onClick={() => like.mutate({ id: post.id, on: !post.liked })} {...stylex.props(s.act, post.liked && s.loved)}><Icon key={String(post.liked)} as={Heart} filled={post.liked} style={post.liked && s.pop} />Gosto</button>
        <button type="button" onClick={talk} {...stylex.props(s.act)}><Icon as={MessageCircle} />Comentar</button>
        <button type="button" onClick={() => setSharing(true)} {...stylex.props(s.act)}><Icon as={Share2} />Enviar</button>
        <button type="button" aria-pressed={post.saved} onClick={() => save(post.id, !post.saved)} {...stylex.props(s.act, post.saved && s.kept)}><Icon as={Bookmark} filled={post.saved} />Guardar</button>
      </div>
      {comments && <Comments post={post} all={full} focusRef={field} />}
      {sharing && <ShareDialog post={post} onClose={() => setSharing(false)} />}
      {asking && (
        <Dialog title="Apagar publicação?" onClose={() => setAsking(false)}>
          <p>Os gostos e os comentários também desaparecem. Não dá para voltar atrás.</p>
          <div {...stylex.props(s.confirm)}><Button onClick={() => setAsking(false)}>Manter</Button><Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate(post.id, { onSuccess: () => toast('Publicação apagada.') })}>Apagar</Button></div>
        </Dialog>
      )}
    </Card>
  );
});
