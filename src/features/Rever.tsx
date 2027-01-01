// «Rever o texto»: vê-se como fica, com cada emenda à vista para se poder recusar, e só muda quando se diz que sim.
import './rever.css';
import { Undo2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { t } from '../lib/i18n';
import { rever, type Tom } from '../lib/rever';
import { plural } from '../lib/util';
import { Button, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { INK } from './ink';

const TONS: [Tom, string][] = [['igual', 'Só os erros'], ['cuidado', 'Mais cuidado'], ['calmo', 'Mais calmo'], ['curto', 'Mais curto']];
export const openRever = (text: string, use: (text: string) => void) => show((close) => <Rever text={text} use={use} onClose={close} />);
function Rever({ text, use, onClose }: { text: string; use: (text: string) => void; onClose: () => void }) {
  const [tom, setTom] = useState<Tom>('igual'), [no, setNo] = useState<ReadonlySet<string>>(new Set()), done = useMemo(() => rever(text, tom, no), [text, tom, no]), same = done.text === text, on = done.changes.filter((k) => !no.has(k.id)).length;
  const flip = (id: string) => setNo((l) => { const o = new Set(l); if (!o.delete(id)) o.add(id); return o; });
  return <Dialog title={t('Rever o texto')} onClose={onClose} foot={<Button variant="primary" disabled={same || !done.text} onClick={() => { use(done.text); onClose(); }}>{t('Usar este texto')}</Button>}>
    <Stack gap={12}>
      <Chips row label={t('Como o queres dizer')} value={tom} onChange={setTom} options={TONS.map(([id, name]) => [id, t(name)] as const)} />
      <p className="rv-texto" style={INK} aria-live="polite">{done.text}</p>
      {done.changes.length > 0 ? <section className="rv-trocas" style={INK} aria-label={t('Emendas')}><Text kind="muted">{on ? plural(on, 'emenda', 'emendas') : t('Ficou tudo como o escreveste')}</Text><ul>{done.changes.map((k) => { const off = no.has(k.id); return <li key={k.id} data-fora={off || undefined}><span>{k.from && <><del>{k.from}</del> </>}<b data-todo={!k.from || undefined}>{k.to}</b></span>{off ? <Button small onClick={() => flip(k.id)}>{t('Emendar')}</Button> : <IconButton label={k.from ? t('Deixar «{word}» como estava', { word: k.from }) : t('Não mexer nisto')} icon={Undo2} size={18} onClick={() => flip(k.id)} />}</li>; })}</ul></section> : same && <Text kind="muted">{t('Está bem assim, não há nada a emendar.')}</Text>}
      <Text kind="small">{t('O texto é revisto aqui no aparelho e não vai para lado nenhum.')}</Text>
    </Stack>
  </Dialog>;
}
