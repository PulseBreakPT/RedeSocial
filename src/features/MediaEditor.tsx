import * as stylex from '@stylexjs/stylex';
import { AtSign, Captions, Plus, RotateCw, Trash2, WandSparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { MediaUse, Person } from '../../core/types';
import { rpc } from '../api/backend';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { captionFile, FILTERS, filterCss, joinFilter, send, splitFilter, use } from '../lib/media';
import { span } from '../lib/util';
import { c } from '../theme/tokens.stylex';
import { Area, Button, Field, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, Line, Progress, Range, Stack, Text } from '../ui/kit';
import { useMediaUrl } from '../ui/media-url';
import { Photo, Still, Video } from '../ui/media';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import { pickPeople } from './pick';

const s = stylex.create({
  stage: { position: 'relative', width: 'fit-content', maxWidth: '100%', marginInline: 'auto', borderRadius: 14, overflow: 'hidden' }, img: { maxHeight: '44dvh', width: 'auto', maxWidth: '100%', height: 'auto' }, video: { width: 'min(420px, 100%)', marginInline: 'auto', borderRadius: 14 }, aim: { cursor: 'crosshair' },
  dot: { position: 'absolute', translate: '-50% -50%', paddingBlock: 4, paddingInline: 8, borderRadius: 8, backgroundColor: '#1f1b1ce6', color: '#ffffff', fontSize: 13, fontWeight: 650 }, at: (x: string, y: string) => ({ left: x, top: y }),
  filters: { display: 'flex', gap: 10, overflowX: 'auto', paddingBlock: 3, paddingInline: 2 }, filter: { flexShrink: 0, display: 'grid', gap: 6, justifyItems: 'center', fontSize: 13, fontWeight: 600, color: c.second, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 }, sample: { position: 'relative', width: 72, height: 72, borderRadius: 12, overflow: 'hidden' }, on: { outlineWidth: 2, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 }, css: (f: string) => ({ filter: f }), time: { width: 74 }, grow: { flexGrow: 1 },
});
/** Com `kept`, o ficheiro já está publicado: muda-se o aspeto, mas não se roda nem recorta. */
export const editMedia = (m: MediaUse, onDone: (m: MediaUse) => void, kept = false) => show((close) => <MediaEditor m={m} onDone={onDone} kept={kept} onClose={close} />);
const SHAPES: [string, string, number][] = [['', 'Inteira', 0], ['1', 'Quadrada', 1], ['0.8', 'Ao alto', 0.8], ['1.778', 'Deitada', 16 / 9]];
/** Roda e recorta para uma tela. O recorte desliza ao longo do lado que sobra. */
function shape(img: HTMLImageElement, turn: number, ratio: number, slide: number, cv: HTMLCanvasElement) {
  const flip = turn % 180 !== 0, W = flip ? img.naturalHeight : img.naturalWidth, H = flip ? img.naturalWidth : img.naturalHeight, w = ratio && W / H > ratio ? H * ratio : W, h = ratio && W / H <= ratio ? W / ratio : H; cv.width = Math.round(w); cv.height = Math.round(h);
  const g = cv.getContext('2d')!; g.translate(-(W - w) * slide + W / 2, -(H - h) * slide + H / 2); g.rotate((turn * Math.PI) / 180); g.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
}
/** Edita sem tocar no ficheiro: filtro, corte, legendas, texto alternativo e pessoas ficam à parte e podem ser mudados. */
function MediaEditor({ m: start, onDone, onClose, kept }: { m: MediaUse; onDone: (m: MediaUse) => void; onClose: () => void; kept: boolean }) {
  const [m, setM] = useState(start), set = (x: Partial<MediaUse>) => setM((o) => ({ ...o, ...x })), url = useMediaUrl(m.id), { data: people } = useGet('getPeople'), [work, setWork] = useState<number>(), [busy, setBusy] = useState(false), names = useRef(new Map<string, Person>()), len = m.dur ?? 0, photo = m.kind === 'foto', name = (id: string) => names.current.get(id)?.name ?? people?.find((p) => p.id === id)?.name ?? '';
  const [turn, setTurn] = useState(0), [ratio, setRatio] = useState(''), [slide, setSlide] = useState(0.5), [img, setImg] = useState<HTMLImageElement>(), cv = useRef<HTMLCanvasElement>(null), cut = photo && !kept && (turn > 0 || !!ratio), [base, light, contrast, color] = splitFilter(m.filter), tuned = (k: Partial<{ light: number; contrast: number; color: number }>) => set({ filter: joinFilter(base, k.light ?? light, k.contrast ?? contrast, k.color ?? color) });
  useEffect(() => { if (!photo || kept || !url) return; const i = new Image(); i.onload = () => setImg(i); i.src = url; }, [url, photo, kept]);
  useEffect(() => { if (cut && img && cv.current) shape(img, turn, SHAPES.find(([k]) => k === ratio)![2], slide, cv.current); }, [cut, img, turn, ratio, slide]);
  const auto = async () => { if (!url) return; setWork(0); try { const list = await captionFile(url, (_, p) => setWork(p)); if (list.length) set({ captions: list }); else toast(t('Não se percebeu nenhuma fala.')); } catch (e) { toast((e as Error).message); } setWork(undefined); };
  const describe = async () => { setBusy(true); const r = await rpc('assist', { do: 'legenda', text: m.alt || m.name || '' }).catch((e: Error) => { toast(e.message); return undefined; }); if (r?.text) set({ alt: r.text }); setBusy(false); };
  const clean = async () => { let out = { ...m }; if (cut && cv.current) { setBusy(true); try { const blob = await new Promise<Blob | null>((ok) => cv.current!.toBlob(ok, 'image/jpeg', 0.92)); if (!blob) throw new Error(t('Não deu para recortar. Tenta outra vez.')); const { tags: _, ...rest } = out; out = { ...rest, ...use(await send(new File([blob], m.name || 'foto.jpg', { type: 'image/jpeg' }))) }; } catch (e) { toast((e as Error).message); setBusy(false); return; } } if (!out.filter) delete out.filter; if (!out.alt?.trim()) delete out.alt; if (!out.captions?.length) delete out.captions; if (!out.tags?.length) delete out.tags; if (!out.from) delete out.from; if (!out.to || out.to >= len) delete out.to; onDone(out); onClose(); };
  return (
    <Dialog title={photo ? t('Editar fotografia') : m.kind === 'video' ? t('Editar vídeo') : t('Editar áudio')} wide onClose={onClose} foot={<><Button onClick={onClose}>{t('Cancelar')}</Button><Button variant="primary" disabled={busy} onClick={() => void clean()}>{t('Guardar')}</Button></>}>
      <Stack gap={20}>
        {cut && <div {...stylex.props(s.stage)}><canvas ref={cv} role="img" aria-label={t('Como vai ficar')} {...stylex.props(s.img, s.css(filterCss(m.filter)))} /></div>}
        {photo && !cut && <div onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; if ((e.target as HTMLElement).tagName !== 'BUTTON') pickPeople({ title: t('Quem está aqui?'), yes: t('Marcar'), max: 1, min: 1, onDone: ([id], [p]) => { names.current.set(id!, p!); set({ tags: [...(m.tags ?? []).filter((k) => k.user !== id), { user: id!, x, y }] }); } }); }} {...stylex.props(s.stage, s.aim)}><Photo id={m.id} filter={m.filter} whole style={s.img} lazy={false} />{m.tags?.map((k) => <button key={k.user} type="button" aria-label={t('Retirar {v}', { v: name(k.user) })} onClick={() => set({ tags: m.tags!.filter((x) => x !== k) })} {...stylex.props(s.dot, s.at(`${k.x * 100}%`, `${k.y * 100}%`))}>{name(k.user)} ×</button>)}</div>}
        {photo && !kept && <Line gap={8} wrap><Chips label={t('Formato')} value={ratio} onChange={setRatio} options={SHAPES.map(([k, name]) => [k, t(name)] as const)} /><Button small icon={RotateCw} onClick={() => setTurn((turn + 90) % 360)}>{t('Rodar')}</Button></Line>}{cut && !!ratio && <Range label={t('Mover o recorte')} min={0} max={1} step={0.01} value={slide} onChange={(e) => setSlide(Number(e.target.value))} />}{cut && !!m.tags?.length && <Text kind="small">{t('Ao rodar ou recortar, as pessoas marcadas saem. Marca-as depois de guardar.')}</Text>}
        {photo && !cut && <Text kind="muted"><AtSign size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> {t('Toca na fotografia para marcares um amigo.')}</Text>}
        {m.kind === 'video' && <div {...stylex.props(s.video)}><Video key={`${m.from}-${m.to}`} m={m} /></div>}
        {m.kind !== 'audio' && <div role="group" aria-label={t('Filtros')} {...stylex.props(s.filters)}>{FILTERS.map(([k, label]) => <button key={k} type="button" aria-pressed={base === k} onClick={() => set({ filter: joinFilter(k, light, contrast, color) })} {...stylex.props(s.filter)}><span {...stylex.props(s.sample, base === k && s.on)}>{photo ? <Photo id={m.id} filter={k} /> : <span {...stylex.props(s.css(filterCss(k)))}><Still m={{ ...m, filter: k }} /></span>}</span>{t(label)}</button>)}</div>}
        {m.kind !== 'audio' && <Stack gap={6}><Line between><Text kind="strong">{t('Acertos')}</Text>{m.filter?.includes('|') && <Button small variant="text" onClick={() => set({ filter: base })}>{t('Repor')}</Button>}</Line>{([['light', t('Luz'), light], ['contrast', t('Contraste'), contrast], ['color', t('Cor'), color]] as const).map(([k, name, v]) => <div key={k}><Text kind="small">{name}{v !== 100 && ` · ${v > 100 ? '+' : ''}${v - 100}`}</Text><Range label={name} min={50} max={150} value={v} onChange={(e) => tuned({ [k]: Number(e.target.value) })} /></div>)}</Stack>}
        {!photo && len > 1 && <Stack gap={6}><Text kind="strong">{t('Cortar')}</Text><Text kind="muted">{t('De {a} a {b}, ficam {n}', { a: span(m.from ?? 0), b: span(m.to ?? len), n: span((m.to ?? len) - (m.from ?? 0)) })}</Text><Range label={t('Início')} min={0} max={len} step={0.1} value={m.from ?? 0} onChange={(e) => set({ from: Math.min(Number(e.target.value), (m.to ?? len) - 0.5) })} /><Range label={t('Fim')} min={0} max={len} step={0.1} value={m.to ?? len} onChange={(e) => set({ to: Math.max(Number(e.target.value), (m.from ?? 0) + 0.5) })} /></Stack>}
        {!photo && <Stack gap={10}>
          <Line between wrap><Text kind="strong">{t('Legendas')}</Text><Line gap={8}><Button small icon={Captions} disabled={work !== undefined} onClick={auto}>{t('Escrever sozinhas')}</Button><Button small icon={Plus} onClick={() => { const last = m.captions?.at(-1)?.to ?? 0; set({ captions: [...m.captions ?? [], { at: last, to: Math.min(len || last + 3, last + 3), text: '' }] }); }}>{t('Juntar linha')}</Button></Line></Line>
          {work !== undefined && <><Progress value={work} label={t('A ouvir')} /><Text kind="muted">{t('A ouvir o ficheiro à velocidade normal. Demora o mesmo que o vídeo.')}</Text></>}
          {m.captions?.map((k, i) => { const put = (x: Partial<typeof k>) => set({ captions: m.captions!.map((o, n) => (n === i ? { ...o, ...x } : o)) }); return <Line key={i} gap={8} end><Field label={t('De')} type="number" step={0.1} min={0} value={Math.round(k.at * 10) / 10} onChange={(e) => put({ at: Number(e.target.value) })} style={s.time} /><Field label={t('Até')} type="number" step={0.1} min={0} value={Math.round(k.to * 10) / 10} onChange={(e) => put({ to: Number(e.target.value) })} style={s.time} /><Field label={t('Texto')} value={k.text} maxLength={200} onChange={(e) => put({ text: e.target.value })} style={s.grow} /><IconButton label={t('Apagar linha')} icon={Trash2} onClick={() => set({ captions: m.captions!.filter((_, n) => n !== i) })} /></Line>; })}
        </Stack>}
        {m.kind !== 'audio' && <Stack gap={8}><Area label={t('Texto alternativo')} hint={t('Descreve a imagem para quem não a vê. Também ajuda a pesquisa.')} maxLength={500} value={m.alt ?? ''} onChange={(e) => set({ alt: e.target.value })} />{m.alt && <Line><Button small icon={WandSparkles} disabled={busy} onClick={describe}>{t('Melhorar o texto')}</Button><Button small icon={X} onClick={() => set({ alt: '' })}>{t('Limpar')}</Button></Line>}</Stack>}
      </Stack>
    </Dialog>
  );
}
