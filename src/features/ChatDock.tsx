import * as stylex from '@stylexjs/stylex';
import { ChevronDown, Maximize2, Phone, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Chat } from '../../core/types';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { typing } from '../layout/live';
import { deckTheme } from '../theme/themes';
import { bp, c, ease } from '../theme/tokens.stylex';
import { Go, Icon, IconButton, iconLink } from '../ui/controls';
import { call } from './call-state';
import { canCall } from './ChatInfo';
import { ChatFace } from './ChatFace';
import { chatStatus, lastLine } from './chat-lib';
import { closeChat, folded } from './dock-state';
import { Thread } from './Thread';

const up = stylex.keyframes({ from: { opacity: 0, transform: 'translateY(16px)' } });
const s = stylex.create({
  dock: { position: 'fixed', right: 96, bottom: 0, zIndex: 8, display: { default: 'flex', [bp.compact]: 'none' }, flexDirection: 'row-reverse', alignItems: 'flex-end', gap: 16 },
  box: { width: 'min(350px, calc((100vw - 380px) / 2))', height: 'min(500px, calc(100dvh - 90px))', borderRadius: '16px 16px 0 0', overflow: 'hidden', backgroundColor: c.paper, color: c.ink, boxShadow: c.float, animationName: up, animationDuration: '260ms', animationTimingFunction: ease.out }, small: { width: 'min(264px, calc((100vw - 380px) / 2))', height: 'auto' },
  head: { display: 'flex', alignItems: 'center', gap: 8, minHeight: 58, paddingInline: '12px 6px', backgroundColor: c.deck, color: c.ink }, who: { flexGrow: 1, minWidth: 0, minHeight: 44, display: 'flex', alignItems: 'center', gap: 8, borderRadius: 12, lineHeight: 1.3, textAlign: 'left', color: 'inherit', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link }, words: { flexGrow: 1, minWidth: 0 },
  name: { display: 'block', fontSize: 14, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, status: { display: 'block', fontSize: 12, color: c.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, waiting: { color: c.ink, fontWeight: 600 },
  unread: { flexShrink: 0, minWidth: 22, height: 22, paddingInline: 6, borderRadius: 99, backgroundColor: c.act, color: c.onAct, fontSize: 12, fontWeight: 700, lineHeight: '22px', textAlign: 'center' },
});
const fold = (id: string, on: boolean) => folded.set((l) => (on ? [...l.filter((x) => x !== id), id] : l.filter((x) => x !== id)));
/** Carregar na cara recolhe a conversa ou volta a estendê-la. */
function Head({ id, chat, small, children }: { id: string; chat: Chat | undefined; small: boolean; children?: ReactNode }) {
  const writing = typing.use()[id], news = small && !!chat?.unread;
  return <header {...stylex.props(deckTheme, s.head)}>{chat && <button type="button" aria-expanded={!small} aria-label={small ? news ? t('Estender a conversa com {name}, {n} por ler', { name: chat.name, n: chat.unread }) : t('Estender a conversa com {name}', { name: chat.name }) : t('Recolher a conversa com {name}', { name: chat.name })} onClick={() => fold(id, !small)} {...stylex.props(s.who)}><ChatFace chat={chat} size={40} /><span {...stylex.props(s.words)}><strong {...stylex.props(s.name)}>{chat.name}</strong><span {...stylex.props(s.status, news && s.waiting)}>{news && !writing && !chat.secret && !chat.locked ? lastLine(chat) : chatStatus(chat, writing?.who)}</span></span>{news && <span aria-hidden {...stylex.props(s.unread)}>{chat.unread}</span>}</button>}{children}<IconButton label={t('Fechar conversa')} icon={X} onClick={() => { fold(id, false); closeChat(id); }} /></header>;
}
/** Recolhida, a conversa não está à vista: as mensagens não se carregam nem ficam lidas. */
function Folded({ id }: { id: string }) { const { data: chat } = useGet('getChat', { id }); return <Head id={id} chat={chat} small />; }
export function ChatDock({ ids }: { ids: string[] }) {
  const small = folded.use();
  return (
    <div {...stylex.props(s.dock)}>
      {ids.map((id) => (
        <section key={id} aria-label={t('Conversa')} onKeyDown={(e) => { if (e.key === 'Escape' && !e.defaultPrevented && !(e.target as Element).closest('dialog, [popover]')) fold(id, true); }} {...stylex.props(s.box, small.includes(id) && s.small)}>
          {small.includes(id) ? <Folded id={id} /> : <Thread id={id} compact header={(chat) => (
            <Head id={id} chat={chat} small={false}>
              {chat && canCall(chat) && <IconButton label={t('Ligar')} icon={Phone} size={18} onClick={() => call({ kind: 'chamada', chat: id })} />}<IconButton label={t('Recolher')} icon={ChevronDown} size={20} onClick={() => fold(id, true)} />
              <Go to={`/mensagens/${id}`} onClick={(e) => { const box = e.currentTarget.closest('section'); const root = document.documentElement.dataset; if (box) box.style.viewTransitionName = 'conversa'; root.expande = ''; setTimeout(() => { closeChat(id); delete root.expande; }, 900); }} aria-label={t('Abrir em página inteira')} data-dica={t('Abrir em página inteira')} style={iconLink}><Icon as={Maximize2} size={18} /></Go>
            </Head>
          )} />}
        </section>
      ))}
    </div>
  );
}
