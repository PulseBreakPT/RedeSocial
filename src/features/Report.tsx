import { useState } from 'react';
import { useDo } from '../api/queries';
import type { In } from '../api/backend';
import { t } from '../lib/i18n';
import { Area, Button, GoButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';

type R = In<'report'>;
export const REASON: Record<R['reason'], string> = { spam: 'Spam', burla: 'Burla ou fraude', odio: 'Discurso de ódio', assedio: 'Assédio ou intimidação', violencia: 'Violência', nudez: 'Nudez ou conteúdo sexual', menores: 'Põe menores em risco', autolesao: 'Suicídio ou autolesão', desinformacao: 'Informação falsa', identidade: 'Faz-se passar por alguém', direitos: 'Direitos de autor', outro: 'Outro motivo' };
export const openReport = (what: R['what'], target: string) => show((close) => <Report what={what} target={target} onClose={close} />);
function Report({ what, target, onClose }: { what: R['what']; target: string; onClose: () => void }) {
  const [reason, setReason] = useState<R['reason']>(), [note, setNote] = useState(''), [sent, setSent] = useState(false), go = useDo('report', { done: () => setSent(true) });
  if (sent) return <Dialog title={t('Denúncia recebida')} onClose={onClose} foot={<><GoButton to="/definicoes/casos">{t('Acompanhar')}</GoButton><Button variant="primary" onClick={onClose}>{t('Fechar')}</Button></>}><Stack><Text>{t('Uma pessoa vai ver isto. A outra parte não fica a saber que foste tu.')}</Text>{reason === 'autolesao' && <Text>{t('Se alguém está em perigo agora, liga 112. A linha SOS Voz Amiga atende no 213 544 545.')}</Text>}</Stack></Dialog>;
  return (
    <Dialog title={t('Denunciar')} onClose={onClose} foot={<><Button onClick={onClose}>{t('Cancelar')}</Button><Button variant="primary" disabled={!reason || go.isPending} onClick={() => go.mutate({ what, target, reason: reason!, note })}>{t('Enviar denúncia')}</Button></>}>
      <Stack gap={18}><Text>{t('O que se passa?')}</Text><Chips label={t('Motivo')} value={reason} onChange={setReason} options={(Object.keys(REASON) as R['reason'][]).map((k) => [k, t(REASON[k])])} /><Area label={t('Queres acrescentar alguma coisa? (opcional)')} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} /></Stack>
    </Dialog>
  );
}
