// Logo a seguir ao registo: a fotografia. Uma rede reconhece-se pelas caras, por isso pede-se logo no topo do Início, sem tapar nada.
import './firstface.css';
import { Camera, X } from 'lucide-react';
import { useState } from 'react';
import { useDo, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { send } from '../lib/media';
import { Avatar, Button, IconButton } from '../ui/controls';
import { toast } from '../ui/toast';
import { INK } from './ink';
import { pickFace } from './FaceCrop';

/** Escolhe, enquadra e guarda. Devolve falso se a pessoa desistiu a meio. */
export function useFace(done?: () => void) {
  const [busy, setBusy] = useState(false), save = useDo('updateProfile', { ok: t('Já se vê a tua cara.'), also: ['people', 'posts', 'reels', 'chats'], ...(done && { done }) });
  const choose = async () => { const file = await pickFace(); if (!file) return; setBusy(true); try { save.mutate({ photo: (await send(file, { max: 640 })).id }); } catch (e) { toast((e as Error).message); } setBusy(false); };
  return { choose, busy: busy || save.isPending };
}
/** No início de quem acabou de chegar, com `onClose`, e no perfil de quem ainda não tem fotografia. */
export function NoFace({ onClose }: { onClose?: () => void }) {
  const me = useMe(), { choose, busy } = useFace(onClose);
  return <section className="ff-perfil" style={INK} data-inicio={onClose && ''} aria-label={t('Fotografia de perfil')}>
    {onClose && <Avatar who={me} size={64} />}
    <div><b>{onClose ? t('Põe a tua fotografia') : t('Mostra a tua cara')}</b><small>{t('Com fotografia, os amigos reconhecem-te logo.')}</small></div>
    <Button variant="primary" icon={Camera} disabled={busy} onClick={() => void choose()}>{busy ? t('A guardar…') : onClose ? t('Escolher fotografia') : t('Pôr fotografia')}</Button>
    {onClose && <IconButton label={t('Agora não')} icon={X} onClick={onClose} />}
  </section>;
}
