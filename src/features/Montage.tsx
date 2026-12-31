// Montar um vídeo com vários clipes: pôr por ordem, cortar cada um, dar-lhe um aspeto e juntar tudo.
import './montage.css';
import { ChevronLeft, ChevronRight, Plus, Trash2, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { t } from '../lib/i18n';
import { FILTERS, filterCss, pick } from '../lib/media';
import { canFilter, join, lasts, LONGEST, openClip, type Clip, type Join } from '../lib/montagem';
import { span } from '../lib/util';
import { Button, Icon, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, Line, Progress, Range, Stack, Text } from '../ui/kit';
import { Video } from '../ui/media';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';

const MOST = 12;
type Shape = '' | 'alto' | 'quadrado' | 'deitado';
export const openMontage = (onDone: (file: File) => void) => show((close) => <Montage onDone={onDone} onClose={close} />);
function Preview({ clip }: { clip: Clip }) {
  const filter = canFilter() ? clip.filter : '';
  return <div className="m-palco">{clip.kind === 'foto' ? <img src={clip.url} alt="" style={{ filter: filterCss(filter) }} /> : <Video key={`${clip.from}-${clip.to}`} m={{ id: clip.url, kind: 'video', dur: clip.dur, from: clip.from, to: clip.to, w: clip.w, h: clip.h, ...(filter && { filter }) }} whole ratio={false} captions={false} />}</div>;
}
function Montage({ onDone, onClose }: { onDone: (file: File) => void; onClose: () => void }) {
  const [clips, setClips] = useState<Clip[]>([]), [on, setOn] = useState(''), [shape, setShape] = useState<Shape>(''), [mix, setMix] = useState<Join>('corte'), [part, setPart] = useState<number>(), [opening, setOpening] = useState(false), stop = useRef<AbortController>(undefined), all = useRef(clips); all.current = clips;
  useEffect(() => () => { stop.current?.abort(); all.current.forEach((k) => URL.revokeObjectURL(k.url)); }, []);
  const at = clips.findIndex((k) => k.id === on), now = clips[at], total = clips.reduce((n, k) => n + lasts(k), 0), long = total > LONGEST, busy = part !== undefined, set = (x: Partial<Clip>) => setClips((l) => l.map((k) => (k.id === on ? { ...k, ...x } : k)));
  const add = async () => {
    const files = (await pick('video/*,image/*', true)).slice(0, MOST - clips.length); if (!files.length) return; setOpening(true);
    for (const f of files) try { const k = await openClip(f); setClips((l) => [...l, k]); setOn((o) => o || k.id); } catch (e) { toast((e as Error).message || t('Não conseguimos abrir esse ficheiro. Experimenta outro.')); }
    setOpening(false);
  };
  const move = (by: number) => setClips((l) => { const n = [...l], [k] = n.splice(at, 1); n.splice(at + by, 0, k!); return n; });
  const drop = () => { URL.revokeObjectURL(now!.url); setClips((l) => l.filter((k) => k.id !== on)); setOn((clips[at + 1] ?? clips[at - 1])?.id ?? ''); };
  const make = async () => { const c = stop.current = new AbortController(); setPart(0); try { const f = await join(clips, { shape, join: mix, say: setPart, stop: c.signal }); if (c.signal.aborted) return; onDone(f); onClose(); } catch (e) { if ((e as Error).name !== 'AbortError') toast((e as Error).message); } setPart(undefined); };
  return <Dialog title={t('Montar vídeo')} wide onClose={onClose} foot={busy ? <Button onClick={() => stop.current?.abort()}>{t('Cancelar montagem')}</Button> : <><Button data-cancela onClick={onClose}>{t('Cancelar')}</Button><Button variant="primary" disabled={!clips.length || long || opening} onClick={() => void make()}>{t('Juntar e usar')}</Button></>}>
    <Stack gap={16}>
      {busy ? <><Progress value={part} label={t('A juntar os clipes')} /><Text><span role="status">{t('A juntar os clipes. Demora o mesmo que o vídeo: {n}. Deixa esta janela aberta e à vista.', { n: span(total) })}</span></Text></> : <>
        {now ? <Preview key={now.id} clip={now} /> : <Text kind="muted">{t('Junta até {n} vídeos e fotografias, põe-nos por ordem e corta o que está a mais. Tudo se faz no teu aparelho.', { n: MOST })}</Text>}
        <ul className="mt-fila" aria-label={t('Clipes, por ordem')}>{clips.map((k, i) => <li key={k.id}><button type="button" className="m-clipe" aria-pressed={k.id === on} aria-label={t('Clipe {n}, {d}', { n: i + 1, d: span(lasts(k)) })} onClick={() => setOn(k.id)}>{k.kind === 'foto' ? <img src={k.url} alt="" /> : <video src={`${k.url}#t=${k.from || 0.1}`} muted playsInline preload="metadata" tabIndex={-1} aria-hidden />}<small>{span(lasts(k))}</small></button></li>)}
          {clips.length < MOST && <li><button type="button" className="m-mais" disabled={opening} onClick={() => void add()}><Icon as={Plus} size={22} />{opening ? t('A abrir…') : t('Juntar')}</button></li>}</ul>
        {now && <Stack gap={12}>
          <Line between gap={8} wrap><Text kind="strong">{t('Clipe {n} de {total}', { n: at + 1, total: clips.length })}</Text><Line gap={4}><IconButton label={t('Mover para trás')} icon={ChevronLeft} disabled={at === 0} onClick={() => move(-1)} /><IconButton label={t('Mover para a frente')} icon={ChevronRight} disabled={at === clips.length - 1} onClick={() => move(1)} />{now.kind === 'video' && <IconButton label={now.quiet ? t('Pôr o som') : t('Tirar o som')} icon={now.quiet ? VolumeX : Volume2} aria-pressed={now.quiet} onClick={() => set({ quiet: !now.quiet })} />}<IconButton label={t('Tirar este clipe')} icon={Trash2} bad onClick={drop} /></Line></Line>
          {now.kind === 'video' ? <div><Text kind="small">{t('De {a} a {b}, ficam {n}', { a: span(now.from), b: span(now.to), n: span(lasts(now)) })}</Text><Range label={t('Início')} min={0} max={now.dur} step={0.1} value={now.from} onChange={(e) => set({ from: Math.max(0, Math.min(Number(e.target.value), now.to - 0.5)) })} /><Range label={t('Fim')} min={0} max={now.dur} step={0.1} value={now.to} onChange={(e) => set({ to: Math.min(now.dur, Math.max(Number(e.target.value), now.from + 0.5)) })} /></div>
            : <div><Text kind="small">{t('Fica à vista {n}', { n: span(now.to) })}</Text><Range label={t('Duração')} min={1} max={now.dur} step={0.5} value={now.to} onChange={(e) => set({ to: Number(e.target.value) })} /></div>}
          {canFilter() && <Chips label={t('Aspeto deste clipe')} value={now.filter} onChange={(filter) => set({ filter })} options={FILTERS.map(([k, name]) => [k, t(name)] as const)} />}
        </Stack>}
        {clips.length > 0 && <Stack gap={8}><Text kind="strong">{t('O vídeo todo')}</Text><Chips label={t('Formato')} value={shape} onChange={setShape} options={[['', t('Como o primeiro')], ['alto', t('Ao alto')], ['quadrado', t('Quadrado')], ['deitado', t('Deitado')]]} />{clips.length > 1 && <Chips label={t('Passagem entre clipes')} value={mix} onChange={setMix} options={[['corte', t('Corte')], ['esbater', t('Esbater')]]} />}
          <Text kind={long ? 'strong' : 'muted'}><span role="status">{long ? t('Está com {n}. O máximo são 3 minutos: corta ou tira um clipe.', { n: span(total) }) : t('Fica com {n}.', { n: span(total) })}</span></Text></Stack>}
      </>}
    </Stack>
  </Dialog>;
}
