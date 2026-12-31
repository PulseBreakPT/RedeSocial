import './palco.css';
import type { Notice, Person } from '../../core/types';
import { useView } from '../lib/view';
import './notices.css';
import { AtSign, Bell, CheckCheck, ListChecks, Settings, X, ListFilter } from 'lucide-react';
import { useRef, useState } from 'react';
import { NOTICE_GROUP } from '../../core/ctx';
import type { NoticeGroup } from '../../core/types';
import { useDo, useGet } from '../api/queries';
import { Aside } from '../features/people';
import { Columns, Failed } from '../features/PostList';
import { INK } from '../features/rows';
import { Page, tight } from '../layout/Page';
import { t } from '../lib/i18n';
import { ask } from '../ui/ask';
import { PickBar } from '../features/PickBar';
import { ago, firstName, sameDay, plural } from '../lib/util';
import { Avatar, Button, Card, Empty, GoButton, Heading, IconButton } from '../ui/controls';
import { Pad, Menu } from '../ui/kit';
import { RowsSkeleton } from '../ui/Skeleton';
import { ABOUT, Calm, calmItem, gone, Item, Noisy, Seal, useCalm } from '../features/notice-rows';
import { Procuraram } from '../features/montra/conta';

interface Met { who: Person; last: Notice; fresh: number }
/** Quem te chamou esta semana, com o desenho do que fez. Tocar numa cara mostra só o que é dessa pessoa. */
function Called({ list, at, pick }: { list: Met[]; at: string; pick: (id: string) => void }) {
  return <div className="q-fila q-chamou"><ul aria-label={t('Quem te chamou esta semana')}>{list.map(({ who, last, fresh }) => <li key={who.id}><button type="button" aria-pressed={at === who.id} onClick={() => pick(at === who.id ? '' : who.id)}><Avatar who={who} size={64} px={26} gap={3} seal={<Seal n={last} size={14} />} /><b>{firstName(who.name)}</b><small>{fresh > 0 ? <><i aria-hidden />{plural(fresh, 'nova', 'novas')}</> : ago(last.at)}</small></button></li>)}</ul></div>;
}
type View = 'todas' | 'novas' | 'responder' | 'mencoes';
export default function Notices() {
  const { data: all, error } = useGet('getNotices'), out = gone.use(), data = all?.filter((n) => !out.includes(n.id)), [view, setView] = useView<View>('ver', 'todas', ['todas', 'novas', 'responder', 'mencoes']), [chosen, setChosen] = useState<string[]>(), wipe = useDo('deleteNotices', { done: () => setChosen(undefined) }), [picked, setKind] = useView<NoticeGroup | ''>('sobre', ''), [asked, setBy] = useView<string>('quem', ''), calm = useCalm(), kinds = (Object.keys(ABOUT) as NoticeGroup[]).filter((k) => data?.some((n) => NOTICE_GROUP[n.kind] === k)), kind = kinds.includes(picked as NoticeGroup) ? picked : '', read = useDo('readNotices'), fresh = data?.filter((n) => !n.read) ?? [], now = Date.now(), week = now - 7 * 864e5, met = new Map<string, Met>();
  for (const n of data ?? []) if (n.at > week) for (const p of n.who) { if (p.id === 'apagado') continue; const k = met.get(p.id), one = n.read ? 0 : 1; if (k) k.fresh += one; else met.set(p.id, { who: p, last: n, fresh: one }); }
  const by = met.get(asked)?.who, called = [...met.values()].slice(0, 20),
    list = (view === 'novas' && data ? fresh : view === 'responder' ? data?.filter((n) => n.open) : view === 'mencoes' ? data?.filter((n) => ['mencao', 'marcado', 'resposta', 'coautor'].includes(n.kind)) : data)?.filter((n) => (!kind || view === 'mencoes' || NOTICE_GROUP[n.kind] === kind) && (!by || n.who.some((p) => p.id === by.id))), wait = list?.filter((n) => n.open) ?? [], rest = list?.filter((n) => !n.open) ?? [], day = (n: Notice) => (sameDay(n.at, now) ? 0 : sameDay(n.at, now - 864e5) ? 1 : n.at > week ? 2 : 3), days = [t('Hoje'), t('Ontem'), t('Esta semana'), t('Antes')].map((name, i) => [name, rest.filter((n) => day(n) === i)] as const).filter(([, l]) => l.length), few = view === 'todas' && !chosen ? wait.slice(0, 6) : wait;
  const reading = useRef(false);
  const markSeen = async (ids?: string[]) => {
    if (reading.current) return; reading.current = true;
    try { await read.mutateAsync(ids ? { ids } : {}); if (ids) setChosen(current => current === ids ? undefined : current); }
    catch { /* useDo apresenta a falha; a seleção é preservada. */ } finally { reading.current = false; }
  };
  const choose = (n: Notice) => chosen && { on: chosen.includes(n.id), flip: () => setChosen(chosen.includes(n.id) ? chosen.filter((k) => k !== n.id) : [...chosen, n.id]) };
  return <Page title={t('Notificações')} sub={fresh.length ? plural(fresh.length, 'por ver', 'por ver') : data && t('Está tudo visto')} actions={<>{chosen && <IconButton label={t('Deixar de escolher')} icon={X} onClick={() => setChosen(undefined)} />}{fresh.length > 0 && !chosen && <Button icon={CheckCheck} data-dica={t('Marcar como vistas')} style={tight} disabled={read.isPending} aria-busy={read.isPending} onClick={() => void markSeen()}>{t('Marcar como vistas')}</Button>}<Menu label={t('Opções das notificações')} items={[calmItem(calm), !!data?.length && !chosen && { label: t('Escolher várias'), icon: ListChecks, run: () => setChosen([]) }, { label: t('Do que me avisam'), icon: Settings, to: '/definicoes/avisos' }]} /></>} above={called.length > 1 && <Called list={called} at={by?.id ?? ''} pick={setBy} />} tabs={[{ id: 'todas', label: t('Todas'), icon: Bell }, { id: 'novas', label: t('Por ver'), count: fresh.length }, { id: 'responder', label: t('Por responder'), count: data?.filter((n) => n.open).length ?? 0 }, { id: 'mencoes', label: t('Menções'), icon: AtSign }]} tab={view} onTab={(v: View) => setView(v)} tabEnd={view !== 'mencoes' && kinds.length > 1 && <Menu label={t('Mostrar')} icon={ListFilter} items={[{ label: t('De tudo'), on: !kind, run: () => setKind('') }, ...kinds.map((k) => ({ label: t(ABOUT[k]!), on: k === kind, run: () => setKind(k) }))]} />}><Columns side={<Aside without="pedidos" />}><Calm calm={calm} /><Noisy />{(by || (kind && view !== 'mencoes')) && <div className="n-so">{by && <><Button small icon={X} onClick={() => setBy('')}>{t('Só de {name}', { name: firstName(by.name) })}</Button><GoButton small to={`/perfil/${by.handle}`}>{t('Ver o perfil')}</GoButton></>}{kind && view !== 'mencoes' && <Button small icon={X} onClick={() => setKind('')}>{t('Só {isto}', { isto: t(ABOUT[kind]!) })}</Button>}</div>}{error ? <Failed error={error} /> : !list ? <Card><RowsSkeleton /></Card> : !list.length ? <Card><Empty icon={view === 'mencoes' ? AtSign : Bell} title={view === 'mencoes' ? t('Ainda ninguém chamou por ti') : t('Está tudo em dia')} action={!!data?.length && <Button onClick={() => (by ? setBy('') : view === 'todas' ? setKind('') : setView('todas'))}>{t('Ver todas')}</Button>}>{t('Assim que alguém chamar por ti, sabes aqui.')}</Empty></Card> : <>{wait.length > 0 && <Card label={t('À espera de ti')} data-peca="preto espera"><Pad><Heading action={few.length < wait.length && <Button small onClick={() => setView('responder')}>{t('Ver os {n}', { n: wait.length })}</Button>}>{t('À espera de ti')}</Heading></Pad><ul className="r-fila" style={INK} data-todos={view !== 'todas' || !!chosen || undefined}>{few.map((n) => <Item key={n.id} n={n} deck pick={choose(n)} />)}</ul></Card>}{days.map(([name, l]) => { const k = l.filter((n) => !n.read).length; return <Card key={name} label={name}><Pad><Heading action={k > 0 && <small className="n-conta">{plural(k, 'por ver', 'por ver')}</small>}>{name}</Heading></Pad><ul className="r-avisos" style={INK}>{l.map((n) => <Item key={n.id} n={n} pick={choose(n)} />)}</ul></Card>; })}</>}{view === 'todas' && !kind && !by && !!data && <Procuraram list={data} group={(n) => NOTICE_GROUP[n.kind]} names={ABOUT} pick={(k) => { setKind(k); scrollTo({ top: 0 }); }} />}{chosen && <PickBar n={chosen.length}><Button small onClick={() => setChosen(list?.slice(0, 200).map((n) => n.id))}>{t('Todas')}</Button><Button small icon={CheckCheck} disabled={!chosen.length || read.isPending} aria-busy={read.isPending} onClick={() => void markSeen(chosen)}>{t('Marcar como vistas')}</Button><Button small variant="danger" disabled={!chosen.length || wipe.isPending} onClick={async () => { if (await ask({ title: chosen.length === 1 ? t('Apagar esta notificação?') : t('Apagar {n} notificações?', { n: chosen.length }), yes: t('Apagar'), danger: true })) wipe.mutate({ ids: chosen }); }}>{t('Apagar')}</Button></PickBar>}</Columns></Page>;
}
