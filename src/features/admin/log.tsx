// O registo: quem fez o quê e quando. Não se apaga nem se edita.
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download, ScrollText } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { rpc, type Out } from '../../api/backend';
import { q as ask, useMe } from '../../api/queries';
import { t } from '../../lib/i18n';
import { ago, clock, dayLabel, fullDate, plural, sameDay } from '../../lib/util';
import { Avatar, Button, Empty, Go } from '../../ui/controls';
import { Filters } from '../../ui/Filters';
import { SearchField, Select, Text } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { Failed } from '../PostList';
import { csv, Panel } from './kit';

type Entry = Out<'getLog'>['items'][number];
export const conta = (who: string) => `/administracao?ver=contas&conta=${who}`;
export const Lines = ({ list, small }: { list: Entry[]; small?: boolean }) => (list.length ? <ul className="al-list">{list.map((l, i) => { const first = !small && (!i || !sameDay(l.at, list[i - 1]!.at)); return <li key={l.id}>{first && <h3 className="al-day">{dayLabel(l.at)}</h3>}<div className="al-one"><Avatar who={l.who} size={small ? 28 : 36} /><div className="al-text"><strong>{l.who.name}</strong>{l.on && <> · {l.on.who || l.on.href ? <Go to={l.on.who ? conta(l.on.who) : l.on.href!} className="al-link">{l.on.name}</Go> : l.on.name}</>}<span className="al-below">{l.what}{small && ` · ${ago(l.at)}`}</span>{!small && (l.was || l.now) && <details className="al-below"><summary>{t('Ver o que mudou')}</summary><p className="af-less"><b>{t('Antes:')}</b> {l.was || t('nada')}</p><p className="af-more"><b>{t('Depois:')}</b> {l.now || t('nada')}</p></details>}</div>{!small && <time title={fullDate(l.at)} className="al-when">{clock(l.at)}</time>}</div></li>; })}</ul> : <Text kind="muted">{t('Ainda não há nada no registo.')}</Text>);
export function Log() {
  const me = useMe(), [q, setQ] = useState(''), text = useDeferredValue(q.trim()), [who, setWho] = useState(''), [days, setDays] = useState(''), [take, setTake] = useState(60), input = { q: text, ...(who && { who }), ...(days && { days: Number(days) }) }, { data: d, error } = useQuery({ ...ask('getLog', { ...input, take }), placeholderData: keepPreviousData });
  const save = async () => { try { const all = await rpc('getLog', { ...input, take: 5000 }); csv('largo-registo.csv', [[t('Quando'), t('Quem'), t('O que fez'), t('Sobre'), t('Antes'), t('Depois')], ...all.items.map((l) => [fullDate(l.at), l.who.name, l.what, l.on?.name ?? '', l.was ?? '', l.now ?? ''])]); } catch (e) { toast((e as Error).message); } };
  if (error) return <Failed error={error} />;
  return <Panel title={t('Registo')} sub={t('Cada passo da equipa fica aqui escrito e ninguém o pode apagar.')} action={me.can?.includes('exportar') && <Button small icon={Download} disabled={!d?.total} onClick={() => void save()}>{t('Guardar em folha')}</Button>}>
    <SearchField label={t('Procurar no registo')} value={q} maxLength={80} onChange={(v) => { setQ(v); setTake(60); }} />
    <Filters><Select compact label={t('Quem fez')} value={who} onChange={setWho} options={[['', t('Toda a equipa')], ...(d?.by ?? []).map((b) => [b.id, b.name] as const)]} /><Select compact label={t('Período')} value={days} onChange={setDays} options={[['', t('Desde sempre')], ['1', t('Último dia')], ['7', t('Última semana')], ['30', t('Último mês')]]} /></Filters>
    {d && (d.total ? <><Text kind="small">{plural(d.total, 'passo', 'passos')}</Text><Lines list={d.items} />{d.total > d.items.length && take < 500 && <Button full onClick={() => setTake(Math.min(500, take + 100))}>{t('Mostrar mais')}</Button>}</> : <Empty icon={ScrollText} title={t('Nada com estes filtros')} />)}
  </Panel>;
}
