// Escolher alguém da equipa, para passar trabalho de umas mãos para outras.
import { useGet } from '../../api/queries';
import { t } from '../../lib/i18n';
import { plural } from '../../lib/util';
import { Avatar } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Row, Text } from '../../ui/kit';
import { show } from '../../ui/modal';
import { RowsSkeleton } from '../../ui/Skeleton';

export const FREE = { sim: 'Disponível', ocupado: 'Com muito em mãos', ausente: 'Fora' } as const;
function Pick({ title, but, onPick, onClose }: { title: string; but?: string | undefined; onPick: (id: string) => void; onClose: () => void }) {
  const { data } = useGet('getCrew'), list = data?.people.filter((p) => !p.off && p.person.id !== but);
  return <Dialog title={title} onClose={onClose}>{!list ? <RowsSkeleton /> : list.length ? <ul>{list.map((p) => <Row key={p.person.id} flat lead={<Avatar who={p.person} size={40} presence />} title={p.me ? t('{name} (tu)', { name: p.person.name }) : p.person.name} sub={[t(FREE[p.free]), p.skill, plural(p.cases + p.work, 'coisa em mãos', 'coisas em mãos')].filter(Boolean).join(' · ')} onClick={() => { onClose(); onPick(p.person.id); }} />)}</ul> : <Text kind="muted">{t('Não há mais ninguém na equipa.')}</Text>}</Dialog>;
}
export const pickStaff = (title: string, onPick: (id: string) => void, but?: string) => show((close) => <Pick title={title} but={but} onPick={onPick} onClose={close} />);
