// Logo a seguir ao registo: a fotografia. Uma rede reconhece-se pelas caras, por isso é a primeira coisa que se pede. Dá para saltar.
import './firstface.css';
import { Camera } from 'lucide-react';
import { useState } from 'react';
import { useDo, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { send } from '../lib/media';
import { firstName } from '../lib/util';
import { Avatar, Button, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { toast } from '../ui/toast';
import { pickFace } from './FaceCrop';

/** Escolhe, enquadra e guarda. Devolve falso se a pessoa desistiu a meio. */
export function useFace(done?: () => void) {
  const [busy, setBusy] = useState(false), save = useDo('updateProfile', { ok: t('Já se vê a tua cara.'), also: ['people', 'posts', 'reels', 'chats'], ...(done && { done }) });
  const choose = async () => { const file = await pickFace(); if (!file) return; setBusy(true); try { save.mutate({ photo: (await send(file, { max: 640 })).id }); } catch (e) { toast((e as Error).message); } setBusy(false); };
  return { choose, busy: busy || save.isPending };
}
export function FirstFace({ onClose }: { onClose: () => void }) {
  const me = useMe(), { choose, busy } = useFace(onClose);
  return <Dialog title={t('Põe a tua fotografia')} onClose={onClose} foot={<><Button onClick={onClose}>{t('Agora não')}</Button><Button variant="primary" disabled={busy} onClick={() => void choose()}>{busy ? t('A guardar…') : t('Escolher fotografia')}</Button></>}>
    <div className="ff-corpo">
      <button type="button" className="ff-cara" aria-label={t('Escolher fotografia')} disabled={busy} onClick={() => void choose()}><Avatar who={me} size={128} /><i aria-hidden><Icon as={Camera} size={24} /></i></button>
      <p>{t('{name}, é assim que os teus amigos te vão reconhecer. Podes mudar quando quiseres.', { name: firstName(me.name) })}</p>
    </div>
  </Dialog>;
}
/** No perfil de quem ainda não tem fotografia. */
export function NoFace() {
  const { choose, busy } = useFace();
  return <section className="ff-perfil" aria-label={t('Fotografia de perfil')}><span><b>{t('Mostra a tua cara')}</b><small>{t('Com fotografia, os amigos reconhecem-te logo.')}</small></span><Button variant="primary" icon={Camera} disabled={busy} onClick={() => void choose()}>{t('Pôr fotografia')}</Button></section>;
}
