// O menu do Lusorae, em roda: tu, a tua gente, as tuas comunidades e os sítios que não cabem na barra de baixo.
import { Bookmark, Cake, CalendarDays, LifeBuoy, LogOut, Settings, ShieldCheck, UserRoundPlus, UsersRound, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth, useGet, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { firstName, plural } from '../lib/util';
import { Avatar } from '../ui/controls';
import type { Item, Items, Seat } from '../ui/Menu';
import { Roda } from '../ui/Roda';
import { useCounts } from './Shell';

const go = (label: string, to: string, icon?: LucideIcon): Item => ({ label, to, ...(icon && { icon }) });
export function Tudo({ at, onClose, onSignOut }: { at: Seat; onClose: () => void; onSignOut: () => void }) {
  const me = useMe(), { data: auth } = useAuth(), navigate = useNavigate(), count = useCounts(), { data: people } = useGet('getPeople'), { data: groups } = useGet('getGroups'), [conta, setConta] = useState<Items>();
  const near = people?.filter((p) => p.friendship === 'amigo' && p.online) ?? [], mine = groups?.filter((g) => g.joined) ?? [], fresh = mine.reduce((n, g) => n + (g.fresh ?? 0), 0);
  // Trocar de conta passa pela guarda dos rascunhos, que só se descarrega aqui.
  useEffect(() => { let on = true; void import('../lib/accountDraftGuard').then((m) => { if (on) setConta(m.accountMenuItems(me, auth?.accounts ?? [], navigate, onSignOut)); }, () => { if (on) setConta([{ label: t('Sair'), icon: LogOut, run: onSignOut }]); }); return () => { on = false; }; }, []);
  if (!conta) return null;
  const other = conta.filter((i): i is Item => !!i && !i.to);
  const items: Items = [
    { label: t('O teu perfil'), to: `/perfil/${me.handle}`, note: `@${me.handle}`, rosto: <Avatar who={me} size={24} /> },
    { label: t('Amigos'), icon: UserRoundPlus, n: count.requests, note: count.requests ? count.requests === 1 ? t('pedido de amizade') : t('pedidos de amizade') : near.length ? t('{n} por cá agora', { n: near.length }) : undefined, more: [go(t('Todos'), '/amigos?ver=todos'), go(t('Pedidos'), '/amigos?ver=pedidos'), go(t('Sugestões'), '/amigos?ver=sugestoes'), go(t('Aniversários'), '/aniversarios', Cake)] },
    near.length > 0 && { label: t('Estão por cá'), rosto: <Avatar who={near[0]!} size={24} presence />, n: near.length, more: near.slice(0, 6).map((p) => ({ label: firstName(p.name), to: `/perfil/${p.handle}` })) },
    // O nome mais comprido fica em baixo, onde a fatia é mais larga.
    go(t('Eventos'), '/eventos', CalendarDays),
    { label: t('Comunidades'), icon: UsersRound, n: fresh, note: fresh ? fresh === 1 ? t('publicação nova') : t('publicações novas') : mine.length ? plural(mine.length, 'comunidade', 'comunidades') : undefined, more: [go(t('Ver todas'), '/grupos'), ...mine.slice(0, 4).map((g) => go(g.name.length > 18 ? `${g.name.slice(0, 17)}…` : g.name, `/grupos/${g.id}`))] },
    go(t('Guardados'), '/guardados', Bookmark),
    { label: t('Definições'), icon: Settings, more: [go(t('Todas'), '/definicoes'), go(t('Aspeto'), '/definicoes/acessibilidade'), go(t('Privacidade'), '/definicoes/privacidade'), go(t('Notificações'), '/definicoes/avisos'), go(t('Ajuda'), '/ajuda', LifeBuoy), ...(me.role === 'pessoa' ? [] : [go(t('Equipa'), '/moderacao', ShieldCheck)])] },
    { label: t('Conta'), icon: LogOut, note: t('Trocar ou sair'), more: other },
  ];
  return <Roda at={at} label={t('Menu')} items={items} onClose={onClose} />;
}
