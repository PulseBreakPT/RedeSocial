// As comunidades vistas de fora: quais precisam de ajuda e quais estão em pausa. Os círculos de amigos não aparecem.
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Pause, UsersRound } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import type { In } from '../../api/backend';
import { q as query, useDo, useGet } from '../../api/queries';
import { t } from '../../lib/i18n';
import { ago, count, plural } from '../../lib/util';
import { ask } from '../../ui/ask';
import { Avatar, Button, Empty } from '../../ui/controls';
import { Chips, Menu, Row, SearchField, Tag, Text } from '../../ui/kit';
import { RowsSkeleton } from '../../ui/Skeleton';
import { Failed } from '../PostList';
import { because } from './cases';
import { act } from './content';
import { Panel } from './kit';
import { show } from '../../ui/modal';
import { Dialog } from '../../ui/Dialog';


type Show = In<'getClubs'>['show'];
const SHOW: Record<Show, string> = { todas: 'Todas', denunciadas: 'Com denúncias', pausa: 'Em pausa', paradas: 'Sem conversa há um mês' };
export function Places() {
  const [q, setQ] = useState(''), text = useDeferredValue(q.trim()), [only, setOnly] = useState<Show>('todas'), [take, setTake] = useState(40), { data: d, error } = useQuery({ ...query('getClubs', { q: text, show: only, take }), placeholderData: keepPreviousData }), set = useDo('freezeGroup', { also: ['groups'] }), tell = useDo('tellOwner', { ok: t('Recado enviado a quem cuida dela.') });
  const freeze = async (id: string, name: string) => { const why = await ask({ title: t('Pôr {name} em pausa?', { name }), text: t('Quem lá está continua a ler tudo, mas ninguém escreve até a reabrires. Nada se apaga.'), field: { label: t('O que dizes a quem lá está'), long: true, min: 5, max: 300 }, yes: t('Pôr em pausa') }); if (why) set.mutate({ id, on: true, why }); };
  if (error && !d) return <Failed error={error} />;
  return <Panel title={t('Comunidades')} sub={d && plural(d.total, 'comunidade', 'comunidades')}>
    <SearchField label={t('Procurar comunidades')} value={q} maxLength={60} onChange={(v) => { setQ(v); setTake(40); }} />
    <Chips row label={t('Quais')} value={only} onChange={(v) => { setOnly(v); setTake(40); }} options={(Object.keys(SHOW) as Show[]).map((k) => [k, `${t(SHOW[k])}${d ? ` · ${count(d.counts[k])}` : ''}`])} />
    {!d ? <RowsSkeleton /> : d.items.length ? <ul className="ap-list">{d.items.map((g) => <Row key={g.id} to={`/grupos/${g.id}`} lead={<Avatar who={g} size={44} square />} title={g.name} sub={g.frozen ? `${g.frozen.why} · ${g.frozen.by.name}, ${ago(g.frozen.at)}` : [plural(g.members, 'membro', 'membros'), t('{n} este mês', { n: plural(g.month, 'publicação', 'publicações') }), g.last ? t('última {when}', { when: ago(g.last) }) : ''].filter(Boolean).join(' · ')}>{g.open > 0 && <Tag blue>{plural(g.open, 'denúncia', 'denúncias')}</Tag>}{g.gone && <Tag>{t('Sem quem a cuide')}</Tag>}{g.privacy !== 'publico' && <Tag>{g.privacy === 'privado' ? t('Privada') : t('Secreta')}</Tag>}{g.frozen && <Tag icon={Pause}>{t('Em pausa')}</Tag>}<Button small disabled={set.isPending} onClick={() => (g.frozen ? set.mutate({ id: g.id, on: false, why: '' }) : void freeze(g.id, g.name))}>{g.frozen ? t('Reabrir') : t('Pôr em pausa')}</Button><Menu label={t('Opções de {name}', { name: g.name })} items={() => [{ label: t('Ver as regras e o que já se decidiu'), run: () => show((close) => <Rules id={g.id} onClose={close} />) }, { label: t('Falar com quem cuida dela'), run: because(t('O que queres dizer?'), (text) => tell.mutate({ what: 'grupo', target: g.id, text }), { label: t('Recado') }) }, { label: t('Aplicar uma medida'), run: () => act('grupo', g.id) }]} /></Row>)}</ul> : <Empty icon={UsersRound} title={t('Nenhuma comunidade assim')} />}
    {d && d.total > d.items.length && <Button full onClick={() => setTake(take + 60)}>{t('Mostrar mais')}</Button>}
  </Panel>;
}
function Rules({ id, onClose }: { id: string; onClose: () => void }) { const { data: d, error } = useGet('getContentItem', { what: 'grupo', id }), rules = d?.rules as string | string[] | undefined; return <Dialog title={t('Regras da comunidade')} onClose={onClose}>{error ? <Text>{error.message}</Text> : !d ? <RowsSkeleton /> : <>{rules?.length ? Array.isArray(rules) ? <ol className="ae-can af-steps">{rules.map((r) => <li key={r}>{r}</li>)}</ol> : <p className="au-grow">{rules}</p> : <Text kind="muted">{t('Não tem regras próprias.')}</Text>}<ul>{d.history.map((h) => <Row key={h.id} flat title={h.decision ? t(h.decision) : t('Por decidir')} sub={[h.why, h.mod, ago(h.at)].filter(Boolean).join(' · ')} />)}</ul></>}</Dialog>; }
