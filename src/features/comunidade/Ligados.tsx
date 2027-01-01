// Grupos de conversa ligados à comunidade: quem é de cá vê-os e entra; a equipa diz que sim ou que não aos que pedem.
import { Link2Off, Lock } from 'lucide-react';
import { useNavigate } from 'react-router';
import type { Group } from '../../../core/types';
import { useDo, useGet } from '../../api/queries';
import { t } from '../../lib/i18n';
import { plural } from '../../lib/util';
import { ask } from '../../ui/ask';
import { Avatar, Button, Go, Icon } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Menu, Row, Text } from '../../ui/kit';
import { show } from '../../ui/modal';
import { RowsSkeleton } from '../../ui/Skeleton';
import { toast } from '../../ui/toast';
import { INK } from '../ink';
import './gestao.css';

export default function Ligados({ g }: { g: Group }) {
  const { data } = useGet('getClubChats', { group: g.id }), go = useNavigate(), lead = !!g.role && g.role !== 'membro', reply = useDo('answerClub'), enter = useDo('enterClub', { done: (r) => { if (r.waiting) toast(t('Pedido enviado. Avisamos-te quando te deixarem entrar.')); else void go(`/mensagens/${r.id}`); } });
  if (!data?.length) return null;
  const off = async (id: string, name: string) => { if (await ask({ title: t('Desligar {name} da comunidade?', { name }), text: t('O grupo continua a existir com quem já lá está. Só deixa de aparecer aqui.'), yes: t('Desligar') })) reply.mutate({ group: g.id, chat: id, on: false }); };
  return <section className="g-ligados" style={INK} aria-label={t('Grupos ligados')}><span className="s-titulo">{t('Grupos ligados')}</span><ul>{data.map((c) => { const inner = <><Avatar who={c} size={40} square /><span><b>{c.name}{c.ask && c.mine !== 'dentro' && <Icon as={Lock} size={13} />}</b><small>{c.state === 'pedido' ? t('{name} pediu para o ligar', { name: c.by?.name ?? t('Alguém') }) : [plural(c.members, 'pessoa', 'pessoas'), c.friends[0] && (c.friends.length > 1 ? t('com {name} e mais amigos', { name: c.friends[0].name.split(' ')[0]! }) : t('com {name}', { name: c.friends[0].name.split(' ')[0]! }))].filter(Boolean).join(', ')}</small></span></>; return <li key={c.id}>{c.mine === 'dentro' ? <Go to={`/mensagens/${c.id}`}>{inner}</Go> : <div>{inner}</div>}
    {c.state === 'pedido' ? <div><Button small variant="yes" disabled={reply.isPending} onClick={() => reply.mutate({ group: g.id, chat: c.id, on: true })}>{t('Aceitar')}</Button><Button small disabled={reply.isPending} onClick={() => reply.mutate({ group: g.id, chat: c.id, on: false })}>{t('Recusar')}</Button></div> : <div>{c.mine === 'pedido' ? <Text as="span" kind="small">{t('À espera')}</Text> : c.mine === 'fora' && <Button small disabled={enter.isPending} onClick={() => enter.mutate({ chat: c.id })}>{c.ask ? t('Pedir para entrar') : t('Entrar')}</Button>}{lead && <Menu label={t('Opções de {name}', { name: c.name })} size={16} items={[{ label: t('Desligar da comunidade'), icon: Link2Off, run: () => void off(c.id, c.name) }]} />}</div>}</li>; })}</ul></section>;
}
/** Quem administra um grupo escolhe a que comunidade o liga. */
function Choose({ chat, onClose }: { chat: string; onClose: () => void }) {
  const { data } = useGet('getGroups'), mine = data?.filter((g) => g.joined && !g.circle && !g.frozen), link = useDo('linkChat', { also: ['chats'], done: (r) => { toast(r.state === 'ligado' ? t('O grupo ficou ligado.') : t('Pedido enviado. A equipa da comunidade é que decide.')); onClose(); } });
  return <Dialog title={t('Ligar a uma comunidade')} onClose={onClose}><Text kind="muted">{t('Quem é da comunidade passa a ver o nome do grupo e quantos são, e pode entrar. Não vê as mensagens antes disso.')}</Text>{!mine ? <RowsSkeleton /> : !mine.length ? <Text>{t('Ainda não fazes parte de nenhuma comunidade.')}</Text> : <ul>{mine.map((g) => <Row key={g.id} flat lead={<Avatar who={g} size={40} square />} title={g.name} sub={plural(g.members, 'membro', 'membros')}><Button small variant="primary" disabled={link.isPending} onClick={() => link.mutate({ id: chat, group: g.id })}>{t('Ligar')}</Button></Row>)}</ul>}</Dialog>;
}
export const openClubs = (chat: string) => show((close) => <Choose chat={chat} onClose={close} />);
export async function leaveClub(chat: string, club: { name: string; state: 'pedido' | 'ligado' }, run: (i: { id: string }) => void) { if (await ask(club.state === 'pedido' ? { title: t('Retirar o pedido a {name}?', { name: club.name }), yes: t('Retirar') } : { title: t('Desligar de {name}?', { name: club.name }), text: t('Quem já está no grupo continua cá. Deixa de aparecer na comunidade.'), yes: t('Desligar') })) run({ id: chat }); }
