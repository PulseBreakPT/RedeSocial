// Janelas à volta de uma conversa: ver antes de enviar, agendar, mensagens temporárias, listas e versões antigas.
import { When as WhenField } from '../ui/When';
import * as stylex from '@stylexjs/stylex';
import { CalendarClock, FileText, Plus, Send, SendHorizontal, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Chat, Message } from '../../core/types';
import { fire, useDo, useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { pick } from '../lib/media';
import { moments } from '../lib/moments';
import { bytes, clock, dayLabel, toLocal } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { Avatar, Button, Empty, Field, Icon, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { CheckRow, Chips, Line, Stack, Switch, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import { chatFace, gistOf, VANISH } from './chat-lib';

const s = stylex.create({
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 8 }, one: { gridTemplateColumns: 'minmax(0, 1fr)' }, cell: { position: 'relative', aspectRatio: '1', borderRadius: 16, overflow: 'hidden', backgroundColor: c.inset, display: 'grid', placeItems: 'center' }, big: { aspectRatio: '4 / 3', maxHeight: { default: '46dvh', [bp.phone]: '38dvh' } }, view: { width: '100%', height: '100%', objectFit: 'cover' }, whole: { objectFit: 'contain' }, off: { position: 'absolute', top: 6, right: 6, width: 34, height: 34, borderRadius: 'var(--vez)', cornerShape: 'bevel', backgroundColor: '#141414b3', color: '#ffffff' }, more: { borderWidth: 2, borderStyle: 'dashed', borderColor: c.field, backgroundColor: 'transparent', color: c.second, fontSize: 13, fontWeight: 600, gap: 4, alignContent: 'center' }, file: { padding: 8, textAlign: 'center', fontSize: 12, overflowWrap: 'anywhere' },
  row: { display: 'grid', gap: 12, paddingBlock: 14, borderTopWidth: { default: 1, ':first-child': 0 }, borderTopStyle: 'solid', borderTopColor: c.rule }, grow: { flexGrow: 1, minWidth: 0 }, cut: { display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere' },
});

export interface Chosen { files: File[]; text: string; once: boolean; asFile: boolean }
/** Nada segue sem se ver primeiro: tira-se o que está a mais, escreve-se uma legenda e escolhe-se como vai. */
export const openBeforeSend = (start: File[], o: { text?: string; once?: boolean; plain?: boolean; to: string; send: (x: Chosen) => void }) => show((close) => <Before start={start} o={o} onClose={close} />);
function Before({ start, o, onClose }: { start: File[]; o: Parameters<typeof openBeforeSend>[1]; onClose: () => void }) {
  const [files, setFiles] = useState(start.slice(0, 10)), [text, setText] = useState(o.text ?? ''), [once, setOnce] = useState(!!o.once), [asFile, setAsFile] = useState(false), urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  const go = () => { onClose(); o.send({ files, text: text.trim(), once: once && files.length === 1, asFile }); }, size = files.reduce((n, f) => n + f.size, 0);
  return <Dialog title={t('Enviar a {name}', { name: o.to })} onClose={onClose} foot={<Button variant="primary" icon={SendHorizontal} onClick={go}>{files.length > 1 ? t('Enviar {n}', { n: files.length }) : t('Enviar')}</Button>}>
    <form onSubmit={(e) => { e.preventDefault(); go(); }}><Stack>
      <div {...stylex.props(s.grid, files.length === 1 && s.one)}>{files.map((f, i) => <div key={urls[i]} {...stylex.props(s.cell, files.length === 1 && s.big)}>{f.type.startsWith('image/') ? <img src={urls[i]} alt={f.name} {...stylex.props(s.view, files.length === 1 && s.whole)} /> : f.type.startsWith('video/') ? <video src={`${urls[i]}#t=.1`} muted playsInline onClick={(e) => { const v = e.currentTarget; if (v.paused) void v.play().catch(() => {}); else v.pause(); }} {...stylex.props(s.view, files.length === 1 && s.whole)} /> : <span {...stylex.props(s.file)}><Icon as={FileText} size={26} /><br />{f.name}</span>}{files.length > 1 && <IconButton label={t('Tirar {name}', { name: f.name })} icon={X} size={17} style={s.off} onClick={() => setFiles(files.filter((_, k) => k !== i))} />}</div>)}
        {!once && files.length < 10 && files.length > 1 && <button type="button" onClick={() => void pick('image/*,video/*', true).then((l) => setFiles([...files, ...l].slice(0, 10)))} {...stylex.props(s.cell, s.more)}><Icon as={Plus} />{t('Juntar mais')}</button>}</div>
      {!once && files.length === 1 && <div><Button small variant="text" icon={Plus} onClick={() => void pick('image/*,video/*', true).then((l) => setFiles([...files, ...l].slice(0, 10)))}>{t('Juntar mais')}</Button></div>}
      {!once && <Field label={t('Legenda')} placeholder={t('Diz alguma coisa sobre isto')} maxLength={8000} value={text} onChange={(e) => setText(e.target.value)} />}
      {!o.plain && files.length === 1 && <Switch label={t('Ver uma vez')} hint={t('Desaparece depois de aberta')} checked={once} onChange={setOnce} />}
      {o.plain && <Text kind="small">{t('Os ficheiros podem conter localização e outros metadados. Revê-os antes de enviar.')}</Text>}{!o.plain && !once && <Switch label={t('Sem perder qualidade')} hint={t('Segue como ficheiro original ({size}). Pode incluir a localização e outros metadados.', { size: bytes(size) })} checked={asFile} onChange={setAsFile} />}
    </Stack></form>
  </Dialog>;
}

/** Escolher uma hora: as que fazem sentido num toque, ou outra qualquer. */
export const openWhen = (title: string, yes: string, done: (at: number) => void, start?: number) => show((close) => <When title={title} yes={yes} start={start} onClose={close} onDone={done} />);
function When({ title, yes, start, onDone, onClose }: { title: string; yes: string; start?: number | undefined; onDone: (at: number) => void; onClose: () => void }) {
  const list = useMemo(() => moments(), []), [v, setV] = useState(() => toLocal(start ?? list[0]![1])), at = new Date(v).getTime();
  return <Dialog title={title} onClose={onClose} foot={<Button variant="yes" icon={CalendarClock} disabled={!at} onClick={() => { if (at <= Date.now()) return toast(t('Essa hora já lá vai. Escolhe outra.')); onClose(); onDone(at); }}>{yes}</Button>}><Stack><Chips label={t('Quando')} options={list.map(([name, n]) => [String(n), name] as const)} value={String(at)} onChange={(n) => setV(toLocal(Number(n)))} /><WhenField label={t('Outro dia ou hora')} value={v} onChange={(e) => setV(e)} /></Stack></Dialog>;
}
export const whenLabel = (at: number) => `${dayLabel(at)}, ${clock(at)}`;
/** O que está à espera da hora de sair, numa conversa ou em todas. */
export const openScheduled = (chat?: string) => show((close) => <Scheduled chat={chat} onClose={close} />);
function Scheduled({ chat, onClose }: { chat?: string | undefined; onClose: () => void }) {
  const { data } = useGet('getScheduled'), move = useDo('moveScheduled'), drop = useDo('deleteMessage', { ok: t('Já não segue.') }), list = data?.filter((k) => !chat || k.chat.id === chat);
  return <Dialog title={t('Mensagens agendadas')} onClose={onClose}>{!list ? null : !list.length ? <Empty icon={CalendarClock} title={t('Nada à espera')}>{t('Numa conversa, escreve a mensagem, toca em + e escolhe Agendar envio.')}</Empty> : <ul>{list.map(({ chat: k, message: m }) => <li key={m.id} {...stylex.props(s.row)}>
    <Line gap={12}>{!chat && <Avatar who={chatFace(k)} size={40} square={k.isGroup} />}<span {...stylex.props(s.grow)}><Text as="span" kind="strong">{chat ? whenLabel(m.at) : k.name}</Text>{!chat && <Text as="span" kind="small">{whenLabel(m.at)}</Text>}</span></Line><Text style={s.cut}>{gistOf(m)}</Text>{m.termsHold&&<Text kind="muted">{t('Envio suspenso por falta de aceitação dos termos. Revê e escolhe enviar agora ou reagendar.')}</Text>}
    <Line gap={8} wrap><Button small icon={Send} disabled={move.isPending} onClick={() => move.mutate({ id: m.id })}>{t('Enviar já')}</Button><Button small icon={CalendarClock} onClick={() => openWhen(t('Mudar a hora'), t('Guardar'), (at) => move.mutate({ id: m.id, at }), m.at)}>{t('Mudar a hora')}</Button><Button small variant="danger" icon={Trash2} onClick={() => drop.mutate({ id: m.id, all: true })}>{t('Cancelar o envio')}</Button></Line></li>)}</ul>}</Dialog>;
}

export const vanishName = (hours: number) => t(VANISH.find(([k]) => Number(k) === hours)?.[1] ?? (hours < 48 ? '{n} horas' : '{n} dias'), { n: hours < 48 ? hours : Math.round(hours / 24) });
export const openVanish = (id: string, now: number, fresh?: boolean) => show((close) => <Vanish id={id} now={now} fresh={fresh} onClose={close} />);
function Vanish({ id, now, fresh, onClose }: { id: string; now: number; fresh?: boolean | undefined; onClose: () => void }) {
  const [v, setV] = useState(String(now)), up = useDo('updateChat', { done: onClose });
  return <Dialog title={fresh ? t('Quando devem desaparecer as mensagens?') : t('Mensagens temporárias')} onClose={onClose} foot={<Button variant="yes" disabled={up.isPending} onClick={() => (Number(v) === now ? onClose() : up.mutate({ id, vanish: Number(v) }))}>{t('Guardar')}</Button>}><Stack><Chips label={t('Mensagens temporárias')} options={VANISH.map(([k, name]) => [k, k === '0' ? t('Nunca') : t(name)] as const)} value={v} onChange={setV} /><Text kind="muted">{t('Conta a partir do envio e vale para as mensagens novas, dos dois lados. Quem as recebe pode sempre copiá-las antes.')}</Text></Stack></Dialog>;
}

/** Listas minhas: ninguém mais as vê. Cada uma passa a ser um separador nas mensagens. */
export const openLists = (chat: Chat) => show((close) => <Lists chat={chat} onClose={close} />);
function Lists({ chat, onClose }: { chat: Chat; onClose: () => void }) {
  const { data } = useGet('getChats'), [on, setOn] = useState(chat.lists), [extra, setExtra] = useState<string[]>([]), [name, setName] = useState(''), all = [...new Set([...(data ?? []).flatMap((k) => k.lists), ...on, ...extra])], ideas = [t('Família'), t('Amigos de casa'), t('Vizinhos')].filter((k) => !all.includes(k));
  const add = (x: string) => { const k = x.trim(); if (!k) return; setExtra([...extra, k]); setOn([...new Set([...on, k])]); setName(''); };
  return <Dialog title={t('Listas de {name}', { name: chat.name })} onClose={onClose} foot={<Button variant="yes" onClick={() => { fire('setChat', { id: chat.id, lists: name.trim() ? [...new Set([...on, name.trim()])] : on }); onClose(); }}>{t('Guardar')}</Button>}><Stack>
    <Text kind="muted">{t('Cada lista fica num separador das tuas mensagens. Só tu as vês.')}</Text>{all.length > 0 && <Stack gap={2}>{all.map((k) => <CheckRow key={k} label={k} checked={on.includes(k)} onChange={(yes) => setOn(yes ? [...on, k] : on.filter((x) => x !== k))} />)}</Stack>}
    <form onSubmit={(e) => { e.preventDefault(); add(name); }}><Field label={t('Nova lista')} maxLength={24} value={name} onChange={(e) => setName(e.target.value)} /></form>{ideas.length > 0 && <Line gap={8} wrap>{ideas.map((k) => <Button key={k} small icon={Plus} onClick={() => add(k)}>{k}</Button>)}</Line>}
  </Stack></Dialog>;
}

export const openInfo = (m: Message, status: string) => show((close) => <Dialog title={t('Informação da mensagem')} onClose={close}><Stack>
  <Text>{t('Enviada {when}', { when: whenLabel(m.at).toLowerCase() })}</Text>{m.mine && <Text>{m.readBy.length ? t('Lida por {names}', { names: m.readBy.join(', ') }) : status}</Text>}
  {m.openedBy && <Text>{m.openedBy.length ? m.openedBy.map((k) => (k.at ? t('{name} abriu {when}', { name: k.who.name, when: whenLabel(k.at).toLowerCase() }) : t('{name} abriu', { name: k.who.name }))).join('. ') : t('Ainda ninguém abriu.')}</Text>}{!!m.until && <Text>{t('Desaparece {when}', { when: whenLabel(m.until).toLowerCase() })}</Text>}
  {m.was && <Stack gap={8}><Text kind="strong">{t('O que dizia antes')}</Text>{m.was.map((k, i) => <Stack key={i} gap={0}><Text>{k.text}</Text><Text kind="small">{whenLabel(k.at)}</Text></Stack>)}</Stack>}
</Stack></Dialog>);
