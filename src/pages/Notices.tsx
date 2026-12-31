import { type Person } from '../../core/types';
import { FaceRail } from '../features/social';
import { useView } from '../lib/view';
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
import { sameDay, plural } from '../lib/util';
import { Button, Card, Empty, Heading, IconButton } from '../ui/controls';
import { Pad, Menu } from '../ui/kit';
import { RowsSkeleton } from '../ui/Skeleton';
import { ABOUT, gone, Item, Noisy } from '../features/notice-rows';
import { Procuraram } from '../features/montra/conta';

type View = 'todas' | 'novas' | 'responder' | 'mencoes';
export default function Notices() {
  const { data: all, error } = useGet('getNotices'), out = gone.use(), data = all?.filter((n) => !out.includes(n.id)), [view, setView] = useView<View>('ver', 'todas', ['todas', 'novas', 'responder', 'mencoes']), [chosen, setChosen] = useState<string[]>(), wipe = useDo('deleteNotices', { done: () => setChosen(undefined) }), [picked, setKind] = useView<NoticeGroup | ''>('sobre', ''), kinds = (Object.keys(ABOUT) as NoticeGroup[]).filter((k) => data?.some((n) => NOTICE_GROUP[n.kind] === k)), kind = kinds.includes(picked as NoticeGroup) ? picked : '', read = useDo('readNotices'), fresh = data?.filter((n) => !n.read) ?? [], list = (view === 'novas' && data ? fresh : view === 'responder' ? data?.filter((n) => n.open) : view === 'mencoes' ? data?.filter((n) => ['mencao', 'marcado', 'resposta', 'coautor'].includes(n.kind)) : data)?.filter((n) => !kind || view === 'mencoes' || NOTICE_GROUP[n.kind] === kind), now = Date.now(), week = now - 7 * 864e5, wait = list?.filter((n) => n.open) ?? [], rest = list?.filter((n) => !n.open) ?? [], today = rest.filter((n) => sameDay(n.at, now)), near = rest.filter((n) => !sameDay(n.at, now) && n.at > week), old = rest.filter((n) => !sameDay(n.at, now) && n.at <= week);
  const reading = useRef(false);
  const markSeen = async (ids?: string[]) => {
    if (reading.current) return; reading.current = true;
    try { await read.mutateAsync(ids ? { ids } : {}); if (ids) setChosen(current => current === ids ? undefined : current); }
    catch { /* useDo apresenta a falha; a seleção é preservada. */ } finally { reading.current = false; }
  };
  const seen = new Map<string, { who: Person; n: number }>(); for (const n of data ?? []) if (n.at > Date.now() - 7 * 864e5) for (const p of n.who) { const k = seen.get(p.id); if (k) k.n++; else seen.set(p.id, { who: p, n: 1 }); }
  const often = [...seen.values()].sort((a, b) => b.n - a.n).slice(0, 12);
  return <Page title={t('Notificações')} sub={fresh.length ? plural(fresh.length, 'por ver', 'por ver') : data && t('Está tudo visto')} actions={<>{chosen && <IconButton label={t('Deixar de escolher')} icon={X} onClick={() => setChosen(undefined)} />}{fresh.length > 0 && !chosen && <Button icon={CheckCheck} data-dica={t('Marcar como vistas')} style={tight} disabled={read.isPending} aria-busy={read.isPending} onClick={() => void markSeen()}>{t('Marcar como vistas')}</Button>}<Menu label={t('Opções das notificações')} items={[!!data?.length && !chosen && { label: t('Escolher várias'), icon: ListChecks, run: () => setChosen([]) }, { label: t('Do que me avisam'), icon: Settings, to: '/definicoes/avisos' }]} /></>} tabs={[{ id: 'todas', label: t('Todas'), icon: Bell }, { id: 'novas', label: t('Por ver'), count: fresh.length }, { id: 'responder', label: t('Por responder'), count: data?.filter((n) => n.open).length ?? 0 }, { id: 'mencoes', label: t('Menções'), icon: AtSign }]} tab={view} onTab={(v: View) => setView(v)} tabEnd={view !== 'mencoes' && kinds.length > 1 && <Menu label={t('Mostrar')} icon={ListFilter} items={[{ label: t('De tudo'), on: !kind, run: () => setKind('') }, ...kinds.map((k) => ({ label: t(ABOUT[k]!), on: k === kind, run: () => setKind(k) }))]} />}><Columns side={<Aside without="pedidos" />}><Noisy />{kind && view !== 'mencoes' && <Card><Pad><Button small icon={X} onClick={() => setKind('')}>{t('Só {isto}', { isto: t(ABOUT[kind]!) })}</Button></Pad></Card>}{error ? <Failed error={error} /> : !list ? <Card><RowsSkeleton /></Card> : !list.length ? <Card><Empty icon={view === 'mencoes' ? AtSign : Bell} title={view === 'mencoes' ? t('Ainda ninguém chamou por ti') : t('Está tudo em dia')} action={!!data?.length && <Button onClick={() => (view === 'todas' ? setKind('') : setView('todas'))}>{t('Ver todas')}</Button>}>{t('Assim que alguém chamar por ti, sabes aqui.')}</Empty></Card> : [[t('À espera de ti'), wait] as const, [t('Hoje'), today] as const, [t('Esta semana'), near] as const, [t('Antes'), old] as const].map(([name, l]) => l.length > 0 && <Card key={name} label={name}><Pad><Heading>{name}</Heading></Pad><ul className="r-avisos" style={INK}>{l.map((n) => <Item key={n.id} n={n} pick={chosen && { on: chosen.includes(n.id), flip: () => setChosen(chosen.includes(n.id) ? chosen.filter((k) => k !== n.id) : [...chosen, n.id]) }} />)}</ul></Card>)}{chosen && <PickBar n={chosen.length}><Button small onClick={() => setChosen(list?.slice(0, 200).map((n) => n.id))}>{t('Todas')}</Button><Button small icon={CheckCheck} disabled={!chosen.length || read.isPending} aria-busy={read.isPending} onClick={() => void markSeen(chosen)}>{t('Marcar como vistas')}</Button><Button small variant="danger" disabled={!chosen.length || wipe.isPending} onClick={async () => { if (await ask({ title: chosen.length === 1 ? t('Apagar esta notificação?') : t('Apagar {n} notificações?', { n: chosen.length }), yes: t('Apagar'), danger: true })) wipe.mutate({ ids: chosen }); }}>{t('Apagar')}</Button></PickBar>}{/* O resumo vem depois: primeiro o que espera por uma resposta. */}{view === 'todas' && !kind && !!data && !chosen && <Procuraram list={data} group={(n) => NOTICE_GROUP[n.kind]} names={ABOUT} pick={(k) => { setKind(k); scrollTo({ top: 0 }); }} />}{view === 'todas' && !kind && often.length > 2 && <FaceRail title={t('Quem mais te procurou esta semana')} people={often.map((k) => k.who)} say={(p) => plural(often.find((k) => k.who.id === p.id)!.n, 'vez', 'vezes')} />}</Columns></Page>;
}
