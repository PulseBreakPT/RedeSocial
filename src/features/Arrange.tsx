// Pôr as publicações do perfil pela ordem que se quiser. O que se publicar depois aparece antes destas.
import * as stylex from '@stylexjs/stylex';
import { ArrowUpToLine, EllipsisVertical, GripVertical, Pin } from 'lucide-react';
import { useState } from 'react';
import type { Post } from '../../core/types';
import { useDo, useMe, usePages } from '../api/queries';
import { t } from '../lib/i18n';
import { ago, clip } from '../lib/util';
import { c } from '../theme/tokens.stylex';
import { Button, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Menu, Stack, Text } from '../ui/kit';
import { placed, useReorder } from '../ui/reorder';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';
import { dragRow } from './Customise';

const s = stylex.create({ row: { minHeight: 60 }, text: { flexGrow: 1, minWidth: 0, fontSize: 16, lineHeight: 1.35 }, line: { display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 }, sub: { display: 'flex', alignItems: 'center', gap: 4, color: c.muted, fontSize: 13 } });
const name = (p: Post) => clip((p.repostOf ? t('Republicaste {name}', { name: p.repostOf.author.name }) : p.text || p.words?.lines.join(' ') || p.poll?.options.map((o) => o.label).join(' · ') || t(p.media.length ? 'Fotografia ou vídeo' : 'Publicação')).replace(/\s+/g, ' '), 90);
export function Arrange({ onClose }: { onClose: () => void }) {
  const me = useMe(), q = usePages('getPosts', { author: me.id, show: 'tudo' }), all = q.data?.pages.flatMap((p) => p.items), pins = all?.filter((p) => p.pinned) ?? [], base = all?.filter((p) => !p.pinned) ?? [], [mine, setMine] = useState<string[]>([]);
  // O que já mexi fica como deixei; as páginas que vão chegando juntam-se no fim.
  const byId = new Map(base.map((p) => [p.id, p])), order = [...mine.filter((k) => byId.has(k)), ...base.map((p) => p.id).filter((k) => !mine.includes(k))], { box, grip, move } = useReorder(order, (k, to) => setMine(placed(order, k, to))), save = useDo('orderPosts', { also: ['me', 'people'], done: (_, i) => { toast(i.ids.length ? t('Está feito, o teu perfil fica por esta ordem.') : t('Voltou à ordem por data.')); onClose(); } });
  return <Dialog title={t('Ordenar o perfil')} onClose={onClose} foot={<>{me.ordered && <Button variant="text" disabled={save.isPending} onClick={() => save.mutate({ ids: [] })}>{t('Voltar à ordem por data')}</Button>}<Button variant="primary" disabled={!mine.length || save.isPending} onClick={() => save.mutate({ ids: order })}>{t('Guardar a ordem')}</Button></>}>
    <Stack gap={12}><Text kind="muted">{t('Arrasta pela pega, ou usa as setas do teclado. O que publicares a seguir aparece por cima.')}</Text>
      {!all ? <RowsSkeleton /> : <>{pins.map((p) => <div key={p.id} {...stylex.props(dragRow.row, s.row)}><span {...stylex.props(dragRow.grip)} style={{ cursor: 'default' }}><Icon as={Pin} size={17} /></span><span {...stylex.props(s.text)}><span {...stylex.props(s.line)}>{name(p)}</span><span {...stylex.props(s.sub)}>{t('Fixada: fica sempre em cima')}</span></span></div>)}
        <div ref={box}>{order.map((k, i) => { const p = byId.get(k)!, label = name(p); return <div key={k} {...stylex.props(dragRow.row, s.row)}><button type="button" aria-label={t('Arrastar {name}', { name: label })} {...grip(k)} {...stylex.props(dragRow.grip)}><Icon as={GripVertical} size={18} /></button><span {...stylex.props(s.text)}><span {...stylex.props(s.line)}>{label}</span><span {...stylex.props(s.sub)}>{ago(p.at)}</span></span><Menu label={t('Mover {name}', { name: label })} icon={EllipsisVertical} items={[i > 0 && { label: t('Pôr em primeiro'), icon: ArrowUpToLine, run: () => move(k, 0) }, i > 0 && { label: t('Subir'), run: () => move(k, i - 1) }, i < order.length - 1 && { label: t('Descer'), run: () => move(k, i + 1) }]} /></div>; })}</div>
        {q.hasNextPage && <Button disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>{t('Mostrar as mais antigas')}</Button>}</>}
    </Stack>
  </Dialog>;
}
