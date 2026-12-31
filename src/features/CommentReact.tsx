// Reagir a um comentário como se reage a uma publicação: um toque é um gosto, manter premido mostra as outras caras.
import { useEffect, useRef, useState } from 'react';
import type { Reaction } from '../../core/types';
import { t } from '../lib/i18n';
import { KINDS, REACTION, topKinds } from '../lib/reactions';
import { feel } from '../lib/touch';
import { count, plural } from '../lib/util';
import { Icon } from '../ui/controls';
import { LiquidHeart } from '../ui/LiquidHeart';
import { INK } from './ink';
import { slideFrom, slideOver } from './PostCard';
import './comment-react.css';

export type Counts = Partial<Record<Reaction, number>>;
/** As contas com o que acabei de fazer, antes de o servidor responder. */
export function withMine(counts: Counts, before: Reaction | undefined, now: Reaction | undefined): Counts {
  if (before === now) return counts;
  const out = { ...counts };
  if (before) out[before] = Math.max(0, (out[before] ?? 1) - 1);
  if (now) out[now] = (out[now] ?? 0) + 1;
  return out;
}

export function CommentReact({ kind, label, text, tender, className, onPick }: { kind: Reaction | undefined; /** O nome para quem ouve a página. */ label: string; /** O que se lê no botão. */ text: string; /** Numa publicação de luto não se oferece o riso. */ tender?: boolean | undefined; className?: string | undefined; onPick: (k: Reaction | undefined) => void }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLSpanElement>(null), main = useRef<HTMLButtonElement>(null), hold = useRef<ReturnType<typeof setTimeout>>(undefined), long = useRef(false);
  useEffect(() => () => clearTimeout(hold.current), []);
  useEffect(() => slideFrom(main.current, long), []);
  // Ao toque não há foco que se perca: tocar fora também fecha.
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', out, true); return () => document.removeEventListener('pointerdown', out, true);
  }, [open]);
  const later = (ms: number, run: () => void) => { clearTimeout(hold.current); hold.current = setTimeout(run, ms); };
  const give = (k: Reaction | undefined) => { clearTimeout(hold.current); setOpen(false); onPick(k); if (k) feel('toque'); };
  return (
    <span ref={box} className="r-caixa" style={INK}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') clearTimeout(hold.current); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') later(280, () => setOpen(false)); }}
      onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); main.current?.focus(); } }} onBlur={(e) => { if (open && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button ref={main} type="button" aria-label={label} aria-pressed={!!kind} aria-haspopup="true" aria-expanded={open} className={`r-gosto ${className ?? ''}`}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') later(550, () => setOpen(true)); }}
        onPointerDown={(e) => { long.current = false; if (e.pointerType !== 'mouse') { const el = e.currentTarget; later(380, () => { long.current = true; setOpen(true); feel('agarra'); slideOver(el); }); } }}
        onPointerUp={(e) => { if (e.pointerType !== 'mouse') clearTimeout(hold.current); }} onPointerCancel={() => clearTimeout(hold.current)} onContextMenu={(e) => { if (long.current) e.preventDefault(); }}
        onKeyDown={(e) => { if (e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); } }}
        onClick={(e) => { if (long.current && e.detail) { long.current = false; return; } give(kind ? undefined : 'gosto'); }}>
        {kind && kind !== 'gosto' ? <Icon as={REACTION[kind][1]} size={15} /> : <LiquidHeart on={!!kind} size={15} />}{text}
      </button>
      {open && <span role="group" aria-label={t('Reações')} className="r-caras">{KINDS.filter((k) => k !== 'riso' || !tender).map((k, i) => <button key={k} type="button" aria-label={t(REACTION[k][0])} data-dica={t(REACTION[k][0])} aria-pressed={kind === k} style={{ animationDelay: `${i * 30}ms` }} onClick={(e) => { give(kind === k ? undefined : k); if (!e.detail) main.current?.focus(); }}><Icon as={REACTION[k][1]} size={32} /></button>)}</span>}
    </span>
  );
}

/** As caras que o comentário recebeu, no canto do balão. Um toque mostra quem foi. */
export const CommentTally = ({ counts, likes, onOpen }: { counts: Counts; likes: number; onOpen: () => void }) => (
  <button type="button" className="r-conta" style={INK} aria-label={t('Ver {n} ao comentário', { n: plural(likes, 'reação', 'reações') })} onClick={onOpen}>
    <span>{topKinds(counts).map((k) => <Icon key={k} as={REACTION[k][1]} size={18} />)}</span>{likes > 1 && count(likes)}
  </button>
);
