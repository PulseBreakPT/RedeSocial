import { useState } from 'react';
import { useDo } from '../api/queries';
import type { Person } from '../../core/types';
import type { In } from '../api/backend';
import { t } from '../lib/i18n';
import { firstName } from '../lib/util';
import { Area, Button, GoButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';

type R = In<'report'>;
export const REASON: Record<R['reason'], string> = { spam: 'Spam', burla: 'Burla ou fraude', odio: 'Discurso de ódio', assedio: 'Assédio ou intimidação', violencia: 'Violência', nudez: 'Nudez ou conteúdo sexual', menores: 'Põe menores em risco', autolesao: 'Suicídio ou autolesão', desinformacao: 'Informação falsa', identidade: 'Faz-se passar por alguém', direitos: 'Direitos de autor', moderacao: 'Abuso de quem modera', outro: 'Outro motivo' };
type Who = Pick<Person, 'id' | 'name'>;
/** Com `who`, no fim propõe logo deixar de ver a pessoa. */
export const openReport = (what: R['what'], target: string, who?: Who) => show((close) => <Report what={what} target={target} who={who} onClose={close} />);
function Report({ what, target, who, onClose }: { what: R['what']; target: string; who: Who | undefined; onClose: () => void }) {
  const [reason, setReason] = useState<R['reason']>(), [note, setNote] = useState(''), [sent, setSent] = useState(false), go = useDo('report', { done: () => setSent(true) });
  if (sent) return <Dialog title={t('Denúncia recebida')} onClose={onClose} foot={<><GoButton to="/definicoes/casos">{t('Acompanhar')}</GoButton><Button variant="primary" onClick={onClose}>{t('Fechar')}</Button></>}><Stack><Text>{t('Uma pessoa vai ver isto. A outra parte não fica a saber que foste tu.')}</Text>{who && reason !== 'autolesao' && <div><Button variant="danger" onClick={() => { onClose(); void import('./care-extras').then((m) => m.openKeepAway(who)); }}>{t('Deixar de ver {name}', { name: firstName(who.name) })}</Button></div>}{reason === 'autolesao' && <Text>{t('Se alguém está em perigo agora, liga 112. A linha SOS Voz Amiga atende no 213 544 545.')}</Text>}</Stack></Dialog>;
  return (
    <Dialog title={t('Denunciar')} onClose={onClose} foot={<><Button onClick={onClose}>{t('Cancelar')}</Button><Button variant="primary" disabled={!reason || go.isPending} onClick={() => go.mutate({ what, target, reason: reason!, note })}>{t('Enviar denúncia')}</Button></>}>
      <Stack gap={16}><Text>{t('O que se passa?')}</Text><Chips label={t('Motivo')} value={reason} onChange={setReason} options={(Object.keys(REASON) as R['reason'][]).map((k) => [k, t(REASON[k])])} /><Area label={t('Queres acrescentar alguma coisa? (opcional)')} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} /></Stack>
    </Dialog>
  );
}
