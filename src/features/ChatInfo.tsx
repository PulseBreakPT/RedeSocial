// O que se pode fazer a uma conversa, igual na lista, no topo e nos detalhes. O que se abre a partir daqui chega só quando se pede.
import { ListCollapse, CalendarSearch, Ellipsis, Info, MailOpen, Download, EyeOff, Archive, ArchiveRestore, Ban, Bell, BellOff, CalendarClock, Eraser, Flag, ListPlus, Lock, LogOut, Palette, Pin, Search } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { useNavigate } from 'react-router';
import type { Chat } from '../../core/types';
import { fire, useDo } from '../api/queries';
import { t } from '../lib/i18n';
import { sessionDraftEpoch } from '../lib/sessionDrafts';
import { ask } from '../ui/ask';
import { Dialog } from '../ui/Dialog';
import type { Items } from '../ui/kit';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';
import { openLists, openScheduled } from './chat-extras';
import { podeProcurar, procurar } from './conversa/estado';
import { openReport } from './Report';

export const canCall = (chat: Chat) => !chat.request && chat.canWrite && chat.kind !== 'difusao' && !chat.group;
export const canTheme = (chat: Chat) => chat.canWrite && (!chat.isGroup || chat.admin);

const lost = () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.'));
export const windows = (go: (m: typeof import('./conversa/janelas')) => void) => void import('./conversa/janelas').then(go, lost);
/** A morada de uma conversa: a dela, ou a do canal dentro da comunidade. */
export const placeOf = (chat: Pick<Chat, 'id' | 'group'>) => (chat.group ? `/grupos/${chat.group}/canais/${chat.id}` : `/mensagens/${chat.id}`);
/** Procura-se dentro da conversa, por cima das mensagens: se ela não estiver aberta, abre-se primeiro. */
export const useSearchIn = () => { const navigate = useNavigate(); return (chat: Chat) => { const to = placeOf(chat); procurar.set(chat.id); if (!location.pathname.endsWith(to)) void navigate(to); }; };
const tools = (go: (m: typeof import('./msg-extras')) => void) => { const epoch = sessionDraftEpoch(); void import('./msg-extras').then(m => { if (epoch === sessionDraftEpoch()) go(m); }, () => { if (epoch === sessionDraftEpoch()) toast(t('Estás sem rede. Tenta outra vez daqui a pouco.')); }); };
/** Tudo o que se pode fazer a uma conversa, igual na lista e no topo. */
export function useChatMenu(chat: Chat | undefined): () => Items {
  const navigate = useNavigate(), search = useSearchIn(), leave = useDo('leaveChat', { done: () => void navigate('/mensagens') }), block = useDo('block', { also: ['chats'], ok: t('Combinado, já não se veem um ao outro.') });
  return () => { if (!chat) return []; const id = chat.id, p = chat.isGroup ? undefined : chat.people[0]; return [
    { label: t('Detalhes'), icon: Info, tile: true, run: () => show((close) => <ChatInfo id={id} onClose={close} />) }, canTheme(chat) && { label: t('Tema da conversa'), icon: Palette, run: () => windows((m) => m.abrirTema(id)) }, !chat.group && !chat.request && { label: t('Listas'), icon: ListPlus, ...(chat.lists.length && { note: chat.lists.join(', ') }), run: () => openLists(chat) }, !chat.secret && chat.canWrite && { label: t('Mensagens agendadas'), icon: CalendarClock, run: () => openScheduled(id) }, podeProcurar(chat) && { label: t('Procurar'), icon: Search, tile: true, run: () => search(chat) }, !chat.secret && { label: t('Ir para um dia ou para a primeira por ler'), icon: CalendarSearch, run: () => tools((m) => m.openJump(chat)) }, chat.pins.length > 0 && { label: t('Ver as fixadas'), note: String(chat.pins.length), icon: Pin, run: () => tools((m) => m.openPinned(chat)) }, !chat.secret && { label: t('Resumir'), icon: ListCollapse, run: () => windows((m) => m.abrirResumo(id)) },
    !chat.group && { label: chat.pinned ? t('Tirar do topo') : t('Fixar no topo'), icon: Pin, tile: true, on: chat.pinned, run: () => fire('setChat', { id, pinned: !chat.pinned }) }, chat.muted ? { label: t('Voltar a avisar'), icon: Bell, tile: true, on: true, run: () => fire('setChat', { id, muted: -1 }) } : { label: t('Silenciar'), icon: BellOff, tile: true, run: () => windows((m) => m.abrirSilencio(id)) },
    { label: t('Marcar como não lida'), icon: MailOpen, run: () => { fire('setChat', { id, unread: true }); void navigate(chat.group ? `/grupos/${chat.group}` : '/mensagens'); } }, !chat.group && { label: chat.archived ? t('Tirar do arquivo') : t('Arquivar'), icon: chat.archived ? ArchiveRestore : Archive, run: () => fire('setChat', { id, archived: !chat.archived }) }, 
    { label: t('Outras opções'), note: t('Guardar, trancar ou limpar a conversa'), icon: Ellipsis, more: [
      !chat.secret && !chat.request && { label: t('Guardar num ficheiro'), icon: Download, run: () => tools((m) => void m.exportChat(chat)) },
      !chat.group && { label: chat.locked ? t('Deixar de trancar') : t('Trancar com palavra-passe'), icon: Lock, on: chat.locked, run: () => fire('setChat', { id, locked: !chat.locked }) },
      { label: t('Limpar conversa'), icon: Eraser, danger: true, run: async () => { if (await ask({ title: t('Limpar a conversa?'), text: t('As mensagens desaparecem só para ti. Os outros continuam a tê-las.'), yes: t('Limpar'), danger: true })) fire('setChat', { id, clear: true }); } },
    ] },
    p && { label: t('Denunciar'), icon: Flag, danger: true, run: () => openReport('pessoa', p.id, p) }, p && { label: t('Afastar…'), note: t('Silenciar ou restringir, por uns dias ou de vez'), icon: EyeOff, run: () => void import('./care-extras').then((m) => m.openKeepAway(p)) }, p && { label: t('Bloquear'), icon: Ban, danger: true, run: async () => { if (await ask({ title: t('Bloquear {name}?', { name: p.name }), text: t('Deixam de se ver, de se seguir e de poder falar. Não fica a saber.'), yes: t('Bloquear'), danger: true })) block.mutate({ who: p.id, on: true }); } },
    chat.isGroup && !chat.group && { label: t('Sair da conversa'), icon: LogOut, danger: true, run: async () => { if (await ask({ title: t('Sair de {name}?', { name: chat.name }), yes: t('Sair'), danger: true })) leave.mutate({ id }); } },
  ]; };
}

/** Os detalhes na coluna ao lado da conversa, ou numa janela onde essa coluna não cabe. */
const Details = lazy(() => import('./conversa/Detalhes'));
export const ChatDetails = (p: { id: string; onClose: () => void }) => <Suspense fallback={<RowsSkeleton />}><Details {...p} /></Suspense>;
export const ChatInfo = ({ id, onClose }: { id: string; onClose: () => void }) => <Dialog title={t('Detalhes da conversa')} onClose={onClose}><ChatDetails id={id} onClose={onClose} /></Dialog>;
export const openStarred = () => windows((m) => m.abrirEstrelas());
