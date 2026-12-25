// As contas: encontrar, perceber e agir. A ficha junta os factos antes de alguém decidir.
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { BadgeCheck, LogOut, ShieldAlert, ShieldBan, Trash2, UserRound, UserSearch } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { DECIDED } from '../../../core/lista';
import type { In, Out } from '../../api/backend';
import { q as query, useDo, useGet, useMe } from '../../api/queries';
import { t } from '../../lib/i18n';
import { ago, bytes, count, fullDate, plural, shortDay } from '../../lib/util';
import { useView } from '../../lib/view';
import { ask } from '../../ui/ask';
import { Area, Avatar, Button, Empty, GoButton, IconButton } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Chips, Line, Menu, Row, SearchField, Select, Stack, Tag, Text } from '../../ui/kit';
import { show } from '../../ui/modal';
import { RowsSkeleton } from '../../ui/Skeleton';
import { Verified } from '../PostCard';
import { Failed } from '../PostList';
import { REASON } from '../Report';
import { Facts, Panel, TINTA } from './kit';
import { act } from './content';
import { Lines } from './log';
import { openWork } from './work';

type Show = In<'getAccounts'>['show']; type Sort = In<'getAccounts'>['sort']; type File = Out<'getAccount'>;
const SHOW: Record<Show, string> = { todas: 'Todas', novas: 'Novas esta semana', denunciadas: 'Com denúncias', suspensas: 'Suspensas', equipa: 'Equipa', verificadas: 'Com selo', menores: 'Menores de 16', desativadas: 'Desativadas', memoria: 'Em memória' };
const OPEN = { recuperacao: 'Ajudar a recuperar a conta', investigacao: 'Investigar com outras contas', tarefa: 'Criar uma tarefa', privacidade: 'Registar um pedido de privacidade' } as const;
export const ROLE = { pessoa: 'Pessoa', moderador: 'Moderação', admin: 'Administração' } as const;
const why = (r: string) => t(REASON[r as keyof typeof REASON] ?? r);
const Marks = ({ u }: { u: { role: keyof typeof ROLE; status: File['status']; until?: number | undefined; minor: boolean } }) => <>{u.role !== 'pessoa' && <Tag blue>{t(ROLE[u.role])}</Tag>}{u.status === 'suspensa' && <Tag icon={ShieldBan}>{u.until ? t('Suspensa até {day}', { day: shortDay(u.until) }) : t('Encerrada')}</Tag>}{u.status === 'desativada' && <Tag>{t('Desativada')}</Tag>}{u.minor && <Tag>{t('Menor de 16')}</Tag>}</>;

export function Accounts() {
  const [q, setQ] = useState(''), text = useDeferredValue(q.trim()), [only, setOnly] = useView<Show>('quais', 'todas', Object.keys(SHOW) as Show[]), [sort, setSort] = useState<Sort>('novas'), [take, setTake] = useState(40), [open, setOpen] = useView<string>('conta', ''), { data: d, error } = useQuery({ ...query('getAccounts', { q: text, show: only, sort, take }), placeholderData: keepPreviousData });
  if (error && !d) return <Failed error={error} />;
  return <Panel title={t('Contas')} sub={d && plural(d.total, 'conta', 'contas')}>
    <div className="au-find"><div className="au-seek"><SearchField label={t('Nome, @ ou terra')} value={q} maxLength={60} onChange={(v) => { setQ(v); setTake(40); }} /></div><div className="au-sorts"><Select compact label={t('Ordem')} value={sort} onChange={setSort} options={[['novas', t('Mais recentes')], ['vistas', t('Vistas há menos tempo')], ['publicacoes', t('Quem mais publica')]]} /></div></div>
    <Chips row label={t('Quais')} value={only} onChange={(v) => { setOnly(v); setTake(40); }} options={(Object.keys(SHOW) as Show[]).filter((k) => k === 'todas' || k === only || d?.counts[k]).map((k) => [k, `${t(SHOW[k])}${d ? ` · ${count(d.counts[k])}` : ''}`])} />
    {!d ? <RowsSkeleton /> : d.items.length ? <ul className="au-list">{d.items.map((u) => <Row key={u.person.id} label={t('Abrir a ficha de {name}', { name: u.person.name })} onClick={() => setOpen(u.person.id)} lead={<Avatar who={u.person} size={44} presence />} title={<>{u.person.name}{u.person.verified && <> <Verified /></>}</>} sub={`@${u.person.handle} · ${t('entrou {when}', { when: ago(u.at) })} · ${plural(u.posts, 'publicação', 'publicações')}`}>{(u.role !== 'pessoa' || u.status !== 'ativa' || u.minor || u.open) ? <>{u.open > 0 && <Tag blue>{plural(u.open, 'denúncia', 'denúncias')}</Tag>}<Marks u={u} /></> : undefined}</Row>)}</ul> : <Empty icon={UserSearch} title={t('Não encontrámos ninguém')}>{t('Experimenta outro nome ou tira o filtro.')}</Empty>}
    {d && d.total > d.items.length && <Button full onClick={() => setTake(take + 60)}>{t('Mostrar mais')}</Button>}
    {open && <Sheet who={open} onClose={() => setOpen('')} />}
  </Panel>;
}
function Suspend({ u, onClose }: { u: File; onClose: () => void }) {
  const [days, setDays] = useState<In<'suspendAccount'>['days']>('7'), [reason, setReason] = useState<In<'suspendAccount'>['reason']>('assedio'), [text, setText] = useState(''), go = useDo('suspendAccount', { ok: t('Feito. A pessoa já sabe porquê.'), also: ['people', 'posts'], done: onClose });
  return <Dialog title={t('Suspender {name}', { name: u.person.name })} onClose={onClose} foot={<Button variant="primary" disabled={go.isPending || text.trim().length < 5} onClick={() => go.mutate({ who: u.person.id, days, reason, why: text.trim() })}>{days === 'sempre' ? t('Encerrar a conta') : t('Suspender')}</Button>}><Stack><Select label={t('Durante')} value={days} onChange={setDays} options={[['1', t('1 dia')], ['3', t('3 dias')], ['7', t('7 dias')], ['30', t('30 dias')], ['90', t('90 dias')], ['sempre', t('Para sempre')]]} /><Select label={t('Motivo')} value={reason} onChange={setReason} options={(Object.keys(REASON) as (typeof reason)[]).map((k) => [k, why(k)])} /><Area label={t('Explicação')} hint={t('A pessoa vai ler isto e pode recorrer. Outra pessoa da equipa responde ao recurso.')} value={text} maxLength={500} onChange={(e) => setText(e.target.value)} /></Stack></Dialog>;
}
function Sheet({ who, onClose }: { who: string; onClose: () => void }) {
  const me = useMe(), { data: u, error } = useGet('getAccount', { who }), [note, setNote] = useState(''), lift = useDo('liftSuspension', { ok: t('A conta voltou ao normal.'), also: ['people'] }), seal = useDo('verify', { also: ['mod'] }), role = useDo('setRole', { ok: t('Cargo mudado.'), also: ['mod'] }), out = useDo('endSessions'), add = useDo('staffNote', { done: () => setNote('') }), drop = useDo('dropStaffNote'), boss = me.role === 'admin';
  if (error) return <Dialog title={t('Conta')} onClose={onClose}><Text>{error.message}</Text></Dialog>; if (!u) return <Dialog wide title={t('Conta')} onClose={onClose}><RowsSkeleton /></Dialog>; const id = u.person.id;
  const change = async (r: keyof typeof ROLE) => { if (await ask({ title: r === 'pessoa' ? t('Tirar {name} da equipa?', { name: u.person.name }) : t('{name} passa a fazer parte da equipa?', { name: u.person.name }), text: r === 'admin' ? t('Quem administra vê tudo o que tu vês e pode mudar os cargos de toda a gente.') : r === 'moderador' ? t('Vai poder ver denúncias e decidir sobre contas e publicações.') : t('Deixa de ver a moderação e larga os casos que tem em mãos.'), danger: r !== 'moderador' }) !== false) role.mutate({ who: id, role: r }); };
  return <Dialog wide title={t('Ficha da conta')} onClose={onClose}><div style={TINTA}><Stack gap={18}>
    <div className="au-top"><Avatar who={u.person} size={68} presence /><div className="au-who"><h3 className="au-name">{u.person.name}{u.person.verified && <Verified />}</h3><Text kind="muted">@{u.person.handle} · {t('{n} anos', { n: u.age })}{u.person.city && ` · ${u.person.city}`}</Text><Line gap={6} wrap><Marks u={u} />{u.memorial && <Tag>{t('Em memória')}</Tag>}</Line></div></div>
    <Line gap={8} wrap><GoButton small icon={UserRound} to={`/perfil/${u.person.handle}`}>{t('Ver perfil')}</GoButton>{u.can && (u.status === 'suspensa' ? <Button small variant="primary" disabled={lift.isPending} onClick={() => lift.mutate({ who: id })}>{t('Levantar a suspensão')}</Button> : !u.memorial && <Button small icon={ShieldBan} onClick={() => show((close) => <Suspend u={u} onClose={close} />)}>{t('Suspender')}</Button>)}{u.can && !u.memorial && <Button small icon={ShieldAlert} onClick={() => act('pessoa', id)}>{t('Avisar ou limitar')}</Button>}{boss && <Button small icon={BadgeCheck} disabled={seal.isPending} onClick={() => seal.mutate({ who: id, on: !u.person.verified })}>{u.person.verified ? t('Tirar o selo') : t('Dar o selo')}</Button>}{me.can?.includes('seguranca') && !u.mine && <Button small icon={LogOut} disabled={out.isPending} onClick={async () => { if (await ask({ title: t('Terminar as sessões de {name}?', { name: u.person.name }), text: t('Sai de todos os aparelhos e tem de voltar a entrar. É o que se faz quando alguém entrou na conta sem autorização.') }) !== false) out.mutate({ who: id }); }}>{t('Terminar sessões')}</Button>}{!u.mine && <Menu label={t('Abrir trabalho sobre esta conta')} items={() => (['recuperacao', 'investigacao', 'tarefa', 'privacidade'] as const).filter((k) => k === 'tarefa' || me.can?.includes(k === 'recuperacao' ? 'apoio' : k === 'investigacao' ? 'contas' : 'privacidade')).map((k) => ({ label: t(OPEN[k]), run: () => openWork(k, { who: id, name: u.person.name }) }))} />}</Line>
    <Facts list={[[t('Publicações'), count(u.numbers.publicacoes)], [t('Comentários'), count(u.numbers.comentarios)], [t('Amigos'), count(u.numbers.amigos)], [t('Comunidades'), count(u.numbers.comunidades)], [t('Ficheiros'), count(u.files.n), u.files.n ? bytes(u.files.size) : '']]} />
    <Text kind="muted">{t('Entrou a {day} e esteve cá {seen}.', { day: shortDay(u.at), seen: ago(u.seen) })}{u.access && ` ${plural(u.access.sessions, 'sessão aberta', 'sessões abertas')}, ${u.access.two ? t('com proteção extra à entrada.') : t('sem proteção extra à entrada.')}`}</Text>
    {boss && !u.mine && <Select label={t('Cargo')} value={u.role} disabled={role.isPending} onChange={(r) => void change(r)} options={(Object.keys(ROLE) as (keyof typeof ROLE)[]).map((k) => [k, t(ROLE[k])])} />}
    {u.signs.why.length > 0 && <div className="au-part"><h3 className="au-h3">{t('Sinais a ter em conta')}</h3><ul>{u.signs.why.map((w) => <li key={w}><Text kind="muted">{w}</Text></li>)}</ul></div>}
    <div className="au-part"><h3 className="au-h3">{t('Casos sobre esta conta')}</h3>{u.cases.length ? <ul>{u.cases.map((k) => <Row key={k.id} flat title={why(k.reason)} sub={<>{k.proof} · {ago(k.at)}</>}><Tag blue={k.state === 'aberta'}>{k.state === 'aberta' ? t('Por decidir') : t(DECIDED[k.decision as keyof typeof DECIDED] ?? 'Decidido')}</Tag></Row>)}</ul> : <Text kind="muted">{t('Nunca foi alvo de denúncias.')}</Text>}{u.made.n > 0 && <Text kind="small">{t('Fez {n}: {right} com razão e {wrong} sem.', { n: plural(u.made.n, 'denúncia', 'denúncias'), right: u.made.right, wrong: u.made.wrong })}</Text>}</div>
    <div className="au-part"><h3 className="au-h3">{t('Notas da equipa')}</h3>{u.notes.map((n) => <div key={n.id} className="au-note"><div className="au-grow">{n.text}<Text kind="small">{n.who.name} · <span title={fullDate(n.at)}>{ago(n.at)}</span></Text></div>{n.mine && <IconButton label={t('Apagar a nota')} icon={Trash2} onClick={() => drop.mutate({ id: n.id })} />}</div>)}{!u.mine && <><Area label={t('Nota nova')} hint={t('Só a equipa vê, mas a pessoa pode pedir para a ler. Escreve factos, com respeito.')} value={note} maxLength={600} onChange={(e) => setNote(e.target.value)} />{note.trim().length > 2 && <div><Button small variant="primary" disabled={add.isPending} onClick={() => add.mutate({ who: id, text: note.trim() })}>{t('Guardar a nota')}</Button></div>}</>}</div>
    {u.log.length > 0 && <div className="au-part"><h3 className="au-h3">{t('O que a equipa já fez')}</h3><Lines small list={u.log} /></div>}
  </Stack></div></Dialog>;
}
