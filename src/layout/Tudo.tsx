// O menu do Lusorae: tu, a tua gente, as tuas comunidades e os sítios que não cabem na barra de baixo.
import * as stylex from '@stylexjs/stylex';
import { Bell, Bookmark, Cake, CalendarDays, LayoutGrid, LifeBuoy, LockKeyhole, LogOut, Palette, Send, Settings, ShieldCheck, SlidersHorizontal, Sparkles, UserRoundPlus, UsersRound, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth, useGet, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { firstName } from '../lib/util';
import { Avatar, FACE_TONES } from '../ui/controls';
import type { Item, Items, Seat } from '../ui/Menu';
import { Liquido } from '../ui/Liquido';
import { useCounts } from './Shell';
import { callPeople } from '../lib/chamar';

const go = (label: string, to: string, icon?: LucideIcon): Item => ({ label, to, ...(icon && { icon }) });
export function Tudo({ at, onClose, onSignOut }: { at: Seat; onClose: () => void; onSignOut: () => void }) {
  const me = useMe(), { data: auth } = useAuth(), navigate = useNavigate(), count = useCounts(), { data: people } = useGet('getPeople'), { data: groups } = useGet('getGroups'), [conta, setConta] = useState<Items>();
  const near = people?.filter((p) => p.friendship === 'amigo' && p.online) ?? [], mine = groups?.filter((g) => g.joined) ?? [], fresh = mine.reduce((n, g) => n + (g.fresh ?? 0), 0);
  // Trocar de conta passa pela guarda dos rascunhos, que só se descarrega aqui.
  useEffect(() => { let on = true; void import('../lib/accountDraftGuard').then((m) => { if (on) setConta(m.accountMenuItems(me, auth?.accounts ?? [], navigate, onSignOut)); }, () => { if (on) setConta([{ label: t('Sair'), icon: LogOut, run: onSignOut }]); }); return () => { on = false; }; }, []);
  if (!conta) return null;
  const other = conta.filter((i): i is Item => !!i && !i.to);
  const items: Items = [
    { label: me.name, to: `/perfil/${me.handle}`, note: t('Ver o teu perfil'), rosto: <Avatar who={me} size={40} /> },
    // No computador já se veem ao lado, nos contactos.
    ...(matchMedia('(max-width: 640px)').matches ? near : []).slice(0, 5).map((p): Item => ({ label: firstName(p.name), to: `/perfil/${p.handle}`, cara: true, rosto: <Avatar who={p} size={40} presence /> })),
    { tile: true, label: t('Amigos'), icon: UserRoundPlus, n: count.requests, note: count.requests ? count.requests === 1 ? t('pedido de amizade') : t('pedidos de amizade') : undefined, more: [go(t('Todos'), '/amigos?ver=todos', UsersRound), { ...go(t('Pedidos'), '/amigos?ver=pedidos', UserRoundPlus), n: count.requests, note: t('por responder') }, go(t('Sugestões'), '/amigos?ver=sugestoes', Sparkles), go(t('Aniversários'), '/aniversarios', Cake)] },
    { tile: true, label: t('Comunidades'), icon: UsersRound, n: fresh, note: fresh ? fresh === 1 ? t('publicação nova') : t('publicações novas') : undefined, more: [go(t('Ver todas'), '/grupos', LayoutGrid), ...mine.slice(0, 4).map((g): Item => ({ ...go(g.name.length > 26 ? `${g.name.slice(0, 25)}…` : g.name, `/grupos/${g.id}`), n: g.fresh, note: g.fresh ? g.fresh === 1 ? t('publicação nova') : t('publicações novas') : undefined, rosto: <i aria-hidden className={`lm-casa ${stylex.props(FACE_TONES[g.tone] ?? FACE_TONES[0]).className}`}>{g.name.trim().charAt(0)}</i> }))] },
    { ...go(t('Eventos'), '/eventos', CalendarDays), tile: true }, { ...go(t('Guardados'), '/guardados', Bookmark), tile: true },
    { label: t('Chama a tua gente'), icon: Send, run: () => callPeople(me) },
    { label: t('Definições'), icon: Settings, more: [go(t('Todas'), '/definicoes', SlidersHorizontal), go(t('Aspeto'), '/definicoes/acessibilidade', Palette), go(t('Privacidade'), '/definicoes/privacidade', LockKeyhole), go(t('Notificações'), '/definicoes/avisos', Bell), go(t('Ajuda'), '/ajuda', LifeBuoy), ...(me.role === 'pessoa' ? [] : [go(t('Equipa'), '/moderacao', ShieldCheck)])] },
    { label: t('Conta'), icon: LogOut, note: t('Trocar ou sair'), more: other },
  ];
  return <Liquido at={at} label={t('Menu')} items={items} pares onClose={onClose} />;
}
