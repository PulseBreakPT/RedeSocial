// Destaques: histórias que ficam no perfil depois das 24 horas. Escolhem-se pela capa, mês a mês.
import { Check, Star } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import type { Story } from '../../../core/types';
import { rpc } from '../../api/backend';
import { useDo, useGet, useGetIf, useMe } from '../../api/queries';
import { locale, t } from '../../lib/i18n';
import { ago } from '../../lib/util';
import { Button, Field, Icon } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Chips, Line, Stack, Text } from '../../ui/kit';
import { headline } from '../Stories';
import { Face } from './Cover';

const month = (at: number) => { const x = new Date(at).toLocaleDateString(locale, { month: 'long', year: 'numeric' }); return x[0]!.toUpperCase() + x.slice(1); };
export function Highlights({ story, edit, onClose }: { story?: string; edit?: { id: string; name: string }; onClose: () => void }) {
  const me = useMe(), { data: profile } = useGet('getProfile', { who: me.id }), { data: archive } = useGet('getStoryArchive'), { data: old } = useGetIf(edit, 'getHighlight', { id: edit?.id ?? '' }), [ids, setIds] = useState<string[] | undefined>(story ? [story] : undefined), [name, setName] = useState(edit?.name ?? ''), [front, setFront] = useState<string>(), [when, setWhen] = useState(''), save = useDo('saveHighlight', { ok: t('Destaque guardado no teu perfil.'), done: onClose }), del = useDo('deleteHighlight', { ok: t('Destaque apagado.'), done: onClose });
  const list = ids ?? old?.stories.map((x) => x.id) ?? [], cover = front && list.includes(front) ? front : old && 'cover' in old && list.includes(old.cover as string) ? old.cover as string : list[0], all = new Map([...old?.stories ?? [], ...archive ?? []].map((x) => [x.id, x])), chosen = list.map((k) => all.get(k)).filter((x): x is Story => !!x), months = [...new Set(archive?.map((x) => month(x.at)))], shown = archive?.filter((x) => !when || month(x.at) === when) ?? [];
  const join = async (h: { id: string; name: string }) => { const now = await rpc('getHighlight', { id: h.id }); save.mutate({ id: h.id, name: h.name, stories: [...new Set([...now.stories.map((x) => x.id), story!])], ...('cover' in now && { cover: now.cover as string }) }); };
  const tile = (x: Story, on: boolean, label: string, run: () => void, mark?: string) => <button key={x.id} type="button" className="h-prova" aria-pressed={on} aria-label={label} onClick={run}><Face story={x} who={me} />{on && <span className="h-visto">{mark ?? <Icon as={Check} size={15} />}</span>}</button>, titled = (x: Story) => `${headline(x) || t('Fotografia ou vídeo')}, ${ago(x.at)}`;
  return (
    <Dialog title={edit ? t('Editar destaque') : story ? t('Juntar aos destaques') : t('Novo destaque')} onClose={onClose} foot={<>{edit && <Button variant="danger" onClick={() => del.mutate({ id: edit.id })}>{t('Apagar')}</Button>}<Button variant="primary" disabled={!name.trim() || !list.length || save.isPending} onClick={() => save.mutate({ ...(edit && { id: edit.id }), name: name.trim(), stories: list, ...(cover && { cover }) })}>{t('Guardar')}</Button></>}>
      <Stack>
        {story && !!profile?.highlights.length && <Line wrap gap={8}>{profile.highlights.map((h) => <Button key={h.id} small onClick={() => void join(h)}>{h.name}</Button>)}</Line>}
        <Field label={story ? t('Ou cria um novo') : t('Nome')} value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
        {!story && chosen.length > 0 && <Stack gap={8}><Text kind="strong">{t('Pela ordem em que passam')}</Text><Text kind="small">{t('Toca numa para a pôr na capa.')}</Text><div className="h-tira" style={{ '--w': '72px' } as CSSProperties}>{chosen.map((x) => tile(x, x.id === cover, t('Usar como capa: {name}', { name: titled(x) }), () => setFront(x.id), t('Capa')))}</div></Stack>}
        {!story && <Stack gap={12}><Text kind="strong">{t('O teu arquivo')}</Text>{months.length > 1 && <Chips label={t('Mês')} value={when} onChange={setWhen} options={[['', t('Tudo')], ...months.map((m) => [m, m] as const)]} />}<div className="h-arquivo">{shown.map((x) => tile(x, list.includes(x.id), titled(x), () => setIds(list.includes(x.id) ? list.filter((k) => k !== x.id) : [...list, x.id]), list.includes(x.id) ? String(list.indexOf(x.id) + 1) : undefined))}</div>{archive && !archive.length && <Text kind="muted"><Icon as={Star} size={16} /> {t('Ainda não publicaste histórias.')}</Text>}</Stack>}
      </Stack>
    </Dialog>
  );
}
