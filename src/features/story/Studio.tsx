import { STORY_ART, STORY_COLORS } from '../../../core/storyBackgrounds';
import { REVIEW_WEATHER_SOURCE } from '../../../core/weatherSource';
// Criar uma história: câmara, tela com gestos, ferramentas e partilha. As medidas são sempre uma parte da largura da tela.
import { Blend, Images, Bot, AlignCenter, ArrowRight, Copy, Ellipsis, Eye, Layers, LayoutTemplate, Lock, LockOpen, Timer, Music, Palette, PenLine, Pencil, Redo2, ScanText, SmilePlus, Star, Trash2, Type, Undo2, Volume2, VolumeX, X, type LucideIcon } from 'lucide-react';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import * as stylex from '@stylexjs/stylex';
import type { Frame, MediaUse, Person, Story, StickerKind, Stroke } from '../../../core/types';
import { rpc, type In } from '../../api/backend';
import { useDo, useGet, useMe } from '../../api/queries';
import { playTrack, setMuted, useMuted } from '../../lib/audio';
import { t } from '../../lib/i18n';
import { FILTERS, pick, send, use } from '../../lib/media';
import { useMark } from '../../ui/motion';
import { plural } from '../../lib/util';
import { night } from '../../theme/themes';
import { Avatar, Icon } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Menu, Row } from '../../ui/kit';
import { show } from '../../ui/modal';
import { Photo } from '../../ui/media';
import { toast } from '../../ui/toast';
import { offerCare } from '../Amparo';
import { sureToSay, sureToShow } from '../cuidado';
import { openStoriesOf } from '../Stories';
import { pickGif } from '../GifPick';
import type { Shot } from './Camera';
import { align, covered } from './alinhar';
import { firstFrame, ground, placeOf, SKINS } from './looks';
import { Miniatura } from './Miniatura';
import { Piece, type Shown } from './Piece';
import { Scene } from './Scene';
import { Sheet } from './Sheet';
import { KINDS, memo, SKY } from './kinds';
import { DrawTool, Dropper, lastText, TextTool } from './Tools';
import { feel } from '../../lib/touch';
import { readStoryDraft, saveStoryDraft, dropStoryDraft, storyDraftGeneration } from '../../lib/storyDrafts';

const Camera = lazy(() => import('./Camera')), late = () => import('./Tray'), Tray = lazy(() => late().then((m) => ({ default: m.Tray }))), MusicSheet = lazy(() => late().then((m) => ({ default: m.MusicSheet }))), StickerTool = lazy(() => late().then((m) => ({ default: m.StickerTool }))), Partilhar = lazy(() => import('./Partilhar').then((m) => ({ default: m.Partilhar })));
/** O aviso de envio vem com o editor: na altura de publicar já não se depende da rede para o mostrar. */
let Envio: typeof import('./Envio').Envio | undefined;
const ready = () => void import('./Envio').then((m) => { Envio = m.Envio; }, () => {});
const learnt = memo('gestos', { sabe: false });
/** Histórias a caminho. Enquanto houver uma, o que ela guardou não aparece como rascunho de outra. */
let flying = 0;
const editMedia: typeof import('../MediaEditor').editMedia = (...a) => void import('../MediaEditor').then((m) => m.editMedia(...a)), who = memo<{ audience?: Audience }>('quem', {});
export interface StudioStart { link?: string; edit?: Story; join?: { chain: string; text: string }; answer?: { q: string; a: string }; /** Já a pensar num grupo. */ room?: Room }
export interface Room { id: string; name: string }
type Audience = Story['audience'];
interface Work { items: Shown[]; ink: Stroke[]; media?: MediaUse | undefined; frame?: Frame | undefined; back?: string[] | undefined; tone: number; music: string; once: boolean; ai: boolean; secs?: number | undefined }
/** Pontos de partida: textos já no sítio, para trocar as palavras. */
const MODELS: [string, [string, number, number][]][] = [['Bom dia', [['Bom dia', 0.3, 3], ['Hoje apetece-me…', 0.52, 1.6]]], ['Combinar', [['Quem alinha?', 0.28, 2.6], ['Onde: ', 0.5, 1.5], ['Quando: ', 0.6, 1.5]]], ['Recomendo', [['Recomendo', 0.24, 2.6], ['O quê', 0.46, 1.8], ['Porque…', 0.6, 1.4]]], ['Antes e depois', [['Antes', 0.22, 2.2], ['Depois', 0.74, 2.2]]], ['Obrigado', [['Obrigado', 0.36, 3], ['por tudo', 0.52, 1.8]]]];
const SPOTS: [string, Partial<Shown>][] = [['Ao centro', { x: 0.5, y: 0.5 }], ['Centrar na largura', { x: 0.5 }], ['Encostar à esquerda', { x: 0.24 }], ['Encostar à direita', { x: 0.76 }], ['Em cima', { y: 0.2 }], ['Em baixo', { y: 0.8 }], ['Endireitar', { turn: 0 }]];
type Tool = 'texto' | 'forma' | 'desenho' | 'gaveta' | 'musica' | 'filtros' | 'partilha' | 'sair' | undefined;
const BACKGROUNDS: Record<typeof STORY_ART[number], string> = {
  'ria-vertical': 'Ria Formosa', 'varandas-vertical': 'Varandas', 'esplanada-vertical': 'Esplanada', barco: 'Barco', cafes: 'Café', andorinha: 'Carta', cadeira: 'Sesta',
};
const EMPTY: Work = { items: [], ink: [], tone: 0, music: '', once: false, ai: false }, MAX = 24, FORMS = new Set<StickerKind>(['sondagem', 'quiz', 'pergunta', 'resposta', 'escala', 'contagem', 'junta', 'link', 'mencao', 'local', 'tema']), CHIPS = new Set<StickerKind>(['link', 'mencao', 'local', 'tema', 'hora', 'foto', 'musica']);
let count = 0; const nid = () => `n${++count}`, clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const centre = (l: { x: number; y: number }[]) => ({ x: l.reduce((n, p) => n + p.x, 0) / l.length, y: l.reduce((n, p) => n + p.y, 0) / l.length });
/** Folhas que, com espaço, ficam ao lado da tela, com tudo à vista. */
const DOCK = new Set<Tool>(['gaveta', 'musica', 'filtros', 'partilha']);
const Tec = ({ icon, name, short, on, open, onClick }: { icon: LucideIcon; name: string; /** O nome curto, à vista ao lado do ícone. */ short?: string; on?: boolean; open?: boolean; onClick: () => void }) => <button type="button" className="h-tec" aria-label={name} aria-pressed={on} aria-expanded={open} onClick={onClick}><span className="h-b"><Icon as={icon} size={22} /></span><em>{short ?? name}</em></button>;
/** Uma história publicada, ou das antigas, passa a peças soltas. */
const fromStory = (s: Story): Work => ({ ...EMPTY, tone: s.tone, music: s.music ?? '', secs: s.secs, once: s.once, ai: s.ai, ink: s.ink ?? [], media: s.media, frame: s.frame ?? (s.media && firstFrame(s.media)), back: s.back, items: [...(s.text ? [{ id: nid(), kind: 'texto' as const, text: s.text, x: 0.5, y: s.media ? 0.78 : 0.5, size: s.media ? 1.5 : 2.2 }] : []), ...s.stickers.map((k) => (k.x === undefined ? { ...k, x: 0.5, y: clamp((20 + k.y * 58) / 100, 0.1, 0.9) } : k))] });
/** Duas cores médias da imagem, a de cima e a de baixo, para o que fica à volta dela. */
export async function shades(shot: Pick<Shot, 'file'>): Promise<string[] | undefined> {
  let video: HTMLVideoElement | undefined, bitmap: ImageBitmap | undefined, url: string | undefined, timer: ReturnType<typeof setTimeout> | undefined;
  try {
    let el: ImageBitmap | HTMLVideoElement;
    if (shot.file.type.startsWith('video/')) {
      const v = video = document.createElement('video'); url = URL.createObjectURL(shot.file); v.muted = true; v.preload = 'auto';
      await new Promise<void>((ok, no) => { v.onloadeddata = () => ok(); v.onerror = v.onabort = () => no(new Error()); timer = setTimeout(() => no(new Error()), 4000); v.src = url!; });
      el = v;
    } else el = bitmap = await createImageBitmap(shot.file, { resizeWidth: 24, resizeHeight: 24 });
    const cv = document.createElement('canvas'); cv.width = 1; cv.height = 2; const c = cv.getContext('2d')!; c.imageSmoothingQuality = 'high'; c.drawImage(el, 0, 0, 1, 2); const d = c.getImageData(0, 0, 1, 2).data; return [0, 4].map((i) => `#${[0, 1, 2].map((j) => Math.round(d[i + j]! * 0.72).toString(16).padStart(2, '0')).join('')}`);
  } catch { return undefined; }
  finally {
    clearTimeout(timer);
    if (video) {
      video.onloadeddata = video.onerror = video.onabort = null;
      try { video.removeAttribute('src'); video.load(); } catch { /* a leitura já foi interrompida */ }
    }
    if (url) URL.revokeObjectURL(url);
    bitmap?.close();
  }
}

export function Studio(props: StudioStart & { onClose: () => void }) {
  const me = useMe(), openedFor = useRef(me.id);
  const changed = openedFor.current !== me.id;
  useLayoutEffect(() => { if (changed) props.onClose(); }, [changed]);
  // Nem o conteúdo nem as operações do editor atravessam uma mudança de conta.
  return changed ? null : <StudioEditor {...props} />;
}
function StudioEditor({ link, edit, join, answer, room: into, onClose: closeEditor }: StudioStart & { onClose: () => void }) {
  const me = useMe(), dialog = useRef<HTMLDialogElement>(null), tela = useRef<HTMLDivElement>(null), muted = useMuted();
  const [work, setWork] = useState<Work>(() => (edit ? fromStory(edit) : { ...EMPTY, tone: me.tone, items: link ? [{ id: nid(), kind: 'link', text: t('Ver publicação'), url: link, x: 0.5, y: 0.62, size: 1 }] : join ? [{ id: nid(), kind: 'junta', text: join.text, chain: join.chain, x: 0.5, y: 0.7, size: 1 }] : answer ? [{ id: nid(), kind: 'resposta', text: answer.a, note: answer.q, x: 0.5, y: 0.45, size: 1.15 }] : [] }));
  const [stage, setStage] = useState<'camara' | 'tela'>(link || edit || answer ? 'tela' : 'camara'), [tool, setTool] = useState<Tool>(), [form, setForm] = useState<{ k: Shown; isNew: boolean }>(), [sel, setSel] = useState(''), [drop, setDrop] = useState<{ then: (c?: string) => void }>(), [drag, setDrag] = useState<{ id: string; trash: boolean; v?: number; h?: number; high: boolean }>(), [away, setAway] = useState(false), [tip, setTip] = useState(false), [audience, setAudience] = useState<Audience>(edit?.audience ?? (into ? 'grupo' : undefined) ?? (me.settings.privado ? 'amigos' : who.get().audience ?? 'publico')), [circle, setCircle] = useState<Room | undefined>(edit?.chat ?? into), [but, setBut] = useState<Person[]>(edit?.but ?? []), [steps, setSteps] = useState([0, 0]), [to, setTo] = useState<string[]>([]), [busy, setBusy] = useState(false), [part, setPart] = useState<Record<string, number>>({}), [error, setError] = useState(''), [draft] = useState(() => (edit || link || join || answer || flying ? undefined : readStoryDraft<Work>(me.id))), [hint, setHint] = useState('');
  const { items, ink, media, frame, back, tone, music, once, ai, secs } = work, set = (x: Partial<Work>) => setWork((o) => ({ ...o, ...x })), put = (id: string, x: Partial<Shown>) => setWork((o) => ({ ...o, items: o.items.map((k) => (k.id === id ? { ...k, ...x } : k)) })), now = useRef(work); now.current = work;
  const old = useRef(new Set(edit?.stickers.map((k) => k.id))), jobs = useRef(new Map<string, Promise<MediaUse>>()), dirty = !!(items.length || ink.length || media), picked = items.find((k) => k.id === sel), loading = Object.values(part).filter((p) => p < 1), full = items.length >= MAX;
  // Uma peça presa não se arrasta sem querer. É só durante a edição: não fica na história.
  const [fixed, setFixed] = useState<string[]>([]), firm = useRef(fixed), [peek, setPeek] = useState(false); firm.current = fixed;
  const chooseBackground = () => show((close) => <Dialog title={t('Fundo da história')} onClose={close}>
    <div className="h-paisagens" role="group" aria-label={t('Fundos da Lusorae')}>
      {STORY_ART.map((key, i) => {
        const value = STORY_COLORS + i;
        return <button type="button" key={key} aria-pressed={tone === value} onClick={() => { set({ tone: value }); close(); }}>
          <span style={ground(value, true)} />{t(BACKGROUNDS[key])}
        </button>;
      })}
    </div>
    <div className="h-cores" role="group" aria-label={t('Cores')}>
      {Array.from({ length: STORY_COLORS }, (_, i) => <button key={i} type="button" aria-label={t('Fundo {n}', { n: i + 1 })}
        aria-pressed={i === tone} style={ground(i)} onClick={() => { set({ tone: i }); close(); }} />)}
    </div>
  </Dialog>);
  const model = () => show((close) => <Dialog title={t('Começar de um modelo')} onClose={close}><ul>{MODELS.map(([name, l]) => <Row key={name} flat title={t(name)} sub={l.map(([k]) => t(k)).join(', ')} onClick={() => { close(); setWork((o) => ({ ...o, items: [...o.items, ...l.map(([text, y, size]) => ({ id: nid(), kind: 'texto' as const, x: 0.5, turn: 0, ...lastText.get(), text: t(text), y, size }))].slice(0, MAX) })); }} />)}</ul></Dialog>);
  const time = () => show((close) => <Dialog title={t('Quanto tempo fica à vista?')} onClose={close}><ul>{[undefined, 3, 5, 8, 12, 20].map((n) => <Row key={n ?? 0} flat title={n ? t('{n} segundos', { n }) : t('Automático')} sub={n === secs ? t('É como está agora') : n ? undefined : t('Mais tempo quando há mais para ler')} onClick={() => { set({ secs: n }); close(); }} />)}</ul></Dialog>);
  const add = useDo('addStory', { quiet: true }), fix = useDo('editStory', { quiet: true });
  useMark('data-historia', !away); useEffect(() => { if (!away) return dialog.current?.showModal(); flying++; return () => { flying--; }; }, [away]);
  useEffect(() => { const m = jobs.current; return () => { for (const url of m.keys()) setTimeout(() => URL.revokeObjectURL(url), 30_000); }; }, []);
  useEffect(() => { if (!hint) return; const k = setTimeout(() => setHint(''), 1100); return () => clearTimeout(k); }, [hint]);
  useEffect(() => { if (!music || muted || stage !== 'tela' || away) return; return playTrack(music); }, [music, muted, stage, away]);
  useEffect(() => { if (!tip) return; const k = setTimeout(() => setTip(false), 6000); return () => clearTimeout(k); }, [tip]);

  // ---------- desfazer, e não perder nada ----------
  const past = useRef<Work[]>([]), ahead = useRef<Work[]>([]), base = useRef(work), quietly = useRef(false), mark = () => setSteps([past.current.length, ahead.current.length]);
  useEffect(() => { if (stage !== 'tela') return; past.current = []; ahead.current = []; base.current = now.current; mark(); void late().catch(() => {}); ready(); }, [stage]);
  useEffect(() => { if (stage !== 'tela' || work === base.current) return; if (quietly.current) { quietly.current = false; base.current = work; return; } const k = setTimeout(() => { past.current = [...past.current.slice(-39), base.current]; ahead.current = []; base.current = work; mark(); }, 350); return () => clearTimeout(k); }, [work, stage]);
  const rewind = (d: 1 | -1) => { if (d < 0 && now.current !== base.current) { past.current.push(base.current); base.current = now.current; } const [from, into] = d < 0 ? [past, ahead] : [ahead, past], w = from.current.pop(); if (!w) return; into.current.push(base.current); base.current = w; setWork(w); setSel(''); mark(); };
  const pack = async (): Promise<Work> => { const m = media && await real(media), list = await Promise.all(items.map(async (k) => (k.media ? { ...k, media: { ...k.media, ...await real(k.media) } } : k))); return { ...work, items: list, ...(m && media && { media: { ...media, ...m } }) }; };
  const [generation] = useState(storyDraftGeneration);
  useLayoutEffect(() => { generation.open(); return () => { generation.close(); dropStoryDraft(me.id, true); }; }, [generation, me.id]);
  const onClose = () => { generation.close(); dropStoryDraft(me.id, true); closeEditor(); };
  useEffect(() => { if (stage !== 'tela' || edit || link || answer || !dirty || loading.length) return; let active = true; const current = generation.ticket(); const k = setTimeout(() => void pack().then((w) => { if (active && current()) saveStoryDraft(me.id, w, true); }).catch(() => {}), 1200); return () => { active = false; clearTimeout(k); }; }, [work, stage, loading.length, me.id, generation]);

  // ---------- ficheiros: vê-se logo, e o envio corre por trás ----------
  // Um envio que falhou guarda o ficheiro: publicar outra vez recomeça-o, em vez de esbarrar sempre no mesmo erro.
  const lost = useRef(new Map<string, File>()), gone = useRef(away); gone.current = away;
  const start = (url: string, file: File) => { lost.current.delete(url); setPart((o) => ({ ...o, [url]: 0 })); const job = send(file, { onProgress: (p) => setPart((o) => ({ ...o, [url]: p })) }).then((m) => { setPart((o) => ({ ...o, [url]: 1 })); if (m.ai) set({ ai: true }); return use(m); }); job.catch((e: Error) => { lost.current.set(url, file); setPart(({ [url]: _, ...o }) => o); if (!gone.current) toast(e.message); }); jobs.current.set(url, job); return job; };
  const upload = (file: File) => { const url = URL.createObjectURL(file); void start(url, file).catch(() => {}); return url; };
  const real = async (m: MediaUse, again = false): Promise<MediaUse> => { const file = again && lost.current.get(m.id), job = file ? start(m.id, file) : jobs.current.get(m.id); if (!job) return m; const { id, kind } = await job, { alt, filter, from, to: end, captions, tags } = m; return { id, kind, ...(alt && { alt }), ...(filter && { filter }), ...(from && { from }), ...(end && { to: end }), ...(captions && { captions }), ...(tags && { tags }) }; };
  const local = (file: File, w: number, h: number, dur?: number): MediaUse => ({ id: upload(file), kind: file.type.startsWith('video/') ? 'video' : 'foto', name: file.name, size: file.size, w, h, ...(dur && { dur }) });
  const take = (s: Shot) => { const m = local(s.file, s.w, s.h, s.dur); set({ media: { ...m, ...(s.filter && { filter: s.filter }) }, frame: s.frame ?? firstFrame(m), back: undefined }); if (s.inset) insert({ kind: 'foto', text: '', media: local(s.inset.file, s.inset.w, s.inset.h), x: 0.77, y: 0.27, size: 0.62, skin: 0 }); setStage('tela'); const current = generation.ticket(); void shades(s).then((back) => { if (current() && back) { quietly.current = true; set({ back }); } }); };
  const addPhoto = async () => { const [f] = await pick('image/*'); if (!f) return; try { const b = await createImageBitmap(f); insert({ kind: 'foto', text: '', media: local(f, b.width, b.height), size: 1 }); b.close(); } catch { toast(t('Não conseguimos abrir essa imagem. Experimenta outra.')); } };

  // ---------- peças ----------
  /** O sítio mais ao centro que ainda não está ocupado. */
  const room = () => [0.44, 0.26, 0.64, 0.14, 0.8].find((y) => !now.current.items.some((k) => Math.abs(k.y - y) < 0.14)) ?? 0.44, insert = (k: Omit<Shown, 'id' | 'y'> & { y?: number }) => { const id = nid(), y = room(); setWork((o) => (o.items.length >= MAX ? o : { ...o, items: [...o.items, { x: 0.5, y, size: 1, turn: 0, ...k, id }] })); setSel(id); feel('toque'); return id; };
  const drop1 = (id: string) => { setWork((o) => { const k = o.items.find((x) => x.id === id); return { ...o, items: o.items.filter((x) => x.id !== id), ...(k?.kind === 'musica' && { music: '' }) }; }); setSel(''); };
  const front = (id: string) => setWork((o) => (o.items.at(-1)?.id === id ? o : { ...o, items: [...o.items.filter((k) => k.id !== id), ...o.items.filter((k) => k.id === id)] })), behind = (id: string) => setWork((o) => ({ ...o, items: [...o.items.filter((k) => k.id === id), ...o.items.filter((k) => k.id !== id)] }));
  const write = (k?: Shown) => { if (!k && full) return toast(t('Já não cabe mais nada nesta história.')); setForm({ k: k ?? { id: nid(), kind: 'texto', text: '', x: 0.5, y: room(), size: 1.6, turn: 0, ...lastText.get() }, isNew: !k }); setSel(''); setTool('texto'); };
  const keep = (k: Shown) => setWork((o) => ({ ...o, items: o.items.some((x) => x.id === k.id) ? o.items.map((x) => (x.id === k.id ? k : x)) : [...o.items, k] })), shape = (k: Shown, isNew = false) => { setSel(''); setForm({ k, isNew }); setTool('forma'); };
  const choose = (kind: StickerKind) => {
    setTool(undefined); if (full) return toast(t('Já não cabe mais nada nesta história.'));
    if (kind === 'junta' && items.some((k) => k.kind === 'junta')) return toast(t('Só cabe um «Junta o teu» em cada história.'));
    if (kind === 'musica') return setTool('musica'); if (kind === 'foto') return void addPhoto(); if (kind === 'gif') return pickGif((gif) => insert({ kind: 'gif', text: '', gif })); if (kind === 'hora') return void insert({ kind: 'hora', text: '', at: Date.now(), size: 1.2 });
    if (kind === 'tempo') return void rpc('getWeather', {}).then((w) => { if (!w || w.lost) toast(t('Diz-nos no perfil de onde és e já podes mostrar o tempo que faz.')); else insert({ kind, text: w.by === REVIEW_WEATHER_SOURCE ? `${w.city} · ${t('Ensaio')}` : w.city, note: `${w.temp}°`.replace('-', '−'), emoji: w.night && w.sky === 'limpo' ? '🌙' : SKY[w.sky], size: 1.2 }); }, (e: Error) => toast(e.message));
    shape({ id: nid(), kind, text: '', x: 0.5, y: room(), size: 1, turn: 0 }, true);
  };
  const score = (k: string) => { set({ music: k }); setMuted(false); setWork((o) => { const had = o.items.find((x) => x.kind === 'musica'); return { ...o, items: !k ? o.items.filter((x) => x !== had) : had ? o.items.map((x) => (x === had ? { ...x, text: k } : x)) : [...o.items, { id: nid(), kind: 'musica', text: k, x: 0.5, y: [0.72, 0.2, 0.86].find((y) => !o.items.some((q) => Math.abs(q.y - y) < 0.12)) ?? 0.72, size: 1, turn: 0 }] }; }); };
  const open = (k: Shown) => { if (k.kind === 'texto') write(k); else if (k.kind === 'musica') setTool('musica'); else if (FORMS.has(k.kind)) shape(k); };
  const tapped = (k: Shown) => { if (k.kind === 'texto' || (FORMS.has(k.kind) && !CHIPS.has(k.kind))) return open(k); setSel(k.id); const n = SKINS[k.kind]; if (n) { put(k.id, { skin: ((k.skin ?? 0) + 1) % n }); feel('passo'); } };
  const shiftFilter = (d: number) => { if (!media) return; const i = FILTERS.findIndex(([k]) => k === (media.filter ?? '')), [k, name] = FILTERS[(i + d + FILTERS.length) % FILTERS.length]!; set({ media: { ...media, filter: k } }); setHint(t(name)); };

  // ---------- gestos: um dedo arrasta, dois aumentam e rodam, em cima do caixote apaga ----------
  const g = useRef({ pts: new Map<number, { x: number; y: number }>(), wait: undefined as ReturnType<typeof setTimeout> | undefined, w: undefined as number | undefined, h: undefined as number | undefined, who: '', from: { x: 0.5, y: 0.5, size: 1, turn: 0 }, c: { x: 0, y: 0 }, d: 0, a: 0, moved: false, at: 0, trash: false, snap: '', pinned: false, mouse: false });
  const spot = (who: string) => { const k = who === 'fundo' ? now.current.frame : now.current.items.find((x) => x.id === who); return { x: k?.x ?? 0.5, y: k?.y ?? 0.5, size: k?.size ?? 1, turn: k?.turn ?? 0 }; }, place = (who: string, p: { x: number; y: number; size: number; turn: number }) => (firm.current.includes(who) ? undefined : who === 'fundo' ? setWork((o) => (o.frame ? { ...o, frame: { ...o.frame, ...p } } : o)) : put(who, p));
  const anchor = () => { const s = g.current, l = [...s.pts.values()]; s.c = centre(l); s.from = spot(s.who); const [a, b] = l; s.d = a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; s.a = a && b ? Math.atan2(b.y - a.y, b.x - a.x) : 0; };
  /** A medida da peça na tela, para encostar as beiras e não só o centro. */
  const gauge = (box: HTMLElement, r: DOMRect) => { const s = g.current, el = box.querySelector(`[data-peca="${CSS.escape(s.who)}"]`)?.getBoundingClientRect(); s.w = el && el.width / r.width; s.h = el && el.height / r.height; };
  const nearest = (p: { x: number; y: number }, r: DOMRect) => { let best = '', far = 0.22; for (const k of now.current.items) { const d = Math.hypot((k.x ?? 0.5) - (p.x - r.left) / r.width, (((k.y - (p.y - r.top) / r.height) * r.height) / r.width)); if (d < far) { far = d; best = k.id; } } return best; };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    const el = e.target as HTMLElement, s = g.current; if (peek) return setPeek(false); if (e.button || el.closest('button, input, label, .h-ferramenta, .h-folha-fora')) return; const box = e.currentTarget, r = box.getBoundingClientRect(), hit = el.closest<HTMLElement>('[data-peca]')?.dataset.peca, p = { x: e.clientX, y: e.clientY }; box.setPointerCapture(e.pointerId);
    if (!s.pts.size) { Object.assign(s, { who: hit ?? 'fundo', moved: false, at: Date.now(), trash: false, snap: '', pinned: false, mouse: e.pointerType === 'mouse' }); if (el.closest('.h-pega')) { const k = spot(s.who); s.pinned = true; s.pts.set(-1, { x: r.left + k.x * r.width, y: r.top + k.y * r.height }); } if (hit) { front(hit); if (s.mouse) setSel(hit); else s.wait = setTimeout(() => { if (s.moved || s.pts.size !== 1) return; setSel(hit); feel('agarra'); }, 420); } }
    // Com dois dedos apanha-se também o que está entre eles, mesmo que seja pequeno.
    else if (s.pts.size === 1 && s.who === 'fundo') s.who = hit ?? (nearest(centre([...s.pts.values(), p]), r) || 'fundo');
    s.pts.set(e.pointerId, p); if (s.pts.size > 1) { s.moved = true; clearTimeout(s.wait); } anchor(); gauge(box, r);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = g.current; if (!s.pts.has(e.pointerId)) return; s.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); const l = [...s.pts.values()], c = centre(l), r = e.currentTarget.getBoundingClientRect(); if (!s.moved && Math.hypot(c.x - s.c.x, c.y - s.c.y) < 6) return; s.moved = true; clearTimeout(s.wait); if (firm.current.includes(s.who)) return;
    if (s.who === 'fundo' && (!now.current.frame || (l.length === 1 && !s.mouse))) return;
    let { x, y, size, turn } = s.from; if (!s.pinned) { x += (c.x - s.c.x) / r.width; y += (c.y - s.c.y) / r.height; } const [a, b] = l; if (a && b && s.d) { size = clamp((size * Math.hypot(a.x - b.x, a.y - b.y)) / s.d, s.who === 'fundo' ? 0.2 : 0.25, 10); turn += ((Math.atan2(b.y - a.y, b.x - a.x) - s.a) * 180) / Math.PI; }
    const right = Math.round(turn / 90) * 90, straight = l.length > 1 && Math.abs(turn - right) < 4, k = size / (s.from.size || 1), box = { x, y, ...(s.w && s.h && { w: s.w * k, h: s.h * k }) }, { v, h, ...near } = align(box, s.who === 'fundo' ? [] : now.current.items.filter((o) => o.id !== s.who).map((o) => ({ x: o.x ?? 0.5, y: o.y }))); if (!s.pinned) ({ x, y } = near); if (straight) turn = right; turn = ((((turn + 180) % 360) + 360) % 360) - 180;
    const last = [...s.pts.values()].at(-1)!, trash = s.who !== 'fundo' && !s.pinned && Math.hypot(last.x - (r.left + r.width / 2), last.y - (r.bottom - 54)) < 52, mark = `${v ?? ''}|${h ?? ''}|${straight}|${trash}`; if (mark !== s.snap && mark !== '||false|false') feel(trash ? 'agarra' : 'toque'); s.snap = mark; s.trash = trash;
    place(s.who, { x: clamp(x, -0.4, 1.4), y: clamp(y, -0.4, 1.4), size, turn }); setDrag({ id: s.who, trash, high: s.who !== 'fundo' && !trash && covered(box), ...(!s.pinned && !trash && { ...(v !== undefined && { v }), ...(h !== undefined && { h }) }) });
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const s = g.current; if (!s.pts.delete(e.pointerId)) return; clearTimeout(s.wait); if (s.pinned) s.pts.clear(); if (s.pts.size) return anchor(); setDrag(undefined); const dx = e.clientX - s.c.x, dy = e.clientY - s.c.y, k = now.current.items.find((x) => x.id === s.who);
    if (firm.current.includes(s.who)) return setSel(s.who); if (s.trash) return drop1(s.who); if (s.pinned || e.type === 'pointercancel') return;
    if (!s.moved && Date.now() - s.at < 500) { if (tool) return setTool(undefined); if (k) tapped(k); else if (sel) setSel(''); else write(); return; }
    if (k) return setSel(s.mouse || !s.moved ? k.id : ''); if (!s.mouse && s.d === 0) { if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) shiftFilter(dx < 0 ? 1 : -1); else if (dy < -80) setTool('gaveta'); else if (dy > 120) leave(); }
  };
  // A roda do rato e o painel tátil aumentam; com Shift, rodam. Só sem `passive` é que se impede o zoom da página.
  useEffect(() => { const el = tela.current; if (!el || stage !== 'tela' || tool || away) return; const go = (e: WheelEvent) => { const id = (e.target as HTMLElement).closest<HTMLElement>('[data-peca]')?.dataset.peca ?? (now.current.frame ? 'fundo' : ''); if (!id) return; e.preventDefault(); const p = spot(id), by = e.deltaY || e.deltaX; place(id, e.shiftKey ? { ...p, turn: p.turn + by / 12 } : { ...p, size: clamp(p.size * (1 - by / 700), 0.2, 10) }); }; el.addEventListener('wheel', go, { passive: false }); return () => el.removeEventListener('wheel', go); }, [stage, tool, away]);
  const keys = (e: React.KeyboardEvent, k: Shown) => {
    const step = e.shiftKey ? 0.05 : 0.01, p = spot(k.id), arrows: Record<string, Partial<Shown>> = { ArrowLeft: { x: p.x - step }, ArrowRight: { x: p.x + step }, ArrowUp: { y: p.y - step }, ArrowDown: { y: p.y + step }, '+': { size: clamp(p.size * 1.1, 0.25, 10) }, '-': { size: clamp(p.size / 1.1, 0.25, 10) }, '[': { turn: p.turn - 5 }, ']': { turn: p.turn + 5 } };
    if (firm.current.includes(k.id)) return;
    if (arrows[e.key]) { e.preventDefault(); put(k.id, arrows[e.key]!); } else if (e.key === 'Enter') { e.preventDefault(); if (FORMS.has(k.kind) || k.kind === 'texto') open(k); else tapped(k); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); drop1(k.id); }
  };

  // ---------- sair, guardar, publicar ----------
  const leave = () => { if (tool) return setTool(undefined); if (stage === 'tela' && dirty) return setTool('sair'); onClose(); };
  const toCamera = () => { generation.invalidate(); setBusy(false); dropStoryDraft(me.id, true); setBut([]); set({ ...EMPTY, tone: me.tone, media: undefined, frame: undefined, back: undefined }); setTool(undefined); setSel(''); setStage('camara'); };
  const save = async () => { const current = generation.ticket(); if (!current()) return; setBusy(true); try { const w = await pack(); if (!current()) return; saveStoryDraft(me.id, w); toast(t('Guardámos o rascunho. Tens sete dias para voltar a ele.')); onClose(); } catch { if (current()) { toast(t('Desculpa, não deu para guardar o rascunho.')); setBusy(false); } } };
  const publish = async (seen: Audience) => {
    const confirmed = generation.ticket(), said = items.flatMap((k) => [k.text, ...(k.options ?? [])]).join('\n'); if (!confirmed() || !await sureToSay(said, t('Publicar na mesma')) || !confirmed()) return; if (seen === 'publico' && !await sureToShow(said, t('Publicar na mesma'))) return; if (!confirmed()) return; await deliver(seen);
  };
  /** Já com a certeza de quem publica. Uma história nova segue por trás; se falhar, fica tudo como estava. */
  const last = useRef<Audience>(audience), deliver = async (seen: Audience) => {
    const said = items.flatMap((k) => [k.text, ...(k.options ?? [])]).join('\n'); last.current = seen; if (!edit && Envio) setAway(true);
    generation.invalidate(); const current = generation.ticket(); setBusy(true); setError('');
    try {
      const m = media && await real(media, true), stickers = await Promise.all(items.map(async ({ id, mine: _m, tally: _t, faces: _f, joined: _j, ...k }): Promise<In<'addStory'>['stickers'][number]> => ({ ...k, ...(old.current.has(id) && { id }), ...(k.media && { media: await real(k.media, true) }) })));
      if (!current()) return;
      const input: In<'addStory'> = { text: '', tone, audience: seen, ...(seen === 'grupo' && circle && { chat: circle.id }), stickers, ...(but.length && { but: but.map((p) => p.id) }), ...(ink.length && { ink }), ...(m && { media: m, ...(frame && { frame }), ...(back && { back }) }), ...(music && { music }), ...(once && { once }), ...(secs && { secs }), ...(ai && { ai }) };
      const { id } = edit ? await fix.mutateAsync({ id: edit.id, ...input }) : await add.mutateAsync(input); if (!current()) return; let sent = 0; for (const p of seen === 'proximos' || seen === 'grupo' ? [] : to) try { if (!current()) return; const { id: chat } = await rpc('openChat', { who: p }); if (!current()) return; await rpc('sendMessage', { chat, text: t('Anda ver a minha história'), story: id }); sent++; } catch { /* segue para a próxima pessoa */ }
      if (!current()) return;
      if (draft && !edit) dropStoryDraft(me.id); if (!edit && seen !== 'proximos' && seen !== 'grupo') who.set({ audience: seen }); onClose(); offerCare(said, () => toast(edit ? t('Já está corrigida.') : sent ? t('Já está no ar e mandámo-la a {n}.', { n: sent }) : t('Já está no ar, durante 24 horas.'), edit ? {} : { action: { label: t('Ver'), run: () => openStoriesOf(me.id) } })); if (sent < to.length && seen !== 'proximos' && seen !== 'grupo') toast(t('Não chegou a toda a gente que escolheste. Tenta mandar outra vez.'));
    } catch (e) { if (current()) { setError((e as Error).message); setBusy(false); } }
  };
  const total = loading.length ? Object.values(part).reduce((a, b) => a + b, 0) / Object.values(part).length : 1, onDrop = (then: (c?: string) => void) => setDrop({ then }), quiet = !tool && !drag && !peek, blank = !dirty, docked = DOCK.has(tool) && !drag && !peek, flip = (x: Tool) => setTool(tool === x ? undefined : x);
  const { data: people } = useGet('getPeople'), dear = people?.filter((p) => p.friendship === 'amigo' && p.close).length;
  // Os gestos dizem-se uma vez, quando a primeira peça já está na tela e há um dedo para os fazer.
  const pieces = items.length; useEffect(() => { if (!pieces || tool || stage !== 'tela' || learnt.get().sabe || !matchMedia('(pointer: coarse)').matches) return; learnt.set({ sabe: true }); setTip(true); }, [!!pieces, tool, stage]);
  const names: Record<Audience, string> = { publico: t('Toda a gente'), amigos: t('Amigos'), proximos: t('Amigos próximos'), grupo: circle?.name ?? t('Um grupo') };
  if (away && Envio) return <Envio of={work} part={total} error={error} onRetry={() => void deliver(last.current)} onEdit={() => setAway(false)} />;
  return createPortal(
    <dialog ref={dialog} aria-label={edit ? t('Editar história') : t('Criar história')} className={`h-ecra ${stylex.props(night).className ?? ''}`} onCancel={(e) => { if (e.target !== e.currentTarget) return; e.preventDefault(); if (drop) setDrop(undefined); else if (sel) setSel(''); else leave(); }} onClose={(e) => { if (e.target === e.currentTarget) onClose(); }} onKeyDown={(e) => { if (!tool && stage === 'tela' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); rewind(e.shiftKey ? 1 : -1); } }}>
      <div className="h-palco">
        {stage === 'camara' ? <Suspense fallback={<><div className="h-tela" /><div className="h-pe" /></>}><Camera onShot={take} onWrite={() => { setStage('tela'); if (!items.length) write(); }} onClose={onClose} draft={!!draft} preview={draft && <Miniatura of={{ ...EMPTY, ...draft }} width={36} />} onDrop={() => { dropStoryDraft(me.id); dropStoryDraft(me.id, true); }} onDraft={() => { setWork({ ...EMPTY, ...draft! }); setStage('tela'); }} /></Suspense> : <>
          <div className="h-quadro"><div ref={tela} className="h-tela" data-a-criar data-arrasta={drag ? (drag.trash ? 'lixo' : 'sim') : undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <Scene media={media} frame={frame} back={back} tone={tone} ink={tool === 'desenho' ? undefined : ink} loop playing={tool !== 'sair'}>
              {items.map((k) => (tool === 'texto' || tool === 'forma') && form?.k.id === k.id ? null : <div key={k.id} data-peca={k.id} data-lixo={(drag?.id === k.id && drag.trash) || undefined} className="h-peca" data-escolhida={sel === k.id || undefined} style={{ ...placeOf(k), '--s': k.size ?? 1 } as CSSProperties} role="button" tabIndex={tool ? -1 : 0} aria-label={`${k.kind === 'texto' ? t('Texto') : t(KINDS.find(([x]) => x === k.kind)?.[1] ?? 'Autocolante')}: ${k.text || k.gif?.lines.join(' ') || ''}`} aria-description={t('Setas movem, mais e menos mudam o tamanho, parênteses retos rodam, Enter edita e Delete apaga.')} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setSel(k.id); }} onKeyDown={(e) => keys(e, k)}><div inert><Piece k={k} /></div>{sel === k.id && <span className="h-pega" style={{ scale: 1 / (k.size ?? 1) }} />}</div>)}
            </Scene>
            {drag && <>{drag.v !== undefined && <i className="h-guia" data-v style={{ left: `${drag.v * 100}%` }} />}{drag.h !== undefined && <i className="h-guia" style={{ top: `${drag.h * 100}%` }} />}{drag.high && <span className="h-cobre"><span className="h-quem-e"><Avatar who={me} size={40} /><span><b>{me.name}</b><small>{t('Aqui fica o teu nome')}</small></span></span></span>}{drag.id !== 'fundo' && <span className="h-lixo" data-on={drag.trash || undefined}><i><Icon as={Trash2} size={24} /></i><em>{drag.trash ? t('Larga para apagar') : t('Arrasta para aqui para apagar')}</em></span>}</>}
            {tip && !drag && !tool && !sel && <p className="h-gestos" role="status"><b>{t('Dois dedos aumentam e rodam.')}</b> {t('Mantém o dedo numa peça para a alinhar, duplicar ou prender.')}</p>}
            {hint && <span className="h-nome" role="status">{hint}</span>}
            {quiet && <div className="h-barra">
              <button type="button" className="h-b" aria-label={t('Fechar')} onClick={leave}><Icon as={X} size={25} /></button>
              {(steps[0]! > 0 || steps[1]! > 0) && <span className="h-atras"><button type="button" className="h-b" aria-label={t('Desfazer')} disabled={!steps[0]} onClick={() => rewind(-1)}><Icon as={Undo2} size={22} /></button><button type="button" className="h-b" aria-label={t('Refazer')} disabled={!steps[1]} onClick={() => rewind(1)}><Icon as={Redo2} size={22} /></button></span>}
            </div>}
            {quiet && blank && <button type="button" className="h-convite" onClick={() => write()}>{t('Toca para escrever')}</button>}
            {quiet && !media && items.length < 2 && !picked && <div className="h-tons" role="group" aria-label={t('Fundo da história')}><button type="button" className="h-imagens" aria-label={t('Fundos da Lusorae')} aria-pressed={tone >= STORY_COLORS} onClick={chooseBackground}><Icon as={Images} size={18} /></button>{Array.from({ length: STORY_COLORS }, (_, i) => <button key={i} type="button" aria-label={t('Fundo {n}', { n: i + 1 })} aria-pressed={i === tone} style={ground(i)} onClick={() => set({ tone: i })} />)}</div>}
            {quiet && !media && items.length < 2 && !picked && <div className="h-atalhos">{(['sondagem', 'pergunta', 'quiz', 'escala', 'junta', 'contagem', 'gif'] as const).map((k) => { const [, name, icon] = KINDS.find(([x]) => x === k)!; return <button key={k} type="button" className="h-pilula" onClick={() => choose(k)}><Icon as={icon} size={16} />{t(name)}</button>; })}</div>}
            {quiet && picked && <div className="h-atalhos" data-poucos role="toolbar" aria-label={t('Peça escolhida')}>
              {(FORMS.has(picked.kind) || picked.kind === 'texto' || picked.kind === 'musica') && <button type="button" className="h-pilula" onClick={() => open(picked)}><Icon as={Pencil} size={16} />{t('Editar')}</button>}
              {picked.kind !== 'junta' && picked.kind !== 'musica' && <button type="button" className="h-pilula" disabled={full} onClick={() => { const { id: _, chain: _c, mine: _m, tally: _t, ...k } = picked; insert({ ...k, x: (k.x ?? 0.5) + 0.05, y: k.y + 0.05 }); }}><Icon as={Copy} size={16} />{t('Duplicar')}</button>}
              {items.length > 1 && <button type="button" className="h-pilula" onClick={() => behind(picked.id)}><Icon as={Layers} size={16} />{t('Para trás')}</button>}
              {items.length > 1 && items.at(-1)!.id !== picked.id && <button type="button" className="h-pilula" onClick={() => front(picked.id)}><Icon as={Layers} size={16} />{t('Para a frente')}</button>}
              <Menu label={t('Alinhar')} items={SPOTS.map(([name, x]) => ({ label: t(name), run: () => put(picked.id, x) }))} trigger={(openMenu, on) => <button type="button" className="h-pilula" aria-haspopup="menu" aria-expanded={on} disabled={fixed.includes(picked.id)} onClick={openMenu}><Icon as={AlignCenter} size={16} />{t('Alinhar')}</button>} />
              <button type="button" className="h-pilula" aria-pressed={fixed.includes(picked.id)} onClick={() => setFixed((l) => (l.includes(picked.id) ? l.filter((k) => k !== picked.id) : [...l, picked.id]))}><Icon as={fixed.includes(picked.id) ? LockOpen : Lock} size={16} />{fixed.includes(picked.id) ? t('Soltar') : t('Prender')}</button>
              <button type="button" className="h-pilula" aria-label={t('Apagar')} onClick={() => drop1(picked.id)}><Icon as={Trash2} size={16} /></button>
            </div>}
            {tool === 'texto' && form && !drop && <TextTool key={form.k.id} k={form.k} onDrop={(then) => onDrop((c) => { setDrop(undefined); then(c); })} onDone={(k) => { if (drop) { setForm({ k: k!, isNew: form.isNew }); return; } setTool(undefined); setForm(undefined); if (k) keep(k); else drop1(form.k.id); }} />}
            <Suspense fallback={null}>{tool === 'forma' && form && <StickerTool key={form.k.id} k={form.k} isNew={form.isNew} onDone={(k) => { keep(k); setTool(undefined); setForm(undefined); }} onDelete={() => { drop1(form.k.id); setTool(undefined); setForm(undefined); }} />}</Suspense>
            {tool === 'desenho' && <DrawTool strokes={ink} onDone={(l) => { set({ ink: l }); setTool(undefined); }} onDrop={(then) => onDrop((c) => { setDrop(undefined); then(c); })} />}
            {drop && <Dropper tela={tela} frame={media && (frame ?? firstFrame(media))} onPick={(c) => drop.then(c)} />}
          </div>
          {(quiet || docked) && <div className="h-lado" role="toolbar" aria-label={t('Ferramentas')} data-doca={docked || undefined}>
            <Tec icon={Type} name={t('Texto')} onClick={() => write()} />
            <Tec icon={SmilePlus} name={t('Autocolantes')} on={tool === 'gaveta'} onClick={() => flip('gaveta')} />
            <Tec icon={PenLine} name={t('Desenhar')} onClick={() => { setSel(''); setTool('desenho'); }} />
            <Tec icon={Music} name={t('Música')} on={!!music || tool === 'musica'} onClick={() => flip('musica')} />
            {media ? <Tec icon={Blend} name={t('Filtros')} on={!!media.filter || tool === 'filtros'} onClick={() => flip('filtros')} /> : <Tec icon={Palette} name={t('Mudar o fundo')} short={t('Fundo')} onClick={chooseBackground} />}
            <Menu label={t('Mais')} items={() => [dirty && { label: t('Ver como fica'), note: t('Toca no ecrã para voltar'), icon: Eye, run: () => { setSel(''); setPeek(true); } }, items.length < MAX - 3 && { label: t('Começar de um modelo'), icon: LayoutTemplate, run: model }, media?.kind !== 'video' && { label: t('Tempo no ecrã'), note: secs ? t('{n} segundos', { n: secs }) : t('Automático'), icon: Timer, run: time }, media && { label: media.kind === 'video' ? t('Cortar, legendas e descrição') : t('Descrição'), icon: ScanText, run: () => void (async () => { try { const m = await real(media); editMedia({ ...media, ...m }, (x) => { jobs.current.delete(media.id); set({ media: x }); }, false, false); } catch { /* o aviso já apareceu */ } })() }, (media?.kind === 'video' || !!music) && { label: muted ? t('Ligar o som') : t('Desligar o som'), icon: muted ? Volume2 : VolumeX, run: () => setMuted(!muted) }, { label: ai ? t('Tirar «Feito com IA»') : t('Marcar como feito com IA'), icon: Bot, run: () => set({ ai: !ai }) }, dirty && !edit && { label: t('Guardar rascunho'), icon: Copy, run: () => void save() }].filter((x) => !!x)} trigger={(openMenu, on) => <Tec icon={Ellipsis} name={t('Mais')} open={on} onClick={openMenu} />} />
          </div>}
          </div>
          <div className="h-pe" data-vazio={tool === 'texto' || tool === 'forma' || tool === 'desenho' || peek || undefined}>
            {edit ? <button type="button" className="h-enviar" data-forte disabled={blank || busy} onClick={() => void publish(audience)}>{busy ? t('A guardar…') : t('Guardar')}</button> : <>
              <button type="button" className="h-enviar" disabled={blank || busy} onClick={() => void publish(audience === 'proximos' ? 'publico' : audience)}><Avatar who={me} size={32} /><span><b>{busy ? (loading.length ? `${Math.round(total * 100)}%` : t('A publicar…')) : t('A tua história')}</b><small>{names[audience === 'proximos' ? 'publico' : audience]}</small></span></button>
              <button type="button" className="h-enviar" disabled={blank || busy} onClick={() => { if (dear === 0) { setAudience('proximos'); setTool('partilha'); } else void publish('proximos'); }}><span className="h-estrela"><Icon as={Star} size={15} filled /></span><span><b>{t('Próximos')}</b><small>{dear ? plural(dear, 'pessoa', 'pessoas') : dear === 0 ? t('Escolher') : t('Só alguns')}</small></span></button></>}
            <button type="button" className="h-seguir" aria-label={t('Mais opções de partilha')} disabled={blank || busy} onClick={() => setTool('partilha')}><Icon as={ArrowRight} size={22} /></button>
          </div>
          <Suspense fallback={null}>{tool === 'gaveta' && <Tray onPick={choose} onEmoji={(e) => { setTool(undefined); if (full) toast(t('Já não cabe mais nada nesta história.')); else insert({ kind: 'emoji', text: e, size: 1 }); }} onClose={() => setTool(undefined)} />}
          {tool === 'musica' && <MusicSheet value={music} shown={items.some((k) => k.kind === 'musica')} onPick={score} onShow={(on) => (on ? score(music) : setWork((o) => ({ ...o, items: o.items.filter((k) => k.kind !== 'musica') })))} onClose={() => setTool(undefined)} />}</Suspense>
          {tool === 'filtros' && media && <Sheet title={t('Filtros')} low onClose={() => setTool(undefined)}><div className="h-provas" role="group" aria-label={t('Filtros')}>{FILTERS.map(([k, name, css]) => <button key={k} type="button" aria-pressed={(media.filter ?? '') === k} onClick={() => set({ media: { ...media, filter: k } })}>{media.kind === 'foto' ? <Photo id={media.id} filter={k} lazy={false} /> : <i style={{ filter: css }} />}{t(name)}</button>)}</div></Sheet>}
          {tool === 'sair' && <Sheet title={t('Sair da história')} low over onClose={() => setTool(undefined)}><div className="h-saida"><strong>{edit ? t('Sair sem guardar as mudanças?') : t('Já vais sair?')}</strong><p>{edit ? t('A história fica como estava.') : t('Se saíres já, perdes o que fizeste.')}</p>{!edit && <button type="button" disabled={busy} onClick={() => void save()}>{t('Guardar rascunho')}</button>}<button type="button" data-perigo onClick={edit || link || answer ? onClose : toCamera}>{edit ? t('Sair sem guardar') : t('Deitar fora')}</button><button type="button" onClick={() => setTool(undefined)}>{t('Continuar a editar')}</button></div></Sheet>}
          <Suspense fallback={null}>{tool === 'partilha' && <Partilhar room={circle} onRoom={setCircle} audience={audience} onAudience={setAudience} to={to} onTo={setTo} once={once} onOnce={(v) => set({ once: v })} ai={ai} onAi={(v) => set({ ai: v })} but={but} onBut={setBut} edit={!!edit} busy={busy} part={total} error={error} onGo={() => void publish(audience)} onClose={() => setTool(undefined)} />}</Suspense>
          {error && tool !== 'partilha' && <p className="h-falha" role="alert">{t(error)}</p>}
        </>}
      </div>
    </dialog>, document.body);
}
