import * as stylex from '@stylexjs/stylex';
import { AtSign, Award, BadgeEuro, Bell, Cake, CalendarDays, CheckCheck, Heart, History, MessageCircle, Package, PhoneMissed, Radio, Repeat2, ScrollText, Settings, ShieldCheck, Trash2, UserRoundCheck, UserRoundPlus, UsersRound, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { NOTICE_TEXT } from '../../core/ctx';
import type { Notice, NoticeKind } from '../../core/types';
import { fire, useDo, useGet } from '../api/queries';
import { Failed } from '../features/PostList';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { ago, clip, sameDay } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { Avatar, Button, Card, Empty, Go, GoButton, hideOnPhone, Icon, IconButton } from '../ui/controls';
import { Pad, Sr, Stack, Text } from '../ui/kit';
import { RowsSkeleton } from '../ui/Skeleton';

const ICONS: Record<NoticeKind, LucideIcon> = { gosto: Heart, gostoComentario: Heart, historia: Heart, comentario: MessageCircle, resposta: MessageCircle, mencao: AtSign, marcado: AtSign, coautor: AtSign, republicou: Repeat2, citou: Repeat2, publicou: ScrollText, amizade: UserRoundPlus, aceite: UserRoundCheck, seguidor: UserRoundPlus, grupoConvite: UsersRound, grupoPedido: UsersRound, grupoAceite: UsersRound, grupoPublicou: UsersRound, grupoPendente: UsersRound, evento: CalendarDays, lembrete: CalendarDays, direto: Radio, chamada: PhoneMissed, subscricao: BadgeEuro, gorjeta: BadgeEuro, compra: Package, encomenda: Package, moderacao: ShieldCheck, recurso: ShieldCheck, nota: ScrollText, tutela: ShieldCheck, memoria: History, resumo: ScrollText, nivel: Award, aniversario: Cake, parabens: Cake };
const s = stylex.create({
  box: { maxWidth: 900, width: '100%', marginInline: 'auto', overflow: 'hidden' }, item: { display: 'flex', alignItems: 'center', paddingRight: 8, borderTopWidth: { default: 1, ':first-child': 0 }, borderTopStyle: 'solid', borderTopColor: c.rule }, row: { flexGrow: 1, display: 'flex', alignItems: 'center', gap: 14, minHeight: 76, paddingBlock: 12, paddingInline: { default: 24, [bp.phone]: 16 }, backgroundColor: { default: 'transparent', ':hover': c.inset }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  face: { position: 'relative', flexShrink: 0 }, kind: { position: 'absolute', right: -7, bottom: -5, display: 'grid', placeItems: 'center', width: 23, height: 23, borderRadius: '50%', backgroundColor: c.ink, color: c.paper, boxShadow: `0 0 0 2px ${c.paper}` }, love: { backgroundColor: c.like }, solo: { display: 'grid', placeItems: 'center', width: 46, height: 46, borderRadius: '50%', backgroundColor: c.inset, color: c.second }, text: { flexGrow: 1, fontSize: 15, lineHeight: 1.45 }, when: { display: 'block', color: c.muted, fontSize: 13 }, quote: { display: 'block', color: c.second, fontSize: 14 }, dot: { flexShrink: 0, width: 10, height: 10, borderRadius: '50%', backgroundColor: c.link },
});
const LOVE = new Set<NoticeKind>(['gosto', 'gostoComentario', 'historia']);
function Item({ n }: { n: Notice }) {
  const [a, b] = n.who, who = a && (n.more > 1 ? t('{a}, {b} e mais {n}', { a: a.name, b: b?.name ?? '', n: n.more - 1 }) : b ? t('{a} e {b}', { a: a.name, b: b.name }) : a.name);
  return <li {...stylex.props(s.item)}><Go to={n.href} onClick={() => { if (!n.read) fire('readNotices', { ids: [n.id] }); }} style={s.row}><span {...stylex.props(s.face)}>{a ? <><Avatar who={a} size={46} /><span {...stylex.props(s.kind, LOVE.has(n.kind) && s.love)}><Icon as={ICONS[n.kind]} size={13} filled={LOVE.has(n.kind)} /></span></> : <span {...stylex.props(s.solo)}><Icon as={ICONS[n.kind]} size={21} /></span>}</span><span {...stylex.props(s.text)}>{who && <strong>{who} </strong>}{t(NOTICE_TEXT[n.kind])}{n.name && <strong> {t(n.name)}</strong>}{n.text && <span {...stylex.props(s.quote)}>{clip(t(n.text), 200)}</span>}<span {...stylex.props(s.when)}>{ago(n.at)}</span></span>{!n.read && <span {...stylex.props(s.dot)}><Sr>{t('Por ver')}</Sr></span>}</Go><IconButton label={t('Apagar esta notificação')} icon={Trash2} size={17} onClick={() => fire('deleteNotice', { id: n.id })} /></li>;
}
type View = 'todas' | 'novas' | 'mencoes';
export default function Notices() {
  const { data, error } = useGet('getNotices'), [view, setView] = useState<View>('todas'), read = useDo('readNotices'), fresh = data?.filter((n) => !n.read) ?? [], list = view === 'novas' && data ? fresh : view === 'mencoes' ? data?.filter((n) => ['mencao', 'marcado', 'resposta', 'coautor'].includes(n.kind)) : data, now = Date.now(), today = list?.filter((n) => sameDay(n.at, now)) ?? [], old = list?.filter((n) => !sameDay(n.at, now)) ?? [];
  return <Page title={t('Notificações')} actions={<>{fresh.length > 0 && <Button icon={CheckCheck} aria-label={t('Marcar como vistas')} title={t('Marcar como vistas')} onClick={() => read.mutate({})}><span {...stylex.props(hideOnPhone)}>{t('Marcar como vistas')}</span></Button>}<GoButton to="/definicoes/avisos" icon={Settings}>{t('Escolher')}</GoButton></>} tabs={[{ id: 'todas', label: t('Todas'), icon: Bell }, { id: 'novas', label: t('Por ver'), count: fresh.length }, { id: 'mencoes', label: t('Menções'), icon: AtSign }]} tab={view} onTab={(v: View) => setView(v)}><Stack gap={20}>{error ? <Failed error={error} /> : !list ? <Card style={s.box}><RowsSkeleton /></Card> : !list.length ? <Card style={s.box}><Empty icon={Bell} title={t('Está tudo visto')}>{t('Avisamos-te aqui quando houver novidades.')}</Empty></Card> : [[t('Hoje'), today] as const, [t('Antes'), old] as const].map(([name, l]) => l.length > 0 && <Card key={name} style={s.box} label={name}><Pad><Text kind="strong">{name}</Text></Pad><ul>{l.map((n) => <Item key={n.id} n={n} />)}</ul></Card>)}</Stack></Page>;
}
