import {localState} from '../lib/workspaceStorage';
// O que é de hoje e de amanhã, junto num só cartão: anos, chamadas marcadas, festas e encontros.
import * as stylex from '@stylexjs/stylex';
import { Cake, CalendarDays, PartyPopper, Phone, Video, X, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { rpc } from '../api/backend';
import { touch, useDo, useGet, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { festive } from '../lib/largo';
import { clock, dayLabel, firstName, plural } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Go, GoButton, Heading, Icon, IconButton } from '../ui/controls';
import { Text } from '../ui/kit';
import { toast } from '../ui/toast';
import { WishButton } from './birthdays';
import { useOpenChat } from './people';
import { pickPeople } from './pick';

const s = stylex.create({
  card: { display: 'grid', gap: 8, paddingBlock: 12, paddingInline: { default: 16, [bp.phone]: 16 } },
  row: { display: 'flex', alignItems: 'flex-start', gap: 8 }, body: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 8px', flexGrow: 1, minHeight: 44 }, disc: { display: 'grid', placeItems: 'center', flexShrink: 0, width: 48, height: 48, borderRadius: '50%', backgroundColor: c.hover, color: c.ink }, words: { flexGrow: 1, flexBasis: 90, lineHeight: 1.4 },
});
const day = () => new Date().toDateString(), was = (key: string) => { try { return (import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).getItem(key) === day(); } catch { return false; } }, keep = (key: string) => { try { (import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).setItem(key, day()); } catch { /* só nesta página */ } };
const Disc = ({ icon }: { icon: LucideIcon }) => <span {...stylex.props(s.disc)}><Icon as={icon} size={22} /></span>;
/** Uma linha: a cara ou o sinal, o que é, e um só gesto. */
const Item = ({ lead, title, sub, to, children }: { lead: ReactNode; title: string; sub: string; to?: string; children?: ReactNode }) => { const words = <><Text as="strong" kind="strong">{title}</Text><Text as="span" kind="muted">{sub}</Text></>; return <li {...stylex.props(s.row)}>{lead}<div {...stylex.props(s.body)}>{to ? <Go to={to} style={s.words}>{words}</Go> : <span {...stylex.props(s.words)}>{words}</span>}{children}</div></li>; };
/** Em dia de festa, mandar as saudações a quem se quer, de uma vez só e com as palavras de cada um. */
async function greet(wish: string, done: () => void) {
  const text = await ask({ title: t('Mandar as tuas saudações'), text: t('Vai em mensagem privada para cada pessoa.'), field: { label: t('Mensagem'), value: `${t(wish)}!`, long: true, min: 1, max: 500 }, yes: t('Escolher a quem') }); if (!text) return;
  pickPeople({ title: t('Para quem?'), yes: t('Enviar'), min: 1, max: 100, onDone: (ids) => void (async () => { let n = 0; for (const who of ids) try { const k = await rpc('openChat', { who }); await rpc('sendMessage', { chat: k.id, text }); n++; } catch { /* quem não recebe mensagens fica de fora */ } touch('chats'); toast(n ? t('Enviado a {n}.', { n: plural(n, 'pessoa', 'pessoas') }) : t('Não deu para enviar.')); if (n) done(); })() });
}
const useDay = (me: string) => ({ births: useGet('getBirthdays'), wall: useGet('getWall', { who: me }), plans: useGet('getPlans'), events: useGet('getEvents', { when: 'futuros' }), bonds: useGet('getBonds', { days: 0 }) });
/** Já se sabe o que há hoje: o Início espera por isto para o cartão não empurrar as publicações. */
export const useTodayReady = () => Object.values(useDay(useMe().id)).every((k) => !k.isPending);
export function Today() {
  const me = useMe(), { births: { data: births }, wall: { data: wall }, plans: { data: plans }, events: { data: events }, bonds: { data: bonds } } = useDay(me.id), chat = useOpenChat(), go = useDo('rsvp', { also: ['posts'] });
  const [off, setOff] = useState(() => was('largo:hoje')), [sent, setSent] = useState(() => was('largo:festa')), [all, setAll] = useState(false), wish = festive(new Date()), until = new Date().setHours(48, 0, 0, 0), at = (n: number) => `${dayLabel(n)}, ${clock(n)}`;
  // Espera por tudo, para o cartão não ir crescendo à frente de quem lê.
  if (off || !births || !wall || !plans || !events || !bonds) return null;
  const list = [
    wall.today && <Item key="eu" lead={<Disc icon={Cake} />} title={t('Parabéns, {name}!', { name: firstName(me.name) })} sub={wall.wishes.length ? plural(wall.wishes.length, 'pessoa escreveu no teu mural', 'pessoas escreveram no teu mural') : t('Que tenhas um dia bom.')}>{wall.wishes.length > 0 && <GoButton small to="/aniversarios">{t('Ver mural')}</GoButton>}</Item>,
    ...births.filter((b) => b.days === 0).map((b) => <Item key={b.person.id} lead={<Avatar who={b.person} size={48} />} title={b.person.name} sub={b.wished ? t('Já deste os parabéns') : t('Faz anos hoje')} to={`/perfil/${b.person.handle}`}>{!b.wished && <WishButton b={b} small />}</Item>),
    ...bonds.map((b) => <Item key={`laco${b.person.id}`} lead={<Avatar who={b.person} size={48} />} title={b.person.name} sub={t('Fazem hoje {n} de amizade no Lusorae', { n: plural(b.years, 'ano', 'anos') })} to={`/nos/${b.person.id}`}><Button small onClick={() => void chat(b.person.id)}>{t('Dizer olá')}</Button></Item>),
    ...plans.filter((p) => p.plan.at < until).map((p) => <Item key={p.id} lead={<Disc icon={p.plan.video ? Video : Phone} />} title={p.plan.title} sub={`${at(p.plan.at)}, ${p.chat.name}`} to={`/mensagens/${p.chat.id}?em=${p.id}`} />),
    ...events.filter((e) => !e.days && !e.cancelled && e.at < until && e.mine !== 'nao' && /* Os convites por responder já estão no cimo do Início. */ e.mine !== 'convidado' && (e.mine !== 'nada' || e.friends.length > 0)).map((e) => <Item key={e.id} lead={<Disc icon={CalendarDays} />} title={e.name} sub={`${at(e.at)}${e.place && `, ${e.place}`}`} to={`/eventos/${e.id}`}>{e.mine !== 'vou' && e.mine !== 'espera' && e.free !== 0 && <Button variant="yes" small disabled={go.isPending} onClick={() => go.mutate({ id: e.id, state: 'vou' })}>{t('Vou')}</Button>}</Item>),
    !sent && wish && !wish.startsWith('Hoje é') && <Item key="festa" lead={<Disc icon={PartyPopper} />} title={t(wish)} sub={t('Diz olá a quem não vês há muito.')}><Button small onClick={() => void greet(wish, () => { setSent(true); keep('largo:festa'); })}>{t('Saudar amigos')}</Button></Item>,
  ].filter((k) => !!k);
  return list.length > 0 && <Card label={t('Hoje no Lusorae')} style={s.card}><Heading small action={<IconButton label={t('Esconder por hoje')} icon={X} size={18} onClick={() => { setOff(true); keep('largo:hoje'); }} />}>{t('Hoje no Lusorae')}</Heading><ul style={{ display: 'grid', gap: 16 }}>{all ? list : list.slice(0, 3)}</ul>{!all && list.length > 3 && <Button small variant="text" onClick={() => setAll(true)}>{t('Ver mais {n}', { n: list.length - 3 })}</Button>}</Card>;
}
