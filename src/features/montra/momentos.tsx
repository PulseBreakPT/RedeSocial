// O que cada página de dentro tem só seu: a publicação, a etiqueta, o som, a pergunta, os dois, o encontro, os diretos e a gestão.
import { AudioLines, BellRing, Camera, Check, Clapperboard, Hourglass, Images, Lightbulb, MessageCircleQuestion, Radio, Send, type LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router';
import type { EventView, Group, Person, Post } from '../../../core/types';
import { useGet, useMe } from '../../api/queries';
import { openComposer } from '../../layout/composer-state';
import { locale, t } from '../../lib/i18n';
import { plural } from '../../lib/util';
import { Avatar, Button, Card, Icon } from '../../ui/controls';
import { INK } from '../ink';
import { openAlbum } from '../Albums';
import { openPlan } from '../gather';
import { pickPeople } from '../pick';
import { FaceRail } from '../social';
import { useSay } from './gente';
import { Board, Ring } from './pecas';
import './momentos.css';

const DAY = 864e5, dated = (at: number) => new Date(at).toLocaleDateString(locale, { day: 'numeric', month: 'long', ...(Math.abs(at - Date.now()) > 300 * DAY && { year: 'numeric' }) });
type Door = { icon: LucideIcon; name: string; sub: string; run: () => void };
const Doors = ({ list }: { list: Door[] }) => <div className="m-corpo"><div className="m-portas">{list.map((k) => <button key={k.name} type="button" onClick={k.run}><i><Icon as={k.icon} size={20} /></i><span><b>{k.name}</b><small>{k.sub}</small></span></button>)}</div></div>;

/** Quem entrou na conversa de uma publicação, e quantas vezes falou. */
export function NaConversa({ post }: { post: Post }) {
  const { data } = useGet('getComments', { post: post.id, sort: 'melhores' }), by = new Map<string, { who: Person; n: number }>();
  for (const k of data ?? []) if (!k.hidden && k.author.id !== post.author.id) by.set(k.author.id, { who: k.author, n: (by.get(k.author.id)?.n ?? 0) + 1 });
  return by.size > 1 && <FaceRail title={t('Quem entrou na conversa')} people={[...by.values()].sort((a, b) => b.n - a.n).slice(0, 12).map((k) => k.who)} say={(p) => plural(by.get(p.id)!.n, 'comentário', 'comentários')} />;
}
/** Escrever sobre uma etiqueta. O texto fica começado e nada segue sozinho. */
export function Pegar({ tag }: { tag: string }) {
  const me = useMe(), write = (text: string) => openComposer('texto', { text });
  return <Card label={t('Escrever sobre #{tag}', { tag })}><div className="m-diz" style={INK}><div><Avatar who={me} size={48} /><button type="button" onClick={() => write(`#${tag} `)}>{t('Escreve sobre #{tag}', { tag })}</button></div><ul>{([
    [MessageCircleQuestion, t('Pergunta'), t('Quem percebe disto? Preciso de ajuda com… #{tag}', { tag })], [Lightbulb, t('Dica'), t('Uma coisa que aprendi: … #{tag}', { tag })], [Camera, t('Fotografia'), t('Olhem só: … #{tag}', { tag })],
  ] as const).map(([icon, name, text]) => <li key={name}><button type="button" onClick={() => write(text)}><Icon as={icon} size={20} />{name}</button></li>)}</ul></div></Card>;
}

/** As perguntas dos últimos dias, para voltar às respostas ou levá-las a um amigo. */
export function Perguntas({ past, at, go }: { past: string[]; at: number; go: (day: number) => void }) {
  const say = useSay(), ask = (text: string) => pickPeople({ title: t('Perguntar a quem?'), hint: t('A pergunta fica escrita na conversa. Só segue quando a mandares.'), yes: t('Escolher'), min: 1, max: 1, onDone: ([who]) => { if (who) void say(who, text); } });
  const list = past.slice(0, 7).map((text, i) => ({ text, day: i + 1 })).filter((k) => k.text && k.day !== at);
  return list.length > 1 && <Board title={t('As perguntas da semana')} hint={t('Vê o que se respondeu, ou leva uma a um amigo.')}><ul className="m-fila">{list.map((k) => <li key={k.day}><div className="m-cartao m-pergunta"><small>{k.day === 1 ? t('Ontem') : new Date(Date.now() - k.day * DAY).toLocaleDateString(locale, { weekday: 'long' })}</small><b>{t(k.text)}</b><span className="m-gestos"><Button small onClick={() => go(k.day)}>{t('Respostas')}</Button><Button small variant="text" icon={Send} aria-label={t('Perguntar a um amigo: {q}', { q: t(k.text) })} onClick={() => ask(t(k.text))}>{t('Perguntar')}</Button></span></div></li>)}</ul></Board>;
}

/** Os marcos de uma amizade: os que já passaram e a data dos que aí vêm. */
export function marks(since: number, now = Date.now()) {
  const years = (n: number) => { const d = new Date(since); d.setFullYear(d.getFullYear() + n); return +d; }, months = (n: number) => { const d = new Date(since), day = d.getDate(); d.setMonth(d.getMonth() + n); if (d.getDate() !== day) d.setDate(0); return +d; };
  const all: [string, number][] = [[t('Uma semana'), since + 7 * DAY], [t('Um mês'), months(1)], [t('Cem dias'), since + 100 * DAY], [t('Meio ano'), months(6)], ...[1, 2, 3, 5, 10, 15, 20, 25, 30, 40, 50].map((n): [string, number] => [plural(n, 'ano', 'anos'), years(n)])];
  const next = all.findIndex(([, at]) => at > now), from = Math.max(0, (next < 0 ? all.length : next) - 2);
  return all.slice(from, from + 5).map(([name, at]) => ({ name, at, done: at <= now }));
}
export function Caminho({ who, since }: { who: Person; since: number }) {
  const list = marks(since), next = list.find((k) => !k.done), left = next && Math.ceil((next.at - Date.now()) / DAY);
  return <Board title={t('O vosso caminho')} hint={next && (left === 1 ? t('Amanhã chegam a mais um marco: {name}.', { name: next.name.toLowerCase() }) : t('Faltam {n} dias para o próximo marco: {name}.', { n: left!, name: next.name.toLowerCase() }))} action={next && !who.memorial && <Button small onClick={() => openPlan({ who: [who] })}>{t('Festejar')}</Button>}><ol className="m-marcos">{list.map((k) => <li key={k.name} data-feito={k.done || undefined} data-aqui={k === next || undefined}><i aria-hidden>{k.done && <Icon as={Check} size={16} />}</i><b>{k.name}</b><small>{k.done ? t('Já passou') : dated(k.at)}</small></li>)}</ol></Board>;
}
/** O que dá para fazer só entre dois. Estava tudo escondido no menu. */
export function ADois({ who }: { who: Person }) {
  const navigate = useNavigate();
  return !who.memorial && <Board title={t('Coisas para fazerem os dois')}><Doors list={[
    { icon: Clapperboard, name: t('Ver vídeos'), sub: t('Escolhidos para os dois'), run: () => void navigate(`/videos?com=${who.id}`) },
    { icon: Images, name: t('Juntar fotografias'), sub: t('Um álbum só vosso'), run: () => openAlbum({ who: [who], done: (k) => void navigate(`/memorias?ver=albuns&id=${k}`) }) },
    { icon: Hourglass, name: t('Fazer uma cápsula'), sub: t('Para abrirem mais tarde'), run: () => void navigate('/memorias?ver=capsulas') },
  ]} /></Board>;
}

/** O que falta tratar antes de um encontro. Cada linha resolve-se ali. */
export function Preparar({ e, bell, invite, remind }: { e: EventView; bell: boolean; invite?: (() => void) | undefined; remind: () => void }) {
  if (e.cancelled || e.days?.length || e.at < Date.now() || !(e.mine === 'vou' || e.mine === 'talvez')) return null;
  const list = [{ name: t('Dizer se vais'), done: e.mine === 'vou', say: t('Está como talvez') }, { name: t('Ter um lembrete'), done: bell, act: t('Lembrar-me'), run: remind }, ...(invite || e.friends.length ? [{ name: t('Ir com alguém conhecido'), done: e.friends.length > 0, act: t('Convidar'), run: invite }] : [])], n = list.filter((k) => k.done).length;
  return <Board title={n === list.length ? t('Está tudo tratado') : t('Antes de ires')}><div className="m-corpo"><div className="m-anel"><Ring done={n} of={list.length} /><ul className="m-tarefas">{list.map((k) => <li key={k.name} data-feito={k.done || undefined}><i aria-hidden>{k.done && <Icon as={Check} size={16} />}</i><span>{k.name}</span>{!k.done && ('run' in k && k.run ? <Button small icon={k.run === remind ? BellRing : undefined} onClick={k.run}>{k.act}</Button> : 'say' in k && <small>{k.say}</small>)}</li>)}</ul></div></div></Board>;
}

const LIVE: ['direto' | 'sala', string, string][] = [['direto', 'O que há para jantar?', 'Cozinha à vista de todos'], ['sala', 'Conversa de fim de tarde', 'Só voz, sem pressa'], ['direto', 'Mostro-te a minha terra', 'Um passeio com companhia'], ['sala', 'Vamos falar do jogo', 'Antes, no intervalo ou no fim'], ['direto', 'Toco uma música', 'E aceito pedidos'], ['sala', 'Perguntem-me coisas', 'Quem quiser pede a palavra']];
/** Temas para um direto. Abre a janela com o nome escrito; só começa quando a pessoa quiser. */
export const Temas = ({ start }: { start: (kind: 'direto' | 'sala', title: string) => void }) => <Board title={t('Sem saber de que falar?')} hint={t('Escolhe um tema. Dá para mudares o nome e quem pode entrar antes de começares.')}><Doors list={LIVE.map(([kind, name, sub]) => ({ icon: kind === 'sala' ? AudioLines : Radio, name: t(name), sub: t(sub), run: () => start(kind, t(name)) }))} /></Board>;

/** O que uma comunidade já tem e o que lhe falta para receber bem quem chega. */
export function Receber({ g, edit, roles }: { g: Group; edit?: (() => void) | undefined; roles: () => void }) {
  const list = [{ name: t('Uma capa'), done: !!g.cover, run: edit }, { name: t('Uma apresentação'), done: g.about.trim().length > 20, run: edit }, { name: t('Regras da casa'), done: g.rules.length > 0, run: edit }, { name: t('Umas boas-vindas'), done: !!g.welcome, run: edit }, { name: t('Etiquetas para os membros'), done: g.roles.length > 0, run: roles }], n = list.filter((k) => k.done).length;
  return n < list.length && <Board title={t('Pronta para receber gente?')} hint={t('O que ajuda quem chega a sentir-se em casa.')}><div className="m-corpo"><div className="m-anel"><Ring done={n} of={list.length} /><ul className="m-tarefas">{list.map((k) => <li key={k.name} data-feito={k.done || undefined}><i aria-hidden>{k.done && <Icon as={Check} size={16} />}</i><span>{k.name}</span>{!k.done && k.run && <Button small aria-label={t('Tratar: {name}', { name: k.name })} onClick={k.run}>{t('Tratar')}</Button>}</li>)}</ul></div></div></Board>;
}
/** Com que se pode estrear um som. */
export const Estrear = ({ from, name }: { from: Post; name: string }) => <Board title={t('Pega neste som')} hint={t('Três ideias para o teu vídeo com «{name}».', { name })}><Doors list={[[Camera, 'Um minuto do teu dia', 'Da janela ao café'], [Images, 'Antes e depois', 'Uma mudança que se veja'], [Clapperboard, 'Só com palavras', 'Quatro frases chegam']].map(([icon, title, sub]) => ({ icon: icon as LucideIcon, name: t(title as string), sub: t(sub as string), run: () => openComposer('frases', { sound: from }) }))} /></Board>;
