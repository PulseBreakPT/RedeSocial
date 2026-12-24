import * as stylex from '@stylexjs/stylex';
import { EyeOff, Archive, ArchiveRestore, Ban, Bell, BellOff, CalendarClock, Check, Crown, Eraser, Flag, Link2, ListPlus, Lock, LogOut, Megaphone, Palette, Pencil, Phone, Pin, QrCode, Search, Sparkles, UserMinus, UserPlus, Video } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { Chat, ChatTheme, Reaction } from '../../core/types';
import { rpc } from '../api/backend';
import { fire, useDo, useGet, useGetIf, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { pick, send } from '../lib/media';
import { KINDS, REACTION } from '../lib/reactions';
import { absolute, ago, clip, clock } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Go, Heading, Segments, Swatches } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { CheckRow, Chips, Line, Menu, Row, SearchField, Select, Stack, Text, type Items } from '../ui/kit';
import { FileRow, Gallery } from '../ui/media';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import { openQr } from '../pages/Profile';
import { call } from './call-state';
import { openLists, openScheduled, openVanish } from './chat-extras';
import { chatFace, MUTES, VANISH } from './chat-lib';
import { themed, THEMES } from './chat-themes';
import { openCallLinks } from './PlannedCalls';
import { PersonRow } from './people';
import { pickPeople } from './pick';
import { openReport } from './Report';
import { CopyButton } from './ShareDialog';

const s = stylex.create({
  themes: { display: 'grid', gridTemplateColumns: { default: 'repeat(3, 1fr)', [bp.phone]: 'repeat(3, 1fr)' }, gap: 10 }, theme: { display: 'grid', gap: 6, fontSize: 13, fontWeight: 600, textAlign: 'center', borderRadius: 14, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 3 },
  look: { position: 'relative', display: 'grid', alignContent: 'end', gap: 4, height: 92, padding: 8, borderRadius: 14, overflow: 'hidden', backgroundColor: c.paper, boxShadow: `inset 0 0 0 1px ${c.edge}` }, chosen: { boxShadow: `inset 0 0 0 3px ${c.link}` }, theirs: { width: '58%', height: 16, borderRadius: 8, backgroundColor: c.hover }, mine: { justifySelf: 'end', width: '66%', height: 16, borderRadius: 8, backgroundColor: `var(--minha, ${c.solid})` },
  sample: { position: 'relative', display: 'grid', gap: 6, padding: 16, borderRadius: 18, overflow: 'hidden', backgroundColor: c.paper, boxShadow: `inset 0 0 0 1px ${c.edge}`, fontSize: 15, lineHeight: 1.4 }, say: { justifySelf: 'start', maxWidth: '80%', paddingBlock: 8, paddingInline: 12, borderRadius: 18, borderBottomLeftRadius: 5, backgroundColor: c.hover, color: c.ink }, reply: { justifySelf: 'end', borderBottomLeftRadius: 18, borderBottomRightRadius: 5, backgroundColor: `var(--minha, ${c.solid})`, color: c.onSolid }, when: { justifySelf: 'end', fontSize: 12, color: c.muted },
});
const link = (code: string) => absolute(`/convite/${code}`);
export const canCall = (chat: Chat) => !chat.request && chat.canWrite && chat.kind !== 'difusao' && !chat.group;
const canTheme = (chat: Chat) => chat.canWrite && (!chat.isGroup || chat.admin);
export const openThemes = (id: string) => show((close) => <ThemePick id={id} onClose={close} />);
/** Vê-se como fica antes de mudar para toda a gente. */
function ThemePick({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: chat } = useGet('getChat', { id }), up = useDo('updateChat', { done: onClose }), [now, setNow] = useState<ChatTheme | ''>(), [fast, setFast] = useState<Reaction>(), on = now ?? chat?.theme ?? '', quick = fast ?? chat?.quick ?? 'gosto', big = on ? themed(on) : undefined, same = on === (chat?.theme ?? '') && quick === (chat?.quick ?? 'gosto'), Quick = REACTION[quick][1];
  return <Dialog title={t('Tema da conversa')} onClose={onClose} foot={<Button variant="primary" icon={Check} disabled={same || up.isPending} onClick={() => up.mutate({ id, ...(on !== (chat?.theme ?? '') && { theme: on }), ...(quick !== (chat?.quick ?? 'gosto') && { quick: quick === 'gosto' ? '' : quick }) })}>{t('Aplicar')}</Button>}><Stack gap={18}>
    <div aria-hidden style={big?.vars} {...stylex.props(s.sample, big?.style)}><span {...stylex.props(s.say)}>{t('Café às cinco?')}</span><span {...stylex.props(s.say, s.reply)}>{t('Claro, no sítio do costume!')}</span><span {...stylex.props(s.when)}><Quick size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> {clock(Date.now())}</span></div>
    <div {...stylex.props(s.themes)}>{(['', ...Object.keys(THEMES)] as (ChatTheme | '')[]).map((k) => { const x = k ? themed(k) : undefined; return <button key={k} type="button" aria-pressed={on === k} onClick={() => setNow(k)} {...stylex.props(s.theme)}><span style={x?.vars} {...stylex.props(s.look, x?.style, on === k && s.chosen)}><i {...stylex.props(s.theirs)} /><i {...stylex.props(s.mine)} /></span>{k ? t(THEMES[k].name) : t('Sem tema')}</button>; })}</div>
    <Stack gap={8}><Text kind="strong">{t('Reação do toque duplo')}</Text><Chips label={t('Reação do toque duplo')} options={KINDS.map((k) => [k, t(REACTION[k][0]), REACTION[k][1]] as const)} value={quick} onChange={setFast} /></Stack><Text kind="muted">{t('Toda a gente nesta conversa passa a ver o que escolheres.')}</Text>
  </Stack></Dialog>;
}
/** Tudo o que se pode fazer a uma conversa, igual na lista e no topo. */
export function useChatMenu(chat: Chat | undefined): () => Items {
  const navigate = useNavigate(), leave = useDo('leaveChat', { done: () => void navigate('/mensagens') }), block = useDo('block', { also: ['chats'], ok: t('Bloqueado.') });
  return () => { if (!chat) return []; const id = chat.id, p = chat.isGroup ? undefined : chat.people[0]; return [
    { label: t('Detalhes'), icon: Pencil, run: () => show((close) => <ChatInfo id={id} onClose={close} />) }, canTheme(chat) && { label: t('Tema da conversa'), icon: Palette, run: () => openThemes(id) }, !chat.group && !chat.request && { label: t('Listas'), icon: ListPlus, ...(chat.lists.length && { note: chat.lists.join(', ') }), run: () => openLists(chat) }, !chat.secret && chat.canWrite && { label: t('Mensagens agendadas'), icon: CalendarClock, run: () => openScheduled(id) }, !chat.secret && { label: t('Procurar nesta conversa'), icon: Search, run: () => show((close) => <SearchIn chat={chat} onClose={close} />) }, !chat.secret && { label: t('Resumir'), icon: Sparkles, run: () => show((close) => <Summary id={id} onClose={close} />) },
    !chat.group && { label: chat.pinned ? t('Tirar do topo') : t('Fixar no topo'), icon: Pin, on: chat.pinned, run: () => fire('setChat', { id, pinned: !chat.pinned }) }, chat.muted ? { label: t('Voltar a avisar'), icon: Bell, run: () => fire('setChat', { id, muted: -1 }) } : { label: t('Silenciar'), icon: BellOff, run: () => show((close) => <Mute id={id} onClose={close} />) },
    { label: t('Marcar como não lida'), icon: Bell, run: () => { fire('setChat', { id, unread: true }); void navigate(chat.group ? `/grupos/${chat.group}` : '/mensagens'); } }, !chat.group && { label: chat.archived ? t('Tirar do arquivo') : t('Arquivar'), icon: chat.archived ? ArchiveRestore : Archive, run: () => fire('setChat', { id, archived: !chat.archived }) }, !chat.group && { label: chat.locked ? t('Deixar de trancar') : t('Trancar com palavra-passe'), icon: Lock, on: chat.locked, run: () => fire('setChat', { id, locked: !chat.locked }) },
    { label: t('Limpar conversa'), icon: Eraser, danger: true, run: async () => { if (await ask({ title: t('Limpar a conversa?'), text: t('As mensagens desaparecem só para ti.'), yes: t('Limpar'), danger: true })) fire('setChat', { id, clear: true }); } },
    p && { label: t('Denunciar'), icon: Flag, danger: true, run: () => openReport('pessoa', p.id, p) }, p && { label: t('Afastar…'), note: t('Silenciar ou restringir, por uns dias ou de vez'), icon: EyeOff, run: () => void import('./care-extras').then((m) => m.openKeepAway(p)) }, p && { label: t('Bloquear'), icon: Ban, danger: true, run: async () => { if (await ask({ title: t('Bloquear {name}?', { name: p.name }), text: t('Deixam de se ver, de se seguir e de poder falar. Não é avisado.'), yes: t('Bloquear'), danger: true })) block.mutate({ who: p.id, on: true }); } },
    chat.isGroup && !chat.group && { label: t('Sair da conversa'), icon: LogOut, danger: true, run: async () => { if (await ask({ title: t('Sair de {name}?', { name: chat.name }), yes: t('Sair'), danger: true })) leave.mutate({ id }); } },
  ]; };
}
function Mute({ id, onClose }: { id: string; onClose: () => void }) { return <Dialog title={t('Silenciar durante')} onClose={onClose}><Stack gap={8}>{MUTES.map(([h, name]) => <Button key={h} full onClick={() => { fire('setChat', { id, muted: h }); onClose(); }}>{t(name)}</Button>)}<Text kind="muted">{t('Nas conversas de grupo continuas a ser avisado quando te mencionam.')}</Text></Stack></Dialog>; }
function SearchIn({ chat, onClose }: { chat: Chat; onClose: () => void }) { const [q, setQ] = useState(''), { data } = useGetIf(q.trim().length > 1, 'searchMessages', { q: q.trim() || '-', chat: chat.id }), base = chat.group ? `/grupos/${chat.group}/canais/${chat.id}` : `/mensagens/${chat.id}`; return <Dialog title={t('Procurar em {name}', { name: chat.name })} onClose={onClose}><Stack><SearchField label={t('Procurar mensagens')} value={q} onChange={setQ} />{data && !data.length && <Text kind="muted">{t('Nada com essas palavras.')}</Text>}<Stack gap={2}>{data?.map(({ message: m }) => <Go key={m.id} to={`${base}?em=${m.id}`} onClick={onClose}><Text><strong>{m.mine ? t('Tu') : m.from.name}</strong> · {ago(m.at)}</Text><Text kind="muted">{clip(m.text, 160)}</Text></Go>)}</Stack></Stack></Dialog>; }
function Summary({ id, onClose }: { id: string; onClose: () => void }) { const [r, setR] = useState<{ text: string; ai: boolean }>(), [bad, setBad] = useState(''); useState(() => void rpc('assist', { do: 'resumir', chat: id }).then(setR, (e: Error) => setBad(e.message))); return <Dialog title={t('Resumo')} onClose={onClose}><Stack><Text>{bad ? t(bad) : r ? <span style={{ whiteSpace: 'pre-line' }}>{r.text}</span> : t('A ler a conversa…')}</Text>{r && <Text kind="small">{r.ai ? t('Escrito por IA. Pode enganar-se.') : t('Frases tiradas da conversa, sem IA.')}</Text>}</Stack></Dialog>; }

export function ChatInfo({ id, onClose }: { id: string; onClose: () => void }) {
  const me = useMe(), { data: chat } = useGet('getChat', { id }), { data: shared } = useGet('getShared', { id }), [tab, setTab] = useState<'media' | 'ficheiros' | 'ligacoes'>('media'), up = useDo('updateChat'), add = useDo('addToChat'), role = useDo('setChatPerson'), invite = useDo('inviteLink'), set = useDo('setChat'); if (!chat) return null;
  const own = chat.admin && chat.isGroup && !chat.group, p = chat.isGroup ? undefined : chat.people[0];
  const rename = async () => { const name = await ask({ title: t('Nome da conversa'), field: { label: t('Nome'), value: chat.name, max: 60, min: 1 } }); if (name) up.mutate({ id, name }); };
  return (
    <Dialog title={t('Detalhes da conversa')} onClose={onClose}><Stack gap={20}>
      <Line gap={14} wrap><Avatar who={chatFace(chat)} size={72} square={chat.isGroup} /><Stack gap={2}><Text kind="big">{chat.name}</Text><Text kind="muted">{chat.about || (p ? `@${p.handle}` : '')}</Text></Stack></Line>
      <Line gap={8} wrap>{canCall(chat) && <><Button small icon={Phone} onClick={() => { onClose(); call({ kind: 'chamada', chat: id }); }}>{t('Ligar')}</Button><Button small icon={Video} onClick={() => { onClose(); call({ kind: 'chamada', chat: id, video: true }); }}>{t('Videochamada')}</Button></>}
        {canTheme(chat) && <Button small icon={Palette} onClick={() => openThemes(id)}>{t('Tema')}</Button>}
        {p && <Button small icon={Pencil} onClick={async () => { const nick = await ask({ title: t('Alcunha para {name}', { name: p.name }), text: t('Só tu a vês.'), field: { label: t('Alcunha'), value: chat.nicks[me.id] ?? '', max: 40 } }); if (nick !== false) set.mutate({ id, nick }); }}>{t('Alcunha')}</Button>}
        {own && <><Button small icon={Pencil} onClick={() => void rename()}>{t('Mudar o nome')}</Button><Button small onClick={async () => { const about = await ask({ title: t('Descrição'), field: { label: t('Descrição'), value: chat.about ?? '', max: 200, long: true } }); if (about !== false) up.mutate({ id, about }); }}>{t('Descrição')}</Button><Button small onClick={async () => { const [f] = await pick('image/*'); if (f) try { up.mutate({ id, photo: (await send(f, { max: 512 })).id }); } catch (e) { toast((e as Error).message); } }}>{t('Fotografia')}</Button></>}</Line>
      {own && <Swatches label={t('Cor da conversa')} soft value={chat.tone} onChange={(tone) => up.mutate({ id, tone })} />}
      {(p || own) && <Select label={t('Mensagens temporárias')} hint={t('Vale para as mensagens novas, para todos.')} value={String(chat.vanish)} options={VANISH.map(([k, n]) => [k, t(n)] as const)} onChange={(v) => up.mutate({ id, vanish: Number(v) })} />}
      {own && <CheckRow label={t('Fechar a conversa')} hint={t('Ninguém escreve, mas continua a poder ler-se.')} checked={chat.closed} onChange={(closed) => up.mutate({ id, closed })} />}
      {chat.isGroup && <Stack gap={4}><Heading action={own && <Button small icon={UserPlus} onClick={() => pickPeople({ title: t('Juntar pessoas'), yes: t('Juntar'), min: 1, onDone: (ids) => add.mutate({ id, people: ids.filter((k) => !chat.people.some((x) => x.id === k)) }) })}>{t('Juntar')}</Button>}>{t('Pessoas ({n})', { n: chat.members })}</Heading><ul>{chat.people.map((x) => <PersonRow key={x.id} who={x}>{own ? <Menu label={t('Opções de {name}', { name: x.name })} items={[{ label: t('Tornar administrador'), icon: Crown, run: () => role.mutate({ id, who: x.id, do: 'admin' }) }, { label: t('Retirar administração'), icon: Crown, run: () => role.mutate({ id, who: x.id, do: 'tirarAdmin' }) }, { label: t('Retirar da conversa'), icon: UserMinus, danger: true, run: () => role.mutate({ id, who: x.id, do: 'remover' }) }]} /> : <span />}</PersonRow>)}</ul></Stack>}
      {own && <Stack gap={8}><Heading>{t('Ligação de convite')}</Heading>{chat.invite ? <><Text kind="muted">{link(chat.invite)}</Text><Line gap={8} wrap><CopyButton small text={link(chat.invite)}>{t('Copiar')}</CopyButton><Button small icon={QrCode} onClick={() => openQr(link(chat.invite!), chat.name)}>{t('Código QR')}</Button><Button small variant="text" onClick={() => invite.mutate({ id, on: false })}>{t('Desligar')}</Button></Line></> : <Button small icon={Link2} onClick={() => invite.mutate({ id, on: true })}>{t('Criar ligação')}</Button>}</Stack>}
      {!chat.secret && <Stack gap={10}><Heading>{t('Partilhado')}</Heading><Segments label={t('Partilhado')} value={tab} onChange={setTab} options={[['media', t('Multimédia')], ['ficheiros', t('Ficheiros')], ['ligacoes', t('Ligações')]]} />
        {tab === 'media' ? shared?.media.length ? <Gallery media={shared.media} /> : <Text kind="muted">{t('Ainda nada.')}</Text> : tab === 'ficheiros' ? shared?.files.length ? shared.files.map((f) => <FileRow key={f.id} m={f} />) : <Text kind="muted">{t('Ainda nada.')}</Text> : shared?.links.length ? shared.links.map((x) => <a key={x} href={x} target="_blank" rel="noopener noreferrer nofollow" style={{ textDecoration: 'underline', overflowWrap: 'anywhere' }}>{x}</a>) : <Text kind="muted">{t('Ainda nada.')}</Text>}</Stack>}
    </Stack></Dialog>
  );
}
export const openStarred = () => show((close) => <Starred onClose={close} />);
function Starred({ onClose }: { onClose: () => void }) { const { data } = useGet('getStarred'); return <Dialog title={t('Mensagens com estrela')} onClose={onClose}>{data && !data.length ? <Text>{t('Marca uma mensagem com estrela para a encontrares aqui.')}</Text> : <ul>{data?.map(({ chat: k, message: m }) => <Row key={m.id} flat lead={<Avatar who={m.from} size={36} />} title={`${m.mine ? t('Tu') : m.from.name} · ${k.name}`} sub={clip(m.text || t('Ficheiro'), 140)} to={k.group ? `/grupos/${k.group}/canais/${k.id}?em=${m.id}` : `/mensagens/${k.id}?em=${m.id}`} />)}</ul>}</Dialog>; }
export function newChat(go: (id: string) => void) {
  show((close) => { const pickOne = (secret: boolean) => pickPeople({ title: secret ? t('Conversa secreta com') : t('Falar com'), yes: t('Abrir'), max: 1, min: 1, onDone: (ids) => void rpc('openChat', { who: ids[0]!, ...(secret && { secret }) }).then((r) => { go(r.id); if (secret) openVanish(r.id, 0, true); }, (e: Error) => toast(e.message)) }), many = (kind: 'conversa' | 'difusao') => pickPeople({ title: kind === 'difusao' ? t('Quem recebe') : t('Quem entra'), yes: t('Continuar'), min: 1, onDone: async (people) => { const name = await ask({ title: kind === 'difusao' ? t('Nome do canal') : t('Nome do grupo'), field: { label: t('Nome'), max: 60, min: 1 }, yes: t('Criar') }); if (name) void rpc('createChat', { name, people, kind }).then((r) => go(r.id), (e: Error) => toast(e.message)); } });
    return <Dialog title={t('Nova conversa')} onClose={close}><Stack gap={2}><Row flat lead={<Pencil size={21} />} title={t('Mensagem')} sub={t('A um amigo')} onClick={() => { close(); pickOne(false); }} /><Row flat lead={<UserPlus size={21} />} title={t('Grupo')} sub={t('Até 256 pessoas, todas escrevem')} onClick={() => { close(); many('conversa'); }} /><Row flat lead={<Megaphone size={21} />} title={t('Canal de difusão')} sub={t('Só quem administra escreve')} onClick={() => { close(); many('difusao'); }} /><Row flat lead={<Link2 size={21} />} title={t('Chamada por ligação')} sub={t('Entra quem a tiver, sem estar na conversa')} onClick={() => { close(); openCallLinks(); }} /><Row flat lead={<Lock size={21} />} title={t('Conversa secreta')} sub={t('Cifrada entre dois aparelhos: nem o servidor a lê')} onClick={() => { close(); pickOne(true); }} /></Stack></Dialog>; });
}
