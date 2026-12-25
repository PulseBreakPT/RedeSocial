import * as stylex from '@stylexjs/stylex';
import { CircleCheck, CornerDownRight, EyeOff, Flag, Heart, ImagePlay, ImagePlus, Languages, Mic, PenLine, Pin, SendHorizontal, Square, Trash2, UserRoundX, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Comment, MediaUse, Post } from '../../core/types';
import { fire, useDo, useGet, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { camera, canRecord, pick, record, send, use } from '../lib/media';
import { ago, clip, firstName, plural, span } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Go, Icon, IconButton } from '../ui/controls';
import { Chips, Line, Menu, Tag, Text } from '../ui/kit';
import { Audio, Photo, Video } from '../ui/media';
import { Rich } from '../ui/Rich';
import { LiquidHeart } from '../ui/LiquidHeart';
import { toast } from '../ui/toast';
import { Write, type WriteRef } from '../ui/Write';
import { openReactors, Verified } from './PostCard';
import { openReport } from './Report';
import { Gif } from './Words';

const PAD = { default: 24, [bp.phone]: 16 } as const;
const s = stylex.create({
  box: { display: 'grid', gap: 14, paddingInline: PAD, paddingBlock: '14px 18px', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule },
  face: { flexShrink: 0, alignSelf: 'start' }, comment: { display: 'flex', gap: 10 }, body: { flexGrow: 1 }, line: { display: 'flex', alignItems: 'center' },
  bubble: { width: 'fit-content', maxWidth: '100%', paddingBlock: 8, paddingInline: 12, borderRadius: 14, backgroundColor: c.hover, fontSize: 15, lineHeight: 1.45, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }, faint: { opacity: 0.6 },
  name: { fontSize: 13, fontWeight: 700 }, meta: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0 14px', paddingInline: 12, color: c.muted, fontSize: 13 },
  small: { display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: { default: 28, '@media (pointer: coarse)': 40 }, fontWeight: 650, color: { default: c.muted, ':hover': c.ink } }, to: { display: 'flex' }, on: { color: { default: c.like, ':hover': c.like } },
  // O fio que sai da cara de quem comentou e curva até cada resposta.
  side: { flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }, stem: { flexGrow: 1, width: 2, marginTop: 4, backgroundColor: c.edge },
  branch: { position: 'relative', paddingTop: 12, paddingLeft: 46, '::before': { content: '""', position: 'absolute', left: 17, top: 0, width: 23, height: 27, borderWidth: 0, borderLeftWidth: 2, borderBottomWidth: 2, borderStyle: 'solid', borderColor: c.edge, borderBottomLeftRadius: 12 } }, goes: { '::after': { content: '""', position: 'absolute', left: 17, top: 0, bottom: 0, width: 2, backgroundColor: c.edge } },
  media: { width: 'min(320px, 100%)', marginTop: 6, borderRadius: 12, overflow: 'hidden' }, thumb: { position: 'relative', width: 96, height: 96, borderRadius: 12, overflow: 'hidden' }, drop: { position: 'absolute', top: 4, right: 4, width: 28, height: 28, backgroundColor: { default: '#1f1b1cd9', ':hover': '#1f1b1c' }, color: '#ffffff' },
  form: { display: 'flex', alignItems: 'end', gap: 4 }, input: { borderRadius: 22, minHeight: 44, backgroundColor: c.inset, borderColor: { default: 'transparent', ':hover': c.field, ':focus-visible': c.link }, paddingBlock: 10 }, formAvatar: { marginRight: 6, alignSelf: 'start' },
});

const Media = ({ m }: { m: MediaUse }) => <div {...stylex.props(s.media)}>{m.kind === 'audio' ? <Audio m={m} /> : m.kind === 'video' ? <Video m={m} /> : <Photo id={m.id} alt={m.alt} tap />}</div>;

/** Leva até ao comentário a que se respondeu e dá-lhe luz por um instante. */
function find(id: string) { const el = document.getElementById(`c-${id}`); el?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); el?.animate({ opacity: [1, 0.25, 1, 0.25, 1] }, 1100); }
function One({ item, post, onReply }: { item: Comment; post: Post; onReply: (to: Comment) => void }) {
  const me = useMe(), [mine, setMine] = useState<{ on: boolean; likes: number }>(), [editing, setEditing] = useState<string>(), [show, setShow] = useState(!item.hidden), [all, setAll] = useState(false), [other, setOther] = useState<string>(), on = mine?.on ?? !!item.mine, likes = mine?.likes ?? item.likes;
  const edit = useDo('editComment', { done: () => setEditing(undefined) }), del = useDo('deleteComment', { ok: t('Comentário apagado.') }), set = useDo('setComment'), block = useDo('block', { ok: t('Bloqueado.'), also: ['posts'] });
  useEffect(() => setMine(undefined), [item.mine, item.likes]);
  const like = () => { setMine({ on: !on, likes: likes + (on ? -1 : 1) }); fire('react', { id: item.id, ...(!on && { kind: 'gosto' as const }) }); }, own = item.author.id === me.id, shown = all ? item.replies : item.replies.slice(0, 2);
  if (!show) return <div {...stylex.props(s.comment)}><Button small variant="text" icon={EyeOff} onClick={() => setShow(true)}>{t('Comentário escondido. Mostrar')}</Button></div>;
  const rest = item.replies.length - shown.length;
  return (
    <div>
    <div id={`c-${item.id}`} {...stylex.props(s.comment)}>
      <span {...stylex.props(s.side)}><Go to={`/perfil/${item.author.handle}`} aria-hidden tabIndex={-1} style={s.face}><Avatar who={item.author} size={item.parent ? 28 : 36} /></Go>{shown.length > 0 && <span {...stylex.props(s.stem)} />}</span>
      <div {...stylex.props(s.body)}>
        {editing !== undefined ? (
          <form onSubmit={(e) => { e.preventDefault(); edit.mutate({ id: item.id, text: editing }); }} {...stylex.props(s.form)}><Write label={t('Editar comentário')} value={editing} onChange={setEditing} onSend={() => edit.mutate({ id: item.id, text: editing })} style={s.input} autoFocus /><Button small type="submit" variant="primary" disabled={!editing.trim()}>{t('Guardar')}</Button><IconButton label={t('Cancelar')} icon={X} onClick={() => setEditing(undefined)} /></form>
        ) : (
          <div {...stylex.props(s.line)}><div {...stylex.props(s.bubble, item.hidden && s.faint)}><Go to={`/perfil/${item.author.handle}`} style={s.name}>{item.author.name}</Go><Verified on={item.author.verified} />{item.author.id === post.author.id && <> <Tag>{t('Autor')}</Tag></>}{item.best && <> <Tag blue icon={CircleCheck}>{t('Resposta escolhida')}</Tag></>}{item.to && <button type="button" aria-label={t('Ver o comentário de {name}', { name: item.to.name })} onClick={() => find(item.to!.id)} {...stylex.props(s.small, s.to)}><Icon as={CornerDownRight} size={13} />{item.to.name}</button>}{item.text && <p><Rich text={other ?? item.text} /></p>}</div>
            <Menu label={t('Opções do comentário')} size={18} items={[
              own && { label: t('Editar'), icon: PenLine, run: () => setEditing(item.text) }, item.canPin && !item.parent && { label: item.pinned ? t('Soltar') : t('Fixar'), icon: Pin, run: () => set.mutate({ id: item.id, pinned: !item.pinned }) }, post.author.id === me.id && !own && (post.question || post.text.includes('?')) && { label: item.best ? t('Deixar de ser a resposta') : t('Foi esta a resposta'), note: item.best ? undefined : t('Passa para cima e avisa quem ajudou'), icon: CircleCheck, run: () => set.mutate({ id: item.id, best: !item.best }) }, item.text.length > 1 && !own && { label: other ? t('Ver original') : t('Traduzir'), icon: Languages, run: () => other ? setOther(undefined) : void import('../lib/translate').then((m) => m.translate(item.text)).then(setOther, (e: Error) => toast(e.message)) },
              item.canPin && !own && { label: item.hidden ? t('Mostrar a todos') : t('Esconder'), note: item.hidden ? undefined : t('Só tu e quem comentou o veem'), icon: EyeOff, run: () => set.mutate({ id: item.id, hidden: !item.hidden }) },
              item.likes > 0 && { label: t('Ver quem gostou'), icon: Heart, run: () => openReactors(item.id) }, !own && { label: t('Denunciar'), icon: Flag, danger: true, run: () => openReport('comentario', item.id, item.author) },
              !own && post.author.id === me.id && { label: t('Bloquear {name}', { name: firstName(item.author.name) }), icon: UserRoundX, danger: true, run: async () => { if (await ask({ title: t('Bloquear {name}?', { name: item.author.name }), text: t('Deixam de se ver um ao outro em todo o lado.'), yes: t('Bloquear'), danger: true })) block.mutate({ who: item.author.id, on: true }); } },
              item.canDelete && { label: t('Apagar'), icon: Trash2, danger: true, run: async () => { if (await ask({ title: t('Apagar comentário?'), text: item.replies.length ? t('As respostas também desaparecem.') : undefined, yes: t('Apagar'), danger: true })) del.mutate({ id: item.id }); } },
            ]} /></div>
        )}
        {item.gif && <div {...stylex.props(s.media)}><Gif gif={item.gif} /></div>}{item.media && <Media m={item.media} />}
        <div {...stylex.props(s.meta)}><span>{ago(item.at)}{item.edited && ` · ${t('editado')}`}</span><button type="button" aria-pressed={on} onClick={like} {...stylex.props(s.small, on && s.on)}><LiquidHeart on={on} size={15} />{likes || t('Gosto')}</button>{post.canComment && <button type="button" onClick={() => onReply(item)} {...stylex.props(s.small)}>{t('Responder')}</button>}{item.pinned && <span {...stylex.props(s.small)}><Icon as={Pin} size={13} />{t('Fixado')}</span>}{item.loved && <span title={t('{name} gostou', { name: post.author.name })} {...stylex.props(s.small)}><Icon as={Heart} size={13} filled />{firstName(post.author.name)}</span>}</div>
      </div>
    </div>
    {shown.map((r, i) => <div key={r.id} {...stylex.props(s.branch, (i < shown.length - 1 || rest > 0) && s.goes)}><One item={r} post={post} onReply={onReply} /></div>)}
    {rest > 0 && <div {...stylex.props(s.branch)}><button type="button" onClick={() => setAll(true)} {...stylex.props(s.small)}>{t('Ver mais {n}', { n: plural(rest, 'resposta', 'respostas') })}</button></div>}
    </div>
  );
}

/** Comentários a meio, para não se perderem ao fechar a publicação. */
const saved = new Map<string, string>();
export function Comments({ post, focus }: { post: Post; focus?: boolean }) {
  const me = useMe(), [sort, setSort] = useState<'melhores' | 'recentes' | 'amigos'>('melhores'), { data, error } = useGet('getComments', { post: post.id, sort }), [text, setText] = useState(() => saved.get(post.id) ?? ''), [to, setTo] = useState<Comment>(), [media, setMedia] = useState<MediaUse>(), [busy, setBusy] = useState(false), field = useRef<WriteRef>(null), [rec, setRec] = useState<{ stop: () => void; at: number }>(), [secs, setSecs] = useState(0);
  const add = useDo('comment', { done: () => { setText(''); setTo(undefined); setMedia(undefined); } }), list = data ?? post.top;
  useEffect(() => { if (focus) field.current?.focus(); }, [focus]); useEffect(() => { if (text.trim()) saved.set(post.id, text); else saved.delete(post.id); }, [text, post.id]);
  useEffect(() => { if (!rec) return; const k = setInterval(() => setSecs(Math.round((Date.now() - rec.at) / 1000)), 500); return () => clearInterval(k); }, [rec]);
  const submit = () => { if ((text.trim() || media) && !add.isPending) add.mutate({ post: post.id, text: text.trim(), ...(to && { parent: to.id }), ...(media && { media }) }); };
  const attach = async (f?: File) => { if (!f) return; setBusy(true); try { setMedia(use(await send(f))); field.current?.focus(); } catch (e) { toast((e as Error).message); } finally { setBusy(false); } };
  const talk = async () => { if (rec) return rec.stop(); try { const stream = await camera({ audio: true }), r = record(stream, 'audio'); setSecs(0); setRec({ at: Date.now(), stop: () => { setRec(undefined); void r.stop().then((f) => { stream.getTracks().forEach((k) => k.stop()); void attach(f); }); } }); } catch (e) { toast((e as Error).message); } };
  return (
    <div {...stylex.props(s.box)}>
      {post.canComment ? (
        <>
          {to && <Line between gap={6}><Text as="span" kind="small">{t('A responder a {name}', { name: to.author.name })}{to.text && ` · “${clip(to.text, 70)}”`}</Text><IconButton label={t('Cancelar resposta')} icon={X} size={16} onClick={() => setTo(undefined)} /></Line>}
          {media && (media.kind === 'audio' ? <Line><Audio m={media} /><IconButton label={t('Retirar')} icon={X} onClick={() => setMedia(undefined)} /></Line> : <div {...stylex.props(s.thumb)}><Photo id={media.id} lazy={false} /><IconButton label={t('Retirar')} icon={X} size={16} style={s.drop} onClick={() => setMedia(undefined)} /></div>)}
          <form onSubmit={(e) => { e.preventDefault(); submit(); }} {...stylex.props(s.form)}>
            <span {...stylex.props(s.formAvatar)}><Avatar who={me} size={36} /></span>
            <Write ref={field} label={t('Escreve um comentário')} value={text} onChange={setText} onSend={submit} maxLength={2000} style={s.input} />
            {rec ? <Button small icon={Square} onClick={talk}>{span(secs)}</Button> : <>{!text && canRecord() && <IconButton label={t('Gravar comentário')} icon={Mic} disabled={busy} onClick={talk} />}{!busy && <Menu label={t('Juntar fotografia ou GIF')} icon={ImagePlus} items={[{ label: t('Fotografia'), icon: ImagePlus, run: () => void pick('image/*').then((f) => attach(f[0])) }, { label: t('GIF'), note: t('Frases que se mexem'), icon: ImagePlay, run: () => void import('./GifPick').then((x) => x.pickGif((gif) => add.mutate({ post: post.id, text: '', gif, ...(to && { parent: to.id }) })), () => toast(t('Sem ligação. Tenta outra vez daqui a pouco.'))) }]} />}</>}
            {(text.trim() || media) && <IconButton label={t('Enviar comentário')} icon={SendHorizontal} type="submit" disabled={add.isPending} />}
          </form>
        </>
      ) : <Text kind="muted">{t('Os comentários estão limitados nesta publicação.')}</Text>}
      {error && <Text kind="muted">{error.message}</Text>}
      {(list.length > 2 || sort !== 'melhores') && <Chips label={t('Ordenar comentários')} value={sort} onChange={setSort} options={[['melhores', t('Mais relevantes')], ['recentes', t('Mais recentes')], ['amigos', t('Dos meus amigos')]]} />}{sort === 'amigos' && data && !data.length && <Text kind="muted">{t('Nenhum amigo teu comentou ainda.')}</Text>}
      {list.map((x) => <One key={x.id} item={x} post={post} onReply={(r) => { setTo(r); field.current?.focus(); }} />)}
    </div>
  );
}
