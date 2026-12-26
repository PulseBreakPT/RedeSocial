import type { StyleXStyles } from '@stylexjs/stylex';
import { MapPin } from 'lucide-react';
import { useState } from 'react';
import { fold } from '../../core/text';
import { t } from '../lib/i18n';
import { Field, Icon } from '../ui/controls';
import { INK } from './ink';
import '../ui/when.css';

let known: string[] | undefined;
/** Campo da terra, com os concelhos como sugestão por baixo. A lista só vem quando se toca nele. */
export function CityField({ label, value, onChange, first = [], hint, style }: { label: string; value: string; onChange: (v: string) => void; /** Sugestões que vêm à frente. */ first?: string[]; hint?: string; style?: StyleXStyles }) {
  const [all, set] = useState(known ?? []), [open, setOpen] = useState(false), [at, setAt] = useState(-1), q = fold(value.trim()), pool = [...new Set([...first, ...all])];
  const list = !open || pool.some((k) => fold(k) === q) ? [] : (q ? [...pool.filter((k) => fold(k).startsWith(q)), ...pool.filter((k) => fold(k).includes(` ${q}`))] : first).slice(0, 5), pick = (v: string) => { onChange(v); setOpen(false); setAt(-1); };
  return <div onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}><Field label={label} value={value} maxLength={60} role="combobox" aria-autocomplete="list" aria-expanded={list.length > 0} autoComplete="off" {...(hint && { hint })} {...(style && { style })} onFocus={() => { setOpen(true); if (!known) void import('../../core/terras').then((m) => set(known = m.TERRAS.map((k) => k.name)), () => { /* sem rede, escreve-se à mão */ }); }} onChange={(e) => { onChange(e.target.value); setOpen(true); setAt(-1); }}
    onKeyDown={(e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!list.length) return; if (d) { e.preventDefault(); setAt((at + d + list.length) % list.length); } else if (e.key === 'Enter' && list[at]) { e.preventDefault(); pick(list[at]); } else if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } }} />
    {list.length > 0 && <div className="q-lista" style={INK} role="listbox" aria-label={t('Sugestões')}>{list.map((k, i) => <button key={k} type="button" role="option" tabIndex={-1} aria-selected={i === at} onPointerDown={(e) => e.preventDefault()} onClick={() => pick(k)}><Icon as={MapPin} size={16} />{k}</button>)}</div>}</div>;
}
