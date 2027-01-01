// Pede um código de seis números e confirma-o logo ali. Se está errado, escreve-se outro sem fechar nada.
import { useState } from 'react';
import { t } from '../lib/i18n';
import { feel } from '../lib/touch';
import { Button } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Stack, Wrong } from '../ui/kit';
import { show } from '../ui/modal';
import { still } from '../ui/motion';
import Casas from './pecas/Casas';
import { PARTIDO, VISTO, type Ponto } from './pecas/ponto';

function Code<T>({ title, check, onDone }: { title: string; check: (code: string) => Promise<T>; onDone: (r?: T) => void }) {
  const [code, setCode] = useState(''), [ponto, setPonto] = useState<Ponto>(), [error, setError] = useState('');
  const go = async () => {
    if (ponto || code.length < 6) return; setError(''); setPonto('ver');
    try { const r = await check(code); setPonto('certo'); feel('certo'); setTimeout(() => onDone(r), still() ? 0 : VISTO); }
    catch (e) { const why = (e as Error).message; setError(t(why)); if (!/código/i.test(why)) return setPonto(undefined); setPonto('erro'); feel('erro'); setTimeout(() => { setCode(''); setPonto(undefined); }, still() ? 0 : PARTIDO); }
  };
  return <Dialog title={title} onClose={() => onDone()} foot={<Button variant="primary" disabled={code.length < 6 || !!ponto} onClick={() => void go()}>{t('Confirmar')}</Button>}><form onSubmit={(e) => { e.preventDefault(); void go(); }}><Stack><Casas label={t('Código')} value={code} onChange={setCode} send ponto={ponto} /><Wrong>{error}</Wrong></Stack></form></Dialog>;
}
/** Devolve o que `check` respondeu, ou nada se a pessoa fechar. */
export const askCode = <T,>(title: string, check: (code: string) => Promise<T>) => new Promise<T | undefined>((ok) => show((close) => <Code title={title} check={check} onDone={(r) => { close(); ok(r); }} />));
