// Marcas pessoais na interface: guardar, pôr à frente, calar e pedir que me lembrem.
import { When as WhenField } from '../ui/When';
import { BellOff } from 'lucide-react';
import { useState } from 'react';
import type { MarkKind } from '../../core/types';
import { useDo, useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { moments } from '../lib/moments';
import { fullDate, toLocal } from '../lib/util';
import { Button, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Row, Stack } from '../ui/kit';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';

/** As marcas de um tipo, e a forma de pôr ou tirar uma. */
export function useMarks(kind: MarkKind) {
  const { data } = useGet('getMarks', { kind }), go = useDo('mark', { also: ['events', 'groups', 'people', 'posts', 'chats', 'rooms'] });
  return { list: data ?? [], has: (target: string) => !!data?.some((m) => m.target === target), when: (target: string) => data?.find((m) => m.target === target)?.when, set: (target: string, on: boolean, say?: string, when?: number) => go.mutate({ kind, target, on, ...(when && { when }) }, { onSuccess: () => { if (say) toast(say); } }) };
}
function When({ title, now, options, max, pick, onClose }: WhenAsk & { onClose: () => void }) {
  const [at, setAt] = useState(''), choose = (n: number) => { pick(n); onClose(); }, list = (options ?? moments()).filter(([, n]) => n > Date.now() + 6e4 && (!max || n <= max)), typed = at ? new Date(at).getTime() : 0;
  return <Dialog title={title} onClose={onClose} foot={<Button variant="primary" disabled={!(typed > Date.now()) || (!!max && typed > max)} onClick={() => choose(typed)}>{t('Lembrar nessa hora')}</Button>}><Stack>{now && <Row flat lead={<Icon as={BellOff} />} title={t('Marcado para {when}', { when: fullDate(now) })} sub={t('Toca para desmarcar')} onClick={() => choose(0)} />}{list.length > 0 && <ul>{list.map(([label, n]) => <Row key={label} flat title={label} sub={options && fullDate(n)} onClick={() => choose(n)} />)}</ul>}<WhenField label={t('Ou escolhe a hora')} min={toLocal(Date.now() + 3e5)} {...(max && { max: toLocal(max) })} value={at} onChange={(e) => setAt(e)} /></Stack></Dialog>;
}
interface WhenAsk { title: string; now?: number | undefined; options?: [string, number][]; max?: number; /** Zero: desmarcar. */ pick: (at: number) => void }
export const openWhen = (o: WhenAsk) => show((close) => <When {...o} onClose={close} />);
