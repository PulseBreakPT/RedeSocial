// Entrar e sair de uma comunidade ou página.
import { Check, Clock, Coffee, DoorOpen, MessageCircle, UsersRound } from 'lucide-react';
import { pageOf } from '../../core/paginas';
import type { Group } from '../../core/types';
import { rpc } from '../api/backend';
import { useDo } from '../api/queries';
import { t } from '../lib/i18n';
import { ask } from '../ui/ask';
import { Button } from '../ui/controls';
import { Menu, type Items } from '../ui/kit';
import { toast } from '../ui/toast';

export function useLeave(group: Group | undefined, gone?: () => void) {
  const leave = useDo('leaveGroup', { also: ['posts', 'chats'] }), last = group?.role === 'dono' && group.members < 2;
  return async () => { if (group && (!group.joined || await ask({ title: t('Sair de {name}?', { name: group.name }), text: last ? t('Não está cá mais ninguém: ao saíres, a comunidade é apagada com tudo o que tem.') : group.role === 'dono' ? t('Passa a cuidar dela quem cá estiver com mais responsabilidade ou há mais tempo.') : group.privacy === 'publico' ? undefined : t('Para voltares, alguém tem de te aceitar outra vez.'), bad: true, yes: last ? t('Sair e apagar') : t('Sair') }))) leave.mutate({ id: group.id }, { onSuccess: () => { if (last) gone?.(); } }); };
}
export function JoinButton({ group, small, more }: { group: Group; small?: boolean; /** O que se pode fazer estando dentro, antes de sair. */ more?: Items }) {
  const join = useDo('joinGroup', { also: ['posts', 'chats'], done: (r) => { if (r.state === 'pedido') toast(t('Pedido enviado. Avisamos-te assim que houver resposta.')); else void rpc('getGroup', { id: group.id }).then((g) => (g.joined ? import('./group-extras').then((m) => m.openWelcome(g)) : undefined)).catch(() => undefined); } }), out = useLeave(group), at = `/grupos/${group.id}?ver=`;
  if (group.state === 'banido') return null;
  if (group.joined) return <Menu label={group.name} trigger={(open, on) => <Button small={small} icon={Check} aria-haspopup="menu" aria-expanded={on} onClick={open}>{pageOf(group) ? t('A seguir') : t('És membro')}</Button>} items={[...(more ?? [!pageOf(group) && { label: t('Canais'), icon: MessageCircle, to: `${at}canais` }, { label: t('Encontros'), icon: Coffee, to: `${at}eventos` }, { label: t('Quem cá está'), icon: UsersRound, to: `${at}membros` }]), { label: pageOf(group) ? t('Deixar de seguir') : t('Sair da comunidade'), icon: DoorOpen, danger: true, run: () => void out() }]} />;
  return <Button small={small} variant={group.state === 'pedido' ? 'secondary' : group.state === 'convidado' ? 'yes' : 'primary'} icon={group.state === 'pedido' ? Clock : undefined} disabled={join.isPending} onClick={() => { const list = group.questions ?? []; if (group.state === 'pedido') return void out(); if (!list.length || group.state === 'convidado') return join.mutate({ id: group.id }); void import('./comunidade/Perguntas').then((m) => m.openQuestions(list, group.name, (answers) => join.mutate({ id: group.id, answers })), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.'))); }}>{group.state === 'pedido' ? t('Cancelar pedido') : group.state === 'convidado' ? t('Aceitar convite') : group.askJoin || group.privacy !== 'publico' ? t('Pedir para entrar') : pageOf(group) ? t('Seguir') : t('Juntar-me')}</Button>;
}
