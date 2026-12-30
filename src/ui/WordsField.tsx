import * as stylex from '@stylexjs/stylex';
import { X } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { t } from '../lib/i18n';
import { c } from '../theme/tokens.stylex';
import { Button, fieldStyle, Icon, inputStyle } from './controls';
import { Line } from './kit';

// Só os formulários que aceitam listas de texto precisam deste módulo.
const s = stylex.create({
  small: { color: c.muted, fontSize: 13, lineHeight: 1.4 },
  block: { display: 'block' },
  sr: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' },
  chips: { display: 'flex', flexWrap: 'wrap', gap: 8 },
  chip: { display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: { default: 34, '@media (pointer: coarse)': 44 }, paddingInline: 12, borderRadius: 'var(--vez)', cornerShape: 'bevel', borderWidth: 1, borderStyle: 'solid', borderColor: { default: c.edge, ':hover': c.field }, fontSize: 14, fontWeight: 600, color: c.second, backgroundColor: c.paper, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 },
});

/** Etiquetas que se escrevem e se juntam com Enter ou vírgula. */
export function Words({ label, hint, value, onChange, max = 20, length = 40 }: { label: string; hint?: string; value: string[]; onChange: (v: string[]) => void; max?: number; length?: number }) {
  const [text, setText] = useState(''), [message, setMessage] = useState(''), id = useId(), input = useRef<HTMLInputElement>(null), composing = useRef(false);
  const add = (raw = text) => {
    const v = raw.trim().replace(/,$/, '').trim();
    if (!v) { setText(''); setMessage(''); return; }
    if (value.includes(v) || value.length >= max) {
      setText(v);
      setMessage(value.includes(v) ? t('Este elemento já está na lista.') : t('Limite de {n} elementos atingido. Retira um para juntares outro.', { n: max }));
      return;
    }
    onChange([...value, v]); setText(''); setMessage('');
  };
  return (
    <div {...stylex.props(fieldStyle)}><label htmlFor={id}>{label}</label>
      <Line gap={8}><input ref={input} id={id} aria-describedby={hint ? `${id}-hint` : undefined} value={text} maxLength={length} onCompositionStart={() => { composing.current = true; }} onCompositionEnd={() => { composing.current = false; }} onChange={(e) => {
        const raw = e.target.value;
        if (raw.endsWith(',') && !composing.current && !(e.nativeEvent as InputEvent).isComposing) add(raw);
        else { setText(raw); setMessage(''); }
      }} onKeyDown={(e) => { if (e.key === 'Enter' && !composing.current && !e.nativeEvent.isComposing) { e.preventDefault(); add(); } }} {...stylex.props(inputStyle)} />{text.trim() && <Button onClick={(e) => { if (document.activeElement === e.currentTarget) input.current?.focus(); add(); }}>{t('Juntar')}</Button>}</Line>
      {hint && <span id={`${id}-hint`} {...stylex.props(s.small, s.block)}>{hint}</span>}
      <span role="status" aria-atomic="true" {...stylex.props(message ? s.small : s.sr)}>{message}</span>
      {value.length > 0 && <div {...stylex.props(s.chips)}>{value.map((v) => <button key={v} type="button" aria-label={t('Tirar {v}', { v })} onClick={(e) => { if (document.activeElement === e.currentTarget) input.current?.focus(); onChange(value.filter((x) => x !== v)); setMessage(''); }} {...stylex.props(s.chip)}>{v}<Icon as={X} size={15} /></button>)}</div>}
    </div>
  );
}
