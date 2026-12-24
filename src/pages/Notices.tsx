import * as stylex from '@stylexjs/stylex';
import { AtSign, Award, BadgeEuro, Bell, Cake, CalendarDays, CheckCheck, Hand, Heart, History, MessageCircle, Package, PhoneMissed, Radio, Repeat2, ScrollText, Settings, ShieldCheck, Trash2, UserRoundCheck, UserRoundPlus, UsersRound, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { NOTICE_TEXT } from '../../core/ctx';
import type { Notice, NoticeKind } from '../../core/types';
import { fire, useDo, useGet } from '../api/queries';
import { Aside, FollowButton, FriendButton, useOpenChat, useWave } from '../features/people';
import { Columns, Failed } from '../features/PostList';
import { Page, tight } from '../layout/Page';
import { t } from '../lib/i18n';
import { ago, clip, sameDay } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { Avatar, Button, Card, Empty, Go, GoButton, Heading, Icon } from '../ui/controls';
import { Menu, Pad, Sr } from '../ui/kit';
import { RowsSkeleton } from '../ui/Skeleton';

const ICONS: Record<NoticeKind, LucideIcon> = { gosto: Heart, gostoComentario: Heart, historia: Heart, comentario: MessageCircle, resposta: MessageCircle, mencao: AtSign, marcado: AtSign, coautor: AtSign, republicou: Repeat2, citou: Repeat2, publicou: ScrollText, amizade: UserRoundPlus, aceite: UserRoundCheck, seguidor: UserRoundPlus, grupoConvite: UsersRound, grupoPedido: UsersRound, grupoAceite: UsersRound, grupoPublicou: UsersRound, grupoPendente: UsersRound, evento: CalendarDays, lembrete: CalendarDays, direto: Radio, chamada: PhoneMissed, subscricao: BadgeEuro, gorjeta: BadgeEuro, compra: Package, encomenda: Package, moderacao: ShieldCheck, recurso: ShieldCheck, nota: ScrollText, tutela: ShieldCheck, memoria: History, resumo: ScrollText, nivel: Award, aniversario: Cake, parabens: Cake, aceno: Hand };
const s = stylex.create({
  // O que ainda não viste tem o fundo azulado, e responde-se logo na linha.
  item: { position: 'relative', marginInline: { default: 12, [bp.phone]: 6 }, marginBottom: 2, borderRadius: 14, backgroundColor: { default: 'transparent', ':hover': c.inset } }, fresh: { backgroundColor: { default: c.soft, ':hover': c.soft } }, row: { display: 'flex', alignItems: 'flex-start', gap: 14, minHeight: 70, paddingBlock: 12, paddingLeft: { default: 12, [bp.phone]: 10 }, paddingRight: 60, borderRadius: 14, backgroundColor: 'transparent', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  face: { position: 'relative', flexShrink: 0 }, kind: { position: 'absolute', right: -7, bottom: -5, display: 'grid', placeItems: 'center', width: 23, height: 23, borderRadius: '50%', backgroundColor: c.ink, color: c.paper, boxShadow: `0 0 0 2px ${c.paper}` }, love: { backgroundColor: c.like }, solo: { display: 'grid', placeItems: 'center', width: 46, height: 46, borderRadius: '50%', backgroundColor: c.inset, color: c.second }, text: { flexGrow: 1, fontSize: 15, lineHeight: 1.45 }, when: { display: 'block', color: c.muted, fontSize: 13 }, quote: { display: 'block', color: c.second, fontSize: 14 }, dot: { position: 'absolute', top: 20, right: 48, width: 9, height: 9, borderRadius: '50%', backgroundColor: c.link }, more: { position: 'absolute', top: 2, right: 2 }, acts: { display: 'flex', flexWrap: 'wrap', gap: 8, paddingLeft: { default: 72, [bp.phone]: 70 }, paddingRight: 12, paddingBottom: 14 }, list: { paddingBottom: 14 },
});
const LOVE = new Set<NoticeKind>(['gosto', 'gostoComentario', 'historia']);
const OPEN: Partial<Record<NoticeKind, string>> = { evento: 'Ver convite', grupoConvite: 'Ver comunidade', grupoPedido: 'Ver pedido', grupoPendente: 'Rever', comentario: 'Responder', resposta: 'Responder', mencao: 'Responder', direto: 'Assistir', aniversario: 'Dar os parabéns' };
/** O gesto que cada aviso pede, sem sair da lista. */
function Acts({ n }: { n: Notice }) {
  const a = n.who[0], [back, setBack] = useState(false), chat = useOpenChat(), wave = useWave(), seen = () => { if (!n.read) fire('readNotices', { ids: [n.id] }); };
  if (n.kind === 'amizade' && a) return a.friendship === 'recebido' ? <div onClick={seen} {...stylex.props(s.acts)}><FriendButton who={a} small /></div> : a.friendship === 'amigo' ? <div {...stylex.props(s.acts)}><Button small icon={MessageCircle} onClick={() => void chat(a.id)}>{t('Mensagem')}</Button></div> : null;
  if (n.kind === 'aceno' && a?.friendship === 'amigo') return <div {...stylex.props(s.acts)}>{!back && <Button small icon={Hand} onClick={() => { seen(); wave(a, () => setBack(true)); }}>{t('Acenar de volta')}</Button>}<Button small icon={MessageCircle} onClick={() => { seen(); void chat(a.id); }}>{t('Mensagem')}</Button></div>;
  if (n.kind === 'aceite' && a?.friendship === 'amigo') return <div {...stylex.props(s.acts)}><Button small icon={MessageCircle} onClick={() => { seen(); void chat(a.id); }}>{t('Dizer olá')}</Button></div>;
  if (n.kind === 'seguidor' && a && !a.following && a.friendship !== 'amigo') return <div onClick={seen} {...stylex.props(s.acts)}><FollowButton who={a} small /></div>;
  return OPEN[n.kind] ? <div onClick={seen} {...stylex.props(s.acts)}><GoButton small to={n.href}>{t(OPEN[n.kind]!)}</GoButton></div> : null;
}
function Item({ n }: { n: Notice }) {
  const [a, b] = n.who, who = a && (n.more > 1 ? t('{a}, {b} e mais {n}', { a: a.name, b: b?.name ?? '', n: n.more - 1 }) : b ? t('{a} e {b}', { a: a.name, b: b.name }) : a.name);
  return <li {...stylex.props(s.item, !n.read && s.fresh)}><Go to={n.href} onClick={() => { if (!n.read) fire('readNotices', { ids: [n.id] }); }} style={s.row}><span {...stylex.props(s.face)}>{a ? <><Avatar who={a} size={46} /><span {...stylex.props(s.kind, LOVE.has(n.kind) && s.love)}><Icon as={ICONS[n.kind]} size={13} filled={LOVE.has(n.kind)} /></span></> : <span {...stylex.props(s.solo)}><Icon as={ICONS[n.kind]} size={21} /></span>}</span><span {...stylex.props(s.text)}>{who && <strong>{who} </strong>}{t(NOTICE_TEXT[n.kind])}{n.name && <strong> {t(n.name)}</strong>}{n.text && <span {...stylex.props(s.quote)}>{clip(t(n.text), 200)}</span>}<span {...stylex.props(s.when)}>{ago(n.at)}</span></span>{!n.read && <span {...stylex.props(s.dot)}><Sr>{t('Por ver')}</Sr></span>}</Go><Acts n={n} /><span {...stylex.props(s.more)}><Menu label={t('Opções da notificação')} size={18} items={[!n.read && { label: t('Marcar como vista'), icon: CheckCheck, run: () => fire('readNotices', { ids: [n.id] }) }, { label: t('Apagar esta notificação'), icon: Trash2, danger: true, run: () => fire('deleteNotice', { id: n.id }) }]} /></span></li>;
}
type View = 'todas' | 'novas' | 'mencoes';
export default function Notices() {
  const { data, error } = useGet('getNotices'), [view, setView] = useState<View>('todas'), read = useDo('readNotices'), fresh = data?.filter((n) => !n.read) ?? [], list = view === 'novas' && data ? fresh : view === 'mencoes' ? data?.filter((n) => ['mencao', 'marcado', 'resposta', 'coautor'].includes(n.kind)) : data, now = Date.now(), today = list?.filter((n) => sameDay(n.at, now)) ?? [], old = list?.filter((n) => !sameDay(n.at, now)) ?? [];
  return <Page title={t('Notificações')} actions={<>{fresh.length > 0 && <Button icon={CheckCheck} title={t('Marcar como vistas')} style={tight} onClick={() => read.mutate({})}>{t('Marcar como vistas')}</Button>}<GoButton to="/definicoes/avisos" icon={Settings} style={tight}>{t('Escolher')}</GoButton></>} tabs={[{ id: 'todas', label: t('Todas'), icon: Bell }, { id: 'novas', label: t('Por ver'), count: fresh.length }, { id: 'mencoes', label: t('Menções'), icon: AtSign }]} tab={view} onTab={(v: View) => setView(v)}><Columns side={<Aside without="pedidos" />}>{error ? <Failed error={error} /> : !list ? <Card><RowsSkeleton /></Card> : !list.length ? <Card><Empty icon={Bell} title={t('Está tudo visto')}>{t('Avisamos-te aqui quando houver novidades.')}</Empty></Card> : [[t('Hoje'), today] as const, [t('Antes'), old] as const].map(([name, l]) => l.length > 0 && <Card key={name} label={name}><Pad><Heading>{name}</Heading></Pad><ul {...stylex.props(s.list)}>{l.map((n) => <Item key={n.id} n={n} />)}</ul></Card>)}</Columns></Page>;
}
