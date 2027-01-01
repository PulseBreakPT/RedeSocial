// O dia numa fila: quem te respondeu, o que tens por ver e por responder. Sem nada para contar, não aparece.
import { Cake, CalendarDays, CircleHelp, CirclePlay, Eye, MapPin, UserRoundPlus, UsersRound, type LucideIcon } from 'lucide-react';
import { isValidElement, type ReactNode } from 'react';
import { useGet, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { Go, Icon } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { INK } from './ink';
import './pulso.css';
import { openReels, openStoriesOf } from './Stories';

export function Pulso() {
  const me = useMe(), { data: p } = useGet('getPulse'), { data: reels } = useGet('getReels', {}), { data: groups } = useGet('getGroups'), { data: events } = useGet('getEvents', { when: 'futuros' }), { data: births } = useGet('getBirthdays');
  // Espera por tudo, para a fila não ir crescendo à frente de quem lê.
  if (!p || !reels || !groups || !events || !births) return null;
  const waiting = reels.filter((r) => r.author.id !== me.id && !r.seen), stories = waiting.reduce((n, r) => n + r.stories.filter((s) => !s.seen).length, 0), clubs = groups.filter((g) => g.joined && !!g.fresh), asks = events.filter((e) => e.mine === 'convidado' && !e.cancelled).length, today = births.filter((b) => b.days === 0 && !b.wished);
  const list: [string, LucideIcon | ReactNode, string, string | (() => void)][] = [];
  const add = (key: string, mark: LucideIcon | ReactNode, text: string, to: string | (() => void)) => list.push([key, mark, text, to]);
  if (p.replied) add('respostas', <Faces who={p.replied.who} />, plural(p.replied.n, 'pessoa respondeu-te hoje', 'pessoas responderam-te hoje'), '/notificacoes');
  if (asks) add('convites', CalendarDays, plural(asks, 'convite por responder', 'convites por responder'), '/eventos?ver=convites');
  if (today.length) add('anos', Cake, plural(today.length, 'amigo faz anos hoje', 'amigos fazem anos hoje'), '/aniversarios');
  if (stories) add('historias', CirclePlay, plural(stories, 'história por ver', 'histórias por ver'), () => openReels(waiting));
  if (clubs.length) add('comunidades', UsersRound, plural(clubs.length, 'comunidade com novidades', 'comunidades com novidades'), clubs.length === 1 ? `/grupos/${clubs[0]!.id}` : '/grupos');
  if (p.daily) add('pergunta', CircleHelp, plural(p.daily.n, 'amigo teu respondeu à pergunta do dia', 'amigos teus responderam à pergunta do dia'), '/pergunta');
  if (p.story) add('minha', Eye, [plural(p.story.views, 'pessoa viu a tua história', 'pessoas viram a tua história'), p.story.reactions > 0 && plural(p.story.reactions, 'reação', 'reações')].filter(Boolean).join(' · '), () => openStoriesOf(me.id));
  if (p.came) add('chegadas', UserRoundPlus, plural(p.came.n, 'amigo teu chegou esta semana', 'amigos teus chegaram esta semana'), '/amigos');
  if (p.local) add('terra', MapPin, t('{n} pessoas falam de #{tag} em {city}', { n: p.local.n, tag: p.local.tag, city: p.local.city }), `/etiqueta/${encodeURIComponent(p.local.tag)}`);
  if (!list.length) return null;
  return <ul className="u-fila" style={INK} aria-label={t('O teu dia no Lusorae')}>{list.map(([key, mark, text, to]) => { const inner = <>{isValidElement(mark) ? mark : <Icon as={mark as LucideIcon} size={18} />}{text}</>; return <li key={key}>{typeof to === 'string' ? <Go to={to}>{inner}</Go> : <button type="button" onClick={to}>{inner}</button>}</li>; })}</ul>;
}
