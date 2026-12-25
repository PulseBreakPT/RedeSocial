// Tudo o que se publica no Largo, tipo a tipo. Só entra o que é público ou o que alguém denunciou.
import { useQuery } from '@tanstack/react-query';
import { FileSearch, ShieldCheck } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import type { In, Out } from '../../api/backend';
import { q as query, useDo, useGet } from '../../api/queries';
import { t } from '../../lib/i18n';
import { ago, bytes, count, fullDate, plural, shortDay } from '../../lib/util';
import { useView } from '../../lib/view';
import { Avatar, Button, Empty, GoButton } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Chips, Line, Menu, Row, SearchField, Select, Stack, Tag, Text } from '../../ui/kit';
import { Audio, Photo, Video } from '../../ui/media';
import { show } from '../../ui/modal';
import { RowsSkeleton } from '../../ui/Skeleton';
import { Failed } from '../PostList';
import { REASON } from '../Report';
import { because, choices, Choose, kindOf, reason } from './cases';
import { Inside, list, Panel, Part } from './kit';
import { conta } from './log';

type Kind = In<'getContent'>['kind']; type Item = Out<'getContent'>['items'][number]; type What = In<'moderate'>['what']; type Show = In<'getContent'>['show'];
const KIND: Record<Kind, string> = { publicacoes: 'Publicações', videos: 'Vídeos', sondagens: 'Sondagens', republicacoes: 'Republicações', fios: 'Fios', perguntas: 'Perguntas do dia', comentarios: 'Comentários', historias: 'Histórias', destaques: 'Destaques', ficheiros: 'Fotografias, vídeos e áudio', canais: 'Canais', desafios: 'Desafios', encontros: 'Encontros', diretos: 'Diretos e salas', marcados: 'Diretos marcados', repeticoes: 'Repetições', ligacoes: 'Ligações de chamada', contexto: 'Notas de contexto', parabens: 'Mural de aniversário', mensagens: 'Mensagens denunciadas' };
const SHOW: Record<Show, string> = { todos: 'Tudo', denunciados: 'Com denúncias', agora: 'A decorrer', mexidos: 'Já mexidos' };
const MARK: Record<string, string> = { removido: 'Removido', sensivel: 'Sensível', aviso: 'Com aviso', ia: 'Feito com IA', limitado: 'Pouco à vista', fechado: 'Fechado', cancelado: 'Cancelado', agora: 'A decorrer', expirou: 'Já passou', escondido: 'Escondido', pausa: 'Em pausa', gravado: 'Com gravação', cifrada: 'Cifrada', prova: 'Prova guardada' };
const ROLE = { anfitriao: 'Quem abriu', orador: 'Fala', ouvinte: 'Ouve' } as const;
const NOTE: Partial<Record<Kind, string>> = { ligacoes: 'As chamadas são privadas: só se sabe que a ligação existe.', mensagens: 'Só o que alguém denunciou. Para ver o que foi dito à volta, abre o caso nas denúncias.', parabens: 'Aparece o mural de quem recebeu uma denúncia.', historias: 'As públicas, e as que alguém denunciou.', publicacoes: 'As públicas, e as que alguém denunciou. O que é só para amigos não aparece.' };
const ZERO: Partial<Record<Kind, string>> = { mensagens: 'Ninguém denunciou mensagens' };

/** Uma fotografia, um vídeo ou um som, tapado até se querer ver. */
export function Peek({ m }: { m: Item['media'][number] }) { const [on, setOn] = useState(false); return m.kind === 'foto' || m.kind === 'video' ? on ? <div className="af-media">{m.kind === 'video' ? <Video m={m} whole /> : <Photo id={m.id} whole />}</div> : <button type="button" className="af-veil" onClick={() => setOn(true)}>{m.kind === 'video' ? t('Ver o vídeo') : t('Ver a fotografia')}</button> : m.kind === 'audio' ? <Audio m={m} /> : <Text kind="muted">{m.name ?? t('Ficheiro')}</Text>; }
const Marks = ({ k }: { k: Item }) => <>{k.open > 0 && <Tag blue>{plural(k.open, 'denúncia', 'denúncias')}</Tag>}{k.marks.map((m) => <Tag key={m}>{t(MARK[m] ?? m)}</Tag>)}</>;
const facts = (k: Item) => k.facts.map(([name, n]) => (name === 'kB' ? bytes(n * 1024) : `${count(n)} ${n === 1 ? t(name).replace(/ões\b/g, 'ão').replace(/s\b/g, '') : t(name)}`));

export function Content({ only }: { only?: Kind }) {
  const kinds = Object.keys(KIND) as Kind[], [picked, setKind] = useView<Kind>('tipo', 'publicacoes', kinds), kind = only ?? picked, [see, setSee] = useState<Show>('todos'), [q, setQ] = useState(''), text = useDeferredValue(q.trim()), [days, setDays] = useState(''), [take, setTake] = useState(30), [open, setOpen] = useState<{ what: What; id: string }>(), { data: map } = useGet('getContentMap'), { data: d, error } = useQuery({ ...query('getContent', { kind, q: text, show: see, take, ...(days && { days: Number(days) }) }), placeholderData: (was) => (was?.items[0] && kind ? was : undefined) });
  const check = useDo('checkFile', { done: (r) => show((close) => <Dialog title={r.ok ? t('Ficheiro verificado') : t('Falta o ficheiro')} onClose={close}><Text>{r.note}</Text></Dialog>) }), pick = (k: Kind) => { setKind(k); setSee('todos'); setTake(30); };
  return <Panel title={only ? t(KIND[only]) : t('Conteúdos')} sub={t(NOTE[kind] ?? 'Só o que é público, ou o que alguém denunciou.')}>
    {!only && <div className="af-kinds">{kinds.map((k) => { const m = map?.find((v) => v.kind === k); return <button key={k} type="button" aria-pressed={k === kind} className="af-kind" onClick={() => pick(k)}><span>{t(KIND[k])}</span><span className="a-figure">{m ? count(m.n) : ''}</span>{!!m?.open && <span className="af-hot" title={t('Com denúncias')}>{count(m.open)}</span>}</button>; })}</div>}
    <div className="au-find"><div className="au-seek"><SearchField label={t('Texto, pessoa ou ID')} value={q} maxLength={80} onChange={(v) => { setQ(v); setTake(30); }} /></div><div className="au-sorts"><Select compact label={t('Desde quando')} value={days} onChange={setDays} options={[['', t('De sempre')], ['1', t('De hoje')], ['7', t('Dos últimos 7 dias')], ['30', t('Dos últimos 30 dias')]]} /></div></div>
    <Chips row label={t('Quais')} value={see} onChange={setSee} options={(Object.keys(SHOW) as Show[]).filter((k) => k === 'todos' || k === see || d?.counts[k]).map((k) => [k, `${t(SHOW[k])}${d ? ` · ${count(d.counts[k])}` : ''}`])} />
    {error && !d ? <Failed error={error} /> : !d ? <RowsSkeleton /> : d.items.length ? <ul className={list}>{d.items.map((k) => <Row key={k.id} label={t('Abrir {name}', { name: k.title || k.text || t('conteúdo') })} {...(k.who && { lead: <Avatar who={k.who} size={40} /> })} title={k.title || k.text.slice(0, 140) || t('Sem texto')} sub={[k.title && k.text.slice(0, 120), k.who?.name, ago(k.at), k.media.length > 0 && kind !== 'ficheiros' && plural(k.media.length, 'ficheiro', 'ficheiros'), ...facts(k)].filter(Boolean).join(' · ')} {...(k.what && k.what !== 'mensagem' && { onClick: () => setOpen({ what: k.what as What, id: k.id }) })}><Marks k={k} />{kind === 'ficheiros' ? <><Button small disabled={check.isPending} onClick={() => check.mutate({ id: k.id })}>{t('Verificar')}</Button>{k.to && <GoButton small to={k.to}>{t('Onde está')}</GoButton>}</> : !k.what && k.to ? <GoButton small to={k.to}>{t('Ver no sítio')}</GoButton> : k.what === 'mensagem' ? <GoButton small to="/administracao?ver=denuncias">{t('Ver o caso')}</GoButton> : null}</Row>)}</ul> : <Empty icon={FileSearch} title={q || see !== 'todos' ? t('Não encontrámos nada') : t(ZERO[kind] ?? 'Ainda não há nada deste tipo')} />}
    {d && d.total > d.items.length && <Button full onClick={() => setTake(take + 60)}>{t('Mostrar mais')}</Button>}
    {open && <Sheet {...open} onClose={() => setOpen(undefined)} onGo={(what, id) => setOpen({ what, id })} />}
  </Panel>;
}

function Act({ what, id, onClose }: { what: What; id: string; onClose: () => void }) { const [r, setR] = useState<In<'moderate'>['reason']>('outro'), go = useDo('moderate', { ok: t('Feito. A pessoa já sabe porquê.'), also: ['posts', 'people', 'groups', 'events'], done: onClose }), only = choices(what).filter((k) => k !== 'nada'); return <Choose what={what} title={t('Aplicar uma medida')} first="avisar" only={only} busy={go.isPending} onClose={onClose} onPick={(p) => go.mutate({ what, target: id, reason: r, ...p })} more={<Select label={t('Motivo')} value={r} onChange={setR} options={(Object.keys(REASON) as (typeof r)[]).map((k) => [k, t(REASON[k])])} />} />; }
export const act = (what: What, id: string) => show((close) => <Act what={what} id={id} onClose={close} />);

/** O conteúdo, o que está à volta e o que já se decidiu, antes de mexer. */
function Sheet({ what, id, onClose, onGo }: { what: What; id: string; onClose: () => void; onGo: (what: What, id: string) => void }) {
  const { data: d, error } = useGet('getContentItem', { what, id }), back = useDo('putBack', { ok: t('Voltou ao que era.'), also: ['posts', 'people'] }), warn = useDo('setWarning', { ok: t('Feito.'), also: ['posts'] }), keep = useDo('saveProof', { ok: t('Ficou guardado durante seis meses.') }), tell = useDo('tellOwner', { ok: t('Recado enviado.') }), room = useDo('tendRoom', { ok: t('Feito.'), also: ['rooms'] }), [all, setAll] = useState(false);
  if (error) return <Dialog title={kindOf(what)} onClose={onClose}><Text>{error.message}</Text></Dialog>; if (!d) return <Dialog wide title={kindOf(what)} onClose={onClose}><RowsSkeleton /></Dialog>;
  const k = d.item, done = d.history.some((h) => h.state === 'fechada' && h.decision && !h.lifted), live = k.marks.includes('agora'), said = all ? d.thread : d.thread.filter((c, i) => c.here || i < 6);
  return <Dialog wide title={kindOf(what)} onClose={onClose}><Inside><Stack gap={18}>
    {k.who && <ul><Row flat lead={<Avatar who={k.who} size={48} presence />} title={k.who.name} sub={`@${k.who.handle}${k.at ? ` · ${fullDate(k.at)}` : ''}`}><GoButton small to={conta(k.who.id)}>{t('Abrir ficha')}</GoButton></Row></ul>}
    {k.title && <h3 className="au-name">{k.title}</h3>}{k.text && <p className="au-grow">{k.text}</p>}{k.media.map((m) => <Peek key={m.id} m={m} />)}
    <Line gap={6} wrap><Marks k={k} />{facts(k).map((f) => <Text key={f} kind="muted">{f}</Text>)}</Line>
    <Line gap={8} wrap><Button small variant="primary" onClick={() => act(what, id)}>{t('Aplicar uma medida')}</Button>{done && <Button small onClick={because(t('Porque voltamos atrás?'), (why) => back.mutate({ what, target: id, why }))}>{t('Repor')}</Button>}{live && <Button small onClick={because(t('Interromper o direto?'), (why) => room.mutate({ id, do: 'interromper', why }), { danger: true, yes: t('Interromper') })}>{t('Interromper')}</Button>}{k.to && <GoButton small to={k.to}>{t('Ver no sítio')}</GoButton>}
      <Menu label={t('Mais opções')} items={() => [what === 'publicacao' && { label: k.marks.includes('aviso') ? t('Mudar o aviso') : t('Pôr um aviso por cima'), run: because(t('O que diz o aviso?'), (text) => warn.mutate({ target: id, text }), { label: t('Aviso'), max: 120, min: 3 }) }, k.marks.includes('aviso') && { label: t('Tirar o aviso'), run: () => warn.mutate({ target: id, text: '' }) }, !d.proof && { label: t('Guardar como prova'), note: t('Antes que desapareça'), run: because(t('Guardar como prova?'), (why) => keep.mutate({ what, target: id, why }), { text: t('Fica guardado seis meses, mesmo que a pessoa o apague.') }) }, (what === 'evento' || what === 'grupo' || what === 'direto' || what === 'canal') && { label: t('Falar com quem cuida disto'), run: because(t('O que queres dizer?'), (text) => tell.mutate({ what, target: id, text }), { label: t('Recado') }) }]} /></Line>
    {d.proof && <Text kind="muted">{t('Prova guardada {when}, até {day}. {why}', { when: ago(d.proof.at), day: shortDay(d.proof.until), why: d.proof.why })}</Text>}
    {d.rules && <Part title={t('Regras da comunidade')}><Text>{Array.isArray(d.rules) ? d.rules.join('\n') : d.rules}</Text></Part>}
    {d.people.length > 0 && <Part title={t('Quem lá está')}><ul>{d.people.map((p) => <Row key={p.person.id} flat lead={<Avatar who={p.person} size={36} />} title={p.person.name} sub={t(ROLE[p.role])}>{p.person.id !== k.who?.id && <Menu label={t('Opções de {name}', { name: p.person.name })} items={() => ([[p.hush ? 'ouvir' : 'silenciar', p.hush ? 'Devolver os comentários' : 'Tirar os comentários'], ['restringir', 'Passar a ouvinte'], ['tirar', 'Tirar da sala']] as const).map(([act1, name]) => ({ label: t(name), run: because(t(name), (why) => room.mutate({ id, who: p.person.id, do: act1, why })) }))} />}</Row>)}</ul></Part>}
    {d.above && <Part title={t('Está a responder a')}><ul><Row flat title={d.above.text || t('Sem texto')} sub={`${d.above.who?.name} · ${ago(d.above.at)}`} onClick={() => onGo('publicacao', d.above!.id)} /></ul></Part>}
    {d.thread.length > 0 && <Part title={t('A conversa')}><ul className="af-thread">{said.map((c) => <li key={c.id} className={`${c.parent ? 'af-in' : ''} ${c.here ? 'af-here' : ''}`}><div className="au-grow"><strong>{c.who?.name}</strong> {c.text}<Line gap={6} wrap><Text kind="small">{ago(c.at)}</Text><Marks k={c} /></Line></div>{!c.here && <Button small variant="text" onClick={() => onGo('comentario', c.id)}>{t('Abrir')}</Button>}</li>)}</ul>{said.length < d.thread.length && <Button small onClick={() => setAll(true)}>{t('Ver a conversa toda ({n})', { n: d.thread.length })}</Button>}</Part>}
    {d.edits.length > 0 && <Part title={t('Como estava antes')}><ul>{d.edits.map((e, i) => <Row key={i} flat title={e.text || t('Sem texto')} sub={ago(e.at)} />)}</ul></Part>}
    <Part title={t('O que já se decidiu')}>{d.history.length ? <ul>{d.history.map((h) => <Row key={h.id} flat title={h.state === 'aberta' ? `${reason(h.reason)} · ${t('Por decidir')}` : `${reason(h.reason)} · ${t(h.decision ?? '')}${h.lifted ? ` (${t('levantada')})` : ''}`} sub={[h.why, h.mod, ago(h.at)].filter(Boolean).join(' · ')} />)}</ul> : <Line gap={8}><ShieldCheck size={18} /><Text kind="muted">{t('Nunca foi denunciado.')}</Text></Line>}</Part>
  </Stack></Inside></Dialog>;
}
