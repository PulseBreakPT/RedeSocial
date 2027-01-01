// O que só faz sentido dentro de uma comunidade: publicar também noutras e, para a equipa, deixar a repetir-se.
import { Repeat, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { pageOf } from '../../../core/paginas';
import { RECUR, type Recur } from '../../../core/types';
import { useGet } from '../../api/queries';
import { t } from '../../lib/i18n';
import { Avatar, Button, Icon } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { CheckRow, Line, Select, Stack, Text } from '../../ui/kit';
import { show } from '../../ui/modal';
import { RowsSkeleton } from '../../ui/Skeleton';
import { EVERY } from '../comunidade/ritmo';

export type Place = { id: string; name: string };
function Places({ here, value, onDone, onClose }: { here: string; value: Place[]; onDone: (v: Place[]) => void; onClose: () => void }) {
  const { data } = useGet('getGroups'), [on, setOn] = useState(value), list = data?.filter((g) => g.joined && g.id !== here && !g.circle && !g.hush && (!g.frozen || g.pause) && (!pageOf(g) || (g.role && g.role !== 'membro')));
  return <Dialog title={t('Publicar também em…')} onClose={onClose} foot={<Button variant="primary" onClick={() => { onDone(on); onClose(); }}>{on.length ? t('Escolher ({n})', { n: on.length }) : t('Só nesta')}</Button>}><Stack><Text kind="muted">{t('Cada comunidade fica com a sua publicação, com as regras e os comentários dela. Quem está em várias só a vê uma vez no Início.')}</Text>{!list ? <RowsSkeleton /> : list.length ? <div>{list.map((g) => <CheckRow key={g.id} label={<Line gap={8}><Avatar who={g} size={32} square />{g.name}</Line>} {...(g.askPost && { hint: t('A equipa aprova antes de aparecer') })} checked={on.some((k) => k.id === g.id)} onChange={(v) => setOn(v ? [...on, { id: g.id, name: g.name }].slice(0, 9) : on.filter((k) => k.id !== g.id))} />)}</div> : <Text>{t('Não estás em mais nenhuma comunidade onde possas publicar.')}</Text>}</Stack></Dialog>;
}
export const Also = ({ here, value, onChange }: { here: string; value: Place[]; onChange: (v: Place[]) => void }) => <div className="j-linha"><i className="x-tijolo"><Icon as={UsersRound} size={20} /></i><span><b>{t('Noutras comunidades')}</b><small>{value.length ? value.map((k) => k.name).join(', ') : t('Sai só nesta')}</small></span><Button small onClick={() => show((close) => <Places here={here} value={value} onDone={onChange} onClose={close} />)}>{value.length ? t('Mudar') : t('Escolher')}</Button></div>;
export const Again = ({ value, onChange }: { value: Recur | ''; onChange: (v: Recur | '') => void }) => <div className="j-linha"><i className="x-tijolo"><Icon as={Repeat} size={20} /></i><span><b>{t('Repetir')}</b><small>{value ? t('A seguinte marca-se quando esta sair') : t('Sai uma vez só')}</small></span><Select compact label={t('Repetir')} value={value} onChange={onChange} options={[['', t('Nunca')], ...RECUR.map((k) => [k, t(EVERY[k])] as const)]} /></div>;
