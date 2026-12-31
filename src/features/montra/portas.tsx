import { CalendarDays, Clapperboard, ClipboardList, Compass, MessageCircle, MessagesSquare, Scale, UserRound, UsersRound, type LucideIcon } from 'lucide-react';
import { hasStaffPermission } from '../../../core/staffAccess';
import { useMe } from '../../api/queries';
import { t } from '../../lib/i18n';
import { Go, Icon } from '../../ui/controls';
import { ADMIN_SECTIONS, adminHref } from '../admin/sections';
import { Panel } from '../admin/kit';
import { Board } from './pecas';
import './momentos.css';

const HOME: [string, string, string, LucideIcon][] = [['/explorar', 'Explorar', 'O que se anda a contar', Compass], ['/amigos', 'Amigos', 'Quem já cá está', UserRound], ['/mensagens', 'Mensagens', 'As tuas conversas', MessageCircle], ['/grupos', 'Comunidades', 'Gente com o mesmo gosto', UsersRound], ['/eventos', 'Eventos', 'O que está combinado', CalendarDays], ['/videos', 'Vídeos', 'Um a seguir ao outro', Clapperboard]];
/** Os sítios principais, para quem se perdeu. */
export const Sitios = () => <Board title={t('Talvez procures isto')}><nav className="m-corpo" aria-label={t('Sítios principais')}><div className="m-portas">{HOME.map(([to, name, sub, icon]) => <Go key={to} to={to}><i><Icon as={icon} size={20} /></i><span><b>{t(name)}</b><small>{t(sub)}</small></span></Go>)}</div></nav></Board>;

const STEPS: [LucideIcon, string, string][] = [[ClipboardList, 'Ler o caso todo', 'O que foi denunciado, o contexto e o que já se decidiu antes.'], [Scale, 'Comparar com as regras', 'Só conta o que está escrito. Na dúvida, pede outra opinião.'], [MessagesSquare, 'Explicar a decisão', 'Quem recebe percebe o motivo e fica a saber que pode recorrer.']];
/** Como se decide, à vista enquanto a fila está vazia. */
export const Passos = () => <Board title={t('Como se trata de um caso')}><ol className="m-corpo m-passos">{STEPS.map(([icon, name, text]) => <li key={name}><i aria-hidden><Icon as={icon} size={20} /></i><span><b>{t(name)}</b><small>{t(text)}</small></span></li>)}</ol></Board>;

const QUICK = ['denuncias', 'contas', 'comunidades', 'alertas', 'tarefas', 'registo'];
/** As secções mais usadas da administração, só as que esta pessoa pode abrir. */
export function AtalhosDaEquipa() {
  const me = useMe(), list = QUICK.flatMap((id) => ADMIN_SECTIONS.find((k) => k.id === id && hasStaffPermission(me, k.permission)) ?? []);
  return list.length > 1 && <Panel title={t('Ir direto a')}><div className="m-portas m-portas-tres">{list.map((k) => <Go key={k.id} to={adminHref(k.id)}><i><Icon as={k.icon} size={20} /></i><span><b>{t(k.label)}</b><small>{t(k.description)}</small></span></Go>)}</div></Panel>;
}
