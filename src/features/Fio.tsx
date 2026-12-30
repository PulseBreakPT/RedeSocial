// Fios nas conversas de grupo: na conversa ocupam uma linha; abertos, leem-se e respondem-se à parte.
import { MessagesSquare } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Fio } from '../../core/fios';
import type { Chat, Message } from '../../core/types';
import { useGet, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { outbox, sendLater } from '../lib/outbox';
import { sessionDraftEpoch } from '../lib/sessionDrafts';
import { spoken } from '../lib/spoken';
import { ago, clip, firstName, plural } from '../lib/util';
import { Empty, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Faces } from '../ui/Faces';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { Bubble, type Acts } from './Bubble';
import { openForward } from './chat-tools';
import { gistOf } from './chat-lib';
import { INK } from './ink';
import { Pending, Writer } from './Thread';
import './vivo.css';

export type Line = Message & Fio;
export const openFio = (chat: Chat, id: string) => show((close) => <Panel chat={chat} id={id} onClose={close} />);
const names = (l: Line[]) => { const all = [...new Map(l.map((m) => [m.from.id, m.mine ? t('Tu') : firstName(m.from.name)])).values()]; return all.length > 2 ? t('{a}, {b} e mais {n}', { a: all[0]!, b: all[1]!, n: all.length - 2 }) : all.join(` ${t('e')} `); };
/** Respostas seguidas do mesmo fio, numa linha só. Cada mensagem continua a ter o seu sítio, para se poder saltar até ela. */
export function FioLine({ list, root, open }: { list: Line[]; root: Message | undefined; open: () => void }) {
  const last = list.at(-1)!, about = root && !root.deleted ? clip(spoken(gistOf(root)), 40) : '';
  return <button type="button" data-fio className="v-fio" style={INK} onClick={open}>{list.map((m) => <span key={m.id} data-id={m.id} />)}<Faces who={[...new Map(list.map((m) => [m.from.id, m.from])).values()].slice(-3)} size={24} />
    <i style={{ flex: 1, minWidth: 0, fontStyle: 'normal' }}><b>{names(list)}{about && <> {t('no fio')} «{about}»</>}</b><small>{last.deleted ? t('Mensagem apagada') : spoken(gistOf(last))}, {ago(last.at)}</small></i><Icon as={MessagesSquare} size={18} /></button>;
}
/** Por baixo da mensagem que abriu o fio. */
export const FioFoot = ({ m, open }: { m: Line; open: () => void }) => <button type="button" className="v-respostas" data-meu={m.mine || undefined} style={INK} onClick={open}><Faces who={m.fio!.who} size={24} />{plural(m.fio!.n, 'resposta', 'respostas')}<small>{ago(m.fio!.last)}</small></button>;

function Panel({ chat, id, onClose }: { chat: Chat; id: string; onClose: () => void }) {
  const me = useMe(), { data, error } = useGet('getTalkThread', { chat: chat.id, id }), [reply, setReply] = useState<{ m: Message; text: string }>(), [edit, setEdit] = useState<{ m: Message; text: string }>(), [epoch] = useState(sessionDraftEpoch), end = useRef<HTMLSpanElement>(null);
  const all = data ? [data.root, ...data.items] : [], ids = new Set(all.map((m) => m.id)), waiting = outbox.use().filter((w) => w.user === me.id && w.input.chat === chat.id && !!w.input.reply && ids.has(w.input.reply) && !(w.sent && ids.has(w.sent)));
  const acts = useMemo<Acts>(() => ({ reply: (m, text) => { setEdit(undefined); setReply({ m, text: text || gistOf(m) }); }, edit: (m, text) => { setReply(undefined); setEdit({ m, text }); }, forward: (m) => openForward(m), jump: (k) => document.querySelector(`.v-painel [data-id="${CSS.escape(k)}"]`)?.scrollIntoView({ block: 'center' }), pick: () => {} }), []);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [data?.items.length, waiting.length]);
  return <Dialog title={t('Fio')} onClose={onClose} foot={data && chat.canWrite && !chat.request ? <div style={{ flex: 1, minWidth: 0 }}><Writer key={edit?.m.id ?? 'novo'} chat={chat} slot={data.root.id} compact submit={({ body: _, ...o }) => { if (epoch !== sessionDraftEpoch()) return; sendLater(me.id, { chat: chat.id, text: '', reply: reply?.m.id ?? data.root.id, ...o }); setReply(undefined); }} reply={reply} edit={edit} clear={() => { setReply(undefined); setEdit(undefined); }} /></div> : undefined}>
    {error ? <Empty icon={MessagesSquare} title={t('Não dá para abrir')}>{error.message}</Empty> : !data ? <RowsSkeleton /> : <div className="v-painel" style={INK} role="log" aria-label={t('Respostas do fio')}>
      {all.map((m, i) => <div key={m.id}><Bubble m={m} chat={chat} first last found={false} acts={acts} compact />{!i && <hr />}</div>)}
      {waiting.map((w) => <Pending key={w.key} w={w} chat={chat} secret={undefined} />)}<span ref={end} />
    </div>}
  </Dialog>;
}
