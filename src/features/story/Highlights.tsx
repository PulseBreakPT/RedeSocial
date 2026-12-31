// Destaques: histórias que ficam no perfil depois das 24 horas. Escolhem-se pela capa, mês a mês.
import { ArrowLeft, ArrowRight, Check, Share2, Star } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import type { Story } from '../../../core/types';
import { rpc } from '../../api/backend';
import { touch, useDo, useGet, useGetIf, useMe } from '../../api/queries';
import { locale, t } from '../../lib/i18n';
import { absolute, ago } from '../../lib/util';
import { toast } from '../../ui/toast';
import { openShareLink } from '../ShareDialog';
import { Button, Field, Icon } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Chips, Line, Stack, Text } from '../../ui/kit';
import { headline } from '../Stories';
import { Face } from './Cover';

const month = (at: number) => { const x = new Date(at).toLocaleDateString(locale, { month: 'long', year: 'numeric' }); return x[0]!.toUpperCase() + x.slice(1); };
export function Highlights({ story, edit, onClose }: { story?: string; edit?: { id: string; name: string }; onClose: () => void }) {
  const me = useMe(), { data: profile } = useGet('getProfile', { who: me.id }), { data: archive } = useGet('getStoryArchive'), { data: old } = useGetIf(edit, 'getHighlight', { id: edit?.id ?? '' }), [ids, setIds] = useState<string[] | undefined>(story ? [story] : undefined), [name, setName] = useState(edit?.name ?? ''), [front, setFront] = useState<string>(), [when, setWhen] = useState(''), save = useDo('saveHighlight', { ok: t('Já está no teu perfil.'), done: onClose }), del = useDo('deleteHighlight', { ok: t('Destaque apagado.'), done: onClose });
  const list = ids ?? old?.stories.map((x) => x.id) ?? [], cover = front && list.includes(front) ? front : old && 'cover' in old && list.includes(old.cover as string) ? old.cover as string : list[0], all = new Map([...old?.stories ?? [], ...archive ?? []].map((x) => [x.id, x])), chosen = list.map((k) => all.get(k)).filter((x): x is Story => !!x), months = [...new Set(archive?.map((x) => month(x.at)))], shown = archive?.filter((x) => !when || month(x.at) === when) ?? [];
  const join = async (h: { id: string; name: string }) => { const now = await rpc('getHighlight', { id: h.id }); save.mutate({ id: h.id, name: h.name, stories: [...new Set([...now.stories.map((x) => x.id), story!])], ...('cover' in now && { cover: now.cover as string }) }); };
  const order = useDo('orderHighlights'), all1 = profile?.highlights ?? [], spot = all1.findIndex((h) => h.id === edit?.id), shift = (d: number) => { const l = all1.map((h) => h.id), [x] = l.splice(spot, 1); l.splice(spot + d, 0, x!); order.mutate({ ids: l }); }, nudge = (d: number) => { const l = [...list], i = l.indexOf(front!); l.splice(i, 1); l.splice(i + d, 0, front!); setIds(l); }, near = front ? list.indexOf(front) : -1;
  // Muda a história de destaque: primeiro entra no outro, só depois sai deste.
  const move = async (h: { id: string; name: string }) => { try { const now = await rpc('getHighlight', { id: h.id }); await rpc('saveHighlight', { id: h.id, name: h.name, stories: [...new Set([...now.stories.map((x) => x.id), front!])], ...(now.cover && { cover: now.cover }) }); const left = list.filter((k) => k !== front); setIds(left); setFront(undefined); await rpc('saveHighlight', { id: edit!.id, name: name.trim() || edit!.name, stories: left }); touch('people'); toast(t('Passou para {name}.', { name: h.name })); } catch (e) { toast((e as Error).message); } };
  const tile = (x: Story, on: boolean, label: string, run: () => void, mark?: string) => <button key={x.id} type="button" className="h-prova" aria-pressed={on} aria-label={label} onClick={run}><Face story={x} />{on && <span className="h-visto">{mark ?? <Icon as={Check} size={15} />}</span>}</button>, titled = (x: Story) => `${headline(x) || t('Fotografia ou vídeo')}, ${ago(x.at)}`;
  return (
    <Dialog title={edit ? t('Editar destaque') : story ? t('Juntar aos destaques') : t('Novo destaque')} onClose={onClose} foot={<>{edit && <Button variant="danger" onClick={() => del.mutate({ id: edit.id })}>{t('Apagar')}</Button>}<Button variant="primary" disabled={!name.trim() || !list.length || save.isPending} onClick={() => save.mutate({ ...(edit && { id: edit.id }), name: name.trim(), stories: list, ...(cover && { cover }) })}>{t('Guardar')}</Button></>}>
      <Stack>
        {story && !!profile?.highlights.length && <Line wrap gap={8}>{profile.highlights.map((h) => <Button key={h.id} small onClick={() => void join(h)}>{h.name}</Button>)}</Line>}
        <Field label={story && profile?.highlights.length ? t('Ou faz um novo') : t('Nome do destaque')} value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
        {!story && chosen.length > 0 && <Stack gap={8}><Text kind="strong">{t('Pela ordem em que passam')}</Text><Text kind="small">{t('Toca na que queres pôr na capa.')}</Text><div className="h-tira" style={{ '--w': '72px' } as CSSProperties}>{chosen.map((x) => tile(x, x.id === cover, t('Usar como capa: {name}', { name: titled(x) }), () => setFront(x.id), t('Capa')))}</div>{near >= 0 && <Line gap={8} wrap><Button small icon={ArrowLeft} disabled={near === 0} onClick={() => nudge(-1)}>{t('Mais cedo')}</Button><Button small icon={ArrowRight} disabled={near === list.length - 1} onClick={() => nudge(1)}>{t('Mais tarde')}</Button>{edit && list.length > 1 && all1.filter((h) => h.id !== edit.id).map((h) => <Button key={h.id} small variant="text" onClick={() => void move(h)}>{t('Passar para {name}', { name: h.name })}</Button>)}</Line>}</Stack>}
        {edit && <Line gap={8} wrap>{all1.length > 1 && <><Button small icon={ArrowLeft} disabled={spot <= 0 || order.isPending} onClick={() => shift(-1)}>{t('Mais à frente no perfil')}</Button><Button small icon={ArrowRight} disabled={spot === all1.length - 1 || order.isPending} onClick={() => shift(1)}>{t('Mais atrás')}</Button></>}<Button small icon={Share2} onClick={() => openShareLink(absolute(`/perfil/${me.handle}?destaque=${edit.id}`), edit.name)}>{t('Partilhar')}</Button></Line>}
        {!story && <Stack gap={12}><Text kind="strong">{t('O teu arquivo')}</Text>{months.length > 1 && <Chips label={t('Mês')} value={when} onChange={setWhen} options={[['', t('Tudo')], ...months.map((m) => [m, m] as const)]} />}<div className="h-arquivo">{shown.map((x) => tile(x, list.includes(x.id), titled(x), () => setIds(list.includes(x.id) ? list.filter((k) => k !== x.id) : [...list, x.id]), list.includes(x.id) ? String(list.indexOf(x.id) + 1) : undefined))}</div>{archive && !archive.length && <Text kind="muted"><Icon as={Star} size={16} /> {t('Ainda não publicaste nenhuma história.')}</Text>}</Stack>}
      </Stack>
    </Dialog>
  );
}
