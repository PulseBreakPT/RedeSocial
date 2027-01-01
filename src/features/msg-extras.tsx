// O que se faz às conversas de vez em quando: saltar para uma data, exportar, ver chamadas e arrumar em listas.
import { When } from '../ui/When';
import { ArrowUpToLine, BellRing, CalendarSearch, Copy, Phone, PhoneIncoming, PhoneMissed, PhoneOutgoing, Pin, Video } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { topicOf } from '../../core/topics';
import type { Chat, Message } from '../../core/types';
import { rpc } from '../api/backend';
import { fire, touch, useDo, useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { sessionDraftEpoch } from '../lib/sessionDrafts';
import { spoken } from '../lib/spoken';
import { absolute, clock, copy, dayLabel, download, fullDate, span, toLocal } from '../lib/util';
import { ask } from '../ui/ask';
import { Button, Empty, Field, Icon, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { CheckRow, Row, Stack, Text } from '../ui/kit';
import type { Items } from '../ui/Menu';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';
import { call } from './call-state';
import { ChatFace } from './ChatFace';
import { gistOf } from './chat-lib';
import { openWhen } from './marks';

const base = (c: Chat) => (c.group ? `/grupos/${c.group}/canais/${c.id}` : `/mensagens/${c.id}`);
function Jump({ chat, onClose }: { chat: Chat; onClose: () => void }) {
  const [day, setDay] = useState(''), navigate = useNavigate(), go = async (where: 'inicio' | 'porLer' | 'dia', at?: number) => { try { const { id } = await rpc('findMessage', { chat: chat.id, where, ...(at && { at }) }); if (!id) return toast(where === 'porLer' ? t('Já leste tudo.') : where === 'dia' ? t('Não há mensagens nesse dia nem depois.') : t('Ainda não há mensagens')); onClose(); void navigate(`${base(chat)}?em=${id}`); } catch (e) { toast((e as Error).message); } };
  return <Dialog title={t('Ir para…')} onClose={onClose} foot={<Button variant="primary" disabled={!day} onClick={() => void go('dia', new Date(`${day}T00:00`).getTime())}>{t('Ir para esse dia')}</Button>}><Stack><ul><Row flat lead={<Icon as={BellRing} />} title={t('Primeira por ler')} onClick={() => void go('porLer')} /><Row flat lead={<Icon as={ArrowUpToLine} />} title={t('Primeira mensagem de todas')} onClick={() => void go('inicio')} /></ul><When label={t('Um dia em concreto')} kind="dia" max={toLocal(Date.now()).slice(0, 10)} value={day} onChange={(e) => setDay(e)} /></Stack></Dialog>;
}
export const openJump = (chat: Chat) => show((close) => <Jump chat={chat} onClose={close} />);
function Pinned({ chat, onClose }: { chat: Chat; onClose: () => void }) {
  const can = !chat.isGroup || chat.admin || chat.can.fixar;
  return <Dialog title={t('Mensagens fixadas')} onClose={onClose}><ul>{chat.pins.map((p) => <Row key={p.id} flat lead={<Icon as={Pin} />} title={spoken(p.text)} sub={p.until ? t('Até {when}', { when: fullDate(p.until) }) : undefined} to={`${base(chat)}?em=${p.id}`} onClick={onClose}>{can && <Button small variant="text" onClick={() => { fire('setMessage', { id: p.id, pinned: false }); onClose(); }}>{t('Soltar')}</Button>}</Row>)}</ul></Dialog>;
}
const KEEP = [[1, 'Um dia'], [7, 'Uma semana'], [30, 'Um mês'], [0, 'Até alguém a soltar']] as const;
/** Por quanto tempo fica fixada. Passado o prazo, solta-se sozinha. */
export const openPin = (id: string) => show((close) => <Dialog title={t('Fixar durante')} onClose={close}><Stack gap={8}>{KEEP.map(([days, name]) => <Button key={days} full onClick={() => { fire('setMessage', { id, pinned: true, ...(days && { days }) }); close(); }}>{t(name)}</Button>)}<Text kind="muted">{t('Toda a gente nesta conversa a vê no topo.')}</Text></Stack></Dialog>);
export const openPinned = (chat: Chat) => show((close) => <Pinned chat={chat} onClose={close} />);

/** Um ficheiro de texto com a conversa. O que é para ver uma vez e o que se apagou fica de fora. */
export async function exportChat(chat: Chat) {
  const epoch = sessionDraftEpoch();
  if (!await ask({ title: t('Guardar a conversa num ficheiro?'), text: t('Fica no teu aparelho, em texto, sem fotografias nem ficheiros. Tem o que os outros te escreveram: não o partilhes sem lhes perguntar.'), yes: t('Guardar') }) || epoch !== sessionDraftEpoch()) return;
  try {
    let all: Message[] = [], before: string | undefined; do { const r = await rpc('getMessages', { chat: chat.id, take: 500, ...(before && { before }) }); if (epoch !== sessionDraftEpoch()) return; all = [...r.items, ...all]; before = r.next; } while (before && all.length < 20_000);
    const lines = all.filter((m) => !m.deleted && !m.once && m.status !== 'agendada' && m.kind !== 'sistema').map((m) => `[${fullDate(m.at)}] ${m.mine ? t('Tu') : m.from.name}: ${m.media.length ? `(${m.media.map((k) => k.name ?? k.kind).join(', ')}) ` : ''}${m.call ? t('Chamada') : gistOf(m)}`);
    download(`${chat.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.txt`, new Blob([`${chat.name}\n${t('Guardado {when}', { when: fullDate(Date.now()) })}\n\n${lines.join('\n')}\n`], { type: 'text/plain;charset=utf-8' })); toast(t('Conversa guardada, com {n} mensagens.', { n: lines.length }));
  } catch (e) { if (epoch === sessionDraftEpoch()) toast((e as Error).message); }
}
/** Um nível do menu de uma mensagem: um lembrete só para mim, e a ligação para ela. */
export async function moreItems(m: Message, chat: Chat): Promise<Items> {
  const url = absolute(`${base(chat)}?em=${m.id}`), at = (await rpc('getMarks', { kind: 'responder' })).find((k) => k.target === m.id)?.when;
  const remember = (n: number) => void rpc('mark', { kind: 'responder', target: m.id, on: n > 0, ...(n && { when: n }) }).then(() => { touch(topicOf('mark'), 'chats'); toast(n ? t('Lembramos-te {when}.', { when: fullDate(n) }) : t('Já não te lembramos.')); }, (e: Error) => toast(e.message));
  return [
    { label: at ? t('Lembrete para {when}', { when: fullDate(at) }) : t('Lembrar-me de responder'), note: t('Só tu recebes o lembrete'), icon: BellRing, on: !!at, run: () => openWhen({ title: t('Lembrar-me de responder'), now: at, pick: remember }) },
    { label: t('Copiar ligação'), note: t('Só abre a quem está nesta conversa'), icon: Copy, run: () => void copy(url).then((ok) => toast(ok ? t('Ligação copiada.') : url)) },
  ];
}

function History({ onClose }: { onClose: () => void }) {
  const { data } = useGet('getCalls'), navigate = useNavigate();
  return <Dialog title={t('Histórico de chamadas')} onClose={onClose}>{!data ? <RowsSkeleton /> : !data.length ? <Empty icon={Phone} title={t('Ainda não há chamadas')} /> : <ul>{data.map((k) => { const lost = k.state !== 'feita' && !k.mine; return <Row key={k.id} flat lead={<ChatFace chat={k.chat} size={40} />} title={k.chat.name} sub={<><Icon as={lost ? PhoneMissed : k.mine ? PhoneOutgoing : PhoneIncoming} size={14} style={undefined} /> {[k.state === 'perdida' ? k.mine ? t('Ninguém atendeu') : t('Perdida') : k.state === 'recusada' ? t('Recusada') : span(k.secs), `${dayLabel(k.at)}, ${clock(k.at)}`].join(', ')}</>} onClick={() => { onClose(); void navigate(`/mensagens/${k.chat.id}`); }}>{k.chat.canWrite && !k.chat.request && <IconButton label={t('Ligar a {name}', { name: k.chat.name })} icon={k.video ? Video : Phone} onClick={() => { onClose(); call({ kind: 'chamada', chat: k.chat.id, video: k.video }); }} />}</Row>; })}</ul>}</Dialog>;
}
export const openCalls = () => show((close) => <History onClose={close} />);

/** Criar uma lista, ou escolher outra vez que conversas lá estão. */
function List({ name: old, onClose, done }: { name?: string | undefined; onClose: () => void; done?: ((name: string) => void) | undefined }) {
  const { data } = useGet('getChats'), chats = data?.filter((k) => !k.request && !k.locked) ?? [], [name, setName] = useState(old ?? ''), [pick, setOn] = useState<string[]>(), on = pick ?? chats.filter((k) => old && k.lists.includes(old)).map((k) => k.id), [busy, setBusy] = useState(false);
  const go = async () => { const n = name.trim(); setBusy(true); try { if (old && old !== n) await rpc('setChatList', { name: old, to: n }); for (const k of chats) { const was = !!old && k.lists.includes(old), is = on.includes(k.id); if (is !== was || (is && !k.lists.includes(n) && !old)) await rpc('setChat', { id: k.id, lists: is ? [...new Set([...k.lists.filter((l) => l !== old), n])] : k.lists.filter((l) => l !== old && l !== n) }); } touch('chats'); onClose(); done?.(n); } catch (e) { toast((e as Error).message); setBusy(false); } };
  return <Dialog title={old ? t('Editar lista') : t('Nova lista')} onClose={onClose} foot={<Button variant="primary" disabled={!name.trim() || !on.length || busy} onClick={() => void go()}>{t('Guardar')}</Button>}><Stack><Field label={t('Nome')} maxLength={24} value={name} onChange={(e) => setName(e.target.value)} /><Text kind="muted">{t('Fica num separador das tuas mensagens. Só tu a vês.')}</Text><div>{chats.map((k) => <CheckRow key={k.id} label={k.name} checked={on.includes(k.id)} onChange={(v) => setOn(v ? [...on, k.id] : on.filter((x) => x !== k.id))} />)}</div></Stack></Dialog>;
}
export const openList = (name?: string, done?: (name: string) => void) => show((close) => <List name={name} done={done} onClose={close} />);
export function useListTools(done: () => void) { const drop = useDo('setChatList', { ok: t('Lista apagada. As conversas continuam cá.'), done }); return { drop: async (name: string) => { if (await ask({ title: t('Apagar a lista {name}?', { name }), text: t('As conversas não se apagam.'), yes: t('Apagar'), danger: true })) drop.mutate({ name }); } }; }
export const JUMP = CalendarSearch;
