// Perguntas curtas em qualquer sítio: `if (await ask({...}))`. Com `field`, devolve o texto escrito.
import { useId, useState, useSyncExternalStore } from 'react';
import { t } from '../lib/i18n';
import { Area, Button, Field } from './controls';
import { Dialog } from './Dialog';
import { HoldButton } from './HoldButton';
import { Stack, Text } from './kit';
import { still } from './motion';

interface Ask { title: string; text?: string; yes?: string; no?: string; danger?: boolean; field?: { label: string; value?: string; max?: number; type?: string; long?: boolean; min?: number } }
type Pending = Ask & { done: (v: string | false) => void; key: number };
let current: Pending | null = null; const listeners = new Set<() => void>(); const tell = () => listeners.forEach((l) => l());
export const ask = (a: Ask) => new Promise<string | false>((done) => { current?.done(false); current = { ...a, done, key: Date.now() }; tell(); });
export function AskHost() { const a = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => current); return a && <Question key={a.key} a={a} />; }
function Question({ a }: { a: Pending }) {
  const [value, setValue] = useState(a.field?.value ?? ''), form = useId(), end = (v: string | false) => { if (current === a) { current = null; tell(); } a.done(v); };
  const input = a.field && { label: a.field.label, value, maxLength: a.field.max ?? 200, minLength: a.field.min, required: !!a.field.min, autoFocus: true };
  return (
    <Dialog title={a.title} onClose={() => end(false)} foot={<><Button onClick={() => end(false)}>{a.no ?? t('Cancelar')}</Button>{a.danger && !a.field ? <HoldButton onDone={() => end('sim')}>{a.yes ?? t('Confirmar')}</HoldButton> : <Button type="submit" form={form} variant={a.danger ? 'danger' : 'primary'}>{a.yes ?? t('Confirmar')}</Button>}</>}>
      <form id={form} onSubmit={(e) => { e.preventDefault(); end(a.field ? value.trim() : 'sim'); }}><Stack>
        {a.text && <Text>{a.text}</Text>}{a.danger && !a.field && !still() && <Text kind="muted">{t('Mantém o botão premido para confirmares.')}</Text>}
        {input && (a.field!.long ? <Area {...input} onChange={(e) => setValue(e.target.value)} /> : <Field {...input} type={a.field!.type ?? 'text'} onChange={(e) => setValue(e.target.value)} />)}
      </Stack></form>
    </Dialog>
  );
}
