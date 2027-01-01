// Ferramentas que tapam a tela enquanto se usam: escrever, desenhar e apanhar uma cor.
import { Play, Type, AlignCenter, AlignLeft, AlignRight, ArrowUpRight, Eraser, Highlighter, Pen, Pipette, Redo2, SprayCan, Undo2, type LucideIcon, ChevronLeft } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type RefObject } from 'react';
import type { Frame, Stroke } from '../../../core/types';
import { useGet } from '../../api/queries';
import { t } from '../../lib/i18n';
import { filterCss } from '../../lib/media';
import { fold } from '../../lib/util';
import { Avatar, Icon } from '../../ui/controls';
import { toast } from '../../ui/toast';
import { memo } from './kinds';
import { COLORS, FONTS, loadFont, textLook } from './looks';
import { TextPiece, type Shown } from './Piece';
import { Ink } from './Scene';
import { useKeyboard } from './Sheet';
import { feel } from '../../lib/touch';
import { Barra } from '../pecas/Barra';

const Tall = ({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) => <span className="h-alto"><input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} /></span>;

/** Tom e luz, à mão: a roda de cores do sistema tapava a história toda. */
const hue = (h: number, l: number) => { const f = (n: number) => { const k = (n + h / 30) % 12, v = l / 100 - 0.82 * Math.min(l / 100, 1 - l / 100) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(v * 255).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
export function Colors({ value, onPick, onDrop }: { value: string; onPick: (c: string) => void; onDrop?: () => void }) {
  const [own, setOwn] = useState<[number, number]>(), mix = (h: number, l: number) => { setOwn([h, l]); onPick(hue(h, l)); };
  if (own) return <div className="h-cores h-mistura" role="group" aria-label={t('Outra cor')}><button type="button" className="h-b" aria-label={t('Voltar às cores')} onClick={() => setOwn(undefined)}><Icon as={ChevronLeft} size={20} /></button><input type="range" aria-label={t('Tom')} min={0} max={359} value={own[0]} onChange={(e) => mix(Number(e.target.value), own[1])} /><input type="range" data-luz="" aria-label={t('Luz')} min={10} max={92} value={own[1]} style={{ '--tom': hue(own[0], 50) } as CSSProperties} onChange={(e) => mix(own[0], Number(e.target.value))} /></div>;
  return <div className="h-cores" role="group" aria-label={t('Cores')}>
    {onDrop && <button type="button" className="h-b" aria-label={t('Apanhar uma cor da história')} onClick={onDrop}><Icon as={Pipette} size={20} /></button>}
    {COLORS.map((c) => <button key={c} type="button" className="h-cor" aria-label={t('Cor {c}', { c })} aria-pressed={c === value} onClick={() => onPick(c)} style={{ backgroundColor: c }} />)}
    <button type="button" className="h-cor h-livre" aria-label={t('Outra cor')} data-on={!COLORS.includes(value) || undefined} onClick={() => mix(212, 55)} />
  </div>;
}
/** Conta-gotas: uma lupa segue o dedo e a cor fica escolhida ao levantá-lo. */
export function Dropper({ tela, frame, onPick }: { tela: RefObject<HTMLDivElement | null>; frame: Frame | undefined; onPick: (c?: string) => void }) {
  const shot = useRef<CanvasRenderingContext2D | null>(null), [at, setAt] = useState<{ x: number; y: number; c: string }>();
  useEffect(() => {
    const box = tela.current!, W = 270, H = 480, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { willReadFrequently: true })!, el = box.querySelector<HTMLImageElement | HTMLVideoElement>('.h-base img, .h-base video'), under = box.querySelector('.h-fundo');
    c.fillStyle = under ? getComputedStyle(under).backgroundColor : '#14171f'; c.fillRect(0, 0, W, H);
    try {
      if (el && frame) { const w = 'naturalWidth' in el ? el.naturalWidth : el.videoWidth, h = 'naturalHeight' in el ? el.naturalHeight : el.videoHeight, k = Math.min(W / w, H / h) * frame.size; c.save(); c.translate(frame.x * W, frame.y * H); c.rotate((frame.turn * Math.PI) / 180); if (frame.flip) c.scale(-1, 1); if ('filter' in c) c.filter = getComputedStyle(el).filter || filterCss(); c.drawImage(el, (-w * k) / 2, (-h * k) / 2, w * k, h * k); c.restore(); }
      const ink = box.querySelector<HTMLCanvasElement>('.h-tinta'); if (ink?.width) c.drawImage(ink, 0, 0, W, H); c.getImageData(0, 0, 1, 1); shot.current = c;
    } catch { toast(t('Neste ficheiro não conseguimos apanhar cores.')); onPick(); }
  }, []);
  const see = (e: PointerEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(), x = Math.min(0.999, Math.max(0, (e.clientX - r.left) / r.width)), y = Math.min(0.999, Math.max(0, (e.clientY - r.top) / r.height)), d = shot.current?.getImageData(Math.floor(x * 270), Math.floor(y * 480), 1, 1).data; if (d) setAt({ x, y, c: `#${[d[0]!, d[1]!, d[2]!].map((v) => v.toString(16).padStart(2, '0')).join('')}` }); };
  return <div className="h-gotas" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); see(e); }} onPointerMove={see} onPointerUp={() => onPick(at?.c)}><p className="h-dica">{t('Passa o dedo e larga na cor de que gostas')}</p>{at && <span className="h-lupa" style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%`, backgroundColor: at.c }} />}</div>;
}

/** A letra e a cor do último texto servem para o próximo. */
export const lastText = memo<Pick<Shown, 'font' | 'color' | 'back' | 'align'>>('texto', { font: 0, color: '#ffffff' });
const BACKS = ['Sem fundo', 'Fundo cheio', 'Fundo leve', 'Contorno'], MOVES = ['Parado', 'Escrever', 'Saltar', 'Subir', 'Pulsar', 'Onda'], ALIGN_ICON: Record<'centro' | 'esquerda' | 'direita', LucideIcon> = { centro: AlignCenter, esquerda: AlignLeft, direita: AlignRight };
/** Escreve-se já com a letra, a cor e o tamanho finais. */
export function TextTool({ k: start, onDone, onDrop }: { k: Shown; onDone: (k: Shown | undefined) => void; onDrop: (then: (c?: string) => void) => void }) {
  const [k, setK] = useState(start), [panel, setPanel] = useState<'letra' | 'cor' | 'fundo' | 'lado' | 'jeito' | undefined>('letra'), box = useRef<HTMLSpanElement>(null), text = useRef(start.text), [tail, setTail] = useState(''), [empty, setEmpty] = useState(!start.text), key = useKeyboard(), { data: people } = useGet('getPeople'), set = (x: Partial<Shown>) => setK((o) => ({ ...o, ...x })), { box: look, ink } = textLook(k);
  loadFont(k.font);
  const caret = () => { const el = box.current!, r = document.createRange(); el.focus(); r.selectNodeContents(el); r.collapse(false); const s = getSelection()!; s.removeAllRanges(); s.addRange(r); };
  useLayoutEffect(() => { box.current!.textContent = start.text; caret(); }, []);
  const read = () => { const v = (box.current!.innerText ?? box.current!.textContent ?? '').replace(/\u00a0/g, ' ').slice(0, 280); text.current = v; setEmpty(!v.trim()); setTail(/(?:^|\s)@([\w.]{0,20})$/.exec(v)?.[1] ?? (/(?:^|\s)@$/.test(v) ? '' : '\n')); };
  const done = () => { const v = text.current.replace(/\n+$/, '').trim(); if (v) lastText.set({ font: k.font ?? 0, color: k.color ?? '#ffffff', back: k.back ?? 0, align: k.align ?? 'centro' }); onDone(v ? { ...k, text: v } : undefined); };
  const hits = tail !== '\n' && !empty && /@[\w.]*$/.test(text.current) ? people?.filter((p) => p.friendship === 'amigo' && fold(`${p.name} ${p.handle}`).includes(fold(tail))).slice(0, 8) ?? [] : [], align = k.align ?? 'centro', stay = (e: PointerEvent) => { if ((e.target as HTMLElement).tagName !== 'INPUT') e.preventDefault(); };
  const letters = <div className="h-letras" role="group" aria-label={t('Letra')}>{FONTS.map((f, i) => { loadFont(i); return <button key={f.name} type="button" aria-pressed={(k.font ?? 0) === i} onClick={() => set({ font: i })} style={{ fontFamily: `'${f.family}'`, fontWeight: f.weight, ...(i === 6 || i === 8 ? { textTransform: 'uppercase' } : {}) }}>{t(f.name)}</button>; })}</div>;
  return (
    <div className="h-ferramenta" data-texto style={{ '--teclado': `${key}px` } as CSSProperties} onPointerDown={(e) => { if (e.target === e.currentTarget) done(); }}>
      <div className="h-barra" onPointerDown={stay}>
        <span />
        <button type="button" className="h-feito" onClick={done}>{t('Já está')}</button>
      </div>
      <Tall label={t('Tamanho do texto')} min={0.6} max={4} step={0.05} value={Math.min(4, k.size ?? 1.6)} onChange={(size) => set({ size })} />
      <div className="h-escrever" onPointerDown={(e) => { if (e.target === e.currentTarget) done(); }}><p className="h-texto" style={{ ...look, fontSize: `${(k.size ?? 1.6) * (Number.parseFloat(String(look.fontSize ?? 1)) || 1)}em` }}><span ref={box} role="textbox" aria-multiline aria-label={t('Texto')} contentEditable="plaintext-only" suppressContentEditableWarning spellCheck={false} data-vazio={empty ? t('Escreve') : undefined} style={ink} onInput={read} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); done(); } }} /></p></div>
      <div className="h-baixo" onPointerDown={stay}>
        {hits.length > 0 && <div className="h-gente">{hits.map((p) => <button key={p.id} type="button" onClick={() => { box.current!.textContent = `${text.current.replace(/@[\w.]*$/, '')}@${p.handle} `; read(); caret(); }}><Avatar who={p} size={40} />{p.handle}</button>)}</div>}
        <Barra label={t('Aspeto do texto')} value={panel} onChange={setPanel} tools={[
          { id: 'letra', name: t('Letra'), icon: <Icon as={Type} size={22} />, folha: letters },
          { id: 'cor', name: t('Cor'), icon: <span className="h-roseta" style={{ background: k.color ?? '#ffffff' }} />, folha: <Colors value={k.color ?? '#ffffff'} onPick={(color) => set({ color })} onDrop={() => { const now = { ...k, text: text.current }; onDrop((c) => { if (c) now.color = c; onDone(now); }); }} /> },
          { id: 'fundo', name: t('Fundo'), icon: <b className="h-a" data-fundo={k.back ?? 0}>A</b>, folha: <div className="bf-opcoes" role="group" aria-label={t('Fundo')}>{BACKS.map((name, i) => <button key={name} type="button" aria-label={t(name)} aria-pressed={(k.back ?? 0) === i} onClick={() => set({ back: i as 0 | 1 | 2 | 3 })}><b className="h-a" data-fundo={i}>A</b></button>)}</div> },
          { id: 'lado', name: t('Alinhar'), icon: <Icon as={ALIGN_ICON[align]} size={22} />, folha: <div className="bf-opcoes" role="group" aria-label={t('Alinhar')}>{(['esquerda', 'centro', 'direita'] as const).map((a) => <button key={a} type="button" aria-label={t(a === 'centro' ? 'Ao centro' : a === 'esquerda' ? 'À esquerda' : 'À direita')} aria-pressed={align === a} onClick={() => set({ align: a })}><Icon as={ALIGN_ICON[a]} size={22} /></button>)}</div> },
          { id: 'jeito', name: t('Movimento'), icon: <Icon as={Play} size={22} />, folha: <div className="h-letras" role="group" aria-label={t('Movimento')}>{MOVES.map((m, i) => <button key={m} type="button" aria-pressed={(k.move ?? 0) === i} onClick={() => set({ move: i })}><span className="h-amostra"><TextPiece key={k.move === i ? 'on' : 'off'} k={{ id: '', kind: 'texto', y: 0, text: t(m), move: i }} /></span></button>)}</div> },
        ]} />
      </div>
    </div>
  );
}

const PENS: [Stroke['pen'], string, LucideIcon][] = [['caneta', 'Caneta', Pen], ['seta', 'Seta', ArrowUpRight], ['marcador', 'Marcador', Highlighter], ['neon', 'Néon', SprayCan], ['borracha', 'Borracha', Eraser]];
const lastPen = memo<{ pen: Stroke['pen']; color: string; w: number }>('caneta', { pen: 'caneta', color: '#ffffff', w: 14 });
/** Desenhar por cima. Manter o dedo parado pinta tudo; com a borracha, limpa tudo. Parar no fim de um traço endireita-o. */
export function DrawTool({ strokes: start, onDone, onDrop }: { strokes: Stroke[]; onDone: (s: Stroke[]) => void; onDrop: (then: (c?: string) => void) => void }) {
  const [list, setList] = useState(start), [live, setLive] = useState<Stroke>(), [gone, setGone] = useState<Stroke[]>([]), [had] = useState(lastPen.get), [pen, setPen] = useState<Stroke['pen']>(had.pen === 'borracha' ? 'caneta' : had.pen), [color, setColor] = useState(had.color), [w, setW] = useState(had.w), ruler = useRef(false), [drop, setDrop] = useState(false), still = useRef<ReturnType<typeof setTimeout>>(undefined), now = useRef<Stroke | undefined>(undefined), full = list.reduce((n, k) => n + k.p.length, 0) > 36_000;
  const spot = (e: { clientX: number; clientY: number }, r: DOMRect) => [Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.width) * 1000)] as const, end = () => { clearTimeout(still.current); const k = now.current; now.current = undefined; setLive(undefined); ruler.current = false; if (k) { setGone([]); setList((l) => [...l, k]); } };
  // Quem pára no fim de um traço quer uma reta: ficam só o princípio e o sítio do dedo, que ainda se pode mexer.
  const straight = () => { const k = now.current; if (!k || k.p.length < 8 || pen === 'borracha') return; ruler.current = true; feel('agarra'); now.current = { ...k, p: [k.p[0]!, k.p[1]!, k.p.at(-2)!, k.p.at(-1)!] }; setLive(now.current); };
  const pad = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => { if (!e.isPrimary || e.button) return; if (full || list.length > 145) return toast(t('O desenho já não leva mais. Desfaz alguma coisa para continuares.')); e.currentTarget.setPointerCapture(e.pointerId); const k: Stroke = { pen, color, w: pen === 'marcador' ? w * 2 : w, p: [...spot(e, e.currentTarget.getBoundingClientRect())] }; now.current = k; setLive(k); still.current = setTimeout(() => { now.current = undefined; setLive(undefined); feel('agarra'); setList((l) => (pen === 'borracha' ? [] : [...l, { pen: 'cheio', color, w: pen === 'marcador' ? 45 : 100, p: [] }])); }, 600); },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const k = now.current; if (!k) return; const r = e.currentTarget.getBoundingClientRect(); if (ruler.current) { now.current = { ...k, p: [k.p[0]!, k.p[1]!, ...spot(e, r)] }; return setLive(now.current); } const p = [...k.p]; for (const ev of e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent]) { const [x, y] = spot(ev, r); if (Math.hypot(x - p.at(-2)!, y - p.at(-1)!) >= 4) p.push(x, y); }
      if (p.length === k.p.length) return; if (p.length > 2) { clearTimeout(still.current); still.current = setTimeout(straight, 550); } now.current = { ...k, p }; if (p.length >= 1190) { setList((l) => [...l, { ...k, p: p.slice(0, 1200) }]); now.current = { ...k, p: p.slice(-2) }; } setLive(now.current);
    },
    onPointerUp: end, onPointerCancel: end,
  };
  const colors = <Colors value={color} onPick={(c) => { setColor(c); if (pen === 'borracha') setPen('caneta'); }} onDrop={() => { setDrop(true); onDrop((c) => { if (c) setColor(c); setDrop(false); }); }} />;
  return <>
    <Ink strokes={live ? [...list, live] : list} />
    <div className="h-ferramenta" data-claro>
      <div className="h-riscar" {...pad} />
      <div className="h-barra"><button type="button" className="h-b" aria-label={t('Desfazer')} disabled={!list.length} onClick={() => { setGone([...gone, list.at(-1)!]); setList(list.slice(0, -1)); }}><Icon as={Undo2} size={22} /></button><button type="button" className="h-b" aria-label={t('Refazer')} disabled={!gone.length} onClick={() => { setList([...list, gone.at(-1)!]); setGone(gone.slice(0, -1)); }}><Icon as={Redo2} size={22} /></button><span /><button type="button" className="h-feito" onClick={() => { lastPen.set({ pen, color, w }); onDone(list); }}>{t('Já está')}</button></div>
      {!live && <Tall label={t('Grossura do traço')} min={4} max={90} step={1} value={w} onChange={setW} />}
      {!live && !drop && <div className="h-baixo">{!list.length && <p className="h-dica">{t('Mantém o dedo para pintar tudo. No fim de um traço, segura um instante para o endireitar.')}</p>}<Barra fixo label={t('Riscadores')} value={pen} onChange={(p) => p && setPen(p)} tools={PENS.map(([id, name, icon]) => ({ id, name: t(name), icon: <Icon as={icon} size={22} />, ...(id !== 'borracha' && { chave: 'cores', folha: colors }) }))} /></div>}
    </div>
  </>;
}
