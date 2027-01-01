import * as stylex from '@stylexjs/stylex';
import { AtSign, Crop, EyeOff, ImageUp, Palette, PenLine, Plus, Redo2, RotateCcw, RotateCw, Ruler, SlidersHorizontal, SplitSquareHorizontal, Trash2, Undo2, VolumeX, X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { MediaUse, Person } from '../../core/types';
import { rpc } from '../api/backend';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { FILTERS, filterCss, joinFilter, send, splitFilter, use } from '../lib/media';
import { night } from '../theme/themes';
import { c } from '../theme/tokens.stylex';
import { Area, Button, Field, Icon, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, Line, Progress, Range, Stack, Text } from '../ui/kit';
import { useMediaUrl } from '../ui/media-url';
import { Photo, Still, Video } from '../ui/media';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import { Barra, type Peca } from './pecas/Barra';
import { Comparar } from './pecas/Comparar';
import { Corte } from './pecas/Corte';
import { pickPeople } from './pick';

const s = stylex.create({
  stage: { position: 'relative', width: 'fit-content', maxWidth: '100%', marginInline: 'auto', borderRadius: 16, overflow: 'hidden' }, img: { maxHeight: '44dvh', width: 'auto', maxWidth: '100%', height: 'auto' }, video: { width: 'min(420px, 100%)', marginInline: 'auto', borderRadius: 16 }, aim: { cursor: 'crosshair' },
  dot: { position: 'absolute', translate: '-50% -50%', paddingBlock: 4, paddingInline: 8, borderRadius: 8, backgroundColor: '#14171fe6', color: '#ffffff', fontSize: 13, fontWeight: 600 }, at: (x: string, y: string) => ({ left: x, top: y }),
  sheet: { boxSizing: 'border-box', width: 'min(100cqw, 420px)', paddingBlock: '16px 8px', paddingInline: 16, color: c.ink }, filters: { display: 'flex', gap: 12, overflowX: 'auto', paddingBlock: 3, paddingInline: 2 }, filter: { flexShrink: 0, display: 'grid', gap: 8, justifyItems: 'center', fontSize: 13, fontWeight: 600, color: c.second, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 }, sample: { position: 'relative', width: 72, height: 72, borderRadius: 12, overflow: 'hidden' }, on: { outlineWidth: 2, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 }, css: (f: string) => ({ filter: f }), time: { width: 74 }, grow: { flexGrow: 1 },
});
/** Com `kept`, o ficheiro já está publicado: muda-se o aspeto, mas não se roda nem recorta. */
export const editMedia = (m: MediaUse, onDone: (m: MediaUse) => void, kept = false, tagsAllowed = true) => show((close) => <MediaEditor m={m} onDone={onDone} kept={kept} tagsAllowed={tagsAllowed} onClose={close} />);
type Tool = 'filtros' | 'acertos' | 'formato' | 'endireitar' | 'tapar';
const SHAPES: [string, string, number][] = [['', 'Inteira', 0], ['1', 'Quadrada', 1], ['0.8', 'Ao alto', 0.8], ['1.778', 'Deitada', 16 / 9]];
/** O que está tapado, em partes da fotografia original: assim continua no sítio quando ela roda ou se recorta. */
interface Spot { x: number; y: number; r: number }
/** Tapa de vez: a zona passa a meia dúzia de pontos, e o que lá estava não segue para o servidor. */
function veil(img: HTMLImageElement, spots: Spot[]): CanvasImageSource {
  if (!spots.length) return img; const cv = document.createElement('canvas'), W = cv.width = img.naturalWidth, H = cv.height = img.naturalHeight, g = cv.getContext('2d')!, tiny = document.createElement('canvas'), k = tiny.getContext('2d')!; g.drawImage(img, 0, 0);
  for (const s of spots) { const r = s.r * Math.min(W, H), x = s.x * W - r, y = s.y * H - r; tiny.width = tiny.height = 6; k.drawImage(img, x, y, r * 2, r * 2, 0, 0, 6, 6); g.save(); g.beginPath(); g.arc(s.x * W, s.y * H, r, 0, 7); g.clip(); g.fillStyle = '#8b8587'; g.fillRect(x, y, r * 2, r * 2); g.imageSmoothingEnabled = true; g.drawImage(tiny, 0, 0, 6, 6, x, y, r * 2, r * 2); g.restore(); }
  return cv;
}
/** Volta a gravar só a imagem, sem o som. Demora o tempo do vídeo, mas o som deixa mesmo de existir no ficheiro. */
async function silence(url: string, len: number, say: (p: number) => void): Promise<File> {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.src = url; await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error(t('Não deu para abrir este vídeo.'))); });
  const cv = document.createElement('canvas'); cv.width = v.videoWidth; cv.height = v.videoHeight; const g = cv.getContext('2d')!, kind = ['video/mp4;codecs=avc1.42E01E', 'video/webm;codecs=vp9', 'video/webm'].find((k) => MediaRecorder.isTypeSupported(k)); if (!kind || !cv.captureStream) throw new Error(t('Este navegador não consegue tirar o som.'));
  const rec = new MediaRecorder(cv.captureStream(30), { mimeType: kind, videoBitsPerSecond: 5_000_000 }), bits: Blob[] = []; rec.ondataavailable = (e) => bits.push(e.data); const end = new Promise<void>((ok) => { rec.onstop = () => ok(); }); let live = true;
  const draw = () => { if (!live) return; g.drawImage(v, 0, 0); say(Math.min(1, v.currentTime / (len || v.duration || 1))); requestAnimationFrame(draw); }; draw(); rec.start(1000); v.onended = () => rec.stop(); await v.play(); await end; live = false;
  return new File(bits, 'video.' + (kind.includes('mp4') ? 'mp4' : 'webm'), { type: kind.split(';')[0]! });
}
/** De onde veio cada fotografia já recortada, para se poder voltar atrás enquanto a página está aberta. */
const before = new Map<string, MediaUse>();
/** Roda, endireita e recorta para uma tela. O recorte desliza ao longo do lado que sobra. */
function shape(img: HTMLImageElement, src: CanvasImageSource, turn: number, tilt: number, ratio: number, slide: number, cv: HTMLCanvasElement) {
  const flip = turn % 180 !== 0, W = flip ? img.naturalHeight : img.naturalWidth, H = flip ? img.naturalWidth : img.naturalHeight, w = ratio && W / H > ratio ? H * ratio : W, h = ratio && W / H <= ratio ? W / ratio : H; cv.width = Math.round(w); cv.height = Math.round(h);
  const g = cv.getContext('2d')!; g.translate(-(W - w) * slide + W / 2, -(H - h) * slide + H / 2); const a = (tilt * Math.PI) / 180, k = Math.cos(a) + Math.abs(Math.sin(a)) * Math.max(W / H, H / W); g.rotate((turn * Math.PI) / 180 + a); g.scale(k, k); g.drawImage(src, -img.naturalWidth / 2, -img.naturalHeight / 2);
}
/** Edita sem tocar no ficheiro: filtro, corte, legendas, texto alternativo e pessoas ficam à parte e podem ser mudados. */
function MediaEditor({ m: start, onDone, onClose, kept, tagsAllowed }: { m: MediaUse; tagsAllowed: boolean; onDone: (m: MediaUse) => void; onClose: () => void; kept: boolean }) {
  const [m, setM] = useState(start), set = (x: Partial<MediaUse>) => setM((o) => ({ ...o, ...x })), url = useMediaUrl(m.id), { data: people } = useGet('getPeople'), [work, setWork] = useState<number>(), [busy, setBusy] = useState(false), names = useRef(new Map<string, Person>()), len = m.dur ?? 0, photo = m.kind === 'foto', name = (id: string) => names.current.get(id)?.name ?? people?.find((p) => p.id === id)?.name ?? '';
  const [turn, setTurn] = useState(0), [ratio, setRatio] = useState(''), [slide, setSlide] = useState(0.5), [img, setImg] = useState<HTMLImageElement>(), cv = useRef<HTMLCanvasElement>(null), [tilt, setTilt] = useState(0), [spots, setSpots] = useState<Spot[]>([]), [tool, setTool] = useState<Tool | undefined>('filtros'), veiling = tool === 'tapar', [size, setSize] = useState(0.09), [raw, setRaw] = useState(false), cut = photo && !kept && (turn > 0 || !!ratio || tilt !== 0 || spots.length > 0), [base, light, contrast, color] = splitFilter(m.filter), tuned = (k: Partial<{ light: number; contrast: number; color: number }>) => set({ filter: joinFilter(base, k.light ?? light, k.contrast ?? contrast, k.color ?? color) });
  useEffect(() => { if (!photo || kept || !url) return; const i = new Image(); i.onload = () => setImg(i); i.src = url; }, [url, photo, kept]);
  const veiled = useRef(() => img as CanvasImageSource), done = useRef<{ of: Spot[]; src: CanvasImageSource }>(undefined); veiled.current = () => { if (done.current?.of !== spots) done.current = { of: spots, src: veil(img!, spots) }; return done.current.src; };
  useEffect(() => { if (cut && img && cv.current) shape(img, veiled.current(), turn, tilt, SHAPES.find(([k]) => k === ratio)![2], slide, cv.current); }, [cut, img, turn, ratio, slide, tilt, spots, raw]);
  // Um passo de cada vez: o que se arrasta só conta quando pára.
  type Step = { m: MediaUse; turn: number; ratio: string; slide: number; tilt: number; spots: Spot[] }; const here: Step = { m, turn, ratio, slide, tilt, spots }, key = JSON.stringify(here), past = useRef<Step[]>([]), ahead = useRef<Step[]>([]), last = useRef(here), [, tick] = useState(0);
  const load = (x: Step) => { last.current = x; setM(x.m); setTurn(x.turn); setRatio(x.ratio); setSlide(x.slide); setTilt(x.tilt); setSpots(x.spots); };
  useEffect(() => { if (JSON.stringify(last.current) === key) return; const k = setTimeout(() => { past.current.push(last.current); last.current = here; ahead.current = []; tick((n) => n + 1); }, 400); return () => clearTimeout(k); }, [key]);
  const step = (from: typeof past, into: typeof past) => () => { const x = from.current.pop(); if (!x) return; into.current.push(here); load(x); tick((n) => n + 1); }, origin = before.get(start.id), touched = past.current.length > 0;
  const mute = async () => { if (!url) return; setWork(0); setBusy(true); try { const { id, kind, name, size, w, h, dur } = use(await send(await silence(url, len, setWork))); set({ id, kind, ...(name && { name }), ...(size && { size }), ...(w && { w }), ...(h && { h }), dur: dur || len }); toast(t('O vídeo ficou sem som.')); } catch (e) { toast((e as Error).message); } setWork(undefined); setBusy(false); };
  const put = (x: number, y: number) => setSpots((l) => [...l, { x, y, r: size }]);
  const describe = async () => { setBusy(true); const r = await rpc('assist', { do: 'legenda', text: m.alt || m.name || '' }).catch((e: Error) => { toast(e.message); return undefined; }); if (r?.text) set({ alt: r.text }); setBusy(false); };
  const clean = async () => { let out = { ...m }; if (cut && cv.current) { setBusy(true); try { const blob = await new Promise<Blob | null>((ok) => cv.current!.toBlob(ok, 'image/jpeg', 0.92)); if (!blob) throw new Error(t('Não deu para recortar, desculpa. Tenta outra vez.')); const { tags: _, ...rest } = out; out = { ...rest, ...use(await send(new File([blob], m.name || 'foto.jpg', { type: 'image/jpeg' }))) }; before.set(out.id, before.get(m.id) ?? m); } catch (e) { toast((e as Error).message); setBusy(false); return; } } if (!out.filter) delete out.filter; if (!out.alt?.trim()) delete out.alt; if (!out.captions?.length) delete out.captions; if (!tagsAllowed || !out.tags?.length) delete out.tags; if (!out.cover) delete out.cover; if (!out.from) delete out.from; if (!out.to || out.to >= len) delete out.to; onDone(out); onClose(); };
  const sheet = (body: ReactNode) => <div {...stylex.props(night, s.sheet)}><Stack gap={12}>{body}</Stack></div>, ic = (as: LucideIcon) => <Icon as={as} size={22} />;
  const tools: Peca<Tool>[] = [
    { id: 'filtros', name: t('Filtros'), icon: ic(Palette), folha: sheet(<div role="group" aria-label={t('Filtros')} {...stylex.props(s.filters)}>{FILTERS.map(([k, label]) => <button key={k} type="button" aria-pressed={base === k} onClick={() => set({ filter: joinFilter(k, light, contrast, color) })} {...stylex.props(s.filter)}><span {...stylex.props(s.sample, base === k && s.on)}>{photo ? <Photo id={m.id} filter={k} /> : <span {...stylex.props(s.css(filterCss(k)))}><Still m={{ ...m, filter: k }} /></span>}</span>{t(label)}</button>)}</div>) },
    { id: 'acertos', name: t('Acertos'), icon: ic(SlidersHorizontal), folha: sheet(<>{([['light', t('Luz'), light], ['contrast', t('Contraste'), contrast], ['color', t('Cor'), color]] as const).map(([k, name, v]) => <div key={k}><Text kind="small">{name}{v !== 100 && ` ${v > 100 ? '+' : ''}${v - 100}`}</Text><Range label={name} min={50} max={150} value={v} onChange={(e) => tuned({ [k]: Number(e.target.value) })} /></div>)}{m.filter?.includes('|') && <div><Button small onClick={() => set({ filter: base })}>{t('Repor')}</Button></div>}</>) },
    ...(photo && !kept ? [
      { id: 'formato' as const, name: t('Formato'), icon: ic(Crop), folha: sheet(<><Line gap={8} wrap><Chips label={t('Formato')} value={ratio} onChange={setRatio} options={SHAPES.map(([k, name]) => [k, t(name)] as const)} /><Button small icon={RotateCw} onClick={() => setTurn((turn + 90) % 360)}>{t('Rodar')}</Button></Line>{cut && !!ratio && <Range label={t('Mover o recorte')} min={0} max={1} step={0.01} value={slide} onChange={(e) => setSlide(Number(e.target.value))} />}</>) },
      { id: 'endireitar' as const, name: t('Endireitar'), icon: ic(Ruler), folha: sheet(<div><Text kind="small">{t('Endireitar')}{tilt !== 0 && ` ${tilt > 0 ? '+' : ''}${tilt}°`}</Text><Range label={t('Endireitar')} min={-15} max={15} step={0.5} value={tilt} onChange={(e) => setTilt(Number(e.target.value))} /></div>) },
      { id: 'tapar' as const, name: t('Tapar uma zona'), icon: ic(EyeOff), folha: sheet(<><Text kind="small">{t('Toca numa cara, matrícula ou morada. Fica tapada de vez no ficheiro que se envia.')}</Text><Range label={t('Tamanho da zona')} min={0.03} max={0.3} step={0.01} value={size} onChange={(e) => setSize(Number(e.target.value))} /></>) },
    ] : []),
  ];
  return (
    <Dialog title={photo ? t('Editar fotografia') : m.kind === 'video' ? t('Editar vídeo') : t('Editar áudio')} wide onClose={onClose} foot={<><Button data-cancela onClick={onClose}>{t('Cancelar')}</Button><Button variant="primary" disabled={busy} onClick={() => void clean()}>{t('Guardar')}</Button></>}>
      <Stack gap={16}>
        <Line gap={8} wrap><IconButton label={t('Desfazer')} icon={Undo2} disabled={!past.current.length} onClick={step(past, ahead)} /><IconButton label={t('Refazer')} icon={Redo2} disabled={!ahead.current.length} onClick={step(ahead, past)} />{touched && <Button small icon={RotateCcw} onClick={() => load({ m: start, turn: 0, ratio: '', slide: 0.5, tilt: 0, spots: [] })}>{t('Voltar ao princípio')}</Button>}{origin && !kept && <Button small icon={ImageUp} onClick={() => { onDone(origin); onClose(); }}>{t('Voltar à fotografia original')}</Button>}{photo && (cut || !!m.filter) && <Button small icon={SplitSquareHorizontal} aria-pressed={raw} onClick={() => setRaw(!raw)}>{raw ? t('Ver como fica') : t('Comparar com a original')}</Button>}</Line>
        {cut && !raw && <div {...stylex.props(s.stage, veiling && s.aim)}><canvas ref={cv} role="img" aria-label={t('Como vai ficar')} onClick={(e) => { if (!veiling || !img) return; const r = e.currentTarget.getBoundingClientRect(), g = e.currentTarget.getContext('2d')!, p = g.getTransform().inverse().transformPoint({ x: ((e.clientX - r.left) / r.width) * e.currentTarget.width, y: ((e.clientY - r.top) / r.height) * e.currentTarget.height }); put(p.x / img.naturalWidth + 0.5, p.y / img.naturalHeight + 0.5); }} {...stylex.props(s.img, s.css(filterCss(m.filter)))} /></div>}
        {photo && raw && !cut && <div {...stylex.props(s.stage)}><Comparar before={<Photo id={m.id} whole style={s.img} lazy={false} />} after={<Photo id={m.id} filter={m.filter} whole style={s.img} lazy={false} />} /></div>}
        {photo && raw && cut && <div {...stylex.props(s.stage)}><Photo id={m.id} whole style={s.img} lazy={false} /></div>}
        {photo && !cut && !raw && <div onClick={(e) => { if (veiling) { const r = e.currentTarget.getBoundingClientRect(); return put((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); } if (!tagsAllowed) return; const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; if ((e.target as HTMLElement).tagName !== 'BUTTON') pickPeople({ title: t('Quem está aqui?'), yes: t('Marcar'), max: 1, min: 1, onDone: ([id], [p]) => { names.current.set(id!, p!); set({ tags: [...(m.tags ?? []).filter((k) => k.user !== id), { user: id!, x, y }] }); } }); }} {...stylex.props(s.stage, (tagsAllowed || veiling) && s.aim)}><Photo id={m.id} filter={m.filter} whole style={s.img} lazy={false} />{tagsAllowed && m.tags?.map((k) => <button key={k.user} type="button" aria-label={t('Tirar {v}', { v: name(k.user) })} onClick={() => set({ tags: m.tags!.filter((x) => x !== k) })} {...stylex.props(s.dot, s.at(`${k.x * 100}%`, `${k.y * 100}%`))}>{name(k.user)} ×</button>)}</div>}
        {cut && !!m.tags?.length && <Text kind="small">{t('Ao rodar ou recortar, as pessoas marcadas saem. Marca-as depois de guardar.')}</Text>}
        {photo && !cut && !veiling && !raw && <Text kind="muted"><AtSign size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> {t('Toca na fotografia para marcares um amigo.')}</Text>}
        {m.kind === 'video' && <div {...stylex.props(s.video)}><Video key={`${m.from}-${m.to}`} m={m} /></div>}
        {m.kind !== 'audio' && <Barra assenta label={t('Ferramentas')} value={tool} onChange={setTool} tools={tools} />}
        {m.kind === 'video' && !kept && <Line gap={8} wrap><Button small icon={VolumeX} disabled={busy} onClick={() => void mute()}>{t('Tirar o som do vídeo')}</Button><Text as="span" kind="small">{t('Demora o mesmo que o vídeo.')}</Text></Line>}
        {m.kind === 'video' && len > 1 && <Stack gap={8}><Text kind="strong">{t('Imagem de capa')}</Text><div {...stylex.props(s.sample)}><Still key={m.cover} m={m} /></div><Range label={t('Momento da capa')} min={0} max={Math.max(0.1, len - 0.1)} step={0.1} value={m.cover ?? m.from ?? 0} onChange={(e) => set({ cover: Number(e.target.value) })} /></Stack>}
        {!photo && len > 1 && <Stack gap={8}><Text kind="strong">{t('Cortar')}</Text><Corte len={len} from={m.from ?? 0} to={Math.min(m.to ?? len, len)} som={url} onChange={(from, to) => set({ from, to })} /></Stack>}
        {!photo && <Stack gap={8}>
          <Line between wrap><Text kind="strong">{t('Legendas')}</Text><Line gap={8}><Text kind="small">{t('Legendas automáticas de ficheiros indisponíveis por privacidade. Podes escrevê-las à mão.')}</Text><span style={{ flex: 'none' }}><Button small icon={Plus} onClick={() => { const last = m.captions?.at(-1)?.to ?? 0; set({ captions: [...m.captions ?? [], { at: last, to: Math.min(len || last + 3, last + 3), text: '' }] }); }}>{t('Juntar linha')}</Button></span></Line></Line>
          {work !== undefined && <><Progress value={work} label={t('A trabalhar')} /><Text kind="muted">{t('A gravar outra vez, sem som. Não feches esta janela.')}</Text></>}
          {m.captions?.map((k, i) => { const put = (x: Partial<typeof k>) => set({ captions: m.captions!.map((o, n) => (n === i ? { ...o, ...x } : o)) }); return <Line key={i} gap={8} end><Field label={t('De')} type="number" step={0.1} min={0} value={Math.round(k.at * 10) / 10} onChange={(e) => put({ at: Number(e.target.value) })} style={s.time} /><Field label={t('Até')} type="number" step={0.1} min={0} value={Math.round(k.to * 10) / 10} onChange={(e) => put({ to: Number(e.target.value) })} style={s.time} /><Field label={t('Texto')} value={k.text} maxLength={200} onChange={(e) => put({ text: e.target.value })} style={s.grow} /><IconButton label={t('Apagar linha')} icon={Trash2} bad onClick={() => set({ captions: m.captions!.filter((_, n) => n !== i) })} /></Line>; })}
        </Stack>}
        {m.kind !== 'audio' && <Stack gap={8}><Area label={t('Texto alternativo')} hint={t('Descreve a imagem para quem não a vê. Também ajuda a pesquisa.')} maxLength={500} value={m.alt ?? ''} onChange={(e) => set({ alt: e.target.value })} />{m.alt && <Line><Button small icon={PenLine} disabled={busy} onClick={describe}>{t('Melhorar o texto')}</Button><Button small icon={X} onClick={() => set({ alt: '' })}>{t('Limpar')}</Button></Line>}</Stack>}
      </Stack>
    </Dialog>
  );
}
