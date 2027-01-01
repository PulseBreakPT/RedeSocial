import { ImagePlus, Lock, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { Chat, MediaRow, MediaUse, Message } from '../../core/types';
import { useAuthDo, useDo, useGet } from '../api/queries';
import type { Secret } from '../lib/e2e';
import { t } from '../lib/i18n';
import { fold } from '../lib/util';
import { Avatar, Button, Empty, Field, Icon, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Select, CheckRow, Line, SearchField, Stack, Switch, Text } from '../ui/kit';
import { useMediaUrl } from '../ui/media-url';
import { show } from '../ui/modal';
import { use } from '../lib/media';
import { toast } from '../ui/toast';
import { chatFace } from './chat-lib';
import { sessionDraftEpoch, unlockForSession } from '../lib/sessionDrafts';
import { colante } from './colante';
import { INK } from './ink';
import './janelas.css';
import { memo } from './story/kinds';

export function Unlock({ onOpen }: { onOpen?: () => void }) {
  const [epoch] = useState(sessionDraftEpoch), [proof, setProof] = useState(''), go = useAuthDo('confirm', { done: () => { if(unlockForSession(epoch))onOpen?.(); } });
  return <form onSubmit={(e: FormEvent) => { e.preventDefault(); go.mutate({ proof }); }} style={{ margin: 'auto', padding: 24, maxWidth: 380, width: '100%' }}><Empty icon={Lock} title={t('Conversa trancada')}>{t('Escreve a palavra-passe da tua conta. Fica aberta cinco minutos.')}</Empty><Stack><Field label={t('Palavra-passe')} type="password" autoComplete="current-password" value={proof} onChange={(e) => setProof(e.target.value)} /><Button type="submit" variant="primary" full disabled={go.isPending}>{t('Abrir')}</Button></Stack></form>;
}
export const openForward = (m: Message | Message[]) => show((close) => <ForwardTo list={[m].flat()} onClose={close} />);
function ForwardTo({ list, onClose }: { list: Message[]; onClose: () => void }) {
  const { data: chats } = useGet('getChats'), { data: people } = useGet('getPeople'), [q, setQ] = useState(''), [ids, setIds] = useState<string[]>([]), go = useDo('forward'), f = fold(q), open = chats?.filter((c) => c.canWrite && !c.secret && !c.request) ?? [], taken = new Set(open.filter((c) => !c.isGroup).map((c) => c.people[0]?.id));
  const rows = [...open.map((c) => ({ id: c.id, name: c.name, who: chatFace(c), group: c.isGroup })), ...(people?.filter((p) => p.friendship === 'amigo' && !taken.has(p.id)) ?? []).map((p) => ({ id: `com:${p.id}`, name: p.name, who: p, group: false }))].filter((r) => fold(r.name).includes(f));
  const send = async () => { const to = ids.filter((k) => !k.startsWith('com:')), who = ids.filter((k) => k.startsWith('com:')).map((k) => k.slice(4)); try { for (const m of list) { if (to.length) await go.mutateAsync({ id: m.id, to }); if (who.length) await go.mutateAsync({ id: m.id, to: who, kind: 'pessoa' }); } toast(list.length > 1 ? t('{n} mensagens reencaminhadas.', { n: list.length }) : t('Reencaminhada.')); onClose(); } catch { /* o aviso já apareceu */ } };
  return <Dialog title={list.length > 1 ? t('Reencaminhar {n} mensagens para', { n: list.length }) : t('Reencaminhar para')} onClose={onClose} foot={<Button variant="primary" disabled={!ids.length || go.isPending} onClick={() => void send()}>{t('Enviar')}</Button>}><Stack><SearchField label={t('Procurar conversas')} value={q} onChange={setQ} /><Stack gap={2}>{rows.slice(0, 40).map((r) => <CheckRow key={r.id} checked={ids.includes(r.id)} onChange={(on) => setIds(on ? [...ids, r.id].slice(0, 20) : ids.filter((x) => x !== r.id))} label={<Line gap={8}><Avatar who={r.who} size={40} square={r.group} />{r.name}</Line>} />)}</Stack></Stack></Dialog>;
}
const MAX = 6;
export function PollMaker({ onDone, onClose }: { onDone: (q: string, poll: { options: string[]; multi: boolean; hours?: number }) => void; onClose: () => void }) {
  const [q, setQ] = useState(''), [list, setList] = useState(['', '']), [multi, setMulti] = useState(false), [hours, setHours] = useState('0'), ok = list.map((x) => x.trim()).filter(Boolean);
  // A linha seguinte aparece sozinha assim que se escreve na última.
  const write = (i: number, v: string) => setList((l) => { const next = l.map((o, k) => (k === i ? v : o)); return next.at(-1) && next.length < MAX ? [...next, ''] : next; });
  return <Dialog title={t('Nova sondagem')} onClose={onClose} foot={<Button variant="primary" disabled={!q.trim() || ok.length < 2} onClick={() => { onDone(q.trim(), { options: ok, multi, ...(hours !== '0' && { hours: Number(hours) }) }); onClose(); }}>{t('Enviar')}</Button>}><Stack>
    <Field label={t('Pergunta')} maxLength={200} value={q} onChange={(e) => setQ(e.target.value)} />
    <Stack gap={8}>{list.map((x, i) => <div key={i} className="j-opcao"><Field label={t('Opção {n}', { n: i + 1 })} maxLength={60} value={x} onChange={(e) => write(i, e.target.value)} />{list.length > 2 && !!x && <IconButton label={t('Tirar opção')} icon={X} onClick={() => setList((l) => { const next = l.filter((_, k) => k !== i); return next.at(-1) ? [...next, ''] : next; })} />}</div>)}</Stack>
    <Select label={t('Fecha')} hint={hours === '0' ? undefined : t('No fim, o resultado fica escrito na conversa.')} value={hours} onChange={setHours} options={[['0', t('Quando eu quiser')], ['1', t('Daqui a uma hora')], ['6', t('Daqui a seis horas')], ['24', t('Daqui a um dia')], ['72', t('Daqui a três dias')], ['168', t('Daqui a uma semana')]]} />
    <Switch label={t('Deixar escolher várias')} checked={multi} onChange={setMulti} />
  </Stack></Dialog>;
}
const Cola = ({ id }: { id: string }) => { const src = useMediaUrl(id); return src ? <img src={src} alt="" draggable={false} loading="lazy" /> : null; };
export const PHRASES = ['Bom dia', 'Boa noite', 'A caminho', 'Já cheguei', 'Parabéns', 'Obrigado', 'Café?', 'Saudades', 'Boa sorte', 'Tudo certo', 'Vou-me atrasar', 'Até logo'];
const FACES = '❤️ 😂 😍 👍 🎉 👏 🙏 😭 🔥 🤗 😴 🥳 ☕ 🍕 🌧️ ☀️ 🐶 🐱'.split(' ');
const used = memo<{ list: string[] }>('autocolantes', { list: [] });
export function StickerPick({ onPick, onMedia, onClose }: { onPick: (x: string) => void; onMedia: (m: MediaUse) => void; onClose: () => void }) {
  const { data: mine } = useGet('getStickers'), drop = useDo('dropSticker'), [tidy, setTidy] = useState(false), send = (m: MediaUse) => { onMedia(use(m as MediaRow)); onClose(); }, make = () => void import('./conversa/recorte').then((k) => k.novoAutocolante(send), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.')));
  const last = used.get().list, take = (x: string) => { used.set({ list: [x, ...last.filter((k) => k !== x)].slice(0, 6) }); onPick(x); onClose(); };
  const word = (x: string, again?: boolean) => <button key={x} type="button" aria-label={again ? t('{x}, usado há pouco', { x }) : undefined} onClick={() => take(x)} {...colante(x)}>{x}</button>, face = (x: string, again?: boolean) => <button key={x} type="button" aria-label={again ? t('{x}, usado há pouco', { x }) : x} onClick={() => take(x)}>{x}</button>;
  const set = (l: string[], again?: boolean) => { const words = l.filter((x) => /\p{L}/u.test(x)), faces = l.filter((x) => !words.includes(x)); return <>{words.length > 0 && <div className="j-colantes">{words.map((x) => word(x, again))}</div>}{faces.length > 0 && <div className="j-emojis" style={INK}>{faces.map((x) => face(x, again))}</div>}</>; };
  return <Dialog title={t('Autocolantes')} onClose={onClose}><Stack gap={16}><Stack gap={8}><Line between><Text kind="strong">{t('Os meus')}</Text>{!!mine?.length && <Button small variant="text" aria-pressed={tidy} onClick={() => setTidy(!tidy)}>{tidy ? t('Já está') : t('Arrumar')}</Button>}</Line><div className="j-meus"><button type="button" data-novo onClick={make}><Icon as={ImagePlus} size={24} />{t('Criar')}</button>{mine?.map((m, n) => <button key={m.id} type="button" aria-label={tidy ? t('Apagar o autocolante {n}', { n: n + 1 }) : t('Enviar o autocolante {n}', { n: n + 1 })} disabled={drop.isPending} onClick={() => (tidy ? drop.mutate({ id: m.id }) : send(m))}><Cola id={m.id} />{tidy && <i aria-hidden><Icon as={X} size={14} /></i>}</button>)}</div></Stack>{last.length > 0 && <Stack gap={8}><Text kind="strong">{t('Usados há pouco')}</Text>{set(last, true)}</Stack>}<Stack gap={12}>{set([...PHRASES.map((x) => t(x)), ...FACES])}</Stack></Stack></Dialog>;
}
export const openSafety = (secret: Secret, chat: Chat) => show((close) => <Dialog title={t('Código de segurança')} onClose={close} foot={<><Button variant="no" onClick={() => { secret.check(false); close(); }}>{t('Não é igual')}</Button><Button variant="primary" onClick={() => { secret.check(true); close(); }}>{t('É igual, confirmar')}</Button></>}><Stack><Text>{t('Compara estes números com os do aparelho de {name}, ao vivo ou por telefone. Se forem iguais, ninguém está no meio.', { name: chat.name })}</Text><div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, fontSize: 20, fontWeight: 700, fontVariantNumeric: 'tabular-nums', textAlign: 'center' }}>{secret.code?.map((x, i) => <span key={i}>{x}</span>)}</div></Stack></Dialog>);
