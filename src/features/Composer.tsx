import * as stylex from '@stylexjs/stylex';
import {
  AudioLines, CalendarDays, ChartNoAxesColumn, ChevronLeft, ChevronRight, CircleHelp, Clapperboard, Clock, FileText, Film, ImagePlus, LayoutTemplate, MapPin, Music, PenLine, Plus, Save, Settings2, SmilePlus, Sparkles, UserRoundPlus, UsersRound, WandSparkles, X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AUDIENCES, type Audience, type MediaUse, type Person, type Words as Lines } from '../../core/types';
import { rpc, type In } from '../api/backend';
import { addToFeed, touch, useDo, useGet, useMe } from '../api/queries';
import { playTrack, TRACKS } from '../lib/audio';
import { t } from '../lib/i18n';
import { canRecord, pick, send, use, where, type Caption } from '../lib/media';
import { firstName, span, toLocal } from '../lib/util';
import { closeComposer, openComposer, type ComposerState } from '../layout/composer-state';
import { bp, c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Field, IconButton, Swatches } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, Line, Menu, Progress, Select, Stack, Switch, Tag, Text, Wrong } from '../ui/kit';
import { FileRow, Photo, Still } from '../ui/media';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import { Write, type WriteRef } from '../ui/Write';
import { editMedia } from './MediaEditor';
import { pickPeople } from './pick';
import { AUDIENCE } from './PostCard';
import { openRecorder } from './Recorder';
import { Words } from './Words';

const MAX = 5000;
const s = stylex.create({
  form: { display: 'grid', gap: 16 }, who: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }, name: { fontWeight: 700, flexGrow: 1 },
  text: { minHeight: { default: 120, [bp.phone]: 96 }, borderColor: 'transparent', paddingBlock: 0, paddingInline: 0, fontSize: 19, lineHeight: 1.5, boxShadow: 'none', outlineWidth: 0 },
  strip: { display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }, item: { position: 'relative', flexShrink: 0, width: 168, height: 168, borderRadius: 14, overflow: 'hidden', backgroundColor: c.inset }, tools: { position: 'absolute', insetInline: 6, bottom: 6, display: 'flex', justifyContent: 'space-between' }, tool: { width: 34, height: 34, backgroundColor: { default: '#1f1b1cd9', ':hover': '#1f1b1c' }, color: '#ffffff' }, drop: { position: 'absolute', top: 6, right: 6 }, len: { position: 'absolute', top: 10, left: 10, paddingBlock: 2, paddingInline: 7, borderRadius: 6, backgroundColor: '#1f1b1cd9', color: '#ffffff', fontSize: 12, fontWeight: 650 },
  option: { display: 'flex', alignItems: 'end', gap: 6 }, grow: { flexGrow: 1 }, words: { aspectRatio: '4/3', borderRadius: 14, overflow: 'hidden' },
  foot: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2, paddingTop: 12, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule }, left: { color: c.muted, fontSize: 13, marginRight: 10 }, quote: { padding: 14, borderRadius: 12, borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, maxHeight: 120, overflow: 'hidden' },
  invite: { display: 'grid', gap: 10, padding: { default: 20, [bp.phone]: 14 }, paddingBottom: { default: 10, [bp.phone]: 8 } }, row: { display: 'flex', alignItems: 'center', gap: 12 }, calm: { color: c.second },
  ask: { flexGrow: 1, minHeight: 46, paddingInline: 18, borderRadius: 23, textAlign: 'left', backgroundColor: { default: c.inset, ':hover': c.hover }, color: c.muted, fontSize: 16, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 }, quick: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 4, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule, paddingTop: 6 },
  over: { outlineWidth: 2, outlineStyle: 'dashed', outlineColor: c.link, outlineOffset: 8, borderRadius: 8 },
});
const DRAFT = 'largo:rascunho';
const draft = { read: () => { try { return sessionStorage.getItem(DRAFT) ?? ''; } catch { return ''; } }, write: (x: string) => { try { sessionStorage.setItem(DRAFT, x); } catch { /* o rascunho perde-se */ } } };
const TEXTS: [string, string][] = [['Três coisas que aprendi', 'Três coisas que aprendi esta semana:\n\n1. \n2. \n3. '], ['Receita', 'Receita de \n\nPreciso de:\n· \n· \n\nComo se faz:\n1. \n2. '], ['Procuro', 'Procuro \n\nOnde: \nAté quando: \nQuem souber, escreva-me.'], ['Antes e depois', 'Antes: \nDepois: \n\nO que mudou: '], ['Recomendo', 'Recomendo \n\nPorquê: \nPara quem: '], ['Agradecimento', 'Obrigado a @ \n\npor ']];
const REELS: [string, Lines][] = [['Lista rápida', { lines: ['Três sítios para ir a pé', '1. O jardim, cedo', '2. O miradouro, ao fim da tarde', '3. O rio, à noite'], tone: 3, style: 'corte' }], ['Pergunta', { lines: ['Uma pergunta', 'E se fizéssemos menos', 'mas melhor?', 'Responde aqui em baixo'], tone: 1, style: 'subida' }], ['Anúncio', { lines: ['Está quase', 'Este sábado', 'às 18h', 'Aparece'], tone: 4, style: 'eco' }], ['Citação', { lines: ['Alguém me disse:', '“Devagar também se chega.”', 'Tinha razão.'], tone: 2, style: 'subida' }]];

export function ComposerInvite({ group, prompt }: { group?: { id: string; name: string }; prompt?: string }) {
  const me = useMe(), more = group ? { group } : {};
  return (
    <Card label={t('Criar publicação')} style={s.invite}>
      <div {...stylex.props(s.row)}><Avatar who={me} size={44} /><button type="button" onClick={() => openComposer('texto', more)} {...stylex.props(s.ask)}>{prompt ?? t('Em que estás a pensar, {name}?', { name: firstName(me.name) })}</button></div>
      <div {...stylex.props(s.quick)}>
        <Button variant="text" tint icon={ImagePlus} style={s.calm} onClick={() => openComposer('foto', more)}>{t('Foto ou vídeo')}</Button>
        <Button variant="text" tint icon={Clapperboard} style={s.calm} onClick={() => openComposer('frases', more)}>{t('Vídeo curto')}</Button>
        <Button variant="text" tint icon={ChartNoAxesColumn} style={s.calm} onClick={() => openComposer('sondagem', more)}>{t('Sondagem')}</Button>
      </div>
    </Card>
  );
}

type Item = { m?: MediaUse; key: string; part: number; name: string };
export function Composer({ start, group, quote, draft: old, edit, text: first, event: firstEvent }: ComposerState) {
  const me = useMe(), base = edit ?? old, field = useRef<WriteRef>(null), { data: events } = useGet('getEvents', { when: 'meus' });
  const [text, setText] = useState(() => first ?? base?.text ?? (quote || group ? '' : draft.read())), [audience, setAudience] = useState<Audience>(base?.audience ?? (me.settings.privado ? 'amigos' : 'publico')), [items, setItems] = useState<Item[]>(() => base?.media.map(({ people, ...m }) => ({ m: { ...m, ...(people?.length && { tags: people.map((p) => ({ user: p.person.id, x: p.x, y: p.y })) }) }, key: m.id, part: 1, name: m.name ?? '' })) ?? []);
  const [options, setOptions] = useState<string[] | undefined>(base?.poll?.options.map((o) => o.label) ?? (start === 'sondagem' ? ['', ''] : undefined)), [multi, setMulti] = useState(!!base?.poll?.multi), [hours, setHours] = useState('72'), [words, setWords] = useState<Lines | undefined>(base?.words ?? (start === 'frases' ? { lines: [''], tone: 1, style: 'subida' } : undefined)), [music, setMusic] = useState(base?.music ?? (start === 'frases' ? 'pulso' : '')), [short, setShort] = useState(!!base?.short);
  const [place, setPlace] = useState(base?.place ?? ''), [tagged, setTagged] = useState<Person[]>([]), [co, setCo] = useState<Person[]>([]), [question, setQuestion] = useState(base?.question ?? start === 'pergunta'), [event, setEvent] = useState<{ id: string; name: string } | undefined>(base?.event ?? firstEvent), [more, setMore] = useState(false);
  const [comments, setComments] = useState<NonNullable<In<'publish'>['comments']>>('todos'), [hide, setHide] = useState(base?.likes === null), [sensitive, setSensitive] = useState(!!base?.sensitive), [ai, setAi] = useState(!!base?.ai), [partner, setPartner] = useState(base?.partner ?? ''), [price, setPrice] = useState(base?.price ? String(base.price / 100) : ''), [at, setAt] = useState(base?.status === 'agendado' ? toLocal(base.at) : ''), [error, setError] = useState(''), [over, setOver] = useState(false), [helping, setHelping] = useState(false);
  const fresh = !base && !quote && !group;
  useEffect(() => { if (fresh) draft.write(text); }, [text, fresh]);
  const media = items.flatMap((i) => (i.m ? [i.m] : [])), busy = items.some((i) => !i.m), poll = options?.map((o) => o.trim()).filter(Boolean), lines = words?.lines.map((l) => l.trim()).filter(Boolean) ?? [];
  const publish = useDo('publish', { quiet: true, also: ['people', 'groups'] }), save = useDo('editPost', { quiet: true, ok: t('Alterações guardadas.'), done: closeComposer }), setPost = useDo('setPost');

  const add = async (files: File[], asFile = false, captions: Caption[] = []) => {
    setError(''); const room = files.slice(0, 10 - items.length); if (files.length > room.length) toast(t('Podes juntar até 10 ficheiros.'));
    await Promise.all(room.map(async (f) => { const key = `${f.name}${Math.random()}`; setItems((l) => [...l, { key, part: 0, name: f.name }]); try { const up = await send(f, { asFile, onProgress: (part) => setItems((l) => l.map((i) => (i.key === key ? { ...i, part } : i))) }), m = { ...use(up), ...(captions.length && { captions }) }; setItems((l) => l.map((i) => (i.key === key ? { ...i, m, part: 1 } : i))); if (up.ai) { setAi(true); toast(t('Este ficheiro traz a marca de ter sido feito com IA. A publicação fica etiquetada.')); } if (m.kind === 'video' && (m.dur ?? 0) <= 90 && (m.h ?? 0) > (m.w ?? 0)) setShort(true); } catch (e) { setItems((l) => l.filter((i) => i.key !== key)); toast((e as Error).message); } }));
  };
  useEffect(() => { if (start === 'video' && canRecord()) openRecorder('video', (f, k) => void add([f], false, k)); if (start === 'audio' && canRecord()) openRecorder('audio', (f, k) => void add([f], false, k)); }, []);
  const body = (isDraft: boolean): In<'publish'> => ({
    text: text.trim(), audience, media, ...(group && { group: group.id }), ...(poll && poll.length > 1 && { poll: { options: poll, hours: Number(hours), multi } }), ...(event && { event: event.id }), ...(question && { question }), ...(place.trim() && { place: place.trim() }), ...(lines.length && words && { words: { ...words, lines } }), ...(music && { music }), ...((short && media.some((m) => m.kind === 'video')) && { short }),
    ...(tagged.length && { tagged: tagged.map((p) => p.id) }), ...(co.length && { co: co.map((p) => p.id) }), ...(quote && { quote: quote.id }), ...(old?.quote && { quote: old.quote.id }), ...(comments !== 'todos' && { comments }), ...(hide && { hideCounts: true }), ...(ai && { ai }), ...(partner.trim() && { partner: partner.trim() }), ...(price && { price: Math.round(Number(price.replace(',', '.')) * 100) }), ...(sensitive && { sensitive }), ...(at && { at: new Date(at).getTime() }), ...(isDraft && { draft: true }), ...(old && { from: old.id }), lang: document.documentElement.lang.slice(0, 2),
  });
  const go = async (isDraft = false) => {
    setError('');
    if (edit) return save.mutate({ id: edit.id, text: text.trim(), audience, hideCounts: hide, place: place.trim(), ai, sensitive, alt: media.map((m) => m.alt ?? ''), ...(at && edit.status === 'agendado' && { at: new Date(at).getTime() }) }, { onError: (e) => setError(e.message) });
    if (options && (poll?.length ?? 0) < 2) return setError(t('A sondagem precisa de duas opções.'));
    try { const r = await publish.mutateAsync(body(isDraft)); if (fresh) draft.write(''); closeComposer(); if (r.status === 'publicado') { toast(t('Publicado.')); if (!group) void rpc('getPost', { id: r.id }).then(addToFeed, () => touch('posts')); } else toast(r.status === 'rascunho' ? t('Guardado nos rascunhos.') : r.status === 'agendado' ? t('Agendado. Encontras em Perfil, Agendadas.') : t('Enviado. Quem modera a comunidade vai ver.')); } catch (e) { setError((e as Error).message); }
  };
  const close = async () => { const some = (text.trim() && text !== base?.text) || media.length !== (base?.media.length ?? 0) || poll?.length || lines.length; if (!some || edit) return closeComposer(); const r = await ask({ title: t('Guardar como rascunho?'), text: t('Encontras os rascunhos no teu perfil.'), yes: t('Guardar rascunho'), no: t('Deitar fora') }); if (r) void go(true); else { if (fresh) draft.write(''); closeComposer(); } };
  const improve = async (kind: 'melhorar' | 'traduzir') => { if (!text.trim()) return toast(t('Escreve primeiro alguma coisa.')); setHelping(true); try { const r = await rpc('assist', { do: kind, text, ...(kind === 'traduzir' && { lang: 'en' }) }), was = text; if (r.text && r.text !== text) { setText(r.text); toast(r.ai ? t('Reescrito com IA.') : t('Texto revisto.'), { action: { label: t('Anular'), run: () => setText(was) } }); } else toast(t('Não há nada a melhorar.')); } catch (e) { toast((e as Error).message); } setHelping(false); };
  const ready = !busy && (text.trim() || media.length || lines.length || (poll?.length ?? 0) > 1 || event || quote), move = (i: number, d: number) => setItems((l) => { const o = [...l], [x] = o.splice(i, 1); o.splice(i + d, 0, x!); return o; }), pending = publish.isPending || save.isPending, looks = items.filter((i) => i.m?.kind !== 'ficheiro' && i.m?.kind !== 'audio');
  const title = edit ? t('Editar publicação') : group ? t('Publicar em {name}', { name: group.name }) : words ? t('Vídeo curto') : t('Criar publicação');
  return (
    <Dialog title={title} onClose={() => void close()}>
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); void go(); }} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); if (!edit) void add([...e.dataTransfer.files]); }} onPaste={(e) => { const f = [...e.clipboardData.files]; if (f.length && !edit) { e.preventDefault(); void add(f); } }} {...stylex.props(s.form, over && s.over)}>
        <div {...stylex.props(s.who)}><Avatar who={me} size={44} /><span {...stylex.props(s.name)}>{me.name}</span>{!group && !base?.group && <Select compact label={t('Quem pode ver')} value={audience} onChange={setAudience} options={AUDIENCES.filter((a) => a !== 'subscritores' || me.kind !== 'pessoal' || audience === a).map((a) => [a, t(AUDIENCE[a][0])] as const)} />}</div>
        <Write ref={field} label={t('Texto da publicação')} placeholder={quote ? t('O que dizes sobre isto?') : options ? t('Faz a tua pergunta') : words ? t('Legenda do vídeo (opcional)') : t('Em que estás a pensar?')} autoFocus={!words} value={text} maxLength={MAX} onChange={setText} style={s.text} />
        {quote && <div {...stylex.props(s.quote)}><Text kind="strong">{quote.author.name}</Text><Text>{quote.text || quote.words?.lines.join(' ')}</Text></div>}
        {items.length > 0 && <div {...stylex.props(s.strip)}>{looks.map((it) => { const i = items.indexOf(it); return (
          <div key={it.key} {...stylex.props(s.item)}>{!it.m ? <Stack><span style={{ padding: '66px 18px 0' }}><Progress value={it.part} label={t('A enviar {name}', { name: it.name })} /></span></Stack> : it.m.kind === 'video' ? <Still m={it.m} /> : <Photo id={it.m.id} alt={it.m.alt} filter={it.m.filter} />}
            {it.m?.dur && <span {...stylex.props(s.len)}>{span((it.m.to ?? it.m.dur) - (it.m.from ?? 0))}</span>}
            {!edit && <IconButton label={t('Retirar')} icon={X} size={17} style={[s.tool, s.drop]} onClick={() => setItems((l) => l.filter((x) => x !== it))} />}
            {it.m && <span {...stylex.props(s.tools)}>{!edit && i > 0 ? <IconButton label={t('Mover para trás')} icon={ChevronLeft} size={17} style={s.tool} onClick={() => move(i, -1)} /> : <i />}<IconButton label={t('Editar')} icon={PenLine} size={16} style={s.tool} onClick={() => editMedia(it.m!, (m) => setItems((l) => l.map((x) => (x === it ? { ...x, m } : x))))} />{!edit && i < items.length - 1 ? <IconButton label={t('Mover para a frente')} icon={ChevronRight} size={17} style={s.tool} onClick={() => move(i, 1)} /> : <i />}</span>}
          </div>); })}</div>}
        {items.filter((i) => i.m?.kind === 'ficheiro' || i.m?.kind === 'audio').map((i) => <Line key={i.key}><div {...stylex.props(s.grow)}><FileRow m={i.m!} /></div>{!edit && <IconButton label={t('Retirar')} icon={X} onClick={() => setItems((l) => l.filter((x) => x !== i))} />}</Line>)}
        {start === 'foto' && !items.length && !edit && <Button icon={ImagePlus} onClick={() => void pick('image/*,video/*', true).then(add)}>{t('Escolher fotografias ou vídeos')}</Button>}
        {media.some((m) => m.kind === 'video') && !edit && <Switch label={t('Mostrar também em Vídeos')} hint={t('Aparece no feed vertical, em ecrã inteiro')} checked={short} onChange={setShort} />}
        {words && !edit && (
          <Stack>
            <div {...stylex.props(s.words)}><Words key={`${words.style}${lines.length}`} words={{ ...words, lines: lines.length ? lines : [t('As tuas palavras aqui')] }} music={music} /></div>
            <Chips label={t('Modelos')} value={undefined} onChange={(k) => setWords(REELS[Number(k)]![1])} options={REELS.map(([n], i) => [String(i), t(n), LayoutTemplate])} />
            {words.lines.map((l, i) => <div key={i} {...stylex.props(s.option)}><Field label={t('Frase {n}', { n: i + 1 })} value={l} maxLength={80} autoFocus={i === words.lines.length - 1} style={s.grow} onKeyDown={(e) => { if (e.key === 'Enter' && words.lines.length < 12) { e.preventDefault(); setWords({ ...words, lines: [...words.lines, ''] }); } }} onChange={(e) => setWords({ ...words, lines: words.lines.map((x, k) => (k === i ? e.target.value : x)) })} />{words.lines.length > 1 && <IconButton label={t('Retirar frase {n}', { n: i + 1 })} icon={X} onClick={() => setWords({ ...words, lines: words.lines.filter((_, k) => k !== i) })} />}</div>)}
            <Line between wrap><Swatches label={t('Fundo')} value={words.tone} onChange={(tone) => setWords({ ...words, tone })} />{words.lines.length < 12 && <Button small variant="text" icon={Plus} onClick={() => setWords({ ...words, lines: [...words.lines, ''] })}>{t('Juntar frase')}</Button>}</Line>
            <Chips label={t('Animação')} value={words.style} onChange={(style) => setWords({ ...words, style })} options={[['corte', t('Corte')], ['subida', t('Subida')], ['eco', t('Eco')]]} />
          </Stack>
        )}
        {(words || music) && !edit && <MusicPick value={music} onChange={setMusic} />}
        {options && !edit && (
          <Stack gap={10}>
            {options.map((o, i) => <div key={i} {...stylex.props(s.option)}><Field label={t('Opção {n}', { n: i + 1 })} value={o} maxLength={60} style={s.grow} onChange={(e) => setOptions(options.map((x, k) => (k === i ? e.target.value : x)))} />{options.length > 2 && <IconButton label={t('Retirar opção {n}', { n: i + 1 })} icon={X} onClick={() => setOptions(options.filter((_, k) => k !== i))} />}</div>)}
            <Line between wrap>{options.length < 6 ? <Button small variant="text" icon={Plus} onClick={() => setOptions([...options, ''])}>{t('Juntar opção')}</Button> : <span />}<Select compact label={t('Duração')} value={hours} onChange={setHours} options={[['24', t('1 dia')], ['72', t('3 dias')], ['168', t('1 semana')], ['720', t('1 mês')]]} /></Line>
            <Switch label={t('Deixar escolher várias')} checked={multi} onChange={setMulti} />
          </Stack>
        )}
        {(place || event || question || tagged.length > 0 || co.length > 0 || at) && <Line gap={8} wrap>{place && <Button small icon={MapPin} onClick={() => setPlace('')}>{place} ×</Button>}{event && !edit && <Button small icon={CalendarDays} onClick={() => setEvent(undefined)}>{event.name} ×</Button>}{question && !edit && <Button small icon={CircleHelp} onClick={() => setQuestion(false)}>{t('Pergunta')} ×</Button>}{tagged.length > 0 && <Button small icon={UserRoundPlus} onClick={() => setTagged([])}>{t('Com {names}', { names: tagged.map((p) => firstName(p.name)).join(', ') })} ×</Button>}{co.length > 0 && <Button small icon={UsersRound} onClick={() => setCo([])}>{t('Assinam também {names}', { names: co.map((p) => firstName(p.name)).join(', ') })} ×</Button>}{at && <Tag blue icon={Clock}>{new Date(at).toLocaleString(document.documentElement.lang, { dateStyle: 'medium', timeStyle: 'short' })}</Tag>}</Line>}
        {more && (
          <Stack>
            {!edit && <Select label={t('Quem pode comentar')} value={comments} onChange={setComments} options={[['todos', t('Todos os que veem')], ['amigos', t('Amigos')], ['mencionados', t('Só quem menciono')], ['ninguem', t('Ninguém')]]} />}
            {(!edit || edit.status === 'agendado') && <Field label={t('Agendar para')} type="datetime-local" min={toLocal(Date.now() + 3e5)} value={at} hint={t('Deixa vazio para publicar já')} onChange={(e) => setAt(e.target.value)} />}
            <Field label={t('Local')} value={place} maxLength={80} onChange={(e) => setPlace(e.target.value)} />
            <Switch label={t('Esconder o número de reações')} checked={hide} onChange={setHide} /><Switch label={t('Pode ser sensível')} hint={t('Fica tapado até a pessoa querer ver')} checked={sensitive} onChange={setSensitive} /><Switch label={t('Feito com IA')} hint={t('Imagem, voz ou texto gerados')} checked={ai} onChange={setAi} />
            {!edit && <Field label={t('Parceria paga com')} hint={t('A lei obriga a dizer quando és pago para falar de algo')} value={partner} maxLength={60} onChange={(e) => setPartner(e.target.value)} />}
            {!edit && !group && !me.minor && me.kind !== 'pessoal' && <Field label={t('Vender por (€)')} hint={t('Só vê o conteúdo quem pagar. O texto fica à vista.')} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.,]/g, ''))} />}
          </Stack>
        )}
        <Wrong>{error && t(error)}</Wrong>
        <div {...stylex.props(s.foot)}>
          {!edit && <><IconButton label={t('Juntar fotografias ou vídeos')} icon={ImagePlus} onClick={() => void pick('image/*,video/*', true).then(add)} />
          <Menu label={t('Juntar mais')} icon={Plus} items={() => [
            canRecord() && { label: t('Gravar vídeo'), icon: Film, run: () => openRecorder('video', (f, k) => void add([f], false, k)) }, canRecord() && { label: t('Gravar áudio'), icon: AudioLines, run: () => openRecorder('audio', (f, k) => void add([f], false, k)) },
            { label: t('Vídeo de palavras'), icon: Clapperboard, on: !!words, run: () => { setWords(words ? undefined : { lines: [''], tone: 1, style: 'subida' }); if (!words && !music) setMusic('pulso'); } }, { label: t('Sondagem'), icon: ChartNoAxesColumn, on: !!options, run: () => setOptions(options ? undefined : ['', '']) }, { label: t('Pergunta'), note: t('As respostas aparecem primeiro'), icon: CircleHelp, on: question, run: () => setQuestion(!question) },
            { label: t('Documento'), icon: FileText, run: () => void pick('', true).then((f) => add(f, true)) }, { label: t('Música'), icon: Music, on: !!music, run: () => setMusic(music ? '' : 'manha') },
            { label: t('Evento'), icon: CalendarDays, run: () => { if (!events?.length) return toast(t('Cria primeiro um evento em Eventos.')); show((end) => <Dialog title={t('Qual evento?')} onClose={end}><Stack gap={8}>{events.map((e) => <Button key={e.id} onClick={() => { setEvent(e); end(); }}>{e.name}</Button>)}</Stack></Dialog>); } },
            { label: t('Local'), icon: MapPin, run: async () => { const r = await ask({ title: t('Onde estás?'), field: { label: t('Local'), value: place, max: 80 }, yes: t('Juntar') }); if (r !== false) setPlace(r); } }, { label: t('Usar as coordenadas deste aparelho'), icon: MapPin, run: () => void where().then((p) => setPlace(`${p.lat.toFixed(3)}, ${p.lng.toFixed(3)}`), (e: Error) => toast(e.message)) },
            { label: t('Marcar pessoas'), icon: UserRoundPlus, run: () => pickPeople({ title: t('Marcar pessoas'), yes: t('Marcar'), value: tagged.map((p) => p.id), max: 20, onDone: (_, p) => setTagged(p) }) }, { label: t('Publicar em conjunto'), note: t('Assinam contigo, se aceitarem'), icon: UsersRound, run: () => pickPeople({ title: t('Publicar em conjunto'), yes: t('Convidar'), value: co.map((p) => p.id), max: 3, onDone: (_, p) => setCo(p) }) },
          ]} />
          <IconButton label={t('Emojis')} icon={SmilePlus} onClick={() => show((end) => <EmojiPick onPick={(e) => { field.current?.insert(e); end(); }} onClose={end} />)} />
          <Menu label={t('Ajuda para escrever')} icon={helping ? Sparkles : WandSparkles} items={() => [{ label: t('Melhorar o texto'), icon: WandSparkles, run: () => void improve('melhorar') }, { label: t('Traduzir para inglês'), icon: Sparkles, run: () => void improve('traduzir') }, ...TEXTS.map(([n, v]) => ({ label: t(n), note: t('Modelo'), icon: LayoutTemplate, run: () => { setText(text ? `${text}\n\n${t(v)}` : t(v)); field.current?.focus(); } }))]} /></>}
          <IconButton label={t('Mais opções')} icon={Settings2} aria-expanded={more} onClick={() => setMore(!more)} />
          <span {...stylex.props(s.grow)} />{text.length > MAX - 300 && <span {...stylex.props(s.left)}>{MAX - text.length}</span>}
          {!edit && (text.trim() || media.length > 0) && <IconButton label={t('Guardar rascunho')} icon={Save} disabled={busy || pending} onClick={() => void go(true)} />}
          <Button type="submit" variant="primary" disabled={!ready || pending || setPost.isPending}>{busy ? t('A enviar…') : pending ? t('A publicar…') : edit ? t('Guardar') : at ? t('Agendar') : t('Publicar')}</Button>
        </div>
      </form>
    </Dialog>
  );
}

export function MusicPick({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const stop = useRef<() => void>(undefined); useEffect(() => () => stop.current?.(), []);
  return <Stack gap={8}><Text kind="strong">{t('Música')}</Text><Chips label={t('Música')} value={value} onChange={(k) => { stop.current?.(); onChange(k); if (k) { stop.current = playTrack(k); setTimeout(() => stop.current?.(), 6000); } }} options={[['', t('Sem música')], ...Object.entries(TRACKS).map(([k, m]) => [k, t(m.name), Music] as [string, string, typeof Music])]} /></Stack>;
}
const EMOJI: Record<string, string> = { Caras: '😀 😁 😂 🤣 😊 😍 😘 😎 🤔 😴 😢 😭 😡 🤯 🥳 😇 🙃 😅 😬 🤗 🥺 😏 🙄 😱', Gestos: '👍 👎 👏 🙏 💪 👋 🤝 ✌️ 🤞 👌 🫶 🙌 ☝️ 👀 🧠 🫡', Corações: '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💔 💯 ✨ 🔥', Coisas: '🎉 🎂 🎁 ☕ 🍕 🍷 🌧️ ☀️ 🌙 🌊 🌳 🐶 🐱 🚲 🚗 ✈️ 🏠 📚 🎵 ⚽ 📷 💡 ✅ ❌' };
export function EmojiPick({ onPick, onClose }: { onPick: (e: string) => void; onClose: () => void }) { return <Dialog title={t('Emojis')} onClose={onClose}><Stack>{Object.entries(EMOJI).map(([k, v]) => <Stack key={k} gap={4}><Text kind="small">{t(k)}</Text><Line gap={2} wrap>{v.split(' ').map((e) => <button key={e} type="button" aria-label={e} onClick={() => onPick(e)} style={{ fontSize: 26, width: 44, height: 44 }}>{e}</button>)}</Line></Stack>)}</Stack></Dialog>; }
