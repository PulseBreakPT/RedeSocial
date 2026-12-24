// Ferramentas que tapam a tela enquanto se usam: escrever, desenhar e apanhar uma cor.
import { AlignCenter, AlignLeft, AlignRight, ArrowUpRight, Eraser, Highlighter, Pen, Pipette, Sparkles, SprayCan, Undo2, type LucideIcon } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode, type RefObject } from 'react';
import type { Frame, Stroke } from '../../../core/types';
import { useGet } from '../../api/queries';
import { t } from '../../lib/i18n';
import { filterCss } from '../../lib/media';
import { fold } from '../../lib/util';
import { Avatar, Icon } from '../../ui/controls';
import { toast } from '../../ui/toast';
import { COLORS, FONTS, loadFont, textLook } from './looks';
import { TextPiece, type Shown } from './Piece';
import { Ink } from './Scene';

/** Espaço que o teclado do telemóvel rouba por baixo. */
export function useKeyboard() {
  const [h, set] = useState(0);
  useEffect(() => { const v = window.visualViewport; if (!v) return; const go = () => set(Math.max(0, Math.round(innerHeight - v.height - v.offsetTop))); go(); v.addEventListener('resize', go); v.addEventListener('scroll', go); return () => { v.removeEventListener('resize', go); v.removeEventListener('scroll', go); }; }, []);
  return h;
}
const Tall = ({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) => <span className="h-alto"><input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} /></span>;

export function Colors({ value, onPick, onDrop }: { value: string; onPick: (c: string) => void; onDrop?: () => void }) {
  return <div className="h-cores" role="group" aria-label={t('Cores')}>
    {onDrop && <button type="button" className="h-b" aria-label={t('Apanhar uma cor da história')} onClick={onDrop}><Icon as={Pipette} size={20} /></button>}
    {COLORS.map((c) => <button key={c} type="button" className="h-cor" aria-label={t('Cor {c}', { c })} aria-pressed={c === value} onClick={() => onPick(c)} style={{ backgroundColor: c }} />)}
    <label className="h-cor h-livre" aria-label={t('Outra cor')} data-on={!COLORS.includes(value) || undefined}><input type="color" value={value} onChange={(e) => onPick(e.target.value)} /></label>
  </div>;
}
/** Conta-gotas: uma lupa segue o dedo e a cor fica escolhida ao levantá-lo. */
export function Dropper({ tela, frame, onPick }: { tela: RefObject<HTMLDivElement | null>; frame: Frame | undefined; onPick: (c?: string) => void }) {
  const shot = useRef<CanvasRenderingContext2D | null>(null), [at, setAt] = useState<{ x: number; y: number; c: string }>();
  useEffect(() => {
    const box = tela.current!, W = 270, H = 480, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { willReadFrequently: true })!, el = box.querySelector<HTMLImageElement | HTMLVideoElement>('.h-base img, .h-base video'), under = box.querySelector('.h-fundo');
    c.fillStyle = under ? getComputedStyle(under).backgroundColor : '#1f1b1c'; c.fillRect(0, 0, W, H);
    try {
      if (el && frame) { const w = 'naturalWidth' in el ? el.naturalWidth : el.videoWidth, h = 'naturalHeight' in el ? el.naturalHeight : el.videoHeight, k = Math.min(W / w, H / h) * frame.size; c.save(); c.translate(frame.x * W, frame.y * H); c.rotate((frame.turn * Math.PI) / 180); if (frame.flip) c.scale(-1, 1); if ('filter' in c) c.filter = getComputedStyle(el).filter || filterCss(); c.drawImage(el, (-w * k) / 2, (-h * k) / 2, w * k, h * k); c.restore(); }
      const ink = box.querySelector<HTMLCanvasElement>('.h-tinta'); if (ink?.width) c.drawImage(ink, 0, 0, W, H); c.getImageData(0, 0, 1, 1); shot.current = c;
    } catch { toast(t('Não dá para ler as cores deste ficheiro.')); onPick(); }
  }, []);
  const see = (e: PointerEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(), x = Math.min(0.999, Math.max(0, (e.clientX - r.left) / r.width)), y = Math.min(0.999, Math.max(0, (e.clientY - r.top) / r.height)), d = shot.current?.getImageData(Math.floor(x * 270), Math.floor(y * 480), 1, 1).data; if (d) setAt({ x, y, c: `#${[d[0]!, d[1]!, d[2]!].map((v) => v.toString(16).padStart(2, '0')).join('')}` }); };
  return <div className="h-gotas" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); see(e); }} onPointerMove={see} onPointerUp={() => onPick(at?.c)}><p className="h-dica">{t('Passa o dedo e larga na cor que queres')}</p>{at && <span className="h-lupa" style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%`, backgroundColor: at.c }} />}</div>;
}

const MOVES = ['Parado', 'Escrever', 'Saltar', 'Subir', 'Pulsar', 'Onda'], ALIGN = ['centro', 'esquerda', 'direita'] as const, ALIGN_ICON: Record<(typeof ALIGN)[number], LucideIcon> = { centro: AlignCenter, esquerda: AlignLeft, direita: AlignRight };
/** Escreve-se já com a letra, a cor e o tamanho finais. */
export function TextTool({ k: start, onDone, onDrop }: { k: Shown; onDone: (k: Shown | undefined) => void; onDrop: (then: (c?: string) => void) => void }) {
  const [k, setK] = useState(start), [panel, setPanel] = useState<'letra' | 'cor' | 'jeito'>('letra'), box = useRef<HTMLSpanElement>(null), text = useRef(start.text), [tail, setTail] = useState(''), [empty, setEmpty] = useState(!start.text), key = useKeyboard(), { data: people } = useGet('getPeople'), set = (x: Partial<Shown>) => setK((o) => ({ ...o, ...x })), { box: look, ink } = textLook(k);
  loadFont(k.font);
  const caret = () => { const el = box.current!, r = document.createRange(); el.focus(); r.selectNodeContents(el); r.collapse(false); const s = getSelection()!; s.removeAllRanges(); s.addRange(r); };
  useLayoutEffect(() => { box.current!.textContent = start.text; caret(); }, []);
  const read = () => { const v = (box.current!.innerText ?? box.current!.textContent ?? '').replace(/\u00a0/g, ' ').slice(0, 280); text.current = v; setEmpty(!v.trim()); setTail(/(?:^|\s)@([\w.]{0,20})$/.exec(v)?.[1] ?? (/(?:^|\s)@$/.test(v) ? '' : '\n')); };
  const done = () => { const v = text.current.replace(/\n+$/, '').trim(); onDone(v ? { ...k, text: v } : undefined); };
  const hits = tail !== '\n' && !empty && /@[\w.]*$/.test(text.current) ? people?.filter((p) => p.friendship === 'amigo' && fold(`${p.name} ${p.handle}`).includes(fold(tail))).slice(0, 8) ?? [] : [], align = k.align ?? 'centro', stay = (e: PointerEvent) => { if ((e.target as HTMLElement).tagName !== 'INPUT') e.preventDefault(); };
  return (
    <div className="h-ferramenta" style={{ '--teclado': `${key}px` } as CSSProperties} onPointerDown={(e) => { if (e.target === e.currentTarget) done(); }}>
      <div className="h-barra" onPointerDown={stay}>
        <span />
        <span className="h-linha">
          <button type="button" className="h-b" aria-label={t('Alinhar: {v}', { v: t(align) })} onClick={() => set({ align: ALIGN[(ALIGN.indexOf(align) + 1) % 3]! })}><Icon as={ALIGN_ICON[align]} size={22} /></button>
          <button type="button" className="h-b" aria-label={t('Cor do texto')} aria-pressed={panel === 'cor'} onClick={() => setPanel(panel === 'cor' ? 'letra' : 'cor')}><span className="h-roseta" /></button>
          <button type="button" className="h-b" aria-label={t('Fundo do texto')} aria-pressed={!!k.back} onClick={() => set({ back: (((k.back ?? 0) + 1) % 3) as 0 | 1 | 2 })}><b className="h-a" data-fundo={k.back ?? 0}>A</b></button>
          <button type="button" className="h-b" aria-label={t('Movimento do texto')} aria-pressed={panel === 'jeito'} onClick={() => setPanel(panel === 'jeito' ? 'letra' : 'jeito')}><Icon as={Sparkles} size={22} /></button>
        </span>
        <button type="button" className="h-feito" onClick={done}>{t('Concluído')}</button>
      </div>
      <Tall label={t('Tamanho do texto')} min={0.6} max={4} step={0.05} value={Math.min(4, k.size ?? 1.6)} onChange={(size) => set({ size })} />
      <div className="h-escrever" onPointerDown={(e) => { if (e.target === e.currentTarget) done(); }}><p className="h-texto" style={{ ...look, fontSize: `${(k.size ?? 1.6) * (Number.parseFloat(String(look.fontSize ?? 1)) || 1)}em` }}><span ref={box} role="textbox" aria-multiline aria-label={t('Texto')} contentEditable="plaintext-only" suppressContentEditableWarning spellCheck={false} data-vazio={empty ? t('Escreve') : undefined} style={ink} onInput={read} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); done(); } }} /></p></div>
      <div className="h-baixo" onPointerDown={stay}>
        {hits.length > 0 && <div className="h-gente">{hits.map((p) => <button key={p.id} type="button" onClick={() => { box.current!.textContent = `${text.current.replace(/@[\w.]*$/, '')}@${p.handle} `; read(); caret(); }}><Avatar who={p} size={40} />{p.handle}</button>)}</div>}
        {panel === 'cor' ? <Colors value={k.color ?? '#ffffff'} onPick={(color) => set({ color })} onDrop={() => { const now = { ...k, text: text.current }; onDrop((c) => { if (c) now.color = c; onDone(now); }); }} />
          : panel === 'jeito' ? <div className="h-letras" role="group" aria-label={t('Movimento')}>{MOVES.map((m, i) => <button key={m} type="button" aria-pressed={(k.move ?? 0) === i} onClick={() => set({ move: i })}><span className="h-amostra"><TextPiece key={k.move === i ? 'on' : 'off'} k={{ id: '', kind: 'texto', y: 0, text: t(m), move: i }} /></span></button>)}</div>
          : <div className="h-letras" role="group" aria-label={t('Letra')}>{FONTS.map((f, i) => { loadFont(i); return <button key={f.name} type="button" aria-pressed={(k.font ?? 0) === i} onClick={() => set({ font: i })} style={{ fontFamily: `'${f.family}'`, fontWeight: f.weight, ...(i === 6 || i === 8 ? { textTransform: 'uppercase' } : {}) }}>{t(f.name)}</button>; })}</div>}
      </div>
    </div>
  );
}

const PENS: [Stroke['pen'], string, LucideIcon][] = [['caneta', 'Caneta', Pen], ['seta', 'Seta', ArrowUpRight], ['marcador', 'Marcador', Highlighter], ['neon', 'Néon', SprayCan], ['borracha', 'Borracha', Eraser]];
/** Desenhar por cima. Manter o dedo parado pinta tudo; com a borracha, limpa tudo. */
export function DrawTool({ strokes: start, onDone, onDrop }: { strokes: Stroke[]; onDone: (s: Stroke[]) => void; onDrop: (then: (c?: string) => void) => void }) {
  const [list, setList] = useState(start), [live, setLive] = useState<Stroke>(), [pen, setPen] = useState<Stroke['pen']>('caneta'), [color, setColor] = useState('#ffffff'), [w, setW] = useState(14), [drop, setDrop] = useState(false), still = useRef<ReturnType<typeof setTimeout>>(undefined), now = useRef<Stroke | undefined>(undefined), full = list.reduce((n, k) => n + k.p.length, 0) > 36_000;
  const spot = (e: { clientX: number; clientY: number }, r: DOMRect) => [Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.width) * 1000)] as const, end = () => { clearTimeout(still.current); const k = now.current; now.current = undefined; setLive(undefined); if (k) setList((l) => [...l, k]); };
  const pad = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => { if (!e.isPrimary || e.button) return; if (full || list.length > 145) return toast(t('O desenho já está cheio. Desfaz alguma coisa para continuares.')); e.currentTarget.setPointerCapture(e.pointerId); const k: Stroke = { pen, color, w: pen === 'marcador' ? w * 2 : w, p: [...spot(e, e.currentTarget.getBoundingClientRect())] }; now.current = k; setLive(k); still.current = setTimeout(() => { now.current = undefined; setLive(undefined); navigator.vibrate?.(16); setList((l) => (pen === 'borracha' ? [] : [...l, { pen: 'cheio', color, w: pen === 'marcador' ? 45 : 100, p: [] }])); }, 600); },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const k = now.current; if (!k) return; const r = e.currentTarget.getBoundingClientRect(), p = [...k.p]; for (const ev of e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent]) { const [x, y] = spot(ev, r); if (Math.hypot(x - p.at(-2)!, y - p.at(-1)!) >= 4) p.push(x, y); }
      if (p.length === k.p.length) return; if (p.length > 2) clearTimeout(still.current); now.current = { ...k, p }; if (p.length >= 1190) { setList((l) => [...l, { ...k, p: p.slice(0, 1200) }]); now.current = { ...k, p: p.slice(-2) }; } setLive(now.current);
    },
    onPointerUp: end, onPointerCancel: end,
  };
  return <>
    <Ink strokes={live ? [...list, live] : list} />
    <div className="h-ferramenta" data-claro>
      <div className="h-riscar" {...pad} />
      <div className="h-barra"><button type="button" className="h-b" aria-label={t('Desfazer')} disabled={!list.length} onClick={() => setList(list.slice(0, -1))}><Icon as={Undo2} size={22} /></button><span className="h-linha" role="group" aria-label={t('Riscadores')}>{PENS.map(([p, name, icon]) => <button key={p} type="button" className="h-b" aria-label={t(name)} aria-pressed={pen === p} onClick={() => setPen(p)}><Icon as={icon} size={21} /></button>)}</span><button type="button" className="h-feito" onClick={() => onDone(list)}>{t('Concluído')}</button></div>
      {!live && <Tall label={t('Grossura do traço')} min={4} max={90} step={1} value={w} onChange={setW} />}
      {!live && !drop && <div className="h-baixo">{!list.length && <p className="h-dica">{t('Mantém o dedo para pintar tudo')}</p>}<Colors value={color} onPick={(c) => { setColor(c); if (pen === 'borracha') setPen('caneta'); }} onDrop={() => { setDrop(true); onDrop((c) => { if (c) setColor(c); setDrop(false); }); }} /></div>}
    </div>
  </>;
}
/** Folha que sobe de baixo, dentro da tela. Fecha ao carregar fora, ao puxar para baixo ou com Esc. */
export function Sheet({ title, onClose, children, low }: { title: string; onClose: () => void; children: ReactNode; low?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), y0 = useRef(0), [y, setY] = useState(0), key = useKeyboard(); useEffect(() => { ref.current?.focus(); }, []);
  return <div className="h-folha-fora" style={{ '--teclado': `${key}px` } as CSSProperties} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div ref={ref} role="dialog" aria-label={title} tabIndex={-1} className="h-folha" data-baixa={low || undefined} style={{ translate: `0 ${y}px`, ...(y && { transition: 'none' }) }} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); } }}>
      <button type="button" className="h-puxador" aria-label={t('Fechar')} onClick={() => { if (!y) onClose(); }} onPointerDown={(e) => { y0.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (e.buttons) setY(Math.max(0, e.clientY - y0.current)); }} onPointerUp={() => { if (y > 90) onClose(); setTimeout(() => setY(0)); }}><i /></button>
      {children}
    </div>
  </div>;
}
