import type { StyleXStyles } from '@stylexjs/stylex';
import { useId, useState } from 'react';
import { Field } from '../ui/controls';

let known: string[] | undefined;
/** Campo da terra, com os concelhos como sugestão. A lista só vem quando se toca nele. */
export function CityField({ label, value, onChange, first = [], hint, style }: { label: string; value: string; onChange: (v: string) => void; /** Sugestões que vêm à frente. */ first?: string[]; hint?: string; style?: StyleXStyles }) {
  const id = useId(), [all, set] = useState(known ?? []);
  return <><Field label={label} value={value} maxLength={60} list={id} autoComplete="address-level2" {...(hint && { hint })} {...(style && { style })} onFocus={() => { if (!known) void import('../../core/terras').then((m) => set(known = m.TERRAS.map((k) => k.name)), () => { /* sem rede, escreve-se à mão */ }); }} onChange={(e) => onChange(e.target.value)} />
    <datalist id={id}>{[...new Set([...first, ...all])].map((p) => <option key={p} value={p} />)}</datalist></>;
}
