import { Swatches } from '../ui/Swatches';
import { When } from '../ui/When';
import * as stylex from '@stylexjs/stylex';
import { LoaderCircle, SpellCheck, AudioLines, CalendarDays, Captions, ChartNoAxesColumn, ChevronLeft, ChevronRight, CircleHelp, Clapperboard, Clock, Eye, EyeOff, FileText, Film, ImagePlus, LayoutTemplate, MapPin, MessageCircle, Music, PenLine, Plus, Save, Scissors, ScrollText, Settings2, SmilePlus, UserRoundPlus, UsersRound, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AUDIENCES, type Audience, type MediaUse, type Person, type Recur, type Words as Lines } from '../../core/types';
import { rpc, type In } from '../api/backend';
import { touch, useDo, useGet, useGetIf, useMe } from '../api/queries';
import { addToFeed } from '../api/feedInsertion';
import { playTrack, TRACKS } from '../lib/audio';
import { ANON } from '../lib/anon';
import { t } from '../lib/i18n';
import { canRecord, pick, send, toneOf, use, where, type Caption } from '../lib/media';
import { moments } from '../lib/moments';
import { postDraft as draft, sessionDraftEpoch, nextPostAudience, rememberPostAudience } from '../lib/sessionDrafts';
import { ago, calm, clip, firstName, span, toLocal } from '../lib/util';
import { closeComposer, openComposer, type ComposerState } from '../layout/composer-state';
import { bp, c } from '../theme/tokens.stylex';
import { recuo } from '../ui/arco';
import { ask } from '../ui/ask';
import { Avatar, Button, Field, hideOnPhone, Icon, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, Line, Menu, Progress, Row, Select, Stack, Switch, Tag, Text, Wrong } from '../ui/kit';
import { FileRow, Photo, Still } from '../ui/media';
import type { Item as Choice, Items } from '../ui/Menu';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import { Write, type WriteRef } from '../ui/Write';
import { INK } from './ink';
import { Quoted } from './Quoted';
import { openEmojis } from './abrirEmojis';
import './janelas.css';
import '../ui/canto.css';
import { editMedia } from './MediaEditor';
import { pickPeople } from './pick';
import { AUDIENCE } from './PostCard';
import { openRecorder } from './Recorder';
import { Words } from './Words';
import { Duo } from './Duo';
import './plus.css';
import { offerCare } from './Amparo';
import { readRules, sureToSay, sureToShow } from './cuidado';
import { Again, Also, type Place } from './publicar/Alem';
import { Percebi } from './publicar/Percebi';

const MAX = 5000;
const s = stylex.create({
  who: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }, name: { display: 'grid', justifyItems: 'start', gap: 4, fontWeight: 700 },
  long: { fontSize: { default: 16, [bp.phone]: 16 }, letterSpacing: 'normal' }, text: { minHeight: { default: 148, [bp.phone]: 132, [bp.short]: 60 }, borderColor: 'transparent', backgroundColor: 'transparent', paddingBlock: 0, paddingInline: 0, fontSize: { default: 25, [bp.phone]: 20 }, letterSpacing: '-.02em', lineHeight: 1.45, boxShadow: 'none', outlineWidth: 0 },
  send: { marginLeft: 'auto' }, strip: { display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }, item: { position: 'relative', flexShrink: 0, width: 168, height: 168, borderRadius: 16, overflow: 'hidden', backgroundColor: c.inset }, tools: { position: 'absolute', insetInline: 6, bottom: 6, display: 'flex', justifyContent: 'space-between' }, tool: { width: 34, height: 34, backgroundColor: { default: '#14171fd9', ':hover': '#14171f' }, color: '#ffffff' }, drop: { position: 'absolute', top: 6, right: 6 }, len: { position: 'absolute', top: 10, left: 10, paddingBlock: 2, paddingInline: 8, borderRadius: 6, backgroundColor: '#14171fd9', color: '#ffffff', fontSize: 12, fontWeight: 600 },
  option: { display: 'flex', alignItems: 'end', gap: 8 }, grow: { flexGrow: 1 }, words: { aspectRatio: '4/3', borderRadius: 16, overflow: 'hidden' },
  // Fica sempre à vista, mesmo com a janela cheia ou o telemóvel deitado.
  foot: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2 }, left: { color: c.muted, fontSize: 13, marginRight: 12 }, quote: { padding: 16, borderRadius: 12, borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, maxHeight: 120, overflow: 'hidden' },
  // As partes de um fio, ligadas por uma linha que desce da cara de quem escreve.
  part: { position: 'relative', display: 'grid', gap: 8, paddingLeft: 40, '::before': { content: '""', position: 'absolute', left: 23, top: -10, bottom: 6, width: 2, borderRadius: 99, backgroundColor: c.edge } }, partHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 40 }, partText: { minHeight: 84, fontSize: { default: 20, [bp.phone]: 16 } }, small: { width: 108, height: 108 },
  over: { outlineWidth: 2, outlineStyle: 'dashed', outlineColor: c.link, outlineOffset: 8, borderRadius: 8 },
});
// O texto temporário fica em memória nesta sessão; os rascunhos duráveis são guardados no perfil.
/** Divide um texto comprido em partes que se leem bem, sem cortar frases. */
const withAlt = ({ alt, ...m }: MediaUse, all: Map<string, string>): MediaUse => { const now = (all.get(m.id) ?? alt ?? '').trim(); return { ...m, ...(now && { alt: now }) }; };
export function split(text: string, size = 420): string[] { const out: string[] = []; for (const bit of text.trim().split(/\n{2,}/).flatMap((p) => (p.length > size ? p.match(/[^.!?…]+[.!?…]*\s*/g) ?? [p] : [p]).map((k, i) => [k.trim(), i === 0] as const))) { const [k, fresh] = bit, at = out.at(-1); if (at !== undefined && at.length + k.length < size) out[out.length - 1] = `${at}${fresh ? '\n\n' : ' '}${k}`; else out.push(k); } return out.slice(0, 15); }
const TEXTS: [string, string][] = [['Três coisas que aprendi', 'Três coisas que aprendi esta semana:\n\n1. \n2. \n3. '], ['Receita', 'Receita de \n\nPreciso de:\n- \n- \n\nComo se faz:\n1. \n2. '], ['Procuro', 'Procuro \n\nOnde: \nAté quando: \nQuem souber de alguma coisa, que me diga.'], ['Antes e depois', 'Antes: \nDepois: \n\nO que mudou: '], ['Recomendo', 'Recomendo \n\nPorquê: \nPara quem: '], ['Agradecimento', 'Obrigado a @ \n\npor ']];
const REELS: [string, Lines][] = [['Lista rápida', { lines: ['Três sítios para ir a pé', '1. O jardim, cedo', '2. O miradouro, ao fim da tarde', '3. O rio, à noite'], tone: 3, style: 'corte' }], ['Pergunta', { lines: ['Uma pergunta', 'E se fizéssemos menos', 'mas melhor?', 'Responde aqui em baixo'], tone: 1, style: 'subida' }], ['Convite', { lines: ['Está quase', 'Este sábado', 'às 18h', 'Aparece'], tone: 4, style: 'eco' }], ['Citação', { lines: ['Alguém me disse:', '“Devagar também se chega.”', 'Tinha razão.'], tone: 2, style: 'subida' }]];


type Item = { m?: MediaUse; key: string; part: number; name: string; /** Não chegou: fica aqui para se tentar outra vez. */ again?: () => void };
type Bit = { key: string; text: string; media: MediaUse[]; busy: number };
const bit = (text = '', media: MediaUse[] = []): Bit => ({ key: String(Math.random()), text, media, busy: 0 });
/** Uma das partes seguintes de um fio. */
function Part({ b, n, onChange, onDrop }: { b: Bit; n: number; onChange: (f: (b: Bit) => Bit) => void; onDrop: () => void }) {
  const add = async (files: File[]) => { for (const f of files.slice(0, 10 - b.media.length)) { onChange((x) => ({ ...x, busy: x.busy + 1 })); try { const [up, tom] = await Promise.all([send(f), f.type.startsWith('image/') ? toneOf(f) : undefined]), m = { ...use(up), ...(tom && { tom }) }; onChange((x) => ({ ...x, media: [...x.media, m] })); } catch (e) { toast((e as Error).message); } onChange((x) => ({ ...x, busy: x.busy - 1 })); } };
  return <div {...stylex.props(s.part)}><div {...stylex.props(s.partHead)}><Text as="span" kind="small">{t('Parte {n}', { n })}</Text><Line gap={0}><IconButton label={t('Juntar fotografias à parte {n}', { n })} icon={ImagePlus} disabled={b.busy > 0} onClick={() => void pick('image/*,video/*', true).then(add)} /><IconButton label={t('Tirar a parte {n}', { n })} icon={X} onClick={onDrop} /></Line></div>
    <Write label={t('Texto da parte {n}', { n })} placeholder={t('E depois…')} autoFocus value={b.text} maxLength={MAX} onChange={(text) => onChange((x) => ({ ...x, text }))} style={[s.text, s.partText]} />
    {b.media.length > 0 && <div {...stylex.props(s.strip)}>{b.media.map((m) => <div key={m.id} {...stylex.props(s.item, s.small)}>{m.kind === 'video' ? <Still m={m} /> : <Photo id={m.id} lazy={false} />}<IconButton label={t('Tirar')} icon={X} size={16} style={[s.tool, s.drop]} onClick={() => onChange((x) => ({ ...x, media: x.media.filter((k) => k !== m) }))} /></div>)}</div>}</div>;
}
export function readableTags(value:string) {
  const names:Record<string,string>={sãojoão:'SãoJoão',bomdia:'BomDia',boanoite:'BoaNoite',boasfestas:'BoasFestas',anonovo:'AnoNovo',fimdesemana:'FimDeSemana',riaformosa:'RiaFormosa'};
  return value.replace(/#([\p{L}\p{N}_]+)/gu,(original,tag:string)=>{
    const known=names[tag.toLocaleLowerCase('pt-PT')];
    if(typeof known==='string')return '#'+known;
    if(!tag.includes('_'))return original;
    return '#'+tag.replace(/(^|_)(\p{L})/gu,(_,prefix:string,letter:string)=>prefix+letter.toLocaleUpperCase('pt-PT'));
  });
}
export function Composer({ start, group, daily: today, asked, quote, draft: old, edit, text: first, event: firstEvent, challenge, after, fim, duet: beside, sound: from }: ComposerState) {
  const daily = today ?? asked?.text, duet = beside ?? old?.duet ?? undefined, sound = from?.sound ?? (old?.sound && !old.sound.original ? old.sound : undefined);
  const cited = quote ?? old?.quote ?? edit?.quote;
  const me = useMe(), [epoch] = useState(sessionDraftEpoch), base = edit ?? old, plain = !base && !quote && !group && !daily && !after && !duet && !sound && first === undefined, [half] = useState(() => (plain && start !== 'frases' ? draft.read(me.id) : undefined)), field = useRef<WriteRef>(null), { data: events } = useGet('getEvents', { when: 'meus' });
  const [text, setText] = useState(() => first ?? base?.text ?? half?.text ?? ''), [audience, setAudience] = useState<Audience>(after ? after.audience : base?.audience ?? (asked && !group ? 'amigos' : undefined) ?? nextPostAudience(me.id,me.settings.privado||me.minor)), [items, setItems] = useState<Item[]>(() => base?.media.map(({ people, ...m }) => ({ m: { ...m, ...(people?.length && { tags: people.map((p) => ({ user: p.person.id, x: p.x, y: p.y })) }) }, key: m.id, part: 1, name: m.name ?? '' })) ?? []);
  const [options, setOptions] = useState<string[] | undefined>(base?.poll?.options.map((o) => o.label) ?? half?.options ?? (start === 'sondagem' ? ['', ''] : undefined)), [multi, setMulti] = useState(!!base?.poll?.multi), [named, setNamed] = useState(!!base?.poll?.open), [grow, setGrow] = useState(!!base?.poll?.grow), [every, setEvery] = useState<Recur | ''>(edit?.every ?? ''), [also, setAlso] = useState<Place[]>([]), [but, setBut] = useState<Person[]>(base?.but ?? []), [warn, setWarn] = useState(base?.warn ?? ''), [hours, setHours] = useState('72'), [words, setWords] = useState<Lines | undefined>(base?.words ?? (start === 'frases' ? { lines: [''], tone: 1, style: 'subida' } : undefined)), [music, setMusic] = useState(base?.music ?? sound?.music ?? duet?.music ?? (sound || duet ? '' : start === 'frases' ? 'pulso' : '')), [short, setShort] = useState(!!base?.short);
  const [place, setPlace] = useState(base?.pendingPlace ?? base?.place ?? ''), [tagged, setTagged] = useState<Person[]>(base?.tagged ?? []), [co, setCo] = useState<Person[]>([]), [question, setQuestion] = useState(base?.question ?? start === 'pergunta'), [event, setEvent] = useState<{ id: string; name: string } | undefined>(base?.event ?? firstEvent), [more, setMore] = useState(false);
  const [comments, setComments] = useState<NonNullable<In<'publish'>['comments']>>('todos'), [hide, setHide] = useState(base?.likes === null), [sensitive, setSensitive] = useState(!!base?.sensitive), [ai, setAi] = useState(!!base?.ai), [at, setAt] = useState(base?.status === 'agendado' ? toLocal(base.at) : ''), [error, setError] = useState(''), [over, setOver] = useState(false), [helping, setHelping] = useState(false);
  const [parts, setParts] = useState<Bit[]>(() => half?.parts?.map((k) => bit(k)) ?? []), { data: drafts } = useGetIf(plain, 'getPosts', { show: 'rascunhos' }), { data: fio } = useGetIf(old?.chain, 'getThread', { id: old?.id ?? '' }), loaded = useRef(false), reel = !!(duet || sound), partOf = (key: string) => (f: (b: Bit) => Bit) => setParts((l) => l.map((b) => (b.key === key ? f(b) : b)));
  useEffect(() => { if (fio && !loaded.current) { loaded.current = true; setParts(fio.items.map((p) => bit(p.text, p.media.map(({ people: _, ...m }) => m)))); } }, [fio]);
  // Sem nome: só nas comunidades que o deixam, e só com o que não diz quem foi.
  const { data: home } = useGetIf(group && !challenge && !quote && !after, 'getGroup', { id: group?.id ?? '' }), [hide0, setVeil] = useState(false), [alias, setAlias] = useState(''), veil = !!edit?.veiled || (hide0 && !!home?.nameless), face: Person = edit?.veiled ? edit.author : veil ? { ...me, id: ANON, name: alias.trim() || t('Alguém sem nome'), tone: 5 } : me;
  // Dentro de uma comunidade: a equipa pode deixar a repetir-se, e quem está em várias publica em todas de uma vez.
  const team = !!home?.role && home.role !== 'membro', whole1 = !parts.length && !words && !event && !short, again = edit ? edit.status === 'agendado' && !!edit.group && !!edit.canModerate : !!group && team && !veil && whole1, wide = !!group && !edit && !veil && !challenge && !after && !old;
  const goVeil = async (on: boolean) => {
    if (on && (parts.length || words || place || tagged.length || co.length || event || at || items.some((i) => i.m?.tags?.length))) {
      if (!await ask({ title: t('Tirar o que diz quem és?'), text: t('Sem nome não vão o fio, o vídeo de palavras, o local, o encontro, as pessoas marcadas nem a hora marcada.'), yes: t('Tirar e continuar') })) return;
      setParts([]); setWords(undefined); setPlace(''); setTagged([]); setCo([]); setEvent(undefined); setAt(''); setItems((l) => l.map((i) => { if (!i.m?.tags) return i; const { tags: _, ...m } = i.m; return { ...i, m }; }));
    }
    setVeil(on);
  };
  const fresh = !base && !quote && !group && !daily && !after && !reel;
  useEffect(() => { if (fresh && plain) draft.write(epoch,me.id,{ text, ...(options && { options }), ...(parts.length && { parts: parts.map((b) => b.text) }) }); }, [text, options, parts, fresh, plain, me.id]);
  const media = items.flatMap((i) => (i.m ? [i.m] : [])), busy = items.some((i) => !i.m && !i.again) || parts.some((b) => b.busy > 0), poll = options?.map((o) => o.trim()).filter(Boolean), lines = words?.lines.map((l) => l.trim()).filter(Boolean) ?? [];
  const editorAlive=useRef(true);useEffect(()=>{editorAlive.current=true;return()=>{editorAlive.current=false;};},[]);
  const activeEdit=()=>editorAlive.current&&epoch===sessionDraftEpoch(),endEdit=()=>{if(activeEdit()){editorAlive.current=false;closeComposer();}};
  const publish = useDo('publish', { quiet: true, also: ['people', 'groups'] }), save = useDo('editPost', { quiet: true, done: ()=>{if(activeEdit()){toast(t('Está guardado.'));endEdit();}} }), setPost = useDo('setPost');
  const edited:In<'editPost'>|undefined=edit&&{id:edit.id,text:text.trim(),audience,hideCounts:hide,place:me.minor?'':place.trim(),ai,sensitive,warn:sensitive?warn.trim():'',but:but.map(p=>p.id),media,...(at&&edit.status==='agendado'&&{at:new Date(at).getTime()}),...(every!==(edit.every??'')&&{every:every||'nao' as const})};
  const [initialEdit]=useState(()=>JSON.stringify(edited)),closingEdit=useRef(false);

  const add = async (files: File[], asFile = false, captions: Caption[] = []) => {
    setError(''); const room = files.slice(0, 10 - items.length); if (files.length > room.length) toast(t('Só cabem 10 ficheiros de cada vez.'));
    await Promise.all(room.map((f) => { const key = `${f.name}${Math.random()}`; setItems((l) => [...l, { key, part: 0, name: f.name }]); return up1(f, key, asFile, captions); }));
  };
  const up1 = async (f: File, key: string, asFile: boolean, captions: Caption[]): Promise<void> => {
    try { const [up, tom] = await Promise.all([send(f, { asFile, onProgress: (part) => setItems((l) => l.map((i) => (i.key === key ? { ...i, part } : i))) }), !asFile && f.type.startsWith('image/') ? toneOf(f) : undefined]), m = { ...use(up), ...(tom && { tom }), ...(captions.length && { captions }) }; setItems((l) => l.map((i) => (i.key === key ? { ...i, m, part: 1 } : i))); if (up.ai) { setAi(true); toast(t('Este ficheiro diz que foi feito com IA. Pomos essa indicação na publicação.')); } if (m.kind === 'video' && (m.dur ?? 0) <= 90 && (m.h ?? 0) > (m.w ?? 0)) setShort(true); if (m.kind === 'video' && reel) { setShort(true); setWords(undefined); } } catch (e) { toast((e as Error).message); const again = () => { setItems((l) => l.map((i) => (i.key === key ? { key, part: 0, name: f.name } : i))); void up1(f, key, asFile, captions); }; setItems((l) => l.map((i) => (i.key === key ? { key, part: 0, name: f.name, again } : i))); }
  };
  useEffect(() => { if (start === 'video' && canRecord()) openRecorder('video', (f, k) => void add([f], false, k)); if (start === 'audio' && canRecord()) openRecorder('audio', (f, k) => void add([f], false, k)); }, []);
  const body = (isDraft: boolean): In<'publish'> => veil && group ? { text: text.trim(), audience, media, group: group.id, nameless: true, ...(alias.trim() && { alias: alias.trim() }), ...(poll && poll.length > 1 && { poll: { options: poll, hours: Number(hours), multi, open: named, grow } }), ...(question && { question }), ...(music && { music }), ...(comments !== 'todos' && { comments }), ...(hide && { hideCounts: true }), ...(ai && { ai }), ...(sensitive && { sensitive, ...(warn.trim() && { warn: warn.trim() }) }), lang: document.documentElement.lang.slice(0, 2) } : ({
    text: text.trim(), audience, media, ...(group && { group: group.id }), ...(challenge && { challenge: challenge.id, ...(challenge.step !== undefined && { step: challenge.step }) }), ...(poll && poll.length > 1 && { poll: { options: poll, hours: Number(hours), multi, open: named, grow } }), ...(event && { event: event.id }), ...(question && { question }), ...(today && { daily: true }), ...(asked && { ask: asked.id }), ...(!me.minor && place.trim() && { place: place.trim() }), ...(lines.length && words && { words: { ...words, lines } }), ...(music && { music }), ...((short && !parts.length && media.some((m) => m.kind === 'video')) && { short }),
    ...(tagged.length && { tagged: tagged.map((p) => p.id) }), ...(co.length && { co: co.map((p) => p.id) }), ...(quote && { quote: quote.id }), ...(old?.quote && { quote: old.quote.id }), ...(comments !== 'todos' && { comments }), ...(hide && { hideCounts: true }), ...(ai && { ai }), ...(sensitive && { sensitive, ...(warn.trim() && { warn: warn.trim() }) }), ...(but.length && !group && { but: but.map((p) => p.id) }), ...(at && { at: new Date(at).getTime() }), ...(every && again && !isDraft && { every }), ...(also.length > 0 && wide && !isDraft && { also: also.map((k) => k.id) }), ...(isDraft && { draft: true }), ...(parts.length && { more: parts.map((b) => ({ text: b.text.trim(), media: b.media })) }), ...(after && { after: after.id, ...(fim && { fim }) }), ...(duet && { duet: duet.id }), ...(sound && { sound: sound.id }), ...(old && { from: old.id }), lang: document.documentElement.lang.slice(0, 2),
  });
  const go = async (isDraft = false) => {
    if(epoch!==sessionDraftEpoch())return;
    setError('');
    if (!isDraft && media.some(m=>m.kind==='foto' && !m.alt?.trim()) && !await ask({title:'Falta descrever a fotografia',text:'Uma descrição ajuda quem usa um leitor de ecrã.',yes:'Continuar sem descrição',no:'Voltar e descrever'})) return;
    if (!isDraft && question && text.trim().length >= 5) {
      const similar = await rpc('similarQuestions',{q:text}).catch(()=>[]);
      if(epoch!==sessionDraftEpoch())return;
      if (similar.length && !await ask({title:'Já se perguntou isto?',text:similar.map(q=>q.text).join('\n'),yes:'Publicar outra pergunta',no:'Rever'})) return;
    }
    if(epoch!==sessionDraftEpoch())return;
    if (edited) {if(activeEdit())save.mutate(edited, { onError: (e) => {if(activeEdit())setError(e.message);} });return;}
    if (options && (poll?.length ?? 0) < 2) return setError(t('Dá pelo menos duas opções à sondagem.')); if (reel && !lines.length && !media.some((m) => m.kind === 'video')) return setError(t('Escreve pelo menos uma frase, ou junta um vídeo.')); if (parts.some((b) => !b.text.trim() && !b.media.length)) return setError(t('Há uma parte do fio sem nada.'));
    const whole = [text, ...lines, ...parts.map((b) => b.text)].join('\n'); if (!isDraft && !await sureToSay(whole, t('Publicar na mesma'))) return; if(epoch!==sessionDraftEpoch())return; if (!isDraft && (audience === 'publico' || group) && !await sureToShow(whole, t('Publicar na mesma'))) return;
    try { if (group && !isDraft && !await readRules(group.id)) return; if(epoch!==sessionDraftEpoch())return; const r = await publish.mutateAsync(body(isDraft)); if(epoch!==sessionDraftEpoch())return; if (fresh) draft.write(epoch,me.id,{ text: '' }); if (plain && !isDraft) rememberPostAudience(epoch,me.id,'closer' in r&&r.closer?'amigos':audience); closeComposer(); const said = isDraft ? '' : whole, others = 'also' in r ? r.also : undefined; if (others?.length) { const bad = others.filter((k) => k.why), wait = others.filter((k) => k.status === 'pendente').length, name = (k: string) => also.find((x) => x.id === k)?.name ?? ''; offerCare(said, () => toast(bad.length ? t('Não saiu em {names}: {why}', { names: bad.map((k) => name(k.group)).join(', '), why: bad[0]!.why! }) : [at ? t('Está agendado em {n} comunidades.', { n: others.length + 1 }) : t('Já seguiu para {n} comunidades.', { n: others.length + 1 }), wait > 0 && (wait === 1 ? t('Numa delas espera pela equipa.') : t('Em {n} delas espera pela equipa.', { n: wait }))].filter(Boolean).join(' '), { long: bad.length > 0 })); touch('posts'); return; } if (r.status === 'publicado') { offerCare(said, () => toast('closer' in r && r.closer ? t('Publicado só entre amigos, porque marcaste alguém com menos de 18 anos.') : fim ? t('Já está contado. Avisámos quem tinha perguntado.') : veil ? t('Já está publicado, sem o teu nome.') : t('Já está publicado.'), after || veil ? {} : { long: true, action: { label: t('Voltar atrás'), run: () => void takeBack(r.id) } })); if (!after) void rpc('getPost', { id: r.id }).then(p=>{if(epoch===sessionDraftEpoch())addToFeed(p);}, () => {if(epoch===sessionDraftEpoch())touch('posts');}); } else offerCare(said, () => toast(r.status === 'rascunho' ? t('Ficou nos rascunhos.') : r.status === 'agendado' ? t('Sai à hora marcada. Está no teu perfil, em Agendadas.') : t('Já seguiu. Quem modera a comunidade vai ver.'))); } catch (e) { setError((e as Error).message); }
  };
  const close = async () => { if(epoch!==sessionDraftEpoch())return;
    if(edit){
      if(!activeEdit()||closingEdit.current)return;
      const sending=save.isPending;
      if(!sending&&initialEdit===JSON.stringify(edited)&&items.every(i=>i.m))return endEdit();
      closingEdit.current=true;
      try{if(await ask(sending?{title:t('Ainda a guardar'),text:t('O pedido está em curso. Se saíres, não podemos confirmar o resultado nesta janela.'),yes:t('Sair na mesma'),no:t('Aguardar'),danger:true}:{title:t('Descartar alterações?'),text:t('As alterações desta edição ainda não foram guardadas.'),yes:t('Descartar'),no:t('Continuar a editar'),danger:true}))endEdit();}finally{closingEdit.current=false;}
      return;
    }
    const some = (text.trim() && text !== base?.text) || media.length !== (base?.media.length ?? 0) || poll?.length || lines.length || parts.length; if (!some) return closeComposer(); if (after || veil) { if (await ask({ title: after ? t('Deitar fora esta parte?') : t('Deitar fora o que escreveste?'), yes: t('Deitar fora'), danger: true })&&epoch===sessionDraftEpoch()) closeComposer(); return; } const r = await ask({ title: t('Guardar como rascunho?'), text: t('Fica à tua espera nos rascunhos, no teu perfil.'), yes: t('Guardar rascunho'), no: t('Deitar fora') }); if(epoch!==sessionDraftEpoch())return; if (r) void go(true); else { if (fresh) draft.write(epoch,me.id,{ text: '' }); closeComposer(); } };
  const takeBack = async (id: string) => { if(epoch!==sessionDraftEpoch())return; try { await rpc('setPost', { id, do: 'recolher' }); if(epoch!==sessionDraftEpoch())return; const p = await rpc('getPost', { id }); if(epoch!==sessionDraftEpoch())return; touch('posts'); openComposer('texto', { draft: p }); } catch (e) { toast((e as Error).message); } };
  const improve = () => { if (!text.trim()) return toast(t('Escreve primeiro qualquer coisa.')); setHelping(true); void import('./Rever').then(({ openRever }) => openRever(text, (now) => { const was = text; setText(now); toast(t('Já está revisto.'), { action: { label: t('Voltar atrás'), run: () => setText(was) } }); }), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.'))).finally(() => setHelping(false)); };
  const english = async () => { if (!text.trim()) return toast(t('Escreve primeiro qualquer coisa.')); setHelping(true); try { const now = await (await import('../lib/translate')).translate(text, 'en'), was = text; if (now && now !== text) { setText(now); toast(t('Já está traduzido.'), { action: { label: t('Voltar atrás'), run: () => setText(was) } }); } } catch (e) { toast((e as Error).message); } setHelping(false); };
  const [phone] = useState(() => matchMedia('(max-width: 640px)').matches);
  const ready = !busy && (text.trim() || media.length || lines.length || (poll?.length ?? 0) > 1 || event || quote), move = (i: number, d: number) => setItems((l) => { const o = [...l], [x] = o.splice(i, 1); o.splice(i + d, 0, x!); return o; }), pending = publish.isPending || save.isPending, looks = items.filter((i) => i.m?.kind !== 'ficheiro' && i.m?.kind !== 'audio');
  const title = asked ? t('A tua resposta') : fim ? t('Como acabou') : after ? t('Continuar o fio') : duet ? t('Dueto com {name}', { name: duet.author.name }) : sound ? t('Usar este som') : edit ? t('Editar publicação') : challenge ? challenge.title : group ? t('Publicar em {name}', { name: group.name }) : daily ? t('Pergunta do dia') : words ? t('Vídeo curto') : t('Criar publicação');
  const mount = () => void import('./Montage').then(({ openMontage }) => openMontage((f) => void add([f])), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.')));
  const SAFE = new Set(['Ver como fica', 'Montar vídeo', 'Gravar vídeo', 'Gravar áudio', 'Sondagem', 'Pergunta', 'Documento', 'Música'].map((k) => t(k)));
  const extras = (): Items => all().filter((i) => !veil || (i && SAFE.has(i.label)));
  const all = (): Items => [
      (text.trim() || media.length > 0 || lines.length > 0) && { label: t('Ver como fica'), note: t('Como os outros a vão ver'), icon: Eye, run: () => void import('./Preview').then(({ openPreview }) => openPreview({ me: face, text, media, words: lines.length && words ? { ...words, lines } : undefined, music, options: poll, place, who: group?.name ?? t(AUDIENCE[audience][0]), at }), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.'))) },
      canRecord() && { label: t('Montar vídeo'), note: t('Vários clipes num só'), tile: true, icon: Scissors, run: mount }, canRecord() && { label: t('Gravar vídeo'), tile: true, icon: Film, run: () => openRecorder('video', (f, k) => void add([f], false, k)) }, canRecord() && { label: t('Gravar áudio'), tile: true, icon: AudioLines, run: () => openRecorder('audio', (f, k) => void add([f], false, k)) },
      !words && !reel && !after && !daily && parts.length < 14 && { label: t('Juntar uma parte ao fio'), icon: ScrollText, run: () => setParts((l) => [...l, bit()]) }, !parts.length && { label: t('Vídeo de palavras'), tile: true, icon: Clapperboard, on: !!words, run: () => { setWords(words ? undefined : { lines: [''], tone: 1, style: 'subida' }); if (!words && !music) setMusic('pulso'); } }, { label: t('Sondagem'), tile: true, icon: ChartNoAxesColumn, on: !!options, run: () => setOptions(options ? undefined : ['', '']) }, { label: t('Pergunta'), note: t('As respostas aparecem primeiro'), icon: CircleHelp, on: question, run: () => setQuestion(!question) },
      { label: t('Documento'), icon: FileText, run: () => void pick('', true).then((f) => add(f, true)) }, { label: t('Música'), tile: true, icon: Music, on: !!music, run: () => setMusic(music ? '' : 'manha') },
      { label: t('Encontro'), tile: true, icon: CalendarDays, ...(events?.length ? { more: events.map((e) => ({ label: e.name, icon: CalendarDays, run: () => setEvent(e) })) } : { run: () => toast(t('Marca primeiro um encontro em Eventos.')) }) },
      ...(!me.minor?[{ label: t('Local'), tile: true, icon: MapPin, run: async () => { const r = await ask({ title: t('Indicar uma zona'),text:t('Evita moradas exatas e locais que identifiquem outras pessoas.'), field: { label: t('Local'), value: place, max: 80 }, yes: t('Juntar') }); if (r !== false) setPlace(r); } }, { label: t('Usar zona aproximada do aparelho'), icon: MapPin, run: async () => {if(await ask({title:t('Usar zona aproximada?'),text:t('Só será mostrada após confirmares que saíste do local.'),yes:t('Usar zona'),no:t('Cancelar')}))void where().then((p) => setPlace(`${p.lat.toFixed(2)}, ${p.lng.toFixed(2)}`), (e: Error) => toast(e.message));} }]:[]),
      { label: t('Marcar pessoas'), tile: true, icon: UserRoundPlus, run: () => pickPeople({ title: t('Marcar pessoas'), yes: t('Marcar'), value: tagged.map((p) => p.id), max: 20, onDone: (_, p) => setTagged(p) }) }, { label: t('Publicar em conjunto'), note: t('Assinam contigo, se aceitarem'), icon: UsersRound, run: () => pickPeople({ title: t('Publicar em conjunto'), yes: t('Convidar'), value: co.map((p) => p.id), max: 3, onDone: (_, p) => setCo(p) }) },
  ];
  // Com a folha em branco, o que se pode juntar está à vista; assim que se escreve, dá lugar ao texto.
  const blank = !edit && !after && !daily && !quote && !duet && !sound && !challenge && !text && !items.length && !options && !words && !parts.length;
  const ideas = !edit && !after && !words && !reel ? [{ label: t('Fotografia ou vídeo'), icon: ImagePlus, run: () => void pick('image/*,video/*', true).then(add) } as Choice, ...['Sondagem', 'Marcar pessoas', 'Local', 'Pergunta', 'Encontro'].flatMap((k) => extras().filter((i): i is Choice => !!i && i.label === t(k)))] : [], seen = (text.trim() || media.length > 0 || lines.length > 0) && extras().find((i): i is Choice => !!i && i.label === t('Ver como fica'));
  const sendButton = <Button type="submit" form="compor" variant="primary" style={s.send} progress={busy ? items.reduce((n, i) => n + (i.m ? 1 : i.part), 0) / items.length : pending ? true : null} disabled={!ready || pending || setPost.isPending}>{busy ? t('A enviar…') : pending ? t(edit?'A guardar…':'A publicar…') : edit ? t('Guardar') : at ? t('Agendar') : t('Publicar')}</Button>;
  return (
    <Dialog grow act={phone ? sendButton : undefined} title={title} onRequestClose={edit?()=>void close():undefined} onClose={()=>{if(edit)endEdit();else void close();}}>
      <form id="compor" className="o-compor" onSubmit={(e: FormEvent) => { e.preventDefault(); recuo((e.nativeEvent as SubmitEvent).submitter); void go(); }} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); if (!edit) void add([...e.dataTransfer.files]); }} onPaste={(e) => { const f = [...e.clipboardData.files]; if (f.length && !edit) { e.preventDefault(); void add(f); } }} style={INK} data-largar={over || undefined}>
        <div {...stylex.props(s.who)}><Avatar who={face} size={48} /><div {...stylex.props(s.name)}>{face.name}{!group && !base?.group && !after && <Select compact label={t('Quem pode ver')} value={audience} onChange={setAudience} options={AUDIENCES.map((a) => [a, t(AUDIENCE[a][0])] as const)} />}</div></div>
        {home?.nameless && !edit && <Stack gap={8}><Switch label={t('Publicar sem nome')} checked={veil} onChange={(v) => void goVeil(v)} />{veil && <><Field label={t('Alcunha (opcional)')} value={alias} maxLength={24} onChange={(e) => setAlias(e.target.value)} /><Text kind="small">{t('Quem modera a comunidade, agora ou no futuro, e a equipa do Lusorae veem quem foi. Nas respostas continuas sem nome, mas as tuas reações levam o teu nome. Atenção ao que escreves e à tua voz: também dizem quem és.')}</Text></>}</Stack>}
        {after && <div {...stylex.props(s.quote)}><Text kind="small">{t('A seguir a')}</Text><Text>{after.text || t('Fotografia ou vídeo')}</Text></div>}{sound && <div><Tag icon={Music}>{sound.music ? t(TRACKS[sound.music]?.name ?? 'Música') : t('Som de {name}', { name: sound.author.name })}</Tag></div>}
        {plain && !text && !items.length && !!drafts?.items.length && <div><Button small icon={Save} onClick={() => show((end) => <Dialog title={t('Rascunhos')} onClose={end}><ul>{drafts.items.map((p) => <Row key={p.id} flat title={clip(p.text || p.words?.lines.join(' ') || t('Fotografia ou vídeo'), 90)} sub={ago(p.at)} onClick={() => { end(); closeComposer(); setTimeout(() => openComposer('texto', { draft: p })); }} />)}</ul></Dialog>)}>{t('Continuar um rascunho ({n})', { n: drafts.items.length })}</Button></div>}
        {daily && <div {...stylex.props(s.quote)}><Text kind="strong">{t(daily)}</Text></div>}
        <Write ref={field} label={t('Texto da publicação')} placeholder={fim ? t('Então, como correu?') : daily ? t('A tua resposta') : quote ? t('O que dizes sobre isto?') : options ? t('Faz a tua pergunta') : words ? t('Legenda do vídeo (opcional)') : t('O que contas?')} autoFocus={!words} value={text} maxLength={MAX} onChange={setText} style={[s.text, text.length > 160 && s.long]} />
        {!edit && !after && !daily && !quote && !reel && !words && !veil && !parts.length && <Percebi text={text} skip={[...(options ? ['sondagem' as const, 'pergunta' as const] : []), ...(event ? ['encontro' as const] : []), ...(question ? ['pergunta' as const, 'sondagem' as const] : [])]} onTake={(k) => {
          if (k.kind === 'sondagem') setOptions(k.options); else if (k.kind === 'pergunta') setQuestion(true);
          else void import('./event-form').then((m) => m.openEventForm({ start: k.at, ...(k.name && { name: k.name }), group, done: (id) => void rpc('getEvent', { id }).then((e) => { if (activeEdit()) setEvent({ id, name: e.name }); }, () => {}) }));
        }} />}
        {options && !edit && (
          <Stack gap={8}>
            {options.map((o, i) => <div key={i} {...stylex.props(s.option)}><Field label={t('Opção {n}', { n: i + 1 })} value={o} maxLength={60} style={s.grow} onChange={(e) => setOptions(options.map((x, k) => (k === i ? e.target.value : x)))} />{options.length > 2 && <IconButton label={t('Tirar opção {n}', { n: i + 1 })} icon={X} onClick={() => setOptions(options.filter((_, k) => k !== i))} />}</div>)}
            <Line between wrap>{options.length < 6 ? <Button small variant="text" icon={Plus} onClick={() => setOptions([...options, ''])}>{t('Juntar opção')}</Button> : <span />}<Select compact label={t('Duração')} value={hours} onChange={setHours} options={[['24', t('1 dia')], ['72', t('3 dias')], ['168', t('1 semana')], ['720', t('1 mês')]]} /></Line>
            <Switch label={t('Deixar escolher várias')} checked={multi} onChange={setMulti} /><Switch label={t('Mostrar quem votou')} hint={named ? t('Toda a gente sabe disto antes de votar.') : t('Ninguém sabe quem votou em quê, nem tu.')} checked={named} onChange={setNamed} /><Switch label={t('Deixar juntar opções')} hint={t('Quem participa pode propor até três. Não se vê quem as juntou.')} checked={grow} onChange={setGrow} />
          </Stack>
        )}
        {cited && <Quoted post={cited} plain />}
        {items.length > 0 && <div className="o-fotos" data-n={Math.min(5, looks.length)}>{looks.map((it) => { const i = items.indexOf(it); return (
          <div key={it.key} className="o-foto">{it.again ? <span style={{ display: 'grid', gap: 8, justifyItems: 'start', padding: '56px 16px 0' }}><Text as="span" kind="small">{t('Não chegou')}</Text><Button small onClick={it.again}>{t('Tentar outra vez')}</Button></span> : !it.m ? <Stack><span style={{ padding: '64px 16px 0' }}><Progress value={it.part} label={t('A enviar {name}', { name: it.name })} /></span></Stack> : it.m.kind === 'video' ? <Still m={it.m} /> : <Photo id={it.m.id} alt={it.m.alt} filter={it.m.filter} lazy={false} />}
            {it.m?.dur && <span {...stylex.props(s.len)}>{span((it.m.to ?? it.m.dur) - (it.m.from ?? 0))}</span>}
            {(!edit || items.length > 1 || !!text.trim()) && <IconButton label={it.m || it.again ? t('Tirar') : t('Cancelar o envio')} icon={X} size={17} style={[s.tool, s.drop]} onClick={() => setItems((l) => l.filter((x) => x.key !== it.key))} />}
            {it.m && <span {...stylex.props(s.tools)}>{i > 0 ? <IconButton label={t('Mover para trás')} icon={ChevronLeft} size={17} style={s.tool} onClick={() => move(i, -1)} /> : <i />}<IconButton label={t('Editar')} icon={PenLine} size={16} style={s.tool} onClick={() => editMedia(it.m!, (m) => setItems((l) => l.map((x) => (x === it ? { ...x, m } : x))), !!edit, !veil)} />{i < items.length - 1 ? <IconButton label={t('Mover para a frente')} icon={ChevronRight} size={17} style={s.tool} onClick={() => move(i, 1)} /> : <i />}</span>}
          </div>); })}{!edit && looks.length > 0 && items.length < 10 && <button type="button" className="o-mais" onClick={() => void pick('image/*,video/*', true).then(add)}><Icon as={ImagePlus} />{t('Juntar mais')}</button>}{looks.some((i) => i.m) && <button type="button" className="o-mais" onClick={() => void import('./publicar/Descrever').then((m) => m.openDescribe({ media: looks.flatMap((i) => (i.m ? [i.m] : [])), save: (alt) => setItems((l) => l.map((i) => (i.m && alt.has(i.m.id) ? { ...i, m: withAlt(i.m, alt) } : i))) }))}><Icon as={Captions} />{t('Descrever')}</button>}</div>}
        {items.filter((i) => i.m?.kind === 'ficheiro' || i.m?.kind === 'audio').map((i) => <Line key={i.key}><div {...stylex.props(s.grow)}><FileRow m={i.m!} /></div>{!edit && <IconButton label={t('Tirar')} icon={X} onClick={() => setItems((l) => l.filter((x) => x !== i))} />}</Line>)}
        {media.some(m=>m.kind==='foto')&&<Text kind="small">{t('Alguns metadados das fotos são removidos por privacidade. Respeita a autoria e as condições da licença antes de publicar.')}</Text>}
        {media.some(m=>m.kind==='ficheiro'||m.kind==='video'||m.kind==='audio')&&<Text kind="small">{t('Anexos e gravações podem conter localização ou outros metadados. Revê os ficheiros antes de publicar.')}</Text>}
        {start === 'foto' && !items.length && !edit && <Button icon={ImagePlus} onClick={() => void pick('image/*,video/*', true).then(add)}>{t('Escolher fotografias ou vídeos')}</Button>}
        {duet && !words && media.some((m) => m.kind === 'video') && <div {...stylex.props(s.words)}><Duo post={{ ...duet, words: undefined, media, music: undefined, sound: undefined, duet }} playing={false} /></div>}{reel && !media.length && <Line gap={8} wrap>{canRecord() && <Button small icon={Film} onClick={() => openRecorder('video', (f, k) => void add([f], false, k))}>{t('Gravar vídeo')}</Button>}{canRecord() && <Button small icon={Scissors} onClick={mount}>{t('Juntar clipes')}</Button>}<Button small icon={ImagePlus} onClick={() => void pick('video/*').then(add)}>{t('Escolher vídeo')}</Button><Text as="span" kind="small">{t('ou escreve-o só com palavras')}</Text></Line>}
        {media.some((m) => m.kind === 'video') && !edit && !veil && !reel && !parts.length && <Switch label={t('Mostrar também em Vídeos')} hint={t('Aparece também em Vídeos, em ecrã inteiro')} checked={short} onChange={setShort} />}
        {words && !edit && (
          <Stack>
            <div {...stylex.props(s.words)}>{duet ? <Duo key={`${words.style}${lines.length}`} post={{ ...duet, words: { ...words, lines: lines.length ? lines : [t('As tuas palavras aqui')] }, duet }} playing /> : <Words key={`${words.style}${lines.length}`} words={{ ...words, lines: lines.length ? lines : [t('As tuas palavras aqui')] }} music={music} />}</div>
            <Chips label={t('Modelos')} value={undefined} onChange={(k) => setWords(REELS[Number(k)]![1])} options={REELS.map(([n], i) => [String(i), t(n), LayoutTemplate])} />
            {words.lines.map((l, i) => <div key={i} {...stylex.props(s.option)}><Field label={t('Frase {n}', { n: i + 1 })} value={l} maxLength={80} autoFocus={i === words.lines.length - 1} style={s.grow} onKeyDown={(e) => { if (e.key === 'Enter' && words.lines.length < 12) { e.preventDefault(); setWords({ ...words, lines: [...words.lines, ''] }); } }} onChange={(e) => setWords({ ...words, lines: words.lines.map((x, k) => (k === i ? e.target.value : x)) })} />{words.lines.length > 1 && <IconButton label={t('Tirar frase {n}', { n: i + 1 })} icon={X} onClick={() => setWords({ ...words, lines: words.lines.filter((_, k) => k !== i) })} />}</div>)}
            <Line between wrap><Swatches label={t('Fundo')} value={words.tone} onChange={(tone) => setWords({ ...words, tone })} />{words.lines.length < 12 && <Button small variant="text" icon={Plus} onClick={() => setWords({ ...words, lines: [...words.lines, ''] })}>{t('Juntar frase')}</Button>}</Line>
            <Chips label={t('Animação')} value={words.style} onChange={(style) => setWords({ ...words, style })} options={[['corte', t('Corte')], ['subida', t('Subida')], ['eco', t('Eco')], ['palavra', t('Palavra a palavra')], ['salto', t('Salto')]]} />
          </Stack>
        )}
        {(words || music) && !edit && !sound && <MusicPick value={music} onChange={setMusic} />}
        {parts.map((b, i) => <Part key={b.key} b={b} n={i + 2} onChange={partOf(b.key)} onDrop={() => setParts((l) => l.filter((x) => x.key !== b.key))} />)}
        {place && place !== edit?.place && <Text kind="small">Só mostras o local quando confirmares na publicação que já saíste. Se mudares a audiência, terás de voltar a escolher o local.</Text>}
        {readableTags(text)!==text && <Button small onClick={()=>setText(readableTags(text))}>Facilitar a leitura das etiquetas · {readableTags(text).match(/#[\p{L}\p{N}_]+/gu)?.slice(0,3).join(' ')}</Button>}
        {(place || event || question || tagged.length > 0 || co.length > 0 || but.length > 0 || at) && <Line gap={8} wrap>{place && <Button small icon={MapPin} onClick={() => setPlace('')}>{place} ×</Button>}{event && !edit && <Button small icon={CalendarDays} onClick={() => setEvent(undefined)}>{event.name} ×</Button>}{question && !edit && <Button small icon={CircleHelp} onClick={() => setQuestion(false)}>{t('Pergunta')} ×</Button>}{tagged.length > 0 && <Button small icon={UserRoundPlus} onClick={() => setTagged([])}>{t('Com {names}', { names: tagged.map((p) => firstName(p.name)).join(', ') })} ×</Button>}{co.length > 0 && <Button small icon={UsersRound} onClick={() => setCo([])}>{t('Assinam também {names}', { names: co.map((p) => firstName(p.name)).join(', ') })} ×</Button>}{but.length > 0 && !group && <Button small icon={EyeOff} onClick={() => setBut([])}>{t('Não veem: {names}', { names: but.map((p) => firstName(p.name)).join(', ') })} ×</Button>}{at && <Tag blue icon={Clock}>{new Date(at).toLocaleString(document.documentElement.lang, { dateStyle: 'medium', timeStyle: 'short' })}</Tag>}</Line>}
        {more && (
          <div ref={(el) => { if (el && !el.dataset.visto) { el.dataset.visto = '1'; el.scrollIntoView?.({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); } }} className="j-ajustes" style={INK}>
            {!edit && <div className="j-linha"><i className="x-tijolo"><Icon as={MessageCircle} size={20} /></i><span><b>{t('Quem comenta')}</b></span><Select compact label={t('Quem pode comentar')} value={comments} onChange={setComments} options={[['todos', t('Quem a vir')], ['amigos', t('Amigos')], ['mencionados', t('Só quem menciono')], ['ninguem', t('Ninguém')]]} /></div>}
            {!group && !base?.group && !after && <div className="j-linha"><i className="x-tijolo"><Icon as={EyeOff} size={20} /></i><span><b>{t('Esconder de alguém')}</b><small>{but.length ? but.map((p) => firstName(p.name)).join(', ') : t('Não fica a saber')}</small></span><Button small onClick={() => pickPeople({ title: t('Esconder de…'), yes: t('Esconder'), hint: t('Deixam de ver esta publicação e não ficam a saber.'), value: but.map((p) => p.id), max: 100, onDone: (_, p) => setBut(p) })}>{but.length ? t('Mudar') : t('Escolher')}</Button></div>}
            {(!edit || edit.status === 'agendado') && !after && !veil && <Stack gap={8}><div className="j-linha"><i className="x-tijolo"><Icon as={Clock} size={20} /></i><span><b>{t('Agendar')}</b><small>{at ? new Date(at).toLocaleString(document.documentElement.lang, { dateStyle: 'medium', timeStyle: 'short' }) : t('Se não escolheres, sai já')}</small></span></div><Chips label={t('Horas sugeridas')} value={String(at && new Date(at).getTime())} onChange={(v) => setAt(at && String(new Date(at).getTime()) === v ? '' : toLocal(Number(v)))} options={moments().map(([label, ts]) => [String(ts), label] as const)} /><When label={t('Outro dia e hora')} min={toLocal(Date.now() + 3e5)} value={at} onChange={(e) => setAt(e)} />{at && team && !edit && <Text kind="small">{t('A equipa da comunidade vê o que agendas e pode mudar a hora.')}</Text>}</Stack>}{again && <Again value={every} onChange={setEvery} />}{wide && <Also here={group.id} value={also} onChange={setAlso} />}
            {edit && !veil && <Field label={t('Local')} value={place} maxLength={80} onChange={(e) => setPlace(e.target.value)} />}
            <Switch label={t('Esconder o número de reações')} checked={hide} onChange={setHide} />
            <Stack gap={8}><Switch label={t('Pode incomodar alguém')} hint={t('Fica tapado até quem o encontrar querer ver')} checked={sensitive} onChange={setSensitive} />{sensitive && <Field label={t('O que está tapado (opcional)')} value={warn} maxLength={60} hint={t('Por exemplo: fim do filme, sangue, fobia de aranhas. Se escreveres, o texto também fica tapado.')} onChange={(e) => setWarn(e.target.value)} />}</Stack>
            <Switch label={t('Feito com IA')} hint={t('Imagem, voz ou texto gerados')} checked={ai} onChange={setAi} />
          </div>
        )}
        <Wrong>{error && t(error)}</Wrong>
        <div className="o-pe">
          {ideas.length > 0 && start !== 'foto' && <div role="group" aria-label={t('Juntar à publicação')} className="j-juntar" data-branco={blank || undefined}>{ideas.map((i) => { const inner = <><i>{i.icon && <Icon as={i.icon} size={20} />}</i>{i.label}</>; return i.more ? <Menu key={i.label} label={i.label} items={i.more as Items} trigger={(open, on) => <button type="button" aria-haspopup="menu" aria-expanded={on} onClick={open}>{inner}</button>} /> : <button key={i.label} type="button" aria-pressed={i.on} onClick={i.run}>{inner}</button>; })}</div>}
        <div {...stylex.props(s.foot)}>
          {!edit && <>{!ideas.length && <IconButton label={t('Juntar fotografias ou vídeos')} icon={ImagePlus} onClick={() => void pick('image/*,video/*', true).then(add)} />}
          {!words && !reel && !after && !daily && !veil && parts.length < 14 && <IconButton label={t('Juntar uma parte ao fio')} data-dica={t('Continuar num fio')} icon={ScrollText} style={hideOnPhone} onClick={() => setParts((l) => [...l, bit()])} />}
          <Menu label={t('Juntar mais')} icon={Plus} items={extras} />
          <IconButton label={t('Emojis')} icon={SmilePlus} onClick={() => openEmojis((e) => field.current?.insert(e))} />
          <Menu label={t('Ajuda para escrever')} icon={helping ? LoaderCircle : SpellCheck} items={() => [!words && !reel && !after && !daily && !veil && !parts.length && text.length > 420 && { label: t('Dividir num fio'), note: t('Em partes que se leem bem'), icon: ScrollText, run: () => { const [a, ...rest] = split(text), was = text; if (!rest.length) return; setText(a!); setParts(rest.map((k) => bit(k))); toast(t('Dividido em {n} partes.', { n: rest.length + 1 }), { action: { label: t('Voltar atrás'), run: () => { setText(was); setParts([]); } } }); } }, { label: t('Rever o texto'), note: t('Erros, tom e tamanho, sem sair do aparelho'), icon: SpellCheck, run: improve }, { label: t('Traduzir para inglês'), icon: SpellCheck, run: () => void english() }, ...TEXTS.map(([n, v]) => ({ label: t(n), note: t('Modelo'), icon: LayoutTemplate, run: () => { setText(text ? `${text}\n\n${t(v)}` : t(v)); field.current?.focus(); } }))]} /></>}
          <IconButton label={t('Mais opções')} icon={Settings2} aria-expanded={more} onClick={() => setMore(!more)} />
          <span {...stylex.props(s.grow)} />{text.length > MAX - 300 && <span {...stylex.props(s.left)}>{MAX - text.length}</span>}
          {!edit && !after && !veil && (text.trim() || media.length > 0) && <IconButton label={t('Guardar rascunho')} icon={Save} style={hideOnPhone} disabled={busy || pending} onClick={() => void go(true)} />}
          {seen && <Button small icon={Eye} onClick={seen.run}>{t('Ver como fica')}</Button>}{!phone && sendButton}
        </div></div>
      </form>
    </Dialog>
  );
}

export function MusicPick({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const stop = useRef<() => void>(undefined); useEffect(() => () => stop.current?.(), []);
  return <Stack gap={8}><Text kind="strong">{t('Música')}</Text><Chips label={t('Música')} value={value} onChange={(k) => { stop.current?.(); onChange(k); if (k) { stop.current = playTrack(k); setTimeout(() => stop.current?.(), 6000); } }} options={[['', t('Sem música')], ...Object.entries(TRACKS).map(([k, m]) => [k, t(m.name), Music] as [string, string, typeof Music])]} /></Stack>;
}
