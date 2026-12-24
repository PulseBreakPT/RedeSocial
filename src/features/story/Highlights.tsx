// Destaques: histórias que ficam no perfil depois das 24 horas.
import { useState } from 'react';
import { rpc } from '../../api/backend';
import { useDo, useGet, useGetIf, useMe } from '../../api/queries';
import { t } from '../../lib/i18n';
import { ago } from '../../lib/util';
import { Button, Field } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { CheckRow, Line, Stack, Text } from '../../ui/kit';
import { headline } from '../Stories';

export function Highlights({ story, edit, onClose }: { story?: string; edit?: { id: string; name: string }; onClose: () => void }) {
  const me = useMe(), { data: profile } = useGet('getProfile', { who: me.id }), { data: archive } = useGet('getStoryArchive'), { data: old } = useGetIf(edit, 'getHighlight', { id: edit?.id ?? '' }), [ids, setIds] = useState<string[] | undefined>(story ? [story] : undefined), [name, setName] = useState(edit?.name ?? ''), save = useDo('saveHighlight', { ok: t('Destaque guardado no teu perfil.'), done: onClose }), del = useDo('deleteHighlight', { ok: t('Destaque apagado.'), done: onClose }), list = ids ?? old?.stories.map((x) => x.id) ?? [];
  const join = async (h: { id: string; name: string }) => { const now = await rpc('getHighlight', { id: h.id }); save.mutate({ id: h.id, name: h.name, stories: [...new Set([...now.stories.map((x) => x.id), story!])] }); };
  return (
    <Dialog title={edit ? t('Editar destaque') : story ? t('Juntar aos destaques') : t('Novo destaque')} onClose={onClose} foot={<>{edit && <Button variant="danger" onClick={() => del.mutate({ id: edit.id })}>{t('Apagar')}</Button>}<Button variant="primary" disabled={!name.trim() || !list.length || save.isPending} onClick={() => save.mutate({ ...(edit && { id: edit.id }), name: name.trim(), stories: list })}>{t('Guardar')}</Button></>}>
      <Stack>
        {story && !!profile?.highlights.length && <Stack gap={8}><Text kind="strong">{t('Juntar a um que já tens')}</Text><Line gap={8} wrap>{profile.highlights.map((h) => <Button key={h.id} small onClick={() => void join(h)}>{h.name}</Button>)}</Line></Stack>}
        <Field label={t('Nome do destaque')} value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
        {!story && <Stack gap={2}>{archive?.map((x) => <CheckRow key={x.id} checked={list.includes(x.id)} onChange={(on) => setIds(on ? [...list, x.id] : list.filter((k) => k !== x.id))} label={headline(x) || t('Fotografia ou vídeo')} hint={ago(x.at)} />)}{archive && !archive.length && <Text kind="muted">{t('Ainda não publicaste histórias.')}</Text>}</Stack>}
      </Stack>
    </Dialog>
  );
}
