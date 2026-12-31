import { CircleQuestionMark, PencilLine, TriangleAlert } from 'lucide-react';
import { useId, useState } from 'react';
import { t } from '../lib/i18n';
import { answer, usePending, type Pending } from './ask';
import { Area, Button, Field } from './controls';
import { Dialog } from './Dialog';
import { HoldButton } from './HoldButton';
import { Stack, Text } from './kit';
import { still } from './motion';

export function AskHost() { const a = usePending(); return a && <Question key={a.key} a={a} />; }
function Question({ a }: { a: Pending }) {
  const [value, setValue] = useState(a.field?.value ?? ''), form = useId(), end = (v: string | false) => answer(a, v);
  const input = a.field && { label: a.field.label, value, maxLength: a.field.max ?? 200, minLength: a.field.min, required: !!a.field.min, autoFocus: true };
  return (
    <Dialog alert={{ icon: a.danger || a.bad ? TriangleAlert : a.field ? PencilLine : CircleQuestionMark, bad: !!(a.danger || a.bad) }} title={a.title} onClose={() => end(false)} foot={<><Button onClick={() => end(false)}>{a.no ?? t('Cancelar')}</Button>{a.danger && !a.field ? <HoldButton onDone={() => end('sim')}>{a.yes ?? t('Confirmar')}</HoldButton> : <Button type="submit" form={form} variant={a.danger || a.bad ? 'no' : 'primary'}>{a.yes ?? t('Confirmar')}</Button>}</>}>
      <form id={form} onSubmit={(e) => { e.preventDefault(); end(a.field ? value.trim() : 'sim'); }}><Stack>
        {a.text && <Text>{a.text}</Text>}{a.danger && !a.field && !still() && <Text kind="muted">{t('Fica a carregar no botão para confirmares.')}</Text>}
        {input && (a.field!.long ? <Area {...input} onChange={(e) => setValue(e.target.value)} /> : <Field {...input} type={a.field!.type ?? 'text'} onChange={(e) => setValue(e.target.value)} />)}
      </Stack></form>
    </Dialog>
  );
}
