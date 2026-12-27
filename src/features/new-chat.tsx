// Começar uma conversa: tocar na cara de alguém abre-a logo. O resto fica nos quatro atalhos de cima.
import { Link2, Lock, Megaphone, Search, UsersRound, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { Person } from '../../core/types';
import { rpc } from '../api/backend';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { fold } from '../lib/util';
import { Avatar, Button, Empty, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { ask } from '../ui/ask';
import { Row, SearchField, Stack, Text } from '../ui/kit';
import { toast } from '../ui/toast';
import { openVanish } from './chat-extras';
import { pickPeople } from './pick';
import { openCallLinks } from './PlannedCalls';

const oops = (e: Error) => toast(e.message);
export function NewChat({ go, onClose }: { go: (id: string) => void; onClose: () => void }) {
  const navigate = useNavigate(), { data } = useGet('getPeople'), [q, setQ] = useState(''), f = fold(q.trim()), friends = data?.filter((p) => p.friendship === 'amigo').sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name, 'pt')), list = friends?.filter((p) => fold(`${p.name} ${p.handle}`).includes(f));
  const open = (p: Person) => void rpc('openChat', { who: p.id }).then((r) => { onClose(); go(r.id); }, oops);
  const secret = () => pickPeople({ title: t('Conversa secreta com'), yes: t('Abrir'), max: 1, min: 1, onDone: (ids) => void rpc('openChat', { who: ids[0]!, secret: true }).then((r) => { go(r.id); openVanish(r.id, 0, true); }, oops) });
  const many = (kind: 'conversa' | 'difusao') => pickPeople({ title: kind === 'difusao' ? t('Quem recebe') : t('Quem entra'), yes: t('Continuar'), min: 1, hint: kind === 'difusao' ? t('Só quem administra escreve.') : t('Até 256 pessoas, todas escrevem.'), onDone: async (people) => { const name = await ask({ title: kind === 'difusao' ? t('Nome do canal') : t('Nome do grupo'), field: { label: t('Nome'), max: 60, min: 1 }, yes: t('Criar') }); if (name) void rpc('createChat', { name, people, kind }).then((r) => go(r.id), oops); } });
  const ways: [LucideIcon, string, () => void][] = [[UsersRound, t('Grupo'), () => many('conversa')], [Megaphone, t('Canal'), () => many('difusao')], [Link2, t('Ligação'), openCallLinks], [Lock, t('Secreta'), secret]];
  return <Dialog title={t('Nova conversa')} onClose={onClose}><Stack gap={16}>
    <SearchField label={t('Com quem queres falar?')} value={q} onChange={setQ} />
    {!f && <div className="x-gestos">{ways.map(([icon, name, run]) => <button key={name} type="button" onClick={() => { onClose(); run(); }}><span><Icon as={icon} /></span>{name}</button>)}</div>}
    {friends && !friends.length ? <Empty icon={UsersRound} title={t('Ainda não tens cá amigos')}>{t('Assim que juntares amigos, aparecem nesta lista.')}</Empty> : list && !list.length ? <Stack gap={12}><Text kind="muted">{t('Não tens nenhum amigo com esse nome.')}</Text><div><Button icon={Search} onClick={() => { onClose(); void navigate(`/pesquisa?q=${encodeURIComponent(q.trim())}`); }}>{t('Procurar em todo o Lusorae')}</Button></div></Stack> : <ul>{list?.map((p) => <Row key={p.id} flat lead={<Avatar who={p} size={48} presence />} title={p.name} sub={p.online ? t('Está por cá') : [p.work, p.city].filter(Boolean).join(', ') || `@${p.handle}`} onClick={() => open(p)} />)}</ul>}
  </Stack></Dialog>;
}
