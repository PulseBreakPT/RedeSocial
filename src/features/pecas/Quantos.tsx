// Escolher uma quantidade: menos, o número e mais. Por baixo está o Number Field do Base UI, com setas, Shift, manter premido e escrita à mão.
import { NumberField } from '@base-ui/react/number-field';
import { Minus, Plus } from 'lucide-react';
import { useId } from 'react';
import { locale, t } from '../../lib/i18n';
import { Icon } from '../../ui/controls';
import { INK } from '../ink';
import './pecas.css';

export function Quantos({ label, hint, value, onChange, min = 0, max, none, of }: { label: string; hint: string; value: string; onChange: (v: string) => void; min?: number; max: number; /** O que se lê quando não há número. */ none: string; /** Botões com quantidades do costume. */ of?: number[] }) {
  const id = useId(), n = value === '' ? null : Number(value), put = (v: number | null) => onChange(v === null ? '' : String(v));
  return <div className="pc-quantos" style={INK}><div><label htmlFor={id}>{label}</label><small id={`${id}-d`}>{hint}</small></div>
    <NumberField.Root id={id} value={n} onValueChange={put} min={min} max={max} largeStep={5} locale={locale}><NumberField.Group className="pc-conta"><NumberField.Decrement aria-label={t('Menos')}><Icon as={Minus} size={18} /></NumberField.Decrement><NumberField.Input aria-describedby={`${id}-d`} placeholder={none} /><NumberField.Increment aria-label={t('Mais')}><Icon as={Plus} size={18} /></NumberField.Increment></NumberField.Group></NumberField.Root>
    {of && <div className="pc-costume" role="group" aria-label={t('{what}: escolhas rápidas', { what: label })}><button type="button" aria-pressed={n === null} onClick={() => put(null)}>{none}</button>{of.map((k) => <button key={k} type="button" aria-pressed={n === k} onClick={() => put(k)}>{k}</button>)}</div>}
  </div>;
}
