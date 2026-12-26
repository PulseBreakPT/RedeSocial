import { When } from '../ui/When';
import { host, NoteProgress } from './care-extras';
import * as stylex from '@stylexjs/stylex';
import { BellOff, BellRing, Bookmark, BookmarkPlus, Clock, Hash, Heart, MessageCircle, PenLine, Sparkles, Star, UserRound, UsersRound, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { Post, Reaction } from '../../core/types';
import { rpc } from '../api/backend';
import { fire, keepPost, touch, useDo, useGet } from '../api/queries';
import { KINDS, REACTION } from '../lib/reactions';
import { t } from '../lib/i18n';
import { moments } from '../lib/moments';
import { firstName, fullDate, plural, toLocal } from '../lib/util';
import { c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Button, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, Line, Row, Stack, Tag, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import { INK } from './ink';
import { PersonRow, useOpenChat } from './people';
import './plus.css';
import { pickPeople } from './pick';
import { PostCard } from './PostCard';

const s = stylex.create({ link: { textDecorationLine: { default: 'none', ':hover': 'underline' }, color: c.second, fontWeight: 600 } });
type End = { onClose: () => void };
const Tile = ({ as }: { as: LucideIcon }) => <i className="x-tijolo" style={INK}><Icon as={as} size={20} /></i>;
/** Um ícone para cada razão, pelo que ela diz. */
const WHY: [RegExp, LucideIcon][] = [[/favoritos/, Star], [/reagi/, Heart], [/coment|pergunta|respondeu|conversa|Falas/, MessageCircle], [/#|Interessas|Pediste/, Hash], [/amigo|Segues/, UserRound], [/Fazes parte/, UsersRound], [/recente/, Clock]];

// ---------- quem reagiu, republicou e votou ----------
function Reactors({ id, onClose }: { id: string } & End) {
  const chat = useOpenChat(), { data, error } = useGet('getReactors', { id }), [kind, setKind] = useState<Reaction | ''>(''), kinds = KINDS.filter((k) => data?.some((r) => r.kind === k)), list = data?.filter((r) => !kind || r.kind === kind);
  return <Dialog title={t('Reações')} onClose={onClose}>{error ? <Text>{error.message}</Text> : <Stack>{kinds.length > 1 && <Chips label={t('Tipo de reação')} value={kind} onChange={setKind} options={[['', `${t('Todas')} ${data!.length}`], ...kinds.map((k) => [k, String(data!.filter((r) => r.kind === k).length), REACTION[k][1]] as const)]} />}<ul>{list?.map((r) => <PersonRow key={r.person.id} who={r.person} why={<Line gap={4}><Icon as={REACTION[r.kind][1]} size={18} />{t(REACTION[r.kind][0])}</Line>}>{r.person.friendship === 'amigo' ? <Button small icon={MessageCircle} onClick={() => { onClose(); void chat(r.person.id); }}>{t('Mensagem')}</Button> : undefined}</PersonRow>)}</ul></Stack>}</Dialog>;
}
export const openReactors = (id: string) => show((close) => <Reactors id={id} onClose={close} />);
function Reposts({ post, onClose }: { post: Post } & End) {
  const { data } = useGet('getReposts', { id: post.id });
  return <Dialog title={t('Quem republicou')} onClose={onClose}><Stack gap={16}>{data && !data.people.length && !data.quotes.length && <Text kind="muted">{t('Ainda ninguém que possas ver republicou isto.')}</Text>}{!!data?.people.length && <ul>{data.people.map((p) => <PersonRow key={p.id} who={p} />)}</ul>}{!!data?.quotes.length && <div><Text kind="strong">{t('Com as suas palavras')}</Text>{data.quotes.map((q) => <PostCard key={q.id} post={q} />)}</div>}</Stack></Dialog>;
}
export const openReposts = (post: Post) => show((close) => <Reposts post={post} onClose={close} />);
function Voters({ id, onClose }: { id: string } & End) {
  const { data, error } = useGet('getVoters', { id }), [at, setAt] = useState('');
  const now = data?.find((o) => o.id === at) ?? data?.find((o) => o.people.length) ?? data?.[0];
  return <Dialog title={t('Quem votou')} onClose={onClose}>{error ? <Text>{error.message}</Text> : now && <Stack><Chips label={t('Opção')} value={now.id} onChange={setAt} options={data!.map((o) => [o.id, `${o.label} ${o.people.length}`] as const)} />{now.people.length ? <ul>{now.people.map((p) => <PersonRow key={p.id} who={p} />)}</ul> : <Text kind="muted">{t('Ainda ninguém escolheu isto.')}</Text>}</Stack>}</Dialog>;
}
export const openVoters = (id: string) => show((close) => <Voters id={id} onClose={close} />);

// ---------- porque é que isto aparece ----------
function Why({ post, onClose }: { post: Post } & End) {
  const { data } = useGet('getWhy', { id: post.id }), tune = useDo('tune'), bond = useDo('setLink', { also: ['posts'] }), navigate = useNavigate(), name = firstName(post.author.name), a = data?.author, link = (kind: 'favorito' | 'silencia', on: boolean, said: string) => bond.mutate({ who: post.author.id, kind, on }, { onSuccess: () => toast(said) });
  return <Dialog title={t('Porque estás a ver isto')} onClose={onClose} foot={<Button onClick={() => { onClose(); void navigate('/definicoes/feed'); }}>{t('Acertar o que vejo')}</Button>}>{data && <Stack gap={24}>
    <ul>{data.reasons.map((r) => <Row key={r.text} flat lead={<Tile as={(WHY.find(([k]) => k.test(r.text)) ?? [0, Sparkles] as const)[1]} />} title={t(r.text)} />)}{!data.reasons.length && <Row flat lead={<Tile as={Clock} />} title={t('É pública e foi publicada há pouco')} />}</ul>
    {data.topics.length > 0 && <Stack gap={12}><Text kind="strong">{t('Assuntos desta publicação')}</Text>{data.topics.map((k) => <Line key={k.name} between wrap><Text as="span">#{k.name}</Text><Chips label={k.name} value={String(k.choice)} onChange={(v) => tune.mutate({ topic: k.name, choice: Number(v) })} options={[['-1', t('Menos')], ['0', t('Normal')], ['1', t('Mais')]]} /></Line>)}</Stack>}
    {a && <Stack gap={12}><Text kind="strong">{a.name}</Text><Line gap={8} wrap><Button small aria-pressed={a.favorite} onClick={() => link('favorito', !a.favorite, a.favorite ? t('{name} saiu dos favoritos.', { name }) : t('Vais ver {name} primeiro.', { name }))}>{a.favorite ? t('Tirar dos favoritos') : t('Ver primeiro')}</Button><Button small aria-pressed={a.muted} onClick={() => link('silencia', !a.muted, a.muted ? t('Voltas a ver {name}.', { name }) : t('Combinado, já não vês. Se mudares de ideias, está nas definições.'))}>{a.muted ? t('Deixar de silenciar') : t('Silenciar')}</Button></Line></Stack>}
    <Text kind="small">{t('São estas as contas que fazemos. Não há mais nada escondido, e ninguém paga para aparecer.')}</Text>
  </Stack>}</Dialog>;
}
export const openWhy = (post: Post) => show((close) => <Why post={post} onClose={close} />);

// ---------- histórico de edições, com o que mudou ----------
/** Palavras que saíram e que entraram, entre dois textos. */
export function changes(a: string, b: string): [' ' | '-' | '+', string][] {
  const x = a.match(/\s+|[^\s]+/g) ?? [], y = b.match(/\s+|[^\s]+/g) ?? []; if (x.length * y.length > 400_000) return [['-', a], ['+', b]];
  const w = Array.from({ length: x.length + 1 }, () => new Uint16Array(y.length + 1)); for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) w[i]![j] = x[i] === y[j] ? w[i + 1]![j + 1]! + 1 : Math.max(w[i + 1]![j]!, w[i]![j + 1]!);
  const out: [' ' | '-' | '+', string][] = [], put = (k: ' ' | '-' | '+', v: string) => { const last = out.at(-1); if (last?.[0] === k) last[1] += v; else out.push([k, v]); };
  let i = 0, j = 0; while (i < x.length || j < y.length) { if (i < x.length && j < y.length && x[i] === y[j]) { put(' ', x[i]!); i++; j++; } else if (j >= y.length || (i < x.length && w[i + 1]![j]! >= w[i]![j + 1]!)) put('-', x[i++]!); else put('+', y[j++]!); }
  return out;
}
function Edits({ post, onClose }: { post: Post } & End) {
  const { data } = useGet('getEdits', { id: post.id }), all = [...data?.map((e) => e.text) ?? [], post.text], when = data ?? [];
  return <Dialog title={t('O que foi mudado')} onClose={onClose}><Stack gap={16}>{data && all.map((text, i) => <div key={i}><Text kind="small">{i === all.length - 1 ? t('Agora') : t('Até {when}', { when: fullDate(when[i]!.at) })}</Text><Text>{i ? changes(all[i - 1]!, text).map(([k, v], n) => k === '-' ? <del key={n} style={{ opacity: 0.55 }}>{v}</del> : k === '+' ? <ins key={n} style={{ fontWeight: 700, textDecoration: 'none' }}>{v}</ins> : v) : text || t('(sem texto)')}</Text></div>).reverse()}</Stack></Dialog>;
}
export const openEdits = (post: Post) => show((close) => <Edits post={post} onClose={close} />);

// ---------- ouvir ----------
/** Lê a publicação em voz alta, com a voz que o aparelho tiver para a língua do texto. */
export function listen(post: Post) {
  const v = speechSynthesis; v.cancel(); const say = new SpeechSynthesisUtterance(`${post.author.name}. ${post.text.replace(/https?:\/\/\S+/g, '').replace(/[#@]/g, '')}`.slice(0, 4000)), lang = post.lang ?? 'pt'; say.lang = lang === 'pt' ? 'pt-PT' : lang; const voice = v.getVoices().find((k) => k.lang.replace('_', '-') === say.lang) ?? v.getVoices().find((k) => k.lang.startsWith(lang)); if (voice) say.voice = voice;
  say.onerror = (e) => { if (e.error !== 'canceled' && e.error !== 'interrupted') toast(t('Desculpa, este aparelho não consegue ler em voz alta.')); };
  v.speak(say); toast(t('A ler a publicação de {name}.', { name: post.author.name }), { long: true, action: { label: t('Parar'), run: () => v.cancel() } });
}
// ---------- notas da comunidade ----------
function Notes({ post, onClose }: { post: Post } & End) {
  const { data } = useGet('getNotes', { post: post.id }), rate = useDo('rateNote', { also: ['posts'] }), drop = useDo('deleteNote', { ok: t('A nota já saiu.') }), add = useDo('addNote', { ok: t('Obrigado pela nota. Aparece quando pessoas sem ligação entre si a acharem útil.') });
  const write = async () => { const text = await ask({ title: t('Escrever uma nota'), text: t('Acrescenta um facto que falta, sem opinião.'), field: { label: t('Nota'), max: 400, min: 20, long: true }, yes: t('Continuar') }); if (!text) return; const source = await ask({ title: t('Qual é a fonte?'), text: t('Falta a fonte. Sem ela, a nota não ajuda ninguém.'), field: { label: t('Endereço da fonte'), type: 'url', min: 8, max: 600 }, yes: t('Enviar nota') }); if (source) add.mutate({ post: post.id, text, source }); };
  return <Dialog title={t('Notas da comunidade')} onClose={onClose} foot={<Button variant="primary" icon={PenLine} onClick={write}>{t('Escrever nota')}</Button>}><Stack gap={16}><Text kind="muted">{t('Uma nota só aparece na publicação quando pessoas que não são amigas entre si concordam que ajuda.')}</Text>{data?.map((n) => <Stack key={n.id} gap={8}><Line gap={8} wrap><Tag blue={n.state === 'visivel'}>{t(n.state === 'visivel' ? 'Visível' : n.state === 'recusada' ? 'Recusada' : 'Em avaliação')}</Tag>{n.mine && <Tag>{t('Escrita por ti')}</Tag>}</Line><Text>{n.text}</Text><a href={n.source} target="_blank" rel="noopener noreferrer nofollow" {...stylex.props(s.link)}>{host(n.source)}</a><NoteProgress total={n.total} useful={n.useful} state={n.state} />{n.mine && <div><Button variant="danger" small onClick={async () => { if (await ask({ title: t('Tirar a tua nota?'), text: t('As opiniões que recebeu também desaparecem.'), yes: t('Tirar'), danger: true })) drop.mutate({ id: n.id }); }}>{t('Tirar')}</Button></div>}{!n.mine && <Line gap={8}><Button small variant={n.vote === 'sim' ? 'yes' : 'secondary'} aria-pressed={n.vote === 'sim'} onClick={() => rate.mutate({ id: n.id, on: true })}>{n.vote === 'sim' ? t('Achaste útil') : t('É útil')}</Button><Button small variant={n.vote === 'nao' ? 'no' : 'secondary'} aria-pressed={n.vote === 'nao'} onClick={() => rate.mutate({ id: n.id, on: false })}>{n.vote === 'nao' ? t('Achaste que não ajuda') : t('Não ajuda')}</Button></Line>}</Stack>)}{data && !data.length && <Text>{t('Ainda não há notas nesta publicação.')}</Text>}</Stack></Dialog>;
}
export const openNotes = (post: Post) => show((close) => <Notes post={post} onClose={close} />);

// ---------- guardar e lembrar ----------
function Boxes({ post, onClose }: { post: Post } & End) {
  const { data } = useGet('getBoxes'), make = useDo('saveBox', { done: (b) => { keepPost(post, true, b.id); toast(t('Guardado na nova coleção.')); onClose(); } });
  return <Dialog title={t('Guardar em…')} onClose={onClose} foot={<Button icon={BookmarkPlus} onClick={async () => { const name = await ask({ title: t('Nova coleção'), field: { label: t('Nome'), max: 40, min: 1 }, yes: t('Criar') }); if (name) make.mutate({ name }); }}>{t('Nova coleção')}</Button>}><ul><Row flat lead={<Tile as={Bookmark} />} title={t('Guardados')} sub={t('Sem coleção')} onClick={() => { keepPost(post, true); onClose(); }} />{data?.map((b) => <Row key={b.id} flat lead={<Tile as={BookmarkPlus} />} title={b.name} sub={plural(b.count, 'publicação', 'publicações')} onClick={() => { keepPost(post, true, b.id); toast(t('Guardado em {name}.', { name: b.name })); onClose(); }} />)}</ul></Dialog>;
}
export const openBoxes = (post: Post) => show((close) => <Boxes post={post} onClose={close} />);
function Remind({ post, onClose }: { post: Post } & End) {
  const [at, setAt] = useState(''), go = useDo('save'), set = (remind: number) => go.mutate({ id: post.id, on: true, remind }, { onSuccess: () => { toast(remind ? t('Damos-te um toque {when}. Fica nos Guardados.', { when: fullDate(remind) }) : t('Combinado, já não te lembramos.')); onClose(); } });
  return <Dialog title={t('Lembrar-me disto')} onClose={onClose} foot={<Button variant="primary" disabled={!at || go.isPending} onClick={() => set(new Date(at).getTime())}>{t('Lembrar nessa hora')}</Button>}><Stack>{post.remind && <Row flat lead={<Tile as={BellOff} />} title={t('Marcado para {when}', { when: fullDate(post.remind) })} sub={t('Toca para desmarcar')} onClick={() => set(0)} />}<ul>{moments().map(([label, ts]) => <Row key={label} flat lead={<Tile as={BellRing} />} title={label} sub={fullDate(ts)} onClick={() => set(ts)} />)}</ul><When label={t('Ou escolhe a hora')} min={toLocal(Date.now() + 3e5)} value={at} onChange={(e) => setAt(e)} /></Stack></Dialog>;
}
export const openRemind = (post: Post) => show((close) => <Remind post={post} onClose={close} />);
/** Porque é que se guardou isto: uma nota que mais ninguém vê. */
export async function openMine(post: Post) { const note = await ask({ title: t('A tua nota'), text: t('Só tu a lês. Apaga o texto para a tirares.'), field: { label: t('Nota'), value: post.savedNote ?? '', long: true, max: 300 }, yes: t('Guardar') }); if (typeof note !== 'string') return; await rpc('save', { id: post.id, on: true, note: note.trim() }).catch((e: Error) => toast(e.message)); touch('posts'); }

// ---------- quem não vê ----------
export const hideFrom = (post: Post) => pickPeople({ title: t('Esconder de…'), yes: t('Guardar'), hint: t('Deixam de ver esta publicação e não ficam a saber.'), value: post.but?.map((p) => p.id) ?? [], max: 100, onDone: (but) => { fire('editPost', { id: post.id, but }); touch('posts'); toast(but.length ? t('Escondida de {n}.', { n: plural(but.length, 'pessoa', 'pessoas') }) : t('Já não está escondida de ninguém.')); } });
export const retag = (post: Post) => pickPeople({ title: t('Marcar pessoas'), yes: t('Guardar'), value: post.tagged?.map((p) => p.id) ?? [], max: 20, onDone: (tagged) => { fire('editPost', { id: post.id, tagged }); touch('posts'); toast(t('As marcações já estão guardadas.')); } });
