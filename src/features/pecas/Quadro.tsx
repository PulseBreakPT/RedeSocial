// Quadro por fases: uma coluna por fase e cada caso anda de uma para a outra, a arrastar ou pelo menu do cartão.
import { ArrowLeftRight } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { t } from '../../lib/i18n';
import { Menu } from '../../ui/kit';
import { INK } from '../ink';
import './pecas.css';

export function Quadro<R extends { id: string }, P extends string>({ label, rows, phases, phaseOf, may, move, draw, name }: { label: string; rows: R[]; phases: readonly (readonly [P, string])[]; phaseOf: (r: R) => string; may: (r: R) => boolean; /** Devolve uma promessa: se falhar, o cartão volta para onde estava. */ move: (r: R, to: P) => Promise<unknown>; draw: (r: R) => ReactNode; name: (r: R) => string }) {
  const [held, setHeld] = useState(''), [over, setOver] = useState(''), [going, setGoing] = useState<Record<string, P>>({}), at = (r: R) => going[r.id] ?? phaseOf(r);
  const go = async (r: R, to: P) => { if (at(r) === to || !may(r)) return; setGoing((g) => ({ ...g, [r.id]: to })); try { await move(r, to); } catch { /* o aviso já apareceu */ } setGoing(({ [r.id]: _, ...rest }) => rest as Record<string, P>); };
  return <div className="pc-quadro" style={INK} role="group" aria-label={label}>{phases.map(([k, title]) => { const list = rows.filter((r) => at(r) === k); return <section key={k} aria-label={`${title}: ${list.length}`} data-aqui={over === k || undefined}
    onDragOver={(e) => { if (!held) return; e.preventDefault(); if (over !== k) setOver(k); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(''); }} onDrop={(e) => { e.preventDefault(); const r = rows.find((x) => x.id === held); setOver(''); setHeld(''); if (r) void go(r, k); }}>
    <h3>{title}<span>{list.length}</span></h3>
    <ul>{list.map((r) => <li key={r.id} draggable={may(r)} data-pega={held === r.id || undefined} data-vai={going[r.id] ? '' : undefined} onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', r.id); setHeld(r.id); }} onDragEnd={() => { setHeld(''); setOver(''); }}>
      {may(r) && <span className="pc-muda"><Menu label={t('Mudar {name} de fase', { name: name(r) })} icon={ArrowLeftRight} size={18} items={() => phases.map(([p, n]) => ({ label: n, on: p === k, run: () => void go(r, p) }))} /></span>}{draw(r)}</li>)}</ul>{!list.length && <p>{t('Nada nesta fase')}</p>}
  </section>; })}</div>;
}
