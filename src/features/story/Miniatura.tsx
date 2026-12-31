// A história em ponto pequeno, tal como vai ficar: serve ao rascunho, à partilha e ao envio.
import type { CSSProperties } from 'react';
import type { Frame, MediaUse, Stroke } from '../../../core/types';
import { placeOf } from './looks';
import { Piece, type Shown } from './Piece';
import { Scene } from './Scene';

/** O que se desenha de uma história por publicar. */
export interface Face { items: Shown[]; ink: Stroke[]; media?: MediaUse | undefined; frame?: Frame | undefined; back?: string[] | undefined; tone: number }
/** `width` em píxeis. Tudo o resto cresce com ela, como na tela grande. */
export const Miniatura = ({ of: w, width }: { of: Face; width: number }) => <span aria-hidden inert className="h-tela h-miniatura" style={{ '--l': `${width}px` } as CSSProperties}>
  <Scene media={w.media} frame={w.frame} back={w.back} tone={w.tone} ink={w.ink} playing={false}>{w.items.map((k) => <span key={k.id} className="h-peca" style={placeOf(k)}><Piece k={k} /></span>)}</Scene>
</span>;
