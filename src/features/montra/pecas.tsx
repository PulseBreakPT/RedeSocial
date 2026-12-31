import type { ReactNode } from 'react';
import { t } from '../../lib/i18n';
import { Card, Heading } from '../../ui/controls';
import { Pad, Text } from '../../ui/kit';
import { INK } from '../ink';
import './montra.css';

/** O cartão de cada quadro: um título, uma frase que diz para que serve e, à direita, um gesto. */
export const Board = ({ title, hint, action, children }: { title: string; hint?: string | undefined; action?: ReactNode; children: ReactNode }) => <Card label={title}><div style={INK}><Pad><Heading action={action}>{title}</Heading>{hint && <Text kind="muted">{hint}</Text>}</Pad>{children}</div></Card>;
/** Quanto já está feito, à volta de um número. */
export function Ring({ done, of }: { done: number; of: number }) {
  const r = 32, round = 2 * Math.PI * r;
  return <span className="m-volta" role="img" aria-label={t('{a} de {b}', { a: done, b: of })}><svg width="80" height="80" viewBox="0 0 80 80" aria-hidden><circle cx="40" cy="40" r={r} /><circle cx="40" cy="40" r={r} strokeDasharray={round} strokeDashoffset={round * (1 - done / of)} /></svg><b aria-hidden>{done}/{of}</b></span>;
}
