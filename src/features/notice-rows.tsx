import {localState} from '../lib/workspaceStorage';
// Uma notificação em linha: na página e no painel do sino.
import { Pin, BellRing, AlarmClock, AtSign, Award, Bell, BellOff, Bookmark, Cake, ChartNoAxesColumn, CircleCheck, CalendarCheck, CalendarDays, CheckCheck, CirclePlus, Coffee, Columns2, Timer, HeartHandshake, Flower2, Music, PhoneCall, Hand, Heart, History, Images, Lock, LockOpen, Luggage, MessageCircle, MessageCircleQuestion, Moon, PhoneMissed, Radio, Repeat2, ScrollText, ShieldCheck, Trash2, UserRoundCheck, UserRoundPlus, UsersRound, type LucideIcon } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { NOTICE_GROUP, NOTICE_MANY, noticeSays } from '../../core/ctx';
import type { Notice, NoticeGroup, NoticeKind } from '../../core/types';
import { fire, useDo, useGet, useMe } from '../api/queries';
import { FollowButton, FriendButton, useOpenChat, useWave } from '../features/people';
import { openPlan } from '../features/gather';
import { t } from '../lib/i18n';
import { subject } from '../lib/spoken';
import { CafeActs, openCafe } from './Cafe';
import { inviteOf, replyTo } from './pessoas/alvo';
import { openWhen } from '../features/marks';
import { ago, clip, clock, fullDate, plural } from '../lib/util';
import { Avatar, Button, Card, Go, GoButton, Icon } from '../ui/controls';
import { Line, Menu, Pad, Sr, Text } from '../ui/kit';
import { toast } from '../ui/toast';
import { store } from '../lib/store';
import { REACTION } from '../lib/reactions';
import { useMediaUrl } from '../ui/media-url';
import { swipeSides, type Side } from '../ui/gesture';
import '../ui/canto.css';
import './notice-rows.css';

const ICONS: Record<NoticeKind, LucideIcon> = { edicao:ScrollText,acolher:UserRoundPlus, grupoDestaque: Pin, grupoAlerta: BellRing, grupoMudou: UsersRound, capsula: LockOpen, capsulaCom: Lock, capsulaFalta: Lock, desafioFim: CircleCheck, desafioEquipa: UsersRound, mentoriaSessao: CalendarCheck, mentoriaFim: HeartHandshake, perguntaResposta: MessageCircleQuestion, perguntaProposta: MessageCircleQuestion, perguntaSaiu: MessageCircleQuestion, apoio: HeartHandshake, escudo: ShieldCheck, album: Images, albumFotos: Images, termos: ScrollText, juntou: CirclePlus, contagem: Timer, dueto: Columns2, somUsado: Music, chamadaMarcada: PhoneCall, confianca: HeartHandshake, memorial: Flower2, gosto: Heart, gostoComentario: Heart, historia: Heart, comentario: MessageCircle, resposta: MessageCircle, mencao: AtSign, marcado: AtSign, coautor: AtSign, republicou: Repeat2, citou: Repeat2, publicou: ScrollText, amizade: UserRoundPlus, aceite: UserRoundCheck, seguidor: UserRoundPlus, grupoConvite: UsersRound, grupoPedido: UsersRound, grupoAceite: UsersRound, grupoPublicou: UsersRound, grupoPendente: UsersRound, evento: CalendarDays, lembrete: CalendarDays, direto: Radio, chamada: PhoneMissed, moderacao: ShieldCheck, recurso: ShieldCheck, nota: ScrollText, tutela: ShieldCheck, memoria: History, resumo: ScrollText, nivel: Award, aniversario: Cake, parabens: Cake, aceno: Hand, vespera: CalendarDays, eventoMudou: CalendarDays, vaga: CalendarCheck, alinhou: CalendarCheck, podeNosDias: CalendarDays, terra: Luggage, escolhida: CircleCheck, rajada: Heart, sondagem: ChartNoAxesColumn, guardado: Bookmark, apresentou: UsersRound };
const LOVE = new Set<NoticeKind>(['gosto', 'rajada', 'gostoComentario', 'historia']);
const TALK = new Set<NoticeKind>(['comentario', 'resposta', 'mencao', 'marcado', 'coautor', 'citou', 'republicou', 'parabens', 'aceno']);
/** A cor do selo diz de longe do que se trata: gostos, falas, datas ou comunidades. O resto fica a grafite. */
const TONE: Partial<Record<NoticeGroup, string>> = { eventos: 'data', diretos: 'data', mensagens: 'fala', grupos: 'grupo' };
const tone = (k: NoticeKind) => (LOVE.has(k) ? 'gosto' : TALK.has(k) ? 'fala' : TONE[NOTICE_GROUP[k]]);
/** O que a pessoa fez, em desenho, encostado à cara dela. */
export const Seal = ({ n, size = 13 }: { n: Notice; size?: number }) => (n.face ? <span className="r-selo r-reagiu"><Icon as={REACTION[n.face][1]} size={size + 9} /></span> : <span className="r-selo" data-tom={tone(n.kind)}><Icon as={ICONS[n.kind]} size={size} filled={LOVE.has(n.kind)} /></span>);
/** Uma cara, ou duas sobrepostas quando foram várias pessoas. */
function Faces({ n, big }: { n: Notice; big?: boolean | undefined }) {
  const [a, b] = n.who; if (!a) return <span className="r-so" data-tom={tone(n.kind)}><Icon as={ICONS[n.kind]} size={24} /></span>;
  return <span className="r-rosto" data-par={b && ''}>{b && <Avatar who={b} size={32} />}<Avatar who={a} size={b ? 32 : big ? 60 : 48} px={b ? 18 : big ? 24 : 20} gap={2.5} seal={<Seal n={n} size={b ? 12 : big ? 16 : 14} />} /></span>;
}
/** Aqui o texto é de uma pessoa: fica na língua em que o escreveu. */
const SAID = new Set<NoticeKind>(['amizade', 'comentario', 'resposta', 'mencao', 'parabens', 'memoria', 'mentoriaFim', 'perguntaResposta', 'perguntaProposta']);
const OPEN: Partial<Record<NoticeKind, string>> = { apresentou: 'Ver o perfil', capsula: 'Abrir a cápsula', capsulaCom: 'Juntar a tua parte', desafioEquipa: 'Ver o convite', desafioFim: 'Ver o que fizeram', mentoriaSessao: 'Ver a sessão', perguntaResposta: 'Ver a resposta', perguntaProposta: 'Escolher', album: 'Ver o álbum', evento: 'Ver convite', vespera: 'Ver o encontro', vaga: 'Ver o encontro', podeNosDias: 'Ver os dias', grupoConvite: 'Ver comunidade', grupoPedido: 'Ver pedido', grupoPendente: 'Rever', comentario: 'Responder', resposta: 'Responder', mencao: 'Responder', direto: 'Assistir', aniversario: 'Dar os parabéns', dueto: 'Ver o dueto', somUsado: 'Ver o vídeo', chamadaMarcada: 'Abrir a conversa', confianca: 'Ver o que é', memorial: 'Ver', termos: 'Ver o que mudou' };
export const ABOUT: Partial<Record<NoticeGroup, string>> = { interacoes: 'Gostos e comentários', mencoes: 'Menções', amigos: 'Amigos', grupos: 'Comunidades', eventos: 'Eventos', diretos: 'Diretos', mensagens: 'Mensagens e chamadas', sistema: 'Segurança e moderação' };
/** Aqui o texto é o que eu escrevi, não o que me disseram. */
const MINE = new Set<NoticeKind>(['gosto', 'gostoComentario', 'republicou']);
function Pic({ id }: { id: string }) { const src = useMediaUrl(id); return src ? <img src={src} alt="" loading="lazy" className="r-foto" /> : null; }
/** O que se apagou há instantes: só desaparece de vez quando passa a hora de voltar atrás. */
export const gone = store<string[]>([]);
function drop(id: string) { gone.set((l) => [...l, id]); const back = () => gone.set((l) => l.filter((k) => k !== id)), k = setTimeout(() => { fire('deleteNotice', { id }); setTimeout(back, 4000); }, 6000); toast(t('A notificação já saiu.'), { action: { label: t('Voltar atrás'), run: () => { clearTimeout(k); back(); } } }); }
/** O gesto que cada aviso pede, sem sair da lista. */
type Way = typeof import('./pessoas/Responder'); type Ask = typeof import('./pessoas/Convite');
const answer = () => import('./pessoas/Responder'), Invite = lazy((): Promise<{ default: Ask['default'] }> => import('./pessoas/Convite').catch(() => ({ default: (() => null) as unknown as Ask['default'] })));
/** Responde-se na mesma moeda, com um toque. Depois disso, o caminho é a conversa ou o café. */
function Aceno({ who, text, seen }: { who: Notice['who'][number]; text: string; seen: () => void }) {
  const wave = useWave(), chat = useOpenChat(), [done, setDone] = useState(/de volta|^Também/.test(text)), hug = /abraço/.test(text), miss = /saudades/.test(text), cafe = text === 'Vai um café?';
  const coffee = () => { seen(); openCafe([who]); };
  return <div className="r-gestos" data-neutro>{cafe ? <Button small icon={Coffee} onClick={coffee}>{t('Bora')}</Button> : done ? <Button small icon={Coffee} onClick={coffee}>{t('Café?')}</Button> : <Button small icon={hug ? HeartHandshake : miss ? Heart : Hand} onClick={() => { seen(); wave(who, () => setDone(true), hug ? 'abraco' : miss ? 'saudades' : undefined); }}>{hug ? t('Outro abraço') : miss ? t('Eu também') : t('Acenar de volta')}</Button>}<Button small icon={MessageCircle} onClick={() => { seen(); void chat(who.id); }}>{t('Mensagem')}</Button></div>;
}
function Acts({ n }: { n: Notice }) {
  const a = n.who[0], chat = useOpenChat(), seen = () => fire('readNotices', { ids: [n.id], open: true }), to = replyTo(n), invite = inviteOf(n), [way, setWay] = useState<Way>(), [open, setOpen] = useState(false), [said, setSaid] = useState(''), go = useNavigate();
  if (to) return said && way ? <div className="r-gestos" data-neutro><way.Dito text={said} to={n.href} /></div> : open && way ? <way.default n={n} to={to} done={(text) => { seen(); setSaid(text); }} onClose={() => setOpen(false)} /> : <div className="r-gestos" data-neutro><Button small icon={to.kind === 'anos' ? Cake : MessageCircle} aria-expanded={false} onPointerEnter={() => void answer().catch(() => {})} onClick={() => { setOpen(true); answer().then(setWay, () => void go(n.href)); }}>{to.kind === 'anos' ? t('Dar os parabéns') : t('Responder')}</Button></div>;
  if (invite) return <Suspense fallback={<div className="r-gestos" data-neutro><GoButton small to={n.href}>{t(OPEN[n.kind]!)}</GoButton></div>}><Invite n={n} at={invite} seen={seen} /></Suspense>;
  if (n.kind === 'amizade' && a) return a.friendship === 'recebido' ? <div onClick={seen} className="r-gestos"><FriendButton who={a} small /></div> : a.friendship === 'amigo' ? <div className="r-gestos" data-neutro><Button small icon={MessageCircle} onClick={() => void chat(a.id)}>{t('Mensagem')}</Button></div> : null;
  if (n.kind === 'aceno' && a?.friendship === 'amigo') return <Aceno who={a} text={n.text ?? ''} seen={seen} />;
  if (n.kind === 'terra' && a?.friendship === 'amigo') return <div className="r-gestos" data-neutro><Button small icon={Coffee} onClick={() => { seen(); openPlan({ who: [a] }); }}>{t('Combinar')}</Button></div>;
  if (n.kind === 'aceite' && a?.friendship === 'amigo') return <div className="r-gestos" data-neutro><Button small icon={MessageCircle} onClick={() => { seen(); void chat(a.id); }}>{t('Dizer olá')}</Button></div>;
  if (n.kind === 'seguidor' && a && !a.following && a.friendship !== 'amigo') return <div onClick={seen} className="r-gestos"><FollowButton who={a} small /></div>;
  if (n.kind === 'evento' && n.href.startsWith('/eventos/cafe')) return <div onClick={seen} className="r-gestos"><CafeActs id={n.href.slice(9)} /></div>;
  if (n.href.endsWith('?fim=1')) return <div onClick={seen} className="r-gestos" data-neutro><GoButton small to={n.href}>{n.kind === 'memoria' ? t('Contar') : t('Ver o final')}</GoButton></div>;
  return OPEN[n.kind] ? <div onClick={seen} className="r-gestos" data-neutro><GoButton small to={n.href}>{t(OPEN[n.kind]!)}</GoButton></div> : null;
}
/** «mencionou-te» não se parte ao meio no fim da linha. */
const whole = (s: string) => s.replace(/-(?=\p{L})/gu, '-\u2060');
type Pick = { on: boolean; flip: () => void };
/** `deck`: em cartão, para o que espera por uma resposta. */
export function Item({ n, pick, deck }: { n: Notice; pick?: Pick | undefined; deck?: boolean }) {
  const me = useMe(), avisos = useDo('updateSettings', { also: ['me'] }), about = NOTICE_GROUP[n.kind], label = ABOUT[about], hush = async (on: boolean) => {
    try {
      const result = await avisos.mutateAsync({ avisos: { ...me.settings.avisos, [about]: on } });
      if (!on && label && result.settings.avisos[about] === false) toast(t('Feito, não te avisamos mais sobre: {what}.', { what: t(label).toLowerCase() }), { action: { label: t('Voltar atrás'), run: () => void hush(true) } });
    } catch { /* useDo já apresenta o erro. Não se confirma uma alteração recusada. */ }
  }, [a, b] = n.who, who = a && (n.more > 1 ? t('{a}, {b} e mais {n}', { a: a.name, b: b?.name ?? '', n: n.more - 1 }) : b ? t('{a} e {b}', { a: a.name, b: b.name }) : a.name);
  const mark = () => fire('readNotices', { ids: [n.id], ...(n.read && { un: true }) }), [side, setSide] = useState<Side>(), act = useRef<(to: Side) => void>(() => {});
  useEffect(() => { act.current = (to) => (to === 'direita' ? mark() : drop(n.id)); });
  const [swipe] = useState(() => swipeSides((to) => act.current(to), setSide)), known = deck && n.kind === 'amizade' && a && [a.work, a.city].filter(Boolean).join(', '), common = known !== undefined && deck && n.kind === 'amizade' && !!a?.mutual && plural(a.mutual, 'amigo em comum', 'amigos em comum');
  return <li className="r-aviso" data-novo={!n.read || undefined} data-puxa={side}>{side && <span className="r-atras" aria-hidden><Icon as={side === 'esquerda' ? Trash2 : n.read ? Bell : CheckCheck} size={24} /></span>}<div className="r-corre" {...(!pick && !deck && { 'data-sem-gesto': '', ...swipe })}>
    <Go to={n.href} draggable={false} onClick={(e) => { if (pick) { e.preventDefault(); pick.flip(); return; } fire('readNotices', { ids: [n.id], open: true }); }}>{pick && <input type="checkbox" readOnly tabIndex={-1} aria-label={t('Escolher')} checked={pick.on} style={{ width: 22, height: 22, flexShrink: 0, alignSelf: 'center', pointerEvents: 'none' }} />}<Faces n={n} big={deck} />
      <span className="r-diz">{who && <strong>{who} </strong>}{whole(t((b && NOTICE_MANY[n.kind]) || noticeSays(n.kind, n.href)))}{n.name && <strong> {subject(n.name)}</strong>}{(known || common) && <small className="r-sobre">{[known, common].filter(Boolean).join(' · ')}</small>}{n.text && <span className="r-citado" data-meu={MINE.has(n.kind) || undefined}>{clip(SAID.has(n.kind) ? n.text : t(n.text), 200)}</span>}<span className="r-quando">{!n.read && <Sr>{t('Por ver')}, </Sr>}{ago(n.at)}</span></span>{n.pic && <Pic id={n.pic} />}</Go>
    {!pick && <><Acts n={n} /><span className="r-mais"><Menu label={t('Opções da notificação')} size={18} items={[n.read ? { label: t('Marcar como por ver'), icon: Bell, run: mark } : { label: t('Marcar como vista'), icon: CheckCheck, run: mark }, !!label && about !== 'sistema' && me.settings.avisos[about] && { label: t('Não me avisar disto'), note: t(label), icon: BellOff, run: () => void hush(false) }, { label: t('Mostrar mais tarde'), icon: AlarmClock, run: () => openWhen({ title: t('Mostrar outra vez…'), max: Date.now() + 30 * 864e5, pick: (at) => { if (at) { fire('snoozeNotice', { id: n.id, until: at }); toast(t('Volta a aparecer {when}.', { when: fullDate(at) })); } } }) }, { label: t('Apagar esta notificação'), icon: Trash2, danger: true, run: () => drop(n.id) }]} /></span></>}</div></li>;
}
/** Uma hora sem barulho, a partir do sítio onde ele se ouve. */
export function useCalm() {
  const me = useMe(), set = useDo('updateSettings', { also: ['me'] }), at = me.settings.sossego ?? 0, on = at > Date.now(), [, tick] = useState(0);
  useEffect(() => { if (!on) return; const k = setTimeout(() => tick((n) => n + 1), Math.min(2 ** 31 - 1, at - Date.now() + 500)); return () => clearTimeout(k); }, [on, at]);
  return { on, at, busy: set.isPending, flip: () => set.mutate({ sossego: on ? 0 : Date.now() + 36e5 }) };
}
export const calmItem = (calm: ReturnType<typeof useCalm>) => (calm.on ? { label: t('Acabar o sossego'), icon: Bell, run: calm.flip } : { label: t('Uma hora de sossego'), note: t('Nada toca nem vibra'), icon: Moon, run: calm.flip });
export function Calm({ calm }: { calm: ReturnType<typeof useCalm> }) {
  return calm.on ? <p className="r-calma"><Icon as={Moon} size={18} /><span>{t('Em sossego até às {hora}', { hora: clock(calm.at) })}</span><button type="button" disabled={calm.busy} onClick={calm.flip}>{t('Acabar já')}</button></p> : null;
}
/** Um tipo de aviso que chega muito e nunca se abre. Propõe-se calá-lo; se a pessoa disser que não, não se volta a falar nisso. */
export function Noisy() {
  const me = useMe(), { data } = useGet('getNoisy'), [kept, keep] = useState(() => (import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).getItem('largo:avisos-ficam') ?? ''), set = useDo('updateSettings', { ok: t('Já não te avisamos disto. Podes voltar atrás nas definições.'), also: ['me', 'notices'] });
  if (!data || kept.split(' ').includes(data.group)) return null; const stay = () => { const v = `${kept} ${data.group}`.trim(); keep(v); try { (import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).setItem('largo:avisos-ficam', v); } catch { /* só nesta visita */ } };
  return <Card><Pad><Text kind="strong">{t('Queres menos avisos destes?')}</Text><Text kind="muted">{t('Recebeste {n} sobre {what} e não abriste nenhum.', { n: data.n, what: t(ABOUT[data.group]!).toLowerCase() })}</Text><Line gap={8} wrap><Button small disabled={set.isPending} onClick={() => set.mutate({ avisos: { ...me.settings.avisos, [data.group]: false } })}>{t('Calar estes avisos')}</Button><Button small variant="text" onClick={stay}>{t('Deixar estar')}</Button></Line></Pad></Card>;
}
