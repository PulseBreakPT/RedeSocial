import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { REACTIONS, type Reaction } from '../../core/types';

/** Cada reação é uma cara com a sua cor, sempre igual: na publicação, nos comentários, nas mensagens e nas histórias. Usa-se como um ícone. */
const face = (top: string, base: string, ink: string, draw: ReactNode) => (({ size, className }: { size?: number; className?: string }) => (
  <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill={ink} stroke={ink} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} style={{ flexShrink: 0, borderRadius: '50%', background: `linear-gradient(${top}, ${base})` }}>{draw}</svg>
)) as unknown as LucideIcon;
const heart = (x: number, y: number, k: number) => <path transform={`translate(${x} ${y}) scale(${k})`} stroke="none" d="M0 6.2C-8.4 1-6.6-5-3-5-1.5-5-.5-4 0-3 .5-4 1.5-5 3-5 6.6-5 8.4 1 0 6.2Z" />;
const eyes = <path d="M8.3 9.5v.6M15.7 9.5v.6" strokeWidth={2.6} />;

export const REACTION: Record<Reaction, [string, LucideIcon]> = {
  gosto: ['Gosto', face('#f04a72', '#d42a55', '#fff', heart(12, 12.2, 1))],
  adoro: ['Adoro', face('#b06af0', '#7f38c8', '#fff', <>{heart(7.8, 9.4, 0.5)}{heart(16.2, 9.4, 0.5)}<path d="M7.5 14.5q4.5 4.5 9 0" fill="none" /></>)],
  riso: ['Que riso', face('#ffc53d', '#f0a01a', '#3a2300', <><path d="m6.5 9.8 2-1.6 2 1.6M13.5 9.8l2-1.6 2 1.6" fill="none" /><path d="M7.5 13.5h9a4.5 4.5 0 0 1-9 0Z" stroke="none" /></>)],
  uau: ['Uau', face('#2bb8a6', '#0b8073', '#fff', <>{eyes}<path d="M7 6.3q1-.9 2.3-.6M17 6.3q-1-.9-2.3-.6" fill="none" strokeWidth={1.5} /><ellipse cx="12" cy="15.5" rx="2.3" ry="2.9" stroke="none" /></>)],
  triste: ['Triste', face('#5b86ff', '#2a5bea', '#fff', <>{eyes}<path d="M8.3 16.7q3.7-3.4 7.4 0" fill="none" /></>)],
  forca: ['Força', face('#f58642', '#d4550f', '#fff', <path d="M7 17.5c-1.6-3-1.2-7.5 1.3-10.8h2.9l.7 2.3-1.8.7-.3 2.5c2.4-1.5 6.7-1 7.4 2 .5 2.2-1.3 3.8-4 3.8Z" stroke="none" />)],
};
export const KINDS = REACTIONS;
export const topKinds = (counts: Partial<Record<Reaction, number>>) => KINDS.filter((k) => counts[k]).sort((a, b) => counts[b]! - counts[a]!).slice(0, 3);
