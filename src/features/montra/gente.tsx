import type { ReactNode } from 'react';
import { MessageCircle, Shuffle } from 'lucide-react';
import { useState } from 'react';
import type { Chat, Person, Profile } from '../../../core/types';
import { rpc } from '../../api/backend';
import { q, queryClient, useGet } from '../../api/queries';
import { t } from '../../lib/i18n';
import { messageDrafts, saveMessageDraft, sessionDraftEpoch } from '../../lib/sessionDrafts';
import { ago, firstName, plural } from '../../lib/util';
import { Avatar, Button, Go, Icon } from '../../ui/controls';
import { toast } from '../../ui/toast';
import { draftKey } from '../chat-lib';
import { useOpenChat } from '../people';
import { Board, Ring } from './pecas';
import { INK } from '../ink';

/** Abre a conversa com a frase já escrita. Nunca a manda sozinha, nem apaga o que já lá estava por acabar. */
export function useSay() {
  const open = useOpenChat();
  return async (who: string, text: string) => { try { const { id } = await rpc('openChat', { who }), key = draftKey((await queryClient.ensureQueryData(q('getMe'))).id, { id, secret: false }); if (!messageDrafts.get()[key]?.trim()) saveMessageDraft(sessionDraftEpoch(), key, text); await open({ chat: id }); } catch (e) { toast((e as Error).message); } };
}
const Who = ({ p, sub }: { p: Person; sub: string }) => <Go to={`/perfil/${p.handle}`} className="m-quem"><Avatar who={p} size={48} presence /><span><b>{p.name}</b><small>{sub}</small></span></Go>;
const HELLO = ['Olá, {name}! Que é feito de ti?', '{name}, um café um dia destes?', 'Lembrei-me de ti, {name}. Está tudo bem?', '{name}, há quanto tempo! Conta coisas.'];

/** Amigos com quem não se fala há mais tempo, com uma frase para recomeçar. */
export function Reencontro({ people }: { people: (Person & { talked?: number | undefined; since?: number | undefined })[] }) {
  const say = useSay(), [turn, setTurn] = useState(0), week = Date.now() - 7 * 864e5, list = people.filter((p) => !p.memorial && (p.talked ?? 0) < week).sort((a, b) => (a.talked ?? 0) - (b.talked ?? 0)).slice(0, 8);
  return list.length > 1 && <Board title={t('Há quanto tempo!')} hint={t('Gente com quem não falas há algum tempo. A frase fica escrita e só segue se quiseres.')} action={<Button small variant="text" icon={Shuffle} onClick={() => setTurn(turn + 1)}>{t('Outras frases')}</Button>}><ul className="m-fila">{list.map((p, i) => { const text = t(HELLO[(i + turn) % HELLO.length]!, { name: firstName(p.name) }); return <li key={p.id}><div className="m-cartao"><Who p={p} sub={p.talked ? t('Última conversa {when}', { when: ago(p.talked).toLowerCase() }) : t('Ainda não falaram por aqui')} /><div className="m-frases"><button type="button" aria-label={t('Escrever a {name}: {text}', { name: p.name, text })} onClick={() => void say(p.id, text)}>{text}</button></div></div></li>; })}</ul></Board>;
}
/** Para puxar conversa num perfil, a partir do que a própria pessoa lá escreveu. */
export function QuebraGelo({ who, first }: { /** O que nos liga, à frente das frases. */ first?: ReactNode; who: Pick<Profile, 'id' | 'name' | 'note' | 'hooks' | 'trip' | 'city' | 'work' | 'canMessage' | 'memorial'> }) {
  const say = useSay(), n = firstName(who.name), hook = who.hooks[0], lines = [who.note && t('Vi a tua nota: “{text}”. Conta mais!', { text: who.note.text }), hook && t('Gostei do que disseste sobre “{q}”. Porquê?', { q: hook.q }), who.trip && t('Vi que vais viajar. Diz quando chegas!'), who.city && t('Se eu fosse à tua terra, o que é que não podia perder?'), who.work && t('Como é o teu dia a dia no trabalho, {name}?', { name: n }), t('{name}, que tal combinarmos qualquer coisa?', { name: n })].filter((k): k is string => !!k).slice(0, 4);
  return who.canMessage && !who.memorial && lines.length > 1 && <section className="m-frases m-puxar" style={INK} aria-label={t('Para puxar conversa')}>{first || <Icon as={MessageCircle} size={18} />}{lines.map((k) => <button key={k} type="button" data-dica={t('Abre a conversa com a frase escrita')} onClick={() => void say(who.id, k)}>{k}</button>)}</section>;
}
/** Conversas em que a última palavra foi do outro lado. */
export function Espera({ chats, go }: { chats: Chat[] | undefined; go: (id: string) => void }) {
  const list = chats?.filter((k) => k.kind === 'privada' && !k.archived && !k.muted && !k.locked && !k.request && !k.closed && k.last && !k.last.mine && !k.last.deleted && k.last.kind !== 'sistema').slice(0, 3) ?? [];
  return list.length > 0 && <Board title={t('Esperam por ti')}><div className="m-corpo"><div className="m-portas">{list.map((k) => <button key={k.id} type="button" onClick={() => go(k.id)}><Avatar who={k.people[0] ?? k} size={40} presence /><span><b className="m-uma">{k.name}</b><small className="m-uma">{k.last!.text || t('Mandou-te uma coisa')}</small></span></button>)}</div></div></Board>;
}
/** Quem chegou à comunidade nas últimas semanas, para ninguém entrar sem um olá. */
export function Chegados({ id }: { id: string }) {
  const { data } = useGet('getMembers', { id }), say = useSay(), list = data?.filter((m) => m.state === 'membro' && m.role === 'membro' && m.person.friendship !== 'eu' && m.at > Date.now() - 45 * 864e5).sort((a, b) => b.at - a.at).slice(0, 8) ?? [];
  return list.length > 0 && <Board title={t('Chegaram há pouco')} hint={t('Um olá faz toda a diferença a quem acaba de entrar.')}><ul className="m-fila">{list.map((m) => <li key={m.person.id}><div className="m-cartao"><Who p={m.person} sub={t('Entrou {when}', { when: ago(m.at).toLowerCase() })} /><Button small icon={MessageCircle} onClick={() => void say(m.person.id, t('Olá, {name}! Sê bem-vindo à comunidade.', { name: firstName(m.person.name) }))}>{t('Dar as boas-vindas')}</Button></div></li>)}</ul></Board>;
}
const MARKS = [[30, '1 mês'], [100, '100 dias'], [182, 'meio ano'], [365, '1 ano'], [730, '2 anos'], [1096, '3 anos'], [1826, '5 anos'], [3652, '10 anos']] as const;
/** O próximo marco de cada amizade, do mais perto para o mais longe. */
export function Marcos() {
  const { data } = useGet('getPeople'), day = 864e5, list = (data ?? []).filter((p) => p.friendship === 'amigo' && p.since && !p.memorial).flatMap((p) => { const has = Math.floor((Date.now() - p.since!) / day), next = MARKS.find(([n]) => n > has); return next ? [{ p, has, goal: next[0], name: next[1], left: next[0] - has }] : []; }).sort((a, b) => a.left - b.left).slice(0, 6);
  return list.length > 0 && <Board title={t('A caminho de um marco')} hint={t('Amizades que estão quase a fazer uma data redonda por aqui.')}><ul className="m-fila">{list.map((k) => <li key={k.p.id}><Go to={`/nos/${k.p.id}`} className="m-cartao"><span className="m-anel"><Ring done={k.has} of={k.goal} /><Avatar who={k.p} size={48} /></span><span><b>{firstName(k.p.name)}</b><br /><small>{t('Faltam {n} para {mark}', { n: plural(k.left, 'dia', 'dias'), mark: t(k.name) })}</small></span></Go></li>)}</ul></Board>;
}
