// Uma barra de ferramentas que cresce: o painel de cada ferramenta nasce da própria barra, por cima do botão tocado, e passa de um para outro sem desaparecer.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import './barra.css';

export interface Peca<K extends string> { id: K; name: string; icon: ReactNode; folha?: ReactNode; /** Ferramentas com o mesmo painel: ao trocar, só ele se muda de sítio. */ chave?: string }
/** Mais perto da ponta do que isto, o painel encosta: um degrau tão pequeno parecia um erro. */
const EDGE = 36;
/** Onde fica o painel, sem nunca sair da barra. */
export function lugar(mid: number, want: number, room: number): [x: number, w: number] {
  let w = Math.min(want, room), x = Math.max(0, Math.min(room - w, mid - w / 2));
  if (x < EDGE) { w += x; x = 0; } if (room - x - w < EDGE) w = room - x;
  return [x, w];
}
export function Barra<K extends string>({ label, tools, value, onChange, fixo, assenta }: { label: string; tools: Peca<K>[]; value: K | undefined; onChange: (k: K | undefined) => void; /** Há sempre uma escolhida: tocar outra vez nela não a fecha. */ fixo?: boolean; /** O painel empurra o que está por cima, em vez de o tapar. */ assenta?: boolean }) {
  const row = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null), [over, setOver] = useState<K>(), [at, setAt] = useState({ x: 0, w: 0, h: 0, room: 0 });
  const open = tools.find((k) => k.id === value && k.folha), named = open ? undefined : tools.find((k) => k.id === over), now = open ?? named;
  useLayoutEffect(() => {
    const el = row.current!, box = inner.current; if (!now || !box) { setAt((o) => ({ ...o, h: 0 })); return; }
    const read = () => { const b = el.querySelector<HTMLElement>(`[data-id="${now.id}"]`)!, room = el.clientWidth, [x, w] = lugar(b.offsetLeft + b.offsetWidth / 2, box.offsetWidth, room), h = box.offsetHeight; setAt((o) => (o.x === x && o.w === w && o.h === h && o.room === room ? o : { x, w, h, room })); };
    read(); if (typeof ResizeObserver === 'undefined') return; const eye = new ResizeObserver(read); eye.observe(box); eye.observe(el); return () => eye.disconnect();
  }, [now?.id, now?.chave, !!open]);
  const left = at.h > 0 && at.x === 0, right = at.h > 0 && at.x + at.w >= at.room;
  return <div className="bf" data-fica={assenta || undefined} data-assenta={(assenta && !named) || undefined} data-aberta={at.h > 0 || undefined} data-esq={left || undefined} data-dir={right || undefined} style={{ '--x': `${at.x}px`, '--w': `${at.w}px`, '--h': `${at.h}px` } as React.CSSProperties}>
    <i className="bf-forma" aria-hidden="true" />
    <div className="bf-folha" data-nome={named ? '' : undefined} aria-hidden={named ? true : undefined}>{now && <div key={named ? `nome-${now.id}` : now.chave ?? now.id} ref={inner} className="bf-dentro">{named ? <span className="bf-nome">{now.name}</span> : now.folha}</div>}</div>
    <div ref={row} className="bf-fila" role="toolbar" aria-label={label} onPointerLeave={() => setOver(undefined)}>{tools.map((k) => <button key={k.id} type="button" data-id={k.id} aria-label={k.name} aria-pressed={value === k.id} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOver(k.id); }} onClick={() => { setOver(undefined); onChange(value === k.id && !fixo ? undefined : k.id); }}>{k.icon}</button>)}</div>
  </div>;
}
