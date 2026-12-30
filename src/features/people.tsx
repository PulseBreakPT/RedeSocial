import * as stylex from '@stylexjs/stylex';
import { Check, Clock, Coffee, DoorOpen, Hand, Heart, HeartHandshake, MessageCircle, Pencil, Star, UserRoundPlus, UserRoundX, UsersRound, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useNavigate, useLocation } from 'react-router';
import type { Group, Person } from '../../core/types';
import { rpc } from '../api/backend';
import { useDo, useGet, useGetIf, useMe } from '../api/queries';
import { LAW } from '../legal/links';
import { t } from '../lib/i18n';
import { useSoon } from '../lib/soon';
import { dateName, inDays } from './birthdays';
import { usePrefs, type CardName } from '../lib/prefs';
import { ago, count, firstName, fullDate, minutes, plural } from '../lib/util';
import { spent } from '../layout/live';
import { bp, c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Go, GoButton, Heading, IconButton, PAPERS } from '../ui/controls';
import { floor, floorOf } from '../ui/floor';
import { Faces } from '../ui/Faces';
import { Trending } from './Trending';
import { tiltRail } from '../ui/gesture';
import { Line, Menu, Ring, type Items } from '../ui/kit';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';
import { docks, openChat } from './dock-state';
import { Verified } from './PostCard';

const s = stylex.create({
  row: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '12px 12px', paddingBlock: 14, paddingInline: { default: 24, [bp.phone]: 16 }, borderTopWidth: { default: 1, ':first-child': 0 }, borderTopStyle: 'solid', borderTopColor: c.rule },
  rest: { flexGrow: 1, flexBasis: 0, minWidth: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 12px' }, info: { flexGrow: 1, flexBasis: { default: 180, [bp.phone]: 120 }, lineHeight: 1.4 }, name: { fontWeight: 700, fontSize: 16, textDecorationLine: { default: 'none', ':hover': 'underline' } }, sub: { display: 'block', color: c.muted, fontSize: 14 }, actions: { display: 'flex', flexWrap: 'wrap', gap: 8 },
  legal: { display: 'flex', flexWrap: 'wrap', gap: '0 16px', paddingInline: 12, paddingBottom: 20 }, law: { display: 'inline-flex', alignItems: 'center', minHeight: 28, fontSize: 13, color: { default: c.muted, ':hover': c.ink } },
  aside: { display: { default: 'grid', [bp.huge]: 'contents' }, alignContent: 'start' }, card: { breakInside: 'avoid', display: 'grid', gap: 12, marginBottom: 12, marginInline: { default: 0, [bp.medium]: 24, [bp.phone]: 16 }, padding: 16, borderTopWidth: { default: 0, ':first-child': 0 }, borderRadius: 24, backgroundColor: c.inset }, list: { display: 'grid', gap: 2, marginInline: -8 },
  contact: { display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 48, paddingInline: 8, borderRadius: 12, fontSize: 16, fontWeight: 600, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  request: { display: 'flex', gap: 12 }, requestBody: { display: 'grid', gap: 8, flexGrow: 1 }, small: { fontSize: 13, color: c.muted, textWrap: 'pretty' }, foot: { display: 'flex', justifyContent: 'center' },
  ideas: { display: 'grid', gap: 16, paddingBlock: 16, borderTopWidth: 0 }, ideasHead: { paddingInline: { default: 24, [bp.phone]: 16 } },
  rail: { display: 'flex', gap: 12, overflowX: 'auto', scrollbarWidth: 'none', scrollSnapType: 'x proximity', paddingInline: { default: 24, [bp.phone]: 16 }, scrollPaddingInline: { default: 24, [bp.phone]: 16 } },
  idea: { position: 'relative', flexShrink: 0, scrollSnapAlign: 'start', width: 176, display: 'grid', justifyItems: 'center', alignContent: 'space-between', gap: 12, padding: '0 12px 12px', overflow: 'hidden', borderRadius: 16, borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, textAlign: 'center' }, turf: { position: 'absolute', top: 0, insetInline: 0, height: 72, color: '#ffffff', backgroundImage: 'linear-gradient(#2b2b2b73, #191919a6)' }, ideaFace: { position: 'relative', marginTop: 28, padding: 4, borderRadius: '50%', backgroundColor: c.wash }, ideaWho: { display: 'grid', justifyItems: 'center', gap: 8, width: '100%', lineHeight: 1.35 }, ideaDrop: { position: 'absolute', top: 2, right: 2, color: '#ffffff' }, one: { width: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, ideaSquare: { borderRadius: 24 }, ideaText: { width: '100%', minWidth: 0 }, ideaActs: { display: 'grid', gap: 8, width: '100%' }, here: { color: c.live, fontWeight: 600 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(156px, 1fr))', gap: 12, paddingInline: { default: 24, [bp.phone]: 16 }, paddingBottom: 24 }, wide: { gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))' }, inGrid: { width: 'auto' },
  grow: { flexGrow: 1, minWidth: 0 }, with: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, fontSize: 13, color: c.muted },
});

/** Abre a conversa com alguém: ao lado em ecrã largo, em página inteira no telemóvel. */
export function useOpenChat() {
  const navigate = useNavigate();
  return async (who: string | { chat: string }, secret = false) => { try { const id = typeof who === 'string' ? (await rpc('openChat', { who, ...(secret && { secret }) })).id : who.chat; if (docks() && !secret) openChat(id); else void navigate(`/mensagens/${id}`); } catch (e) { toast((e as Error).message); } };
}
export function useFriend(who: Person) {
  const change = useDo('setFriend', { also: ['posts', 'reels', 'notices', 'me'] }), [state, wish, drop] = useSoon(who.friendship), set = (on: boolean) => { wish(on ? state === 'recebido' ? 'amigo' : 'enviado' : 'nenhum'); change.mutate({ who: who.id, on }, { onError: drop, onSuccess: () => { if (on && who.friendship === 'nenhum') toast(t('O pedido já vai a caminho.'), { action: { label: t('Juntar uma frase'), run: () => void say() } }); } }); };
  const say = async () => { const note = await ask({ title: t('Uma frase para {name}', { name: firstName(who.name) }), text: t('Ajuda a saber quem és e de onde se conhecem.'), field: { label: t('A tua frase'), max: 120, min: 1 }, yes: t('Enviar') }); if (note) change.mutate({ who: who.id, on: true, note }); };
  return { state, set, leave: async () => { if (await ask({ title: t('Deixar de ser amigo de {name}?', { name: who.name }), text: t('Não fica a saber. Deixas de ver o que partilha só com amigos.'), bad: true, yes: t('Deixar de ser amigo') })) set(false); } };
}
/** Um único botão que muda com o estado da amizade. */
export function FriendButton({ who, small }: { who: Person; small?: boolean }) {
  const { state, set, leave } = useFriend(who), bond = useDo('setLink');
  if (state === 'recebido') return <><Button small={small} variant="yes" onClick={() => set(true)}>{t('Aceitar')}</Button><Button variant="no" small={small} onClick={() => set(false)}>{t('Recusar')}</Button></>;
  if (state === 'enviado') return <Button variant="danger" small={small} icon={Clock} onClick={() => set(false)}>{t('Cancelar pedido')}</Button>;
  if (state === 'amigo') return <Menu label={t('A tua amizade com {name}', { name: firstName(who.name) })} trigger={(open, on) => <Button small={small} icon={Check} aria-haspopup="menu" aria-expanded={on} onClick={open}>{t('Amigos')}</Button>} items={[
    { label: who.close ? t('Tirar dos amigos próximos') : t('Juntar aos amigos próximos'), note: who.close ? undefined : t('Veem o que partilhas só com os próximos'), icon: Star, on: who.close, run: () => bond.mutate({ who: who.id, kind: 'proximo', on: !who.close }) },
    { label: t('Nós os dois'), note: t('O que foram deixando um ao outro'), icon: HeartHandshake, to: `/nos/${who.handle}` }, { label: t('Apresentar a outro amigo'), icon: UsersRound, run: () => introduce(who) },
    { label: t('Deixar de ser amigo'), icon: UserRoundX, danger: true, run: () => void leave() },
  ]} />;
  return state === 'nenhum' ? <Button small={small} variant="yes" icon={UserRoundPlus} onClick={() => set(true)}>{t('Adicionar')}</Button> : null;
}
export const FollowButton = ({ who, small }: { who: Person; small?: boolean }) => { const go = useDo('follow', { also: ['posts', 'reels'] }), [on, wish, drop] = useSoon(who.following); return who.friendship === 'eu' ? null : <Button small={small} aria-pressed={on} onClick={() => { wish(!on); go.mutate({ who: who.id, on: !on }, { onError: drop }); }}>{on ? t('A seguir') : t('Seguir')}</Button>; };

/** Um só gesto ao lado de quem ainda se está a conhecer: falar com quem é amigo, adicionar quem não é. */
export function Hello({ who }: { who: Person }) { const chat = useOpenChat(); return who.friendship === 'eu' ? <span /> : who.friendship === 'amigo' ? <IconButton label={t('Mandar mensagem a {name}', { name: who.name })} icon={MessageCircle} onClick={() => void chat(who.id)} /> : <FriendButton who={who} small />; }
export const introduce = (who: Person) => void import('./people-extras').then((m) => m.openIntroduce(who), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.')));
/** Um olá sem palavras. */
type How = 'abraco' | 'saudades' | 'cafe';
export const useWave = () => { const go = useDo('wave'); return (who: Person, done?: () => void, how?: How) => go.mutate({ who: who.id, ...(how && { how }) }, { onSuccess: () => { toast(t(how === 'abraco' ? 'O abraço já vai a caminho de {name}.' : how ? 'Já disseste a {name}.' : 'Acenaste a {name}.', { name: firstName(who.name) })); done?.(); } }); };
/** As maneiras de dar um olá, para pôr num menu. */
export const waves = (who: Person, wave: ReturnType<typeof useWave>) => [{ label: t('Acenar'), tile: true, icon: Hand, run: () => wave(who) }, { label: t('Abraço'), note: t('Mandar um abraço'), tile: true, icon: HeartHandshake, run: () => wave(who, undefined, 'abraco') }, { label: t('Saudades'), note: t('Dizer que já tenho saudades'), tile: true, icon: Heart, run: () => wave(who, undefined, 'saudades') }, { label: t('Um café?'), note: t('Perguntar se vai um café'), tile: true, icon: Coffee, run: () => wave(who, undefined, 'cafe') }];
export function PersonRow({ who, why, children }: { who: Person; why?: ReactNode; children?: ReactNode }) {
  const chat = useOpenChat();
  return (
    <li data-gente {...stylex.props(s.row)}>
      <Go to={`/perfil/${who.handle}`} aria-label={t('Perfil de {name}', { name: who.name })}><Avatar who={who} size={48} presence /></Go>
      {/* Se os botões não couberem ao lado, descem e alinham com o nome, não com a cara. */}
      <div {...stylex.props(s.rest)}><div {...stylex.props(s.info)}><Go to={`/perfil/${who.handle}`} style={s.name}>{who.name}</Go><Verified on={who.verified} /><span {...stylex.props(s.sub)}>{why ?? ([who.work, who.city].filter(Boolean).join(', ') || `@${who.handle}`)}</span>{!!who.mutual && !why && who.friendship !== 'amigo' && <span {...stylex.props(s.small)}>{plural(who.mutual, 'amigo em comum', 'amigos em comum')}</span>}</div>
      <div {...stylex.props(s.actions)}>{children ?? <>{who.friendship === 'amigo' && <IconButton label={t('Mandar mensagem a {name}', { name: who.name })} icon={MessageCircle} onClick={() => void chat(who.id)} />}<FriendButton who={who} small /></>}</div></div>
    </li>
  );
}
/** Sair, a dizer sempre o que acontece à comunidade. */
export function useLeave(group: Group | undefined, gone?: () => void) {
  const leave = useDo('leaveGroup', { also: ['posts', 'chats'] }), last = group?.role === 'dono' && group.members < 2;
  return async () => { if (group && (!group.joined || await ask({ title: t('Sair de {name}?', { name: group.name }), text: last ? t('Não está cá mais ninguém: ao saíres, a comunidade é apagada com tudo o que tem.') : group.role === 'dono' ? t('Passa a cuidar dela quem cá estiver com mais responsabilidade ou há mais tempo.') : group.privacy === 'publico' ? undefined : t('Para voltares, alguém tem de te aceitar outra vez.'), bad: true, yes: last ? t('Sair e apagar') : t('Sair') }))) leave.mutate({ id: group.id }, { onSuccess: () => { if (last) gone?.(); } }); };
}
export function JoinButton({ group, small, more }: { group: Group; small?: boolean; /** O que se pode fazer estando dentro, antes de sair. */ more?: Items }) {
  const join = useDo('joinGroup', { also: ['posts', 'chats'], done: (r) => { if (r.state === 'pedido') toast(t('Pedido enviado. Avisamos-te assim que houver resposta.')); else void rpc('getGroup', { id: group.id }).then((g) => (g.joined ? import('./group-extras').then((m) => m.openWelcome(g)) : undefined)).catch(() => undefined); } }), out = useLeave(group), at = `/grupos/${group.id}?ver=`;
  if (group.state === 'banido') return null;
  if (group.joined) return <Menu label={group.name} trigger={(open, on) => <Button small={small} icon={Check} aria-haspopup="menu" aria-expanded={on} onClick={open}>{t('És membro')}</Button>} items={[...(more ?? [{ label: t('Canais'), icon: MessageCircle, to: `${at}canais` }, { label: t('Encontros'), icon: Coffee, to: `${at}eventos` }, { label: t('Quem cá está'), icon: UsersRound, to: `${at}membros` }]), { label: t('Sair da comunidade'), icon: DoorOpen, danger: true, run: () => void out() }]} />;
  return <Button small={small} variant={group.state === 'pedido' ? 'danger' : 'yes'} icon={group.state === 'pedido' ? Clock : undefined} disabled={join.isPending} onClick={async()=>{if(group.state==='pedido') return void out(); const answer=group.question && group.state!=='convidado'?await ask({title:'Pedido de entrada',field:{label:group.question,max:400,min:1}}):undefined;if(answer!==false)join.mutate({id:group.id,answer});}}>{group.state === 'pedido' ? t('Cancelar pedido') : group.state === 'convidado' ? t('Aceitar convite') : group.askJoin || group.privacy !== 'publico' ? t('Pedir para entrar') : t('Juntar-me')}</Button>;
}
export const PRIVACY = { publico: 'Pública', privado: 'Privada', secreto: 'Secreta' } as const;
export function GroupRow({ group }: { group: Group }) {
  return (
    <li {...stylex.props(s.row)}>
      <Go to={`/grupos/${group.id}`} aria-label={group.name}><Avatar who={group} size={48} square /></Go>
      <div {...stylex.props(s.rest)}><div {...stylex.props(s.info)}><Go to={`/grupos/${group.id}`} style={s.name}>{group.name}</Go><span {...stylex.props(s.sub)}>{group.about}</span><span {...stylex.props(s.small)}>{t(PRIVACY[group.privacy])}, {plural(group.members, 'membro', 'membros')}</span><With who={group.friends} say={group.friends.length === 1 ? t('está cá') : t('estão cá')} /></div>
      <div {...stylex.props(s.actions)}><JoinButton group={group} small /></div></div>
    </li>
  );
}
/** “Beatriz Sá, Tomás e mais 3”, com as caras à frente. */
export const With = ({ who, of = who.length, say, deck }: { who: Person[]; of?: number; say: string; deck?: boolean }) => who.length > 0 && <span {...stylex.props(s.with)}><Faces who={who} of={of} size={24} on={deck ? 'deck' : 'sheet'} /><span>{who.slice(0, 2).map((p) => firstName(p.name)).join(of > 2 ? ', ' : ` ${t('e')} `)}{of > 2 && ` ${t('e mais {n}', { n: count(of - Math.min(2, who.length)) })}`} {say}</span></span>;
/** Uma pessoa em cartão: a cara grande, o que têm em comum e um só gesto. `drop` deixa retirá-la das sugestões. */
export function PersonCard({ who, drop, rail, say, by }: { who: Person; drop?: boolean; rail?: boolean; /** Em vez da última visita. */ say?: string; /** Quem temos em comum. */ by?: Person[] }) {
  const chat = useOpenChat(), hide = useDo('hideSuggestion'), bond = useDo('setLink'), wave = useWave(), { leave } = useFriend(who), friend = who.friendship === 'amigo', about = [who.work, who.city].filter(Boolean).join(', ') || `@${who.handle}`;
  return <li data-gente {...stylex.props(s.idea, !rail && s.inGrid)}><span aria-hidden data-mar="pedra" {...stylex.props(PAPERS[who.tone] ?? PAPERS[0], s.turf)} style={floor(floorOf(who), 0.8)} />
    <Go to={`/perfil/${who.handle}`} style={s.ideaWho}><span {...stylex.props(s.ideaFace)}><Avatar who={who} size={64} presence /></span><span {...stylex.props(s.ideaText)}><strong>{who.name}</strong><Verified on={who.verified} />{(friend || !who.mutual || !rail) && <span data-dica={about} {...stylex.props(s.sub, s.small, s.one)}>{about}</span>}{say ? <span {...stylex.props(s.sub, s.small)}>{say}</span> : friend ? (who.online || who.lastSeen) && <span {...stylex.props(s.sub, s.small, who.online && s.here)}>{who.online ? t('Está por cá') : t('Visto {when}', { when: ago(who.lastSeen!) })}</span> : !!who.mutual && <span {...stylex.props(s.sub, s.small)}>{plural(who.mutual, 'amigo em comum', 'amigos em comum')}</span>}</span>{!!by?.length && <Faces who={by} of={who.mutual} />}</Go>
    <div {...stylex.props(s.ideaActs)}>{friend ? <Button small icon={MessageCircle} onClick={() => void chat(who.id)}>{t('Mensagem')}</Button> : <FriendButton who={who} small />}</div>
    {friend ? <span {...stylex.props(s.ideaDrop)}><Menu label={t('Opções de {name}', { name: who.name })} size={18} items={[...waves(who, wave), { label: who.close ? t('Tirar dos amigos próximos') : t('Juntar aos amigos próximos'), icon: Star, on: who.close, run: () => bond.mutate({ who: who.id, kind: 'proximo', on: !who.close }) }, { label: t('Apresentar a outro amigo'), icon: UsersRound, run: () => introduce(who) }, { label: t('Deixar de ser amigo'), icon: UserRoundX, danger: true, run: () => void leave() }]} /></span> : drop && <IconButton label={t('Não sugerir {name}', { name: who.name })} icon={X} size={16} style={s.ideaDrop} onClick={() => hide.mutate({ who: who.id })} />}
  </li>;
}
/** Grelha de cartões; `wide` para os mais largos. */
export const Cards = ({ wide, children }: { wide?: boolean; children: ReactNode }) => <ul {...stylex.props(s.grid, wide && s.wide)}>{children}</ul>;
export const Rail = ({ children }: { children: ReactNode }) => <ul ref={tiltRail} {...stylex.props(s.rail)}>{children}</ul>;
/** Pessoas e comunidades a conhecer, em cartões, a meio do feed. */
export function Suggestions() {
  const { data } = useGet('suggestPeople'), { data: all } = useGet('getGroups'), list = data?.slice(0, 10) ?? [], groups = all?.filter((g) => !g.joined && g.state !== 'banido').slice(0, 4) ?? [], title = groups.length ? t('Pessoas e comunidades para ti') : t('Pessoas que se calhar conheces');
  return !!data && !!all && list.length + groups.length > 1 && <Card label={title} style={s.ideas}>
    <div {...stylex.props(s.ideasHead)}><Heading small action={<GoButton small variant="text" to="/amigos?ver=sugestoes">{t('Ver todas')}</GoButton>}>{title}</Heading></div>
    <Rail>{list.map((p) => <PersonCard key={p.id} who={p} drop rail />)}{groups.map((g) => <li key={g.id} {...stylex.props(s.idea)}><span aria-hidden data-mar="pedra" {...stylex.props(PAPERS[g.tone] ?? PAPERS[0], s.turf)} style={floor(floorOf(g), 0.8)} /><Go to={`/grupos/${g.id}`} style={s.ideaWho}><span {...stylex.props(s.ideaFace, s.ideaSquare)}><Avatar who={g} size={64} square /></span><span><strong>{g.name}</strong><span {...stylex.props(s.sub, s.small)}>{plural(g.members, 'membro', 'membros')}</span></span></Go><div {...stylex.props(s.ideaActs)}><JoinButton group={g} small /></div></li>)}</Rail>
  </Card>;
}
export const SideCard = ({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) => <Card data-painel="" style={s.card}><Heading small action={action}>{title}</Heading>{children}</Card>;

export const NAMES: Record<CardName, string> = { pedidos: 'Pedidos de amizade', aniversarios: 'Próximos aniversários', contactos: 'Contactos', eventos: 'Próximos encontros', tendencias: 'Assuntos do momento', grupos: 'Comunidades a descobrir', tempo: 'O teu tempo hoje' };
function Requests() { const { data } = useGet('getPeople'), list = data?.filter((p) => p.friendship === 'recebido') ?? []; return list.length ? <SideCard title={t('Pedidos de amizade')} action={<GoButton small variant="text" to="/amigos">{t('Ver todos')}</GoButton>}>{list.slice(0, 2).map((p) => <div key={p.id} data-pedido {...stylex.props(s.request)}><Avatar who={p} size={48} /><div {...stylex.props(s.requestBody)}><div><Go to={`/perfil/${p.handle}`} style={s.name}>{p.name}</Go><span {...stylex.props(s.sub, s.small)}>{p.fresh ? t('Conta nova, sem ninguém em comum.') : [p.work, p.city].filter(Boolean).join(', ')}</span></div><div {...stylex.props(s.actions)}><FriendButton who={p} small /></div></div></div>)}</SideCard> : null; }
function Cakes() { const { data } = useGet('getBirthdays'), list = data?.filter((b) => b.days > 0 && b.days <= 30).slice(0, 3) ?? []; return list.length ? <SideCard title={t('Próximos aniversários')} action={<GoButton small variant="text" to="/aniversarios">{t('Ver todos')}</GoButton>}>{list.map((b) => <Line key={b.person.id} gap={12}><Avatar who={b.person} size={40} /><div><Go to={`/perfil/${b.person.handle}`} style={s.name}>{b.person.name}</Go><span {...stylex.props(s.sub, s.small)}>{dateName(b.date)}, {inDays(b.days).toLowerCase()}</span></div></Line>)}</SideCard> : null; }
function Contacts() {
  const [online, setOnline] = useState(false);
  const { data } = useGet('getPeople'), chat = useOpenChat(), list = (data?.filter((p) => p.friendship === 'amigo') ?? []).sort((a, b) => Number(b.close) - Number(a.close) || Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));
  const active = list.filter((p) => p.online);
  const toggleLabel = online ? t('Ver todos') : t('{n} online', { n: active.length });
  return <SideCard title={t('Contactos')} action={(online || active.length > 0) && (
    <Button small variant="text" aria-pressed={online} aria-label={toggleLabel + ' · ' + t('Só amigos online')} onClick={() => setOnline(!online)}>
      {toggleLabel}
    </Button>
  )}>
    {!data && <RowsSkeleton />}
    <div {...stylex.props(s.list)}>{(online ? active : list).slice(0, 14).map((p) => <button key={p.id} type="button" aria-label={p.online ? t('Falar com {name}, que está por cá', { name: p.name }) : t('Falar com {name}', { name: p.name })} aria-description={p.note?.text ?? (!p.online && p.lastSeen ? ago(p.lastSeen) : undefined)} onClick={() => void chat(p.id)} {...stylex.props(s.contact)}><Avatar who={p} size={40} presence /><span {...stylex.props(s.grow)}>{p.name}{p.note ? <span {...stylex.props(s.sub, s.small, s.one)}>{p.note.text}</span> : !p.online && p.lastSeen && <span {...stylex.props(s.sub, s.small)}>{ago(p.lastSeen)}</span>}</span></button>)}</div>
    {data && online && !active.length && <p role="status" {...stylex.props(s.small)}>{t('Neste momento não está ninguém online.')}</p>}
    {data && !online && !list.length && <p {...stylex.props(s.small)}>{t('Assim que tiveres amigos, aparecem aqui.')}</p>}
  </SideCard>;
}
function Coming() { const { data } = useGet('getEvents', { when: 'futuros' }), list = data?.filter((e) => e.mine === 'vou' || e.mine === 'talvez' || e.friends.length || e.mine === 'convidado').slice(0, 3) ?? []; return list.length ? <SideCard title={t('Próximos encontros')} action={<GoButton small variant="text" to="/eventos">{t('Ver todos')}</GoButton>}>{list.map((e) => <div key={e.id}><Go to={`/eventos/${e.id}`} style={s.name}>{e.name}</Go><span {...stylex.props(s.sub, s.small)}>{fullDate(e.at)}</span></div>)}</SideCard> : null; }
function Trends() { const { data } = useGet('getTrends'); return data?.length ? <SideCard title={t('Assuntos do momento')} action={<GoButton small variant="text" to="/explorar">{t('Explorar')}</GoButton>}><Trending trends={data} small /></SideCard> : null; }
function Discover() { const { data } = useGet('getGroups'), list = data?.filter((g) => !g.joined && g.state !== 'banido').slice(0, 3) ?? []; return list.length ? <SideCard title={t('Comunidades a descobrir')} action={<GoButton small variant="text" to="/grupos">{t('Ver todas')}</GoButton>}>{list.map((g) => <div key={g.id} {...stylex.props(s.request)}><Avatar who={g} size={48} square /><div {...stylex.props(s.requestBody)}><div><Go to={`/grupos/${g.id}`} style={s.name}>{g.name}</Go><span {...stylex.props(s.sub, s.small)}>{g.about}</span></div><div {...stylex.props(s.actions)}><JoinButton group={g} small /></div></div></div>)}</SideCard> : null; }
function Time() { const me = useMe(), { data } = useGet('getUsage'), { used } = spent.use(), today = Math.max(used, data?.week.at(-1)?.secs ?? 0); return <SideCard title={t('O teu tempo hoje')} action={<GoButton small variant="text" to="/definicoes/bem-estar">{t('Definir limite')}</GoButton>}><Line gap={12}>{me.settings.limite > 0 && <Ring value={today / (me.settings.limite * 60)} label={t('Tempo usado hoje')} />}<p>{minutes(Math.round(today / 60))}</p></Line></SideCard>; }
const DRAW: Record<CardName, () => ReactNode> = { pedidos: Requests, aniversarios: Cakes, contactos: Contacts, eventos: Coming, tendencias: Trends, grupos: Discover, tempo: Time };
/** Coluna da direita. Cada pessoa escolhe os cartões e a ordem. */
export function Aside({ without }: { /** Cartão que a página já mostra. */ without?: CardName | undefined }) {
  const { cards } = usePrefs(), { pathname } = useLocation();
  // Os pedidos por responder só pedem atenção no Início: nas outras páginas, o número no menu chega.
  return <aside aria-label={t('Contactos e sugestões')} {...stylex.props(s.aside)}>{cards.filter((k) => k !== without && (k !== 'pedidos' || pathname === '/')).map((k) => { const Draw = DRAW[k]; return Draw && <Draw key={k} />; })}<div {...stylex.props(s.foot)}><Button small variant="text" icon={Pencil} onClick={() => void import('./Customise').then(({ Customise }) => show((close) => <Customise onClose={close} />))}>{t('Personalizar')}</Button></div><nav aria-label={t('Informação e ajuda')} {...stylex.props(s.legal)}>{LAW().map(([to, name]) => <Go key={to} to={to} style={s.law}>{name}</Go>)}</nav></aside>;
}
export const usePerson = (id: string | undefined) => useGetIf(id, 'getProfile', { who: id ?? '' });
