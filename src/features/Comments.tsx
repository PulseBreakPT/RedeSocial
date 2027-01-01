import * as stylex from '@stylexjs/stylex';
import { CircleCheck, ClipboardCopy, CornerDownRight, EyeOff, Flag, FoldVertical, Heart, History, ListChecks, Search, Share2, SlidersHorizontal, UnfoldVertical, ImagePlay, ImagePlus, Languages, Mic, PenLine, Pin, SendHorizontal, Square, Trash2, UserRoundX, X } from 'lucide-react';
import { Fragment, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useMark } from '../ui/motion';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router';
import { KINDS, REACTION } from '../lib/reactions';
import { Dialog } from '../ui/Dialog';
import { show as open } from '../ui/modal';
import type { Comment, MediaUse, Post, Reaction, Words } from '../../core/types';
import { fire, useDo, useGet, useMe } from '../api/queries';
import { ANON, myFace, myPost } from '../lib/anon';
import { t } from '../lib/i18n';
import { clearCommentDraft, commentDrafts, saveCommentDraft, sessionDraftEpoch } from '../lib/sessionDrafts';
import { camera, canRecord, pick, record, send, use } from '../lib/media';
import { absolute, ago, clip, copy, firstName, fold, fullDate, plural, span } from '../lib/util';
import { wait } from './comunidade/ritmo';
import { c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Go, Icon, IconButton } from '../ui/controls';
import { Chips, Line, Menu, Row, SearchField, Tag, Text } from '../ui/kit';
import { Audio, Photo, Video } from '../ui/media';
import { Rich } from '../ui/Rich';
import { toast } from '../ui/toast';
import { Write, type WriteRef } from '../ui/Write';
import { CommentReact, CommentTally, withMine } from './CommentReact';
import { openReactors, Verified } from './PostCard';
import { openReport } from './Report';
import { INK } from './ink';
import { LiveRow } from './LiveRow';
import { offerCare } from './Amparo';
import { readRules, sureToSay, sureToShow } from './cuidado';
import { useOpenChat } from './people';
import { Gif } from './Words';
import { Conta } from './publicar/Conta';
import { dropComment, Said, Sending, useKept, type Going } from './publicar/comentar';
import { Faces } from '../ui/Faces';
import './comments.css';

const PAD = 16;
const s = stylex.create({
  box: { display: 'grid', gap: 12, paddingInline: PAD, paddingBlock: '12px 18px', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule },
  face: { flexShrink: 0, alignSelf: 'start' }, comment: { display: 'flex', gap: 8 }, body: { flexGrow: 1, minWidth: 0 },
  name: { fontSize: 14, fontWeight: 700 }, meta: { position: 'relative', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0 12px', color: c.muted, fontSize: 13 },
  small: { display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: { default: 28, '@media (pointer: coarse)': 40 }, fontWeight: 600, color: { default: c.muted, ':hover': c.ink } }, to: { display: 'flex' }, on: { color: { default: c.like, ':hover': c.like } },
  // O fio que sai da cara de quem comentou e curva até cada resposta.
  side: { flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' },
  branch: { position: 'relative', paddingTop: 8, paddingLeft: 50, '::before': { content: '""', position: 'absolute', left: 19, top: 0, width: 25, height: 29, borderWidth: 0, borderLeftWidth: 2, borderBottomWidth: 2, borderStyle: 'solid', borderColor: c.edge, borderBottomLeftRadius: 12 } }, goes: { '::after': { content: '""', position: 'absolute', left: 19, top: 0, bottom: 0, width: 2, backgroundColor: c.edge } },
  media: { width: 'min(320px, 100%)', marginTop: 6, borderRadius: 12, overflow: 'hidden' }, thumb: { position: 'relative', width: 96, height: 96, borderRadius: 12, overflow: 'hidden' }, drop: { position: 'absolute', top: 4, right: 4, width: 28, height: 28, backgroundColor: { default: '#14171fd9', ':hover': '#14171f' }, color: '#ffffff' },
  form: { display: 'flex', alignItems: 'end', gap: 4 }, input: { borderRadius: 24, minHeight: 44, backgroundColor: c.inset, borderColor: { default: 'transparent', ':hover': c.field, ':focus-visible': c.link }, paddingBlock: 10 }, formAvatar: { marginRight: 6, alignSelf: 'start' },
});

const Media = ({ m }: { m: MediaUse }) => <div {...stylex.props(s.media)}>{m.kind === 'audio' ? <Audio m={m} /> : m.kind === 'video' ? <Video m={m} /> : <Photo id={m.id} alt={m.alt} tap />}</div>;

/** Leva até ao comentário a que se respondeu e dá-lhe luz por um instante. */
function find(id: string, focus = false, from?: HTMLElement | null) { const scope = from?.closest('[data-comments]'), el = scope ? Array.from(scope.querySelectorAll<HTMLElement>('[id]')).find((x) => x.id === `c-${id}`) : document.getElementById(`c-${id}`); if (!el) return false; const still = matchMedia('(prefers-reduced-motion: reduce)').matches; if (focus) el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }); if (!still) el.animate({ opacity: [1, 0.25, 1, 0.25, 1] }, 1100); return true; }
/** O que se passa a todos os comentários de uma vez: abrir ou fechar as respostas, e escolher vários. */
interface Bulk { open: boolean | undefined; picked: string[] | undefined; pick: (id: string) => void; /** O que a pessoa acabou de dizer: fica sempre à vista. */ said: string[]; /** Os que chegaram com isto aberto: entram com um gesto pequeno, para se dar por eles. */ came: Set<string>; /** Quando vi a publicação pela última vez, antes de a abrir agora. */ since: number | undefined }
const EMOTIONS = KINDS.filter((k) => k !== 'gosto');
function One({ item, post, onReply, bulk }: { item: Comment; post: Post; onReply: (to: Comment) => void; bulk: Bulk }) {
  const me = useMe(), [mine, setMine] = useState<{ kind?: Reaction | undefined; likes: number }>(), [editing, setEditing] = useState<string>(), [show, setShow] = useState(!item.hidden && !item.folded), [view, setView] = useState<'poucas' | 'todas' | 'nenhuma'>('poucas'), all = view === 'todas', reveal = useRef<string>(undefined), box = useRef<HTMLDivElement>(null), [other, setOther] = useState<string>(), kind = mine ? mine.kind : item.mine, on = !!kind, likes = mine?.likes ?? item.likes, counts = item.counts && withMine(item.counts, item.mine, kind);
  const edit = useDo('editComment', { done: () => setEditing(undefined) }), del = useDo('deleteComment', { ok: t('Comentário apagado.') }), set = useDo('setComment'), block = useDo('block', { ok: t('Já não se veem um ao outro.'), also: ['posts'] });
  useEffect(() => setMine(undefined), [item.mine, item.likes]);
  const like = (k: Reaction | undefined) => { setMine({ kind: k, likes: likes + Number(!!k) - Number(on) }); fire('react', { id: item.id, ...(k && { kind: k }) }); }, link = absolute(`/p/${post.id}?c=${item.id}`), own = !!item.own || item.author.id === me.id, boss = myPost(post, me.id), blank = item.author.id === ANON, shown = all ? item.replies : view === 'nenhuma' ? [] : item.replies.filter((k, i) => i < 2 || bulk.said.includes(k.id)), left = item.replies.filter((k) => !shown.includes(k)), rest = left.length;
  useEffect(() => { if (bulk.open !== undefined) setView(bulk.open ? 'todas' : 'nenhuma'); }, [bulk.open]);
  useEffect(() => { if (!all || !reveal.current) return; find(reveal.current, true, box.current); reveal.current = undefined; }, [all]);
  if (!show) return <div id={`c-${item.id}`} tabIndex={-1} {...stylex.props(s.comment)}><Button small variant="text" icon={EyeOff} onClick={() => setShow(true)}>{t('Comentário escondido. Mostrar')}</Button></div>;
  return (
    <div ref={box}>
    <div id={`c-${item.id}`} tabIndex={-1} data-chegou={bulk.came.has(item.id) || undefined} {...stylex.props(s.comment)}>
      {bulk.picked && <input type="checkbox" aria-label={t('Escolher o comentário de {name}', { name: item.author.name })} checked={bulk.picked.includes(item.id)} onChange={() => bulk.pick(item.id)} style={{ width: 20, height: 20, marginTop: 8, flexShrink: 0 }} />}<span {...stylex.props(s.side)}><Go to={`/perfil/${item.author.handle}`} aria-hidden tabIndex={-1} style={s.face}><Avatar who={item.author} size={item.parent ? 32 : 40} /></Go>{shown.length > 0 && <button type="button" className="q-fio" aria-label={t('Fechar as respostas a {name}', { name: item.author.name })} data-dica={t('Fechar as respostas')} onClick={() => setView('nenhuma')} />}</span>
      <div {...stylex.props(s.body)}>
        {editing !== undefined ? (
          <form onSubmit={(e) => { e.preventDefault(); edit.mutate({ id: item.id, text: editing }); }} {...stylex.props(s.form)}><Write label={t('Editar comentário')} value={editing} onChange={setEditing} onSend={() => edit.mutate({ id: item.id, text: editing })} style={s.input} autoFocus /><Button small type="submit" variant="primary" disabled={!editing.trim()}>{t('Guardar')}</Button><IconButton label={t('Cancelar')} icon={X} onClick={() => setEditing(undefined)} /></form>
        ) : (
          <div className="r-linha"><div className="r-fala" data-autor-responde={item.author.id === post.author.id || undefined} {...(item.hidden && { 'data-apagado': '' })}><span className="r-quem"><Go to={`/perfil/${item.author.handle}`} style={s.name}>{item.author.name}</Go><Verified on={item.author.verified} /><small>{item.author.id === post.author.id && <><b>{t('Autor')}</b> · </>}{ago(item.at)}{item.edited && `, ${t('editado')}`}</small></span>{!!bulk.since && item.at > bulk.since && item.author.friendship !== 'eu' && !bulk.said.includes(item.id) && <> <Tag blue>{t('Novo')}</Tag></>}{item.first && <> <Tag>{t('Primeira vez que te comenta')}</Tag></>}{item.best && <> <Tag blue icon={CircleCheck}>{t('Resposta escolhida')}</Tag></>}{item.to && <button type="button" aria-label={t('Ver o comentário de {name}', { name: item.to.name })} onClick={(e) => find(item.to!.id, true, e.currentTarget)} {...stylex.props(s.small, s.to)}><Icon as={CornerDownRight} size={13} />{item.to.name}</button>}{item.text && <Said text={other ?? item.text}><Rich text={other ?? item.text} /></Said>}</div>
            <Menu label={t('Opções do comentário')} size={18} quick={EMOTIONS.map((k) => ({ label: t(REACTION[k][0]), icon: REACTION[k][1], on: kind === k, run: () => like(kind === k ? undefined : k) }))} items={[
              own && { label: t('Editar'), icon: PenLine, run: () => setEditing(item.text) }, item.canPin && !item.parent && { label: item.pinned ? t('Soltar') : t('Fixar'), icon: Pin, run: () => set.mutate({ id: item.id, pinned: !item.pinned }) }, boss && !own && (post.question || post.text.includes('?')) && { label: item.best ? t('Deixar de ser a resposta') : t('Foi esta a resposta'), note: item.best ? undefined : t('Passa para cima e avisa quem ajudou'), icon: CircleCheck, run: () => set.mutate({ id: item.id, best: !item.best }) }, item.text.length > 1 && !own && { label: other ? t('Ver original') : t('Traduzir'), icon: Languages, run: () => other ? setOther(undefined) : void import('../lib/translate').then((m) => m.translate(item.text)).then(setOther, (e: Error) => toast(e.message)) },
              item.canPin && !own && { label: item.hidden ? t('Mostrar a todos') : t('Esconder'), note: item.hidden ? undefined : t('Só tu e quem comentou o veem'), icon: EyeOff, run: () => set.mutate({ id: item.id, hidden: !item.hidden }) },
              !!item.text && { label: t('Copiar texto'), icon: ClipboardCopy, run: () => void copy(item.text).then((ok) => toast(ok ? t('Texto copiado.') : t('Não deu para copiar.'))) }, !item.hidden && { label: t('Partilhar ou copiar ligação'), note: t('Só abre a quem pode ver a publicação'), icon: Share2, run: () => void import('./ShareDialog').then((m) => m.openShareLink(link, t('Comentário de {name}', { name: item.author.name }))) }, !!item.was?.length && { label: t('Ver como estava antes'), icon: History, run: () => open((close) => <Dialog title={t('Como estava antes')} onClose={close}><ul>{[...item.was!].reverse().map((w) => <Row key={w.at} flat title={w.text} sub={fullDate(w.at)} />)}</ul></Dialog>) },
              item.likes > 0 && { label: t('Ver quem gostou'), icon: Heart, run: () => openReactors(item.id) }, !own && { label: t('Denunciar'), icon: Flag, danger: true, run: () => openReport('comentario', item.id, blank ? undefined : item.author) },
              !own && !blank && boss && { label: t('Bloquear {name}', { name: firstName(item.author.name) }), icon: UserRoundX, danger: true, run: async () => { if (await ask({ title: t('Bloquear {name}?', { name: item.author.name }), text: t('Deixam de se ver um ao outro em todo o lado.'), yes: t('Bloquear'), danger: true })) block.mutate({ who: item.author.id, on: true }); } },
              item.canDelete && { label: t('Apagar'), icon: Trash2, danger: true, run: async () => { /* Sozinho, sai já e pode voltar; com respostas de outros por baixo, pergunta-se antes. */ if (!item.replies.length) return dropComment(item.id); if (await ask({ title: t('Apagar comentário?'), text: t('As respostas também desaparecem.'), yes: t('Apagar'), danger: true })) del.mutate({ id: item.id }); } },
            ]} /></div>
        )}
        {item.gif && <div {...stylex.props(s.media)}><Gif gif={item.gif} /></div>}{item.media && <Media m={item.media} />}
        <div {...stylex.props(s.meta)}><CommentReact kind={kind} tender={post.tender} onPick={like} className={stylex.props(s.small, on && s.on).className} label={[t('Gosto'), kind && kind !== 'gosto' && t(REACTION[kind][0]), !item.hideLikes && likes > 0 && plural(likes, 'reação', 'reações')].filter(Boolean).join(', ')} text={counts || item.hideLikes || !likes ? t(REACTION[kind ?? 'gosto'][0]) : String(likes)} />{post.canComment && <button type="button" onClick={() => onReply(item)} {...stylex.props(s.small)}>{t('Responder')}</button>}{counts && likes > 0 && <CommentTally counts={counts} likes={likes} onOpen={() => openReactors(item.id)} />}{!!item.same && <span>{item.same === 1 ? t('mais uma pessoa escreveu o mesmo') : t('mais {n} pessoas escreveram o mesmo', { n: item.same })}</span>}{item.pinned && <span {...stylex.props(s.small)}><Icon as={Pin} size={13} />{t('Fixado')}</span>}{item.loved && <span data-dica={t('{name} gostou', { name: post.author.name })} {...stylex.props(s.small)}><Icon as={Heart} size={13} filled />{firstName(post.author.name)}</span>}</div>
      </div>
    </div>
    {shown.map((r, i) => <div key={r.id} {...stylex.props(s.branch, (i < shown.length - 1 || rest > 0) && s.goes)}><One item={r} post={post} onReply={onReply} bulk={bulk} /></div>)}
    {rest > 0 && <div {...stylex.props(s.branch)}><button type="button" className="q-abre" aria-expanded={false} onClick={() => { reveal.current = left[0]?.id; setView('todas'); }}><Faces who={[...new Map(left.map((k) => [k.author.id, k.author])).values()].slice(0, 3)} size={24} />{t(shown.length ? 'Ver mais {n}' : 'Ver {n}', { n: plural(rest, 'resposta', 'respostas') })}</button></div>}
    </div>
  );
}
/** A barra de responder toma o lugar da barra de baixo. */
function Barra({ children }: { children: ReactNode }) { useMark('data-responde'); return <div className="k-barra" style={INK}>{children}</div>; }

/** As caras que mais se mandam, a um toque do campo. */
const HANDY = [['❤️', 'Coração'], ['😂', 'A rir'], ['👏', 'Palmas'], ['😮', 'Espanto'], ['😢', 'Triste'], ['🙌', 'Viva'], ['🔥', 'Fogo'], ['🎉', 'Festa']] as const;
/** Numa publicação de luto ficam só as que consolam. */
const GENTLE = new Set<string>(['❤️', '😢']);
const narrow = matchMedia('(max-width: 760px)'), useNarrow = () => useSyncExternalStore((l) => { narrow.addEventListener('change', l); return () => narrow.removeEventListener('change', l); }, () => narrow.matches);
const tally = (l: Comment[]) => l.reduce((n, k) => n + 1 + k.replies.length, 0);
/** Os comentários numa folha, com o campo sempre à mão e a publicação à espera por trás. */
export const openComments = (post: Post, write = false, reply?: Comment) => open((close) => <CommentSheet reply={reply} post={post} write={write} onClose={close} />);
function CommentSheet({ post, write, reply, onClose }: { reply?: Comment | undefined; post: Post; write: boolean; onClose: () => void }) {
  const [foot, setFoot] = useState<HTMLElement | null>(null), { data } = useGet('getComments', { post: post.id, sort: 'melhores' }), n = data ? tally(data) : post.commentCount;
  return <Dialog title={n ? plural(n, 'comentário', 'comentários') : t('Comentários')} quiet onClose={onClose} foot={<div ref={setFoot} className="k-pe" style={INK} />}><Comments reply={reply} post={post} focus={write} foot={foot} /></Dialog>;
}
/** Quantas conversas se veem antes de pedir mais. */
const FIRST = 10;
type Props = { reply?: Comment | undefined; post: Post; focus?: boolean; /** Dentro da folha, o sítio do campo de escrever. */ foot?: HTMLElement | null; /** Na página da publicação: em ecrã estreito o campo fica preso ao fundo. */ full?: boolean };
export function Comments(props: Props) {
  const me=useMe(), epoch=sessionDraftEpoch();
  return <CommentsPanel key={JSON.stringify([epoch,me.id,props.post.id,props.reply?.id])} {...props} epoch={epoch} />;
}
function CommentsPanel({ post, focus, foot, full, reply, epoch }: Props & { epoch:number }) {
  const slim = useNarrow(), low = foot !== undefined || (!!full && slim), fresh = useRef<string>(undefined);
  const me = useMe(), keyFor=(target?:Comment)=>JSON.stringify([me.id,post.id,target?.id??'']);
  const activeKey=useRef(keyFor(reply)), alive=useRef(true), selecting=useRef(0), submitting=useRef(false), attachments=useRef(new Map<string,MediaUse>());
  const valid=()=>alive.current&&epoch===sessionDraftEpoch();
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;attachments.current.clear();};},[]);
  const [sort, setSort] = useState<'melhores' | 'recentes' | 'amigos'>('melhores'), { data, error } = useGet('getComments', { post: post.id, sort }), [to, setTo] = useState<Comment | undefined>(reply), [media, setMediaState] = useState<MediaUse>(), [busy, setBusy] = useState(false), field = useRef<WriteRef>(null), [rec, setRec] = useState<{ stop: () => void; at: number }>(), [secs, setSecs] = useState(0);
  const draftKey=keyFor(to), draft=commentDrafts.use().get(draftKey), text=draft?.text??'', setText=(v:string)=>{if(valid())saveCommentDraft(epoch,draftKey,v);};
  const setMedia=(value:MediaUse|undefined,key=draftKey)=>{if(!valid())return;if(value)attachments.current.set(key,value);else attachments.current.delete(key);if(activeKey.current===key)setMediaState(value);};
  const choose=(target?:Comment)=>{const key=keyFor(target);if(key===activeKey.current)return;selecting.current++;activeKey.current=key;setTo(target);setMediaState(attachments.current.get(key));};
  const add = useDo('comment', { quiet: true }), all = useKept(data ?? post.top), [going, setGoing] = useState<Going & { draft?: typeof draft }>(), [failed, setFailed] = useState<{ why: string; key: string; to?: Comment | undefined; gif?: Words | undefined }>(), [said, setSaid] = useState<string[]>([]), [few, setFew] = useState(true), [open, setOpen] = useState<boolean>(), [q, setQ] = useState<string>(), [picked, setPicked] = useState<string[]>(), many = useDo('manyComments', { done: () => setPicked(undefined) }), asked = useSearchParams()[0].get('c'), flat = all.flatMap((k) => [k, ...k.replies]), total = flat.length, hits = q?.trim() ? flat.filter((k) => fold(`${k.text} ${k.author.name}`).includes(fold(q.trim()))).map((k) => ({ ...k, replies: [] })) : undefined, list = hits ?? [...all.filter((k) => said.includes(k.id)).reverse(), ...all.filter((k) => !said.includes(k.id))], replies = total - all.length;
  // Vindo de um aviso ou de uma ligação: abre as respostas e leva ao comentário certo.
  const went = useRef<string>(undefined); useEffect(() => { if (!asked || !data || went.current === asked) return; went.current = asked; setOpen(true); const k = setTimeout(() => { if (!find(asked)) toast(t('Este comentário já não está cá.')); }, 350); return () => clearTimeout(k); }, [asked, data]);
  // O que seguiu fica à vista até a lista o trazer; se ela não o trouxer (outra ordem), sai sozinho.
  const landed = !!going?.id && flat.some((k) => k.id === going.id);
  useEffect(() => { if (!going?.id) return; if (landed) return setGoing(undefined); const k = setTimeout(() => setGoing(undefined), 4000); return () => clearTimeout(k); }, [going?.id, landed]);
  const cut = few && !hits && !picked && !asked && list.length > FIRST + 3, rows = cut ? list.slice(0, FIRST) : list;
  const [since] = useState(post.signals?.since), had = useRef<{ sort: string; ids: Set<string> }>(undefined), came = useRef(new Set<string>()).current;
  if (data) { if (had.current?.sort !== sort) had.current = { sort, ids: new Set(flat.map((k) => k.id)) }; else for (const k of flat) if (!had.current.ids.has(k.id)) { had.current.ids.add(k.id); if (k.author.id !== me.id && !k.own) came.add(k.id); } }
  const bulk: Bulk = { said, came, since, open, picked, pick: (id) => setPicked((l) => (l?.includes(id) ? l.filter((k) => k !== id) : [...l ?? [], id])) }, act = async (what: 'esconder' | 'mostrar' | 'apagar') => { if (!picked?.length || (what === 'apagar' && !await ask({ title: t('Apagar {n}?', { n: plural(picked.length, 'comentário', 'comentários') }), text: t('As respostas também desaparecem.'), yes: t('Apagar'), danger: true }))) return; many.mutate({ post: post.id, ids: picked, do: what }, { onSuccess: (r) => toast(what === 'esconder' ? t('{n} escondidos.', { n: r.n }) : what === 'mostrar' ? t('{n} à vista.', { n: r.n }) : t('{n} apagados.', { n: r.n })) }); };
  useEffect(() => { if (focus) field.current?.focus(); }, [focus, foot]);
  // Com o campo em baixo, o que se acabou de dizer pode ficar longe da vista: vai-se até lá.
  useEffect(() => { const id = fresh.current; if (!id || !low || !flat.some((k) => k.id === id)) return; fresh.current = undefined; requestAnimationFrame(() => find(id)); }, [data]);
  useEffect(() => { if (!rec) return; const k = setInterval(() => setSecs(Math.round((Date.now() - rec.at) / 1000)), 500); return () => clearInterval(k); }, [rec]);
  const sendComment = async (gif?:Words) => {
    if(!valid()||submitting.current||(!gif&&!text.trim()&&!media))return;
    submitting.current=true;
    const selection=selecting.current, unchanged=()=>valid()&&selection===selecting.current&&commentDrafts.get().get(draftKey)===draft&&attachments.current.get(draftKey)===media;
    try {
      if(!gif){
        if(post.group&&!await readRules(post.group.id))return;
        if(!unchanged())return;
        if(post.text.length>1200&&!await ask({title:'Já leste até ao fim?',text:'O final pode mudar o sentido da publicação.',yes:'Já li',no:'Voltar a ler'}))return;
        if(!unchanged()||!await sureToSay(text,t('Comentar na mesma')))return;
        if(!unchanged()||(post.audience==='publico'&&!await sureToShow(text,t('Comentar na mesma'))))return;
      }
      if(!unchanged())return;
      setFailed(undefined);setGoing({text:gif?'':text.trim(),to,media:gif?undefined:media,gif,draft:gif?undefined:draft});
      const c=await add.mutateAsync({post:post.id,text:gif?'':text.trim(),...(to&&{parent:to.id}),...(gif?{gif}:media?{media}:{})});
      if(epoch!==sessionDraftEpoch())return;
      if(alive.current){setSaid(l=>[...l,c.id]);setGoing(g=>g&&{...g,id:c.id});}
      // Um GIF não consome o texto que já estava escrito; só o envio desse texto o pode limpar.
      const cleared=!gif&&clearCommentDraft(epoch,draftKey,draft);
      if(!valid())return;
      if(cleared&&attachments.current.get(draftKey)===media)setMedia(undefined,draftKey);
      if(selection===selecting.current){fresh.current=c.id;if((gif||cleared)&&!commentDrafts.get().get(draftKey)&&!attachments.current.get(draftKey))choose(undefined);}
      offerCare(gif?'':text);
    } catch (e) {
      // O texto volta ao campo, com o motivo por cima; o que entretanto se escreveu fica a seguir.
      if(valid()){const now=commentDrafts.get().get(draftKey);if(!gif&&now&&now!==draft&&now.text.trim())saveCommentDraft(epoch,draftKey,`${text}\n${now.text}`);setGoing(undefined);setFailed({why:(e as Error).message,key:draftKey,to,gif});}
    }
    finally { submitting.current=false; }
  };
  const submit=()=>sendComment();
  // Uma conversa comprida só entre dois amigos já não é um comentário: propõe-se levá-la para as mensagens.
  const chat = useOpenChat(), line = to && all.find((k) => k.id === (to.parent ?? to.id)), late = line ? [line, ...line.replies].slice(-8) : [], pair = late.length === 8 && to && to.author.friendship === 'amigo' && late.every((k) => k.author.id === me.id || k.author.id === to.author.id) && late.some((k) => k.author.id === me.id) ? to.author : undefined;
  const face = myFace(post, me), months = Math.floor((Date.now() - post.at) / (30 * 864e5)), old = months >= 6 && (!!text.trim() || !!to);
  const attach = async (f?: File) => { if (!f||!valid()) return; setBusy(true); try { const value=use(await send(f));if(!valid())return;setMedia(value,draftKey);if(activeKey.current===draftKey)field.current?.focus(); } catch (e) { if(valid())toast((e as Error).message); } finally { if(valid())setBusy(false); } };
  const talk = async () => { if (rec) return rec.stop(); try { const stream = await camera({ audio: true });if(!valid()||activeKey.current!==draftKey){stream.getTracks().forEach(k=>k.stop());return;}const r = record(stream, 'audio'); setSecs(0); setRec({ at: Date.now(), stop: () => { setRec(undefined); void r.stop().then((f) => { stream.getTracks().forEach((k) => k.stop()); void attach(f); }); } }); } catch (e) { toast((e as Error).message); } };
  // Enquanto segue, o que se escreveu está no balão e não no campo; se se escrever outra coisa, é essa que aparece.
  const held = !!going && !going.id && !going.gif && going.draft === draft, shownMedia = !held;
  const write = post.canComment ? (
        <>
          {post.slow && !post.canSlow && <Text kind="small">{t('Comentários devagar: cada pessoa espera {n} entre um e outro.', { n: wait(post.slow) })}</Text>}
          {post.veiled?.mine && <Text kind="small">{t('Aqui respondes sem nome, como na publicação.')}</Text>}
          {to && <Line between gap={8}><Text as="span" kind="small">{t('A responder a {name}', { name: to.author.name })}{to.text && `: “${clip(to.text, low ? 24 : 70)}”`}</Text><IconButton label={t('Cancelar resposta')} icon={X} size={16} onClick={() => choose(undefined)} /></Line>}
          {pair && <Line between gap={8}><Text as="span" kind="small">{t('Esta conversa já vai longa, só entre os dois.')}</Text><Button small onClick={() => void chat(pair.id)}>{t('Continuar em privado')}</Button></Line>}
          {old && <Text kind="small">{months >= 12 ? t('Atenção: esta publicação já tem mais de um ano.') : t('Atenção: esta publicação já tem {n} meses.', { n: months })}</Text>}
          {failed && <div className="q-falhou" role="alert"><span>{failed.key === draftKey ? t(failed.why) : failed.to ? t('A resposta a {name} não seguiu.', { name: firstName(failed.to.author.name) }) : t('O teu comentário não seguiu.')}</span><button type="button" disabled={add.isPending} onClick={() => (failed.key === draftKey ? void sendComment(failed.gif) : choose(failed.to))}>{failed.key === draftKey ? t('Tentar outra vez') : t('Ver')}</button></div>}
          {shownMedia && media && (media.kind === 'audio' ? <Line><Audio m={media} /><IconButton label={t('Tirar')} icon={X} onClick={() => setMedia(undefined)} /></Line> : <div {...stylex.props(s.thumb)}><Photo id={media.id} lazy={false} /><IconButton label={t('Tirar')} icon={X} size={16} style={s.drop} onClick={() => setMedia(undefined)} /></div>)}
          {low && <div role="group" aria-label={t('Caras à mão')} className="k-caras">{HANDY.filter(([face]) => !post.tender || GENTLE.has(face)).map(([face, name]) => <button key={face} type="button" aria-label={t(name)} onPointerDown={(e) => e.preventDefault()} onClick={() => field.current?.insert(face)}>{face}</button>)}</div>}
          <form onSubmit={(e) => { e.preventDefault(); void submit(); }} {...stylex.props(s.form)}>
            <span {...stylex.props(s.formAvatar)}><Avatar who={face} size={40} /></span>
            <Write ref={field} label={to ? t('Responde a {name}', { name: firstName(to.author.name) }) : post.tender && !myPost(post, me.id) ? t('Deixa uma palavra amiga') : low && data && !total ? t('Diz tu a primeira palavra') : full && low && !post.veiled && post.author.id !== me.id ? t('Diz algo a {name}', { name: firstName(post.author.name) }) : t('O que tens a dizer?')} value={held ? '' : text} onChange={(v) => { if (failed?.key === draftKey) setFailed(undefined); setText(v); }} onSend={() => void submit()} maxLength={2000} {...(low && { up: true })} style={s.input} />
            {rec ? <Button small icon={Square} onClick={talk}>{span(secs)}</Button> : <>{!text && canRecord() && <IconButton label={t('Gravar comentário')} icon={Mic} disabled={busy} onClick={talk} />}{!busy && <Menu label={t('Juntar fotografia ou GIF')} icon={ImagePlus} items={[{ label: t('Fotografia'), icon: ImagePlus, run: () => void pick('image/*').then((f) => attach(f[0])) }, { label: t('GIF'), note: t('Frases que se mexem'), icon: ImagePlay, run: () => void import('./GifPick').then((x) => x.pickGif((gif) => {if(valid()&&activeKey.current===draftKey)void sendComment(gif);}), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.'))) }]} />}</>}
            {!held && <Conta n={text.length} max={2000} />}{(text.trim() || media) && <IconButton label={t('Enviar comentário')} icon={SendHorizontal} type="submit" disabled={add.isPending} />}
          </form>
        </>
      ) : <Text kind="muted">{t('Nesta publicação, só algumas pessoas podem comentar.')}</Text>;
  return (
    <div data-comments {...(low ? { className: full ? 'k-lista k-pagina' : 'k-lista', style: INK } : stylex.props(s.box))}>
      {!low ? <div className="k-escreve">{write}</div> : foot ? createPortal(write, foot) : full && post.canComment ? createPortal(<Barra>{write}</Barra>, document.body) : full && write}
      <LiveRow post={post} text={text} />
      {(low || full) && data && !total && !going && sort === 'melhores' && <div className="k-nada" style={INK}><strong>{t('Ainda não há comentários')}</strong><span>{post.tender ? t('Às vezes basta dizer que se está por perto.') : t('Escreve o primeiro comentário.')}</span></div>}
      {error && <Text kind="muted">{error.message}</Text>}
      {(all.length > 2 || replies > 2 || sort !== 'melhores') && <Line between gap={8}><Chips row={low} label={t('Ordenar comentários')} value={sort} onChange={(v) => { setSort(v); setSaid([]); }} options={[['melhores', t('Os que mais interessam')], ['recentes', t('Mais recentes')], ['amigos', t('Dos meus amigos')]]} /><Menu label={t('Opções dos comentários')} icon={SlidersHorizontal} items={[total > 7 && { label: q === undefined ? t('Procurar nos comentários') : t('Fechar a procura'), icon: Search, run: () => setQ(q === undefined ? '' : undefined) }, replies > 0 && open !== true && { label: t('Abrir todas as respostas'), icon: UnfoldVertical, run: () => setOpen(true) }, replies > 0 && open !== false && { label: t('Fechar todas as respostas'), icon: FoldVertical, run: () => setOpen(false) }, post.author.id === me.id && total > 1 && { label: picked ? t('Deixar de escolher') : t('Escolher vários'), icon: ListChecks, run: () => setPicked(picked ? undefined : []) }]} /></Line>}{q !== undefined && <><SearchField autoFocus label={t('Procurar nos comentários')} value={q} onChange={setQ} />{hits && <Text kind="small">{hits.length ? plural(hits.length, 'comentário', 'comentários') : t('Não encontrámos comentários com isso.')}</Text>}</>}{picked && <Line gap={8} wrap><Text as="span" kind="small">{picked.length ? t('{n} escolhidos', { n: picked.length }) : t('Toca nos comentários que queres tratar.')}</Text><Button small disabled={!picked.length || many.isPending} onClick={() => void act('esconder')}>{t('Esconder')}</Button><Button small disabled={!picked.length || many.isPending} onClick={() => void act('mostrar')}>{t('Mostrar')}</Button><Button small variant="danger" disabled={!picked.length || many.isPending} onClick={() => void act('apagar')}>{t('Apagar')}</Button></Line>}{sort === 'amigos' && data && !data.length && <Text kind="muted">{t('Ainda nenhum amigo teu comentou.')}</Text>}
      {going && !going.to && !landed && <Sending what={going} me={face} />}
      {rows.map((x) => <Fragment key={x.id}><One item={x} post={post} bulk={bulk} onReply={(r) => { choose(r); field.current?.focus(); }} />{going?.to && !landed && (going.to.parent ?? going.to.id) === x.id && <Sending what={going} me={face} />}</Fragment>)}
      {cut && <button type="button" className="q-abre q-todos" onClick={() => setFew(false)}>{t('Ver mais {n}', { n: plural(list.length - rows.length, 'comentário', 'comentários') })}</button>}
    </div>
  );
}
