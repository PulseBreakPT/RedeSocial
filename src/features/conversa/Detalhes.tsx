// Os detalhes de uma conversa: quem está, o que se partilhou e como ela funciona. O que só interessa a quem manda fica recolhido, para não tapar o resto.
import '../plus.css';
import './detalhes.css';
import { Bell, BellOff, ChevronRight, Clock, Crown, Link2, Palette, Pencil, Phone, Pin, QrCode, Search, Settings2, UserMinus, UserPlus, UserRound, Video, type LucideIcon } from 'lucide-react';
import { useState, type CSSProperties, type ReactNode } from 'react';
import type { Chat } from '../../../core/types';
import { fire, useDo, useGet, useGetIf, useMe } from '../../api/queries';
import { t } from '../../lib/i18n';
import { pick, send } from '../../lib/media';
import { absolute, ago, fold, fullDate, plural } from '../../lib/util';
import { ask } from '../../ui/ask';
import { Button, Go, Heading, Icon } from '../../ui/controls';
import { CheckRow, Line, Menu, SearchField, Select, Stack, Text } from '../../ui/kit';
import { Audio, FileRow } from '../../ui/media';
import { Segments } from '../../ui/Segments';
import { Swatches } from '../../ui/Swatches';
import { toast } from '../../ui/toast';
import { call } from '../call-state';
import { openVanish, vanishName } from '../chat-extras';
import { THEMES } from '../chat-themes';
import { ChatFace } from '../ChatFace';
import { canCall, canTheme, placeOf, useSearchIn, windows } from '../ChatInfo';
import { INK } from '../ink';
import { PersonRow } from '../people';
import { pickPeople } from '../pick';
import { openQr } from '../qr';
import { CopyButton } from '../ShareDialog';
import { SharedVisuals } from '../SharedVisuals';
import { podeProcurar } from './estado';

const DIAS: [string, string][] = [['0', 'Sem prazo'], ['1', 'Durante um dia'], ['7', 'Durante uma semana'], ['30', 'Durante um mês']], PRAZOS: [string, string][] = [['0', 'Sem prazo'], ['1', 'Fecha daqui a um dia'], ['7', 'Fecha daqui a uma semana'], ['30', 'Fecha daqui a um mês'], ['90', 'Fecha daqui a três meses']];
const link = (code: string) => absolute(`/convite/${code}`);
const Gesto = ({ icon, label, run, on }: { icon: LucideIcon; label: string; run: () => void; on?: boolean }) => <button type="button" aria-pressed={on} onClick={run}><span><Icon as={icon} /></span>{label}</button>;
/** Uma definição por linha, com o que está escolhido à vista: não é preciso abrir para saber. */
const Linha = ({ icon, nome, valor, run }: { icon: LucideIcon; nome: string; valor?: string | undefined; run: () => void }) => <li><button type="button" onClick={run}><Icon as={icon} size={20} /><span>{nome}</span>{valor && <small>{valor}</small>}<Icon as={ChevronRight} size={18} /></button></li>;
const Dobra = ({ icon, nome, nota, children }: { icon: LucideIcon; nome: string; nota: string; children: ReactNode }) => <details className="d-dobra"><summary><Icon as={icon} size={20} /><span><b>{nome}</b><small>{nota}</small></span><Icon as={ChevronRight} size={18} /></summary><div>{children}</div></details>;

export default function ChatDetails({ id, onClose }: { id: string; onClose: () => void }) {
  const me = useMe(), { data: chat, isError: chatError } = useGet('getChat', { id }), up = useDo('updateChat'), add = useDo('addToChat'), role = useDo('setChatPerson'), reply = useDo('answerJoin'), set = useDo('setChat'), search = useSearchIn(); if (!chat) return null;
  const own = chat.admin && chat.isGroup && !chat.group, p = chat.isGroup ? undefined : chat.people[0], people = (ids: string[]) => ids.filter((k) => !chat.people.some((x) => x.id === k)), nick = chat.nicks[me.id];
  return (
    <div style={INK as CSSProperties}><Stack gap={24}>
      <div className="x-ficha"><ChatFace chat={chat} size={128} presence /><strong>{chat.name}</strong><span>{chat.about || (p ? [p.online ? t('Está por cá') : `@${p.handle}`, p.city].filter(Boolean).join(', ') : plural(chat.members, 'pessoa', 'pessoas'))}</span></div>
      <div className="x-gestos">{canCall(chat) && <><Gesto icon={Phone} label={t('Ligar')} run={() => { onClose(); call({ kind: 'chamada', chat: id }); }} /><Gesto icon={Video} label={t('Vídeo')} run={() => { onClose(); call({ kind: 'chamada', chat: id, video: true }); }} /></>}{p && <Go to={`/perfil/${p.handle}`} onClick={onClose}><span><Icon as={UserRound} /></span>{t('Perfil')}</Go>}{podeProcurar(chat) && <Gesto icon={Search} label={t('Procurar')} run={() => { onClose(); search(chat); }} />}<Gesto icon={chat.muted ? BellOff : Bell} label={chat.muted ? t('Calada') : t('Silenciar')} on={!!chat.muted} run={() => { if (chat.muted) fire('setChat', { id, muted: -1 }); else windows((m) => m.abrirSilencio(id)); }} /></div>
      {own && !!chat.asks?.length && <Stack gap={4}><Heading action={chat.asks.length > 1 && <Button variant="yes" small onClick={() => reply.mutate({ id, who: chat.asks!.map((x) => x.id), on: true })}>{t('Aceitar todos')}</Button>}>{t('Querem entrar ({n})', { n: chat.asks.length })}</Heading><ul>{chat.asks.map((x) => <PersonRow key={x.id} who={x}><Button small variant="yes" onClick={() => reply.mutate({ id, who: [x.id], on: true })}>{t('Aceitar')}</Button><Button variant="no" small onClick={() => reply.mutate({ id, who: [x.id], on: false })}>{t('Recusar')}</Button></PersonRow>)}</ul></Stack>}
      <ul className="d-linhas">
        {canTheme(chat) && <Linha icon={Palette} nome={t('Tema')} valor={chat.theme ? t(THEMES[chat.theme].name) : t('Sem tema')} run={() => windows((m) => m.abrirTema(id))} />}
        {p && <Linha icon={Pencil} nome={t('Alcunha')} valor={nick || t('Nenhuma')} run={() => void ask({ title: t('Alcunha para {name}', { name: p.name }), text: t('Só tu a vês.'), field: { label: t('Alcunha'), value: nick ?? '', max: 40 } }).then((v) => { if (v !== false) set.mutate({ id, nick: v }); })} />}
        {(p || own) && <Linha icon={Clock} nome={t('Temporárias')} valor={vanishName(chat.vanish)} run={() => openVanish(id, chat.vanish)} />}
        {chat.pins.length > 0 && <Linha icon={Pin} nome={t('Fixadas')} valor={String(chat.pins.length)} run={() => void import('../msg-extras').then((m) => { onClose(); m.openPinned(chat); }, () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.')))} />}
      </ul>
      {chat.isGroup && <Stack gap={4}><Heading action={(own || (chat.isGroup && !chat.group && chat.can.juntar)) && <Button variant="yes" small icon={UserPlus} onClick={() => pickPeople({ title: t('Juntar pessoas'), yes: t('Juntar'), min: 1, onDone: (ids) => add.mutate({ id, people: people(ids) }) })}>{t('Juntar')}</Button>}>{t('Pessoas ({n})', { n: chat.members })}</Heading><ul>{chat.people.map((x) => <PersonRow key={x.id} who={x}>{own ? <Menu label={t('Opções de {name}', { name: x.name })} items={[{ label: t('Pôr a administrar'), icon: Crown, run: () => role.mutate({ id, who: x.id, do: 'admin' }) }, { label: t('Tirar da administração'), icon: Crown, run: () => role.mutate({ id, who: x.id, do: 'tirarAdmin' }) }, chat.own && x.id !== me.id && { label: t('Passar a conversa a esta pessoa'), icon: Crown, run: async () => { if (await ask({ title: t('Passar a conversa a {name}?', { name: x.name }), text: t('Passa a mandar na conversa. Tu continuas a administrar.'), yes: t('Passar') })) role.mutate({ id, who: x.id, do: 'dono' }); } }, { label: t('Tirar da conversa'), icon: UserMinus, danger: true, run: () => role.mutate({ id, who: x.id, do: 'remover' }) }]} /> : <span />}</PersonRow>)}</ul></Stack>}
      {own && <Stack gap={8}><Gerir chat={chat} up={up.mutate} /><Convite chat={chat} /></Stack>}
      <Partilhado chat={chat} allowed={!chat.secret && !chatError} onClose={onClose} />
    </Stack></div>
  );
}
/** Quem administra trata aqui do nome, da cara e de quem pode o quê. */
function Gerir({ chat, up }: { chat: Chat; up: ReturnType<typeof useDo<'updateChat'>>['mutate'] }) {
  const id = chat.id, can = (label: string, k: 'soEquipa' | 'juntar' | 'fixar' | 'mudar') => <CheckRow label={label} checked={!!chat.can[k]} onChange={(on) => up({ id, can: { [k]: on } })} />;
  return <Dobra icon={Settings2} nome={t('Gerir a conversa')} nota={t('Nome, cor e quem pode o quê')}><Stack gap={16}>
    <Line gap={8} wrap><Button small icon={Pencil} onClick={() => void ask({ title: t('Nome da conversa'), field: { label: t('Nome'), value: chat.name, max: 60, min: 1 } }).then((name) => { if (name) up({ id, name }); })}>{t('Mudar o nome')}</Button><Button small onClick={() => void ask({ title: t('Descrição'), field: { label: t('Descrição'), value: chat.about ?? '', max: 200, long: true } }).then((about) => { if (about !== false) up({ id, about }); })}>{t('Descrição')}</Button><Button small onClick={async () => { const [f] = await pick('image/*'); if (f) try { up({ id, photo: (await send(f, { max: 512 })).id }); } catch (e) { toast((e as Error).message); } }}>{t('Fotografia')}</Button></Line>
    <Swatches label={t('Cor da conversa')} soft value={chat.tone} onChange={(tone) => up({ id, tone })} />
    <Stack gap={4}>
      {can(t('Todos podem juntar pessoas'), 'juntar')}{can(t('Todos podem fixar mensagens'), 'fixar')}{can(t('Todos podem mudar o nome, a fotografia e o tema'), 'mudar')}{can(t('Só a administração escreve'), 'soEquipa')}
      <CheckRow label={t('Modo lento')} hint={t('Uma mensagem de cada pessoa a cada 30 segundos')} checked={!!chat.slow} onChange={(slow) => up({ id, slow })} />
      <CheckRow label={t('Mostrar o histórico a quem entrar')} checked={!!chat.history} onChange={(history) => up({ id, history })} />
      <CheckRow label={t('Fechar a conversa')} hint={t('Ninguém escreve mais, mas dá para ler o que lá está.')} checked={chat.closed} onChange={(closed) => up({ id, closed })} />
    </Stack>
    <Select label={t('Prazo da conversa')} hint={chat.expires ? t('Fecha {when}', { when: fullDate(chat.expires) }) : t('Dá jeito para um encontro ou uma viagem.')} value={chat.expires ? 'marcado' : '0'} options={[...(chat.expires ? [['marcado', t('Já tem prazo')] as const] : []), ...PRAZOS.map(([k, n]) => [k, t(n)] as const)]} onChange={(v) => { if (v !== 'marcado') up({ id, expires: Number(v) ? Date.now() + Number(v) * 864e5 : 0 }); }} />
  </Stack></Dobra>;
}
function Convite({ chat }: { chat: Chat }) {
  const id = chat.id, up = useDo('updateChat'), invite = useDo('inviteLink'), [days, setDays] = useState('0'), on = { id, on: true, ...(days !== '0' && { days: Number(days) }) };
  return <Dobra icon={Link2} nome={t('Ligação de convite')} nota={chat.invite ? chat.inviteUntil ? t('Funciona até {when}', { when: fullDate(chat.inviteUntil) }) : t('Funciona até a desligares') : t('Desligada')}><Stack gap={12}>
    {chat.invite ? <><Text kind="muted">{link(chat.invite)}</Text><Line gap={8} wrap><CopyButton small text={link(chat.invite)}>{t('Copiar')}</CopyButton><Button small icon={QrCode} onClick={() => openQr(link(chat.invite!), chat.name)}>{t('Código QR')}</Button><Button small onClick={async () => { if (await ask({ title: t('Trocar a ligação?'), text: t('A que já enviaste deixa de funcionar.'), yes: t('Trocar') })) invite.mutate(on); }}>{t('Trocar por outra')}</Button><Button small variant="danger" onClick={() => invite.mutate({ id, on: false })}>{t('Desligar')}</Button></Line></> : <div><Button small icon={Link2} onClick={() => invite.mutate(on)}>{t('Criar ligação')}</Button></div>}
    <Select compact label={t('Validade da próxima ligação')} value={days} onChange={setDays} options={DIAS.map(([k, n]) => [k, t(n)] as const)} />
    <CheckRow label={t('Aprovar quem entra pela ligação')} hint={t('Quem abre o convite espera pelo teu sim')} checked={chat.ask} onChange={(ask) => up.mutate({ id, ask })} />
  </Stack></Dobra>;
}
function Partilhado({ chat, allowed, onClose }: { chat: Chat; allowed: boolean; onClose: () => void }) {
  const { data: shared, isError: sharedError } = useGetIf(allowed, 'getShared', { id: chat.id }), [tab, setTab] = useState<'media' | 'audio' | 'ficheiros' | 'ligacoes'>('media'), [seek, setSeek] = useState(''), has = (k: string) => fold(k).includes(fold(seek.trim())), files = shared?.files.filter((f) => has(f.name ?? '')), links = shared?.links.filter(has), none = <Text kind="muted">{t('Ainda não há nada.')}</Text>;
  return allowed && <Stack gap={12}><Heading>{t('Partilhado')}</Heading><Segments label={t('Partilhado')} value={tab} onChange={setTab} options={[['media', t('Imagens e vídeos')], ['audio', t('Áudio')], ['ficheiros', t('Ficheiros')], ['ligacoes', t('Ligações')]]} />
    {!sharedError && ((tab === 'ficheiros' && (shared?.files.length ?? 0) > 5) || (tab === 'ligacoes' && (shared?.links.length ?? 0) > 5)) && <SearchField label={t('Procurar no que partilharam')} value={seek} onChange={setSeek} />}
    {tab === 'media' || sharedError || !shared ? <SharedVisuals key={chat.id} media={shared?.media} error={sharedError} /> : tab === 'audio' ? shared.audio.length ? shared.audio.map((k) => <Stack key={k.media.id} gap={4}><Go to={`${placeOf(chat)}?em=${k.id}`} onClick={onClose}><Text as="span" kind="small">{k.from.name}, {ago(k.at)}</Text></Go><Audio m={k.media} /></Stack>) : none : tab === 'ficheiros' ? files?.length ? files.map((f) => <FileRow key={f.id} m={f} />) : none : links?.length ? links.map((x) => <a key={x} href={x} target="_blank" rel="noopener noreferrer nofollow" style={{ textDecoration: 'underline', overflowWrap: 'anywhere' }}>{x}</a>) : none}</Stack>;
}
