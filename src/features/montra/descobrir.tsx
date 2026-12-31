import { CalendarDays, Coffee, Footprints, MapPin, MessagesSquare, Music, Search, Shuffle, UsersRound, Utensils, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { Group } from '../../../core/types';
import { useGet, usePages } from '../../api/queries';
import { t } from '../../lib/i18n';
import { ago, firstName, plural } from '../../lib/util';
import { Avatar, Button, Go, Icon } from '../../ui/controls';
import { openComposer } from '../../layout/composer-state';
import { openPlan } from '../gather';
import { paper } from '../paper';
import { Quoted } from '../Quoted';
import { Board } from './pecas';

/** Uma pessoa, uma comunidade e um encontro tirados à sorte. «Outra vez» troca os três. */
export function Sorte() {
  const { data: people } = useGet('suggestPeople'), { data: groups } = useGet('getGroups'), { data: events } = useGet('getEvents', { when: 'futuros' }), [seed, roll] = useState(() => Math.floor(Math.random() * 997));
  const at = <V,>(l: V[] | undefined, k: number) => (l?.length ? l[(seed + k) % l.length] : undefined), p = at(people, 0), g = at(groups?.filter((k) => !k.joined && !k.circle && k.state === 'fora'), 1), e = at(events?.filter((k) => !k.cancelled), 2);
  if ([p, g, e].filter(Boolean).length < 2) return null;
  return <Board title={t('À sorte')} hint={t('Para sair do costume e conhecer coisas novas.')} action={<Button small icon={Shuffle} onClick={() => roll(seed + 1)}>{t('Outra vez')}</Button>}><div className="m-corpo"><div className="m-sorte" aria-live="polite">
    {p && <Go to={`/perfil/${p.handle}`} data-mar="capa" className={paper(p.tone).paper}><Avatar who={p} size={64} /><em>{t('Pessoa')}</em><b>{p.name}</b><small>{[p.work, p.city].filter(Boolean).join(', ') || `@${p.handle}`}</small></Go>}
    {g && <Go to={`/grupos/${g.id}`} data-mar="capa" className={paper(g.tone).paper}><Avatar who={g} size={64} square /><em>{t('Comunidade')}</em><b>{g.name}</b><small>{plural(g.members, 'membro', 'membros')}</small></Go>}
    {e && <Go to={`/eventos/${e.id}`} data-mar="capa" className={paper(e.tone).paper}><span><Icon as={CalendarDays} size={40} /></span><em>{t('Encontro')}</em><b>{e.name}</b><small>{new Date(e.at).toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' })}</small></Go>}
  </div></div></Board>;
}
/** A última coisa dita em cada comunidade minha, como quem espreita à porta. */
export function Conversas({ list }: { list: Group[] }) {
  const said = list.filter((g) => g.joined && g.latest?.text).sort((a, b) => b.latest!.at - a.latest!.at).slice(0, 8);
  return said.length > 1 && <Board title={t('O que se anda a dizer')}><ul className="m-fila">{said.map((g) => <li key={g.id}><Go to={`/p/${g.latest!.id}`} className="m-cartao"><span className="m-quem"><Avatar who={g} size={40} square /><span><b>{g.name}</b><small className="m-uma">{firstName(g.latest!.who.name)}, {ago(g.latest!.at).toLowerCase()}</small></span></span><span className="m-fala"><span>{g.latest!.text}</span></span></Go></li>)}</ul></Board>;
}
const PLANS: [string, string, LucideIcon, string][] = [['Café', 'Um café ao fim da tarde', Coffee, 'Uma hora chega'], ['Jantar', 'Jantar cá em casa', Utensils, 'Cada um leva uma coisa'], ['Passeio', 'Uma caminhada', Footprints, 'De manhã, com calma'], ['Jogos', 'Noite de jogos', MessagesSquare, 'Cartas ou tabuleiro'], ['Música', 'Ouvir música ao vivo', Music, 'Há sempre qualquer coisa']];
/** Ideias para juntar gente: um toque abre o convite já começado. */
export const Ideias = () => <Board title={t('E se combinassem?')} hint={t('Escolhe uma ideia. Depois dizes quem, quando e onde.')}><div className="m-corpo"><div className="m-portas">{PLANS.map(([what, name, icon, sub]) => <button key={what} type="button" onClick={() => openPlan({ what: t(what) })}><i><Icon as={icon} size={20} /></i><span><b>{t(name)}</b><small>{t(sub)}</small></span></button>)}</div></div></Board>;
const TALK = ['O que te fez rir esta semana?', 'Que sítio da tua terra mostrarias a toda a gente?', 'O que andas a ouvir em repetição?', 'A melhor coisa que comeste ultimamente?', 'Um conselho que nunca esqueceste?', 'O que gostavas de aprender este ano?', 'Quem merece um obrigado teu hoje?', 'Um cheiro que te leva à infância?', 'Que livro ou filme emprestavas a um amigo?'];
/** Perguntas para quem quer contar alguma coisa e não sabe por onde começar. */
export function Contar() {
  const [n, next] = useState(() => Math.floor(Math.random() * 3)), list = [0, 1, 2].map((k) => TALK[(n * 3 + k) % TALK.length]!);
  return <Board title={t('Sem saber o que contar?')} hint={t('Escolhe uma pergunta e responde à tua maneira.')} action={<Button small variant="text" icon={Shuffle} onClick={() => next(n + 1)}>{t('Outras')}</Button>}><div className="m-corpo"><div className="m-frases">{list.map((k) => <button key={k} type="button" onClick={() => openComposer('texto', { text: `${t(k)}\n\n` })}>{t(k)}</button>)}</div></div></Board>;
}
/** Maneiras de procurar que muita gente não sabe que existem. */
export function Portas({ ask }: { ask: (q: string) => void }) {
  const city = useGet('getMe').data?.city, { data: trends } = useGet('getTrends'), top = trends?.[0]?.tag;
  const list: [LucideIcon, string, string, string][] = [[UsersRound, t('Gente da tua terra'), city || t('Diz a localidade'), city || 'Lisboa'], [Utensils, t('Jantares e petiscos'), t('Encontros à mesa'), 'jantar'], [Music, t('Música'), t('Concertos e quem os faz'), 'música'], [MapPin, t('Passeios'), t('Sítios de que se fala'), 'passeio'], ...(top ? [[Search, `#${top}`, t('O que mais se comenta'), `#${top}`] as [LucideIcon, string, string, string]] : [])];
  return <Board title={t('Por onde começar')}><div className="m-corpo"><div className="m-portas">{list.map(([icon, name, sub, q]) => <button key={name} type="button" onClick={() => ask(q)}><i><Icon as={icon} size={20} /></i><span><b className="m-uma">{name}</b><small className="m-uma">{sub}</small></span></button>)}</div></div></Board>;
}
/** Uma coisa guardada, tirada à sorte, para o que se guarda não ficar esquecido. */
export function Relembra() {
  const { data } = usePages('getPosts', { show: 'guardadas' }), [n, next] = useState(() => Math.floor(Math.random() * 997)), list = data?.pages.flatMap((p) => p.items) ?? [], post = list[n % list.length];
  return post && list.length > 2 && <Board title={t('Ainda te lembras disto?')} action={<Button small icon={Shuffle} onClick={() => next(n + 1)}>{t('Outra')}</Button>}><div className="m-corpo" aria-live="polite"><Quoted post={post} /></div></Board>;
}
