// O que se vive na comunidade, antes das publicações: quem está a falar agora, o que ficou por ler, o próximo encontro e o desafio. A quem ainda não entrou, como é a casa.
import { Activity, AudioLines, CalendarDays, Camera, ChevronDown, DoorOpen, ListChecks, MessageCircle, UserRoundCheck, type LucideIcon } from 'lucide-react';
import { pageOf } from '../../../core/paginas';
import type { EventView, Group } from '../../../core/types';
import { useGet, useGetIf } from '../../api/queries';
import { t } from '../../lib/i18n';
import { firstName, fullDate, plural } from '../../lib/util';
import { Card, Go, Heading, Icon } from '../../ui/controls';
import { Faces } from '../../ui/Faces';
import { Pad, Stack } from '../../ui/kit';
import { call } from '../call-state';
import { INK } from '../ink';
import { readRules } from '../cuidado';
import './vida.css';

/** Em que ponto está a minha resposta, para se ver logo o que falta. */
const standing = (e: EventView) => e.days ? (e.days.some((d) => d.mine) ? t('Já disseste em que dias podes') : t('Falta dizeres em que dias podes')) : { vou: t('Tu vais'), talvez: t('Ficaste de ver'), espera: t('Estás à espera de vaga'), convidado: t('Falta a tua resposta'), nao: '', nada: '' }[e.mine];
const Item = ({ icon, name, say, live, to, run }: { icon: LucideIcon; name: string; say: string; /** Está a acontecer: chama a atenção sem piscar. */ live?: boolean; to?: string; run?: () => void }) => { const inner = <><i><Icon as={icon} size={20} /></i><span><b>{name}</b><small>{say}</small></span></>; return <li data-vivo={live || undefined}>{to ? <Go to={to}>{inner}</Go> : <button type="button" onClick={run}>{inner}</button>}</li>; };
export function Vida({ g, open }: { g: Group; open: (v: 'canais' | 'desafios') => void }) {
  const { data: events } = useGet('getEvents', { group: g.id }), { data: dares } = useGet('getChallenges', { group: g.id }), { data: rooms } = useGetIf(g.joined && !pageOf(g), 'getChannels', { group: g.id });
  const e = events?.filter((k) => !k.cancelled && k.end > Date.now()).sort((a, b) => a.at - b.at)[0], d = dares?.find((k) => !k.over), talking = rooms?.filter((k) => k.kind === 'voz' && k.room) ?? [], unread = rooms?.filter((k) => k.unread > 0 && !k.muted) ?? [], n = unread.reduce((s, k) => s + k.unread, 0), one = unread.length === 1 ? unread[0]! : undefined;
  const moves = [!!g.talks && plural(g.talks, 'conversa ativa hoje', 'conversas ativas hoje'), !!g.joinedWeek && plural(g.joinedWeek, 'pessoa entrou esta semana', 'pessoas entraram esta semana')].filter((k): k is string => !!k);
  if (!e && !d && !talking.length && !n && !moves.length) return null;
  return <ul className="g-vida" style={INK} aria-label={t('O que se passa por cá')}>
    {talking.map((k) => <Item key={k.id} live icon={AudioLines} name={k.name} say={t('Há gente a falar agora. Entra.')} run={() => call({ kind: 'voz', chat: k.id })} />)}
    {n > 0 && <Item icon={MessageCircle} name={plural(n, 'mensagem por ler', 'mensagens por ler')} say={one ? t('No canal {name}', { name: one.name }) : t('Em {n} canais', { n: unread.length })} {...(one ? { to: `/grupos/${g.id}/canais/${one.id}` } : { run: () => open('canais') })} />}
    {moves.length > 0 && <li><div><i><Icon as={Activity} size={20} /></i><span><b>{moves[0]}</b>{moves[1] && <small>{moves[1]}</small>}</span></div></li>}
    {e && <Item icon={CalendarDays} live={!e.days && e.at < Date.now()} name={e.name} say={[!e.days && (e.at < Date.now() ? t('A acontecer agora') : fullDate(e.at)), standing(e) || plural(e.going, 'pessoa vai', 'pessoas vão')].filter(Boolean).join(', ')} to={`/eventos/${e.id}`} />}
    {d && <Item icon={Camera} name={d.title} say={d.mine ? t('Já entraste neste desafio') : t('Desafio até {when}', { when: fullDate(d.until) })} run={() => open('desafios')} />}
  </ul>;
}
/** Para quem está à porta: como se entra, quem cuida da casa e o que lá se combina entre todos. */
export function APorta({ g }: { g: Group }) {
  const { data, error } = useGet('getMembers', { id: g.id }), crew = (error ? undefined : data)?.filter((m) => m.state === 'membro' && m.role !== 'membro').map((m) => m.person) ?? [], page = !!pageOf(g), asks = g.askJoin || g.privacy !== 'publico';
  const [how, why] = page ? [t('Segue-se com um toque'), t('Recebes as novidades. Quem publica é a equipa.')] : g.questions?.length ? [g.questions.length === 1 ? t('Há uma pergunta à entrada') : t('Há {n} perguntas à entrada', { n: g.questions.length }), t('Respondes numa frase e a equipa diz-te se podes entrar.')] : asks ? [t('Alguém te abre a porta'), t('Fazes o pedido e avisamos-te da resposta.')] : [t('A porta está aberta'), t('Entras logo, sem pedir a ninguém.')];
  return <Card label={t('Antes de entrares')}><Pad><Stack gap={8}><Heading>{t('Antes de entrares')}</Heading><ul className="g-porteiro" style={INK}>
    <li><i><Icon as={DoorOpen} size={20} /></i><span><b>{how}</b><small>{why}</small></span></li>
    {crew.length > 0 && <li><Faces who={crew} size={32} of={crew.length} /><span><b>{crew.length === 1 ? t('{name} cuida da casa', { name: firstName(crew[0]!.name) }) : crew.length === 2 ? t('{a} e {b} cuidam da casa', { a: firstName(crew[0]!.name), b: firstName(crew[1]!.name) }) : t('{a}, {b} e mais {n} cuidam da casa', { a: firstName(crew[0]!.name), b: firstName(crew[1]!.name), n: crew.length - 2 })}</b><small>{t('Se tiveres dúvidas, é a quem perguntar.')}</small></span></li>}
    {g.rules.length > 0 && <li><details><summary><i><Icon as={ListChecks} size={20} /></i><span><b>{plural(g.rules.length, 'regra da casa', 'regras da casa')}</b><small>{g.rules[0]}</small></span><Icon as={ChevronDown} size={18} /></summary><ol>{g.rules.map((r, i) => <li key={i}>{r}</li>)}</ol></details></li>}
  </ul></Stack></Pad></Card>;
}
/** As regras leem-se uma vez, antes da primeira publicação. Até lá cabem numa linha. */
export const PorAlinhar = ({ g }: { g: Group }) => <div className="g-alinhar" style={INK}><button type="button" onClick={() => void readRules(g.id)}><i><Icon as={UserRoundCheck} size={20} /></i><span><b>{t('Antes da tua primeira publicação')}</b><small>{g.rules.length === 1 ? t('Lê a regra e aceita.') : t('Lê as {n} regras da casa e diz que alinhas.', { n: g.rules.length })}</small></span><em>{t('Ler')}</em></button></div>;
/** Um só conselho de cada vez a quem cuida da casa, e com o gesto ao lado. */
export function Conselho({ g, meet, open }: { g: Group; meet: () => void; open: (v: 'canais' | 'membros') => void }) {
  const quiet = !!g.latest && Date.now() - g.latest.at > 30 * 864e5, page = !!pageOf(g);
  const tip: [LucideIcon, string, string, string, () => void] | undefined = quiet ? [CalendarDays, t('Já passou um mês sem publicações'), t('Um encontro costuma pôr a conversa a andar.'), t('Combinar'), meet]
    : g.helpers === 1 && g.members > 4 ? [UserRoundCheck, t('Só tu tratas deste espaço'), t('Escolhe nos membros quem te possa dar uma mão.'), t('Ver'), () => open('membros')]
      : g.members >= 200 && !page && g.joined ? [MessageCircle, t('Já são muitos à mesma mesa'), t('Canais por assunto deixam as conversas respirar.'), t('Ver'), () => open('canais')] : undefined;
  if (!tip) return null; const [icon, name, say, act, run] = tip;
  return <div className="g-alinhar" data-calmo="" style={INK}><button type="button" onClick={run}><i><Icon as={icon} size={20} /></i><span><b>{name}</b><small>{say}</small></span><em>{act}</em></button></div>;
}
