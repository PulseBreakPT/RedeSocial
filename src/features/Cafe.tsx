// «Café?»: escolhe-se a hora e quem, e o primeiro a dizer «bora» fecha o combinado.
import { CalendarClock, Coffee, MessageCircle, Repeat2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { Person } from '../../core/types';
import { useDo, useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { clock, firstName, fold, plural } from '../lib/util';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Empty, Field, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Menu } from '../ui/Menu';
import { Chips, SearchField, Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import { openPlan } from './gather';
import { INK } from './ink';
import { useOpenChat } from './people';
import { PersonCheck } from './pick';
import './vivo.css';

type When = 'agora' | 'almoco' | 'trabalho';
/** As horas que hoje ainda fazem sentido. */
export function times(now: Date): { id: When; label: string; at: number }[] {
  const at = (h: number, m = 0) => new Date(now).setHours(h, m, 0, 0), rest = [0, 6].includes(now.getDay());
  return [{ id: 'agora' as const, label: 'Agora', at: now.getTime() }, { id: 'almoco' as const, label: 'Depois do almoço', at: at(14) }, { id: 'trabalho' as const, label: rest ? 'Ao fim da tarde' : 'Depois do trabalho', at: at(18, 30) }].filter((k) => k.id === 'agora' || k.at > now.getTime() + 30 * 6e4);
}
const ages = (d: number) => (d < 60 ? plural(Math.round(d / 7), 'semana', 'semanas') : d < 365 ? plural(Math.round(d / 30), 'mês', 'meses') : plural(Math.floor(d / 365), 'ano', 'anos'));
export const openCafe = (who: Person[] = []) => show((close) => <Ask who={who} onClose={close} />);
function Ask({ who, onClose }: { who: Person[]; onClose: () => void }) {
  const { data } = useGet('getPeople'), { data: help } = useGet('getCafeHelp'), [place, setPlace] = useState(''), [now] = useState(() => new Date()), list = times(now), [when, setWhen] = useState<When>('agora'), [ids, setIds] = useState(who.map((p) => p.id)), [q, setQ] = useState(''), f = fold(q), days = new Map(help?.last.map((k) => [k.who, k.days]));
  const friends = data?.filter((p) => p.friendship === 'amigo' && !p.memorial).sort((a, b) => Number(b.online) - Number(a.online) || Number(b.close) - Number(a.close) || (days.get(b.id) ?? 0) - (days.get(a.id) ?? 0)), at = list.find((k) => k.id === when)!.at;
  const go = useDo('askCafe', { done: ({ n }) => { onClose(); toast(t('Já perguntámos a {n}. Avisamos-te assim que alguém disser que sim.', { n: plural(n, 'pessoa', 'pessoas') })); } });
  return <Dialog title={t('Café?')} onClose={onClose} foot={<><Button icon={CalendarClock} onClick={() => { onClose(); openPlan({ who: friends?.filter((p) => ids.includes(p.id)) ?? who, what: 'Café', ...(place.trim() && { place: place.trim() }) }); }}>{t('Outro dia')}</Button><Button variant="primary" disabled={!ids.length || go.isPending} onClick={() => go.mutate({ at: when === 'agora' ? Date.now() : at, who: ids, ...(place.trim() && { place: place.trim() }) })}>{ids.length ? t('Perguntar a {n}', { n: ids.length }) : t('Perguntar')}</Button></>}>
    <Stack gap={12}>
      <Text kind="muted">{t('O primeiro a dizer que sim fica com o lugar. Se ninguém puder, desaparece e não se fala mais nisso.')}</Text>
      <Chips label={t('Quando')} value={when} onChange={setWhen} options={list.map((k) => [k.id, k.id === 'agora' ? t(k.label) : `${t(k.label)}, ${clock(k.at)}`] as const)} />
      <Field label={t('Onde (opcional)')} value={place} maxLength={80} onChange={(e) => setPlace(e.target.value)} />
      {!!help?.spots.length && <Chips row label={t('Sítios onde já estiveste com amigos')} value={place} onChange={(k) => setPlace(k === place ? '' : k)} options={help.spots.map((k) => [k, k] as const)} />}
      {friends && !friends.length ? <Empty icon={Coffee} title={t('Ainda não tens cá amigos')}>{t('Assim que juntares amigos, aparecem nesta lista.')}</Empty> : <div>{(friends?.length ?? 0) > 6 && <SearchField label={t('Procurar pessoas')} value={q} onChange={setQ} />}
        {friends?.filter((p) => fold(`${p.name} ${p.handle}`).includes(f)).map((p) => <PersonCheck key={p.id} who={p} on={ids.includes(p.id)} sub={p.online ? t('Está cá agora') : (days.get(p.id) ?? 0) >= 21 ? t('Não se encontram há {time}', { time: ages(days.get(p.id)!) }) : `@${p.handle}`} onChange={(on) => setIds(on ? [...ids, p.id].slice(0, 30) : ids.filter((k) => k !== p.id))} />)}</div>}
    </Stack>
  </Dialog>;
}
/** Aceitar abre logo a conversa; recusar não avisa ninguém. */
export function useCafe() {
  const go = useDo('answerCafe', { also: ['notices', 'chats'] }), navigate = useNavigate();
  return { busy: go.isPending, yes: (id: string) => go.mutate({ id, on: true }, { onSuccess: ({ chat }) => { if (chat) void navigate(`/mensagens/${chat}`); } }), no: (id: string) => go.mutate({ id, on: false }, { onSuccess: () => toast(t('Combinado. Ninguém fica a saber.')) }) };
}
export const CafeActs = ({ id }: { id: string }) => { const { busy, yes, no } = useCafe(); return <><Button small variant="yes" disabled={busy} onClick={() => yes(id)}>{t('Bora')}</Button><Button small disabled={busy} onClick={() => no(id)}>{t('Hoje não')}</Button></>; };
/** Os cafés em aberto: os que me perguntaram e o meu. Sem nenhum, não ocupa lugar. */
export function Cafes() {
  const { data } = useGet('getCafes'), drop = useDo('dropCafe'), chat = useOpenChat(), keep = useDo('keepCafe', { ok: t('Está marcado. Falta só a outra pessoa dizer que sim.') }), when = (k: { at: number; now: boolean; place: string }) => `${k.now ? t('Agora') : t('Hoje às {time}', { time: clock(k.at) })}${k.place ? `, ${k.place}` : ''}`;
  if (!data || (!data.mine && !data.asked.length && !data.going.length)) return null; const { mine } = data;
  const met = [...data.going, ...(mine?.with ? [{ id: mine.id, at: mine.at, now: mine.now, place: mine.place, kept: mine.kept, who: mine.with }] : [])];
  return <Card label={t('Cafés')}><ul className="v-cafe" style={INK}>
    {data.asked.map((k) => <li key={k.id}><Avatar who={k.who} size={48} /><span><b>{t('{name} quer tomar café', { name: firstName(k.who.name) })}</b>{when(k)}</span><div><CafeActs id={k.id} /></div></li>)}
    {met.map((k) => <li key={k.id}><Avatar who={k.who} size={48} /><span><b>{t('Café com {name}', { name: firstName(k.who.name) })}</b>{when(k)}</span><div><Button small icon={MessageCircle} onClick={() => void chat(k.who.id)}>{t('Mensagem')}</Button>{!k.kept && <Menu label={t('Repetir este café')} icon={Repeat2} items={([['semana', 'Todas as semanas'], ['quinzena', 'De quinze em quinze dias'], ['mes', 'Todos os meses']] as const).map(([every, name]) => ({ label: t(name), icon: Repeat2, run: () => keep.mutate({ id: k.id, every }) }))} />}</div></li>)}
    {mine && !mine.with && <li><span className="v-chavena"><Icon as={Coffee} size={22} /></span><span><b>{t('À espera de companhia')}</b>{when(mine)}</span><div><Button small variant="danger" disabled={drop.isPending} onClick={() => void ask({ title: t('Deixar o café para outro dia?'), text: t('O convite sai a toda a gente, sem aviso.'), yes: t('Tirar o convite'), danger: true }).then((ok) => { if (ok) drop.mutate({ id: mine.id }); })}>{t('Tirar')}</Button></div></li>}
  </ul></Card>;
}
export default Cafes;
