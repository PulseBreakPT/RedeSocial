import * as stylex from '@stylexjs/stylex';
import { ChevronDown, Maximize2, Phone, X } from 'lucide-react';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { typing } from '../layout/live';
import { night } from '../theme/themes';
import { bp, c, ease } from '../theme/tokens.stylex';
import { Go, Icon, IconButton, iconLink } from '../ui/controls';
import { call } from './call-state';
import { canCall } from './ChatInfo';
import { ChatFace } from './ChatFace';
import { chatStatus, lastLine, whoIn } from './chat-lib';
import { closeChat, folded } from './dock-state';
import { Thread } from './Thread';

const up = stylex.keyframes({ from: { opacity: 0, transform: 'translateY(16px)' } });
const s = stylex.create({
  dock: { position: 'fixed', right: 96, bottom: 0, zIndex: 8, display: { default: 'flex', [bp.compact]: 'none' }, flexDirection: 'row-reverse', alignItems: 'flex-end', gap: 12 },
  box: { width: 'min(360px, calc((100vw - 380px) / 2))', height: 'min(560px, calc(100dvh - 90px))', borderRadius: '24px 24px 0 0', overflow: 'hidden', backgroundColor: '#0f1117', color: c.ink, boxShadow: c.float, animationName: up, animationDuration: '260ms', animationTimingFunction: ease.out }, small: { width: 'min(280px, calc((100vw - 380px) / 2))', height: 'auto' }, open: { flexGrow: 1, minWidth: 0, minHeight: 48, display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left', color: 'inherit' }, news: { flexShrink: 0, minWidth: 24, height: 24, paddingInline: 6, borderRadius: 99, backgroundColor: c.act, color: c.onAct, fontSize: 12, fontWeight: 700, lineHeight: '24px', textAlign: 'center' },
  head: { flexShrink: 0, display: 'flex', alignItems: 'center', gap: 4, minHeight: 64, paddingInline: '16px 8px', backgroundColor: '#0f1117', color: '#ffffff' }, who: { flexGrow: 1, minWidth: 0, lineHeight: 1.3, paddingLeft: 8 },
  name: { display: 'block', fontSize: 16, letterSpacing: '-.02em', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, live: { color: c.live, fontWeight: 600 }, status: { display: 'block', fontSize: 13, color: c.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
});
const fold = (id: string, on: boolean) => folded.set((l) => (on ? [...l.filter((x) => x !== id), id] : l.filter((x) => x !== id)));
/** Recolhida, a conversa não está à vista: as mensagens não se carregam nem ficam lidas. */
function Folded({ id }: { id: string }) {
  const { data: chat } = useGet('getChat', { id }), who = typing.use()[id], n = chat?.unread ?? 0;
  return <header {...stylex.props(night, s.head)}>{chat && <button type="button" aria-expanded={false} aria-label={n ? t('Estender a conversa com {name}, {n} por ler', { name: chat.name, n }) : t('Estender a conversa com {name}', { name: chat.name })} onClick={() => fold(id, false)} {...stylex.props(s.open)}><ChatFace chat={chat} size={40} /><span {...stylex.props(s.who)}><strong {...stylex.props(s.name)}>{chat.name}</strong><span {...stylex.props(s.status)}>{n && !who && !chat.secret && !chat.locked ? lastLine(chat) : chatStatus(chat, who?.who)}</span></span>{n > 0 && <span aria-hidden {...stylex.props(s.news)}>{n}</span>}</button>}<IconButton label={t('Fechar conversa')} icon={X} onClick={() => { fold(id, false); closeChat(id); }} /></header>;
}
export function ChatDock({ ids }: { ids: string[] }) {
  const writing = typing.use(), small = folded.use();
  return (
    <div {...stylex.props(s.dock)}>
      {ids.map((id) => (
        <section key={id} aria-label={t('Conversa')} onKeyDown={(e) => { if (e.key === 'Escape' && !e.defaultPrevented && !(e.target as Element).closest('dialog, [popover]')) fold(id, true); }} {...stylex.props(s.box, small.includes(id) && s.small)}>
          {small.includes(id) ? <Folded id={id} /> : <Thread id={id} compact header={(chat) => (
            <header {...stylex.props(night, s.head)}>
              {chat && <><ChatFace chat={chat} size={40} presence /><span {...stylex.props(s.who)}><strong {...stylex.props(s.name)}>{chat.name}</strong><span {...stylex.props(s.status, !chat.isGroup && !chat.secret && chat.people[0]?.online && s.live)}>{writing[id] || chat.typing ? chatStatus(chat, writing[id]?.who) : whoIn(chat)}</span></span>{canCall(chat) && <IconButton label={t('Ligar')} icon={Phone} size={18} onClick={() => call({ kind: 'chamada', chat: id })} />}</>}
              <Go to={`/mensagens/${id}`} onClick={(e) => { const box = e.currentTarget.closest('section'); const root = document.documentElement.dataset; if (box) box.style.viewTransitionName = 'conversa'; root.expande = ''; setTimeout(() => { closeChat(id); delete root.expande; }, 900); }} aria-label={t('Abrir em página inteira')} data-dica={t('Abrir em página inteira')} style={iconLink}><Icon as={Maximize2} size={18} /></Go><IconButton label={t('Recolher')} icon={ChevronDown} onClick={() => fold(id, true)} /><IconButton label={t('Fechar conversa')} icon={X} onClick={() => closeChat(id)} />
            </header>
          )} />}
        </section>
      ))}
    </div>
  );
}
