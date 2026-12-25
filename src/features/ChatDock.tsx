import * as stylex from '@stylexjs/stylex';
import { Maximize2, Phone, X } from 'lucide-react';
import { t } from '../lib/i18n';
import { typing } from '../layout/live';
import { deckTheme } from '../theme/themes';
import { bp, c, ease } from '../theme/tokens.stylex';
import { Avatar, Go, Icon, IconButton, iconLink } from '../ui/controls';
import { call } from './call-state';
import { canCall } from './ChatInfo';
import { chatFace, chatStatus } from './chat-lib';
import { closeChat } from './dock-state';
import { Thread } from './Thread';

const up = stylex.keyframes({ from: { opacity: 0, transform: 'translateY(16px)' } });
const s = stylex.create({
  dock: { position: 'fixed', right: 96, bottom: 0, zIndex: 8, display: { default: 'flex', [bp.compact]: 'none' }, flexDirection: 'row-reverse', alignItems: 'flex-end', gap: 16 },
  box: { width: 'min(350px, calc((100vw - 380px) / 2))', height: 'min(500px, calc(100dvh - 90px))', borderRadius: '16px 16px 0 0', overflow: 'hidden', backgroundColor: c.paper, color: c.ink, boxShadow: c.float, animationName: up, animationDuration: '180ms', animationTimingFunction: ease.out },
  head: { display: 'flex', alignItems: 'center', gap: 8, minHeight: 58, paddingInline: '12px 6px', backgroundColor: c.deck, color: c.ink }, who: { flexGrow: 1, lineHeight: 1.3, paddingLeft: 4 },
  name: { display: 'block', fontSize: 14, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, status: { display: 'block', fontSize: 12, color: c.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
});
export function ChatDock({ ids }: { ids: string[] }) {
  const writing = typing.use();
  return (
    <div {...stylex.props(s.dock)}>
      {ids.map((id) => (
        <section key={id} aria-label={t('Conversa')} {...stylex.props(s.box)}>
          <Thread id={id} compact header={(chat) => (
            <header {...stylex.props(deckTheme, s.head)}>
              {chat && <><Avatar who={chatFace(chat)} size={40} square={chat.isGroup} /><span {...stylex.props(s.who)}><strong {...stylex.props(s.name)}>{chat.name}</strong><span {...stylex.props(s.status)}>{chatStatus(chat, writing[id]?.who)}</span></span>{canCall(chat) && <IconButton label={t('Ligar')} icon={Phone} size={18} onClick={() => call({ kind: 'chamada', chat: id })} />}</>}
              <Go to={`/mensagens/${id}`} onClick={(e) => { const box = e.currentTarget.closest('section'); const root = document.documentElement.dataset; if (box) box.style.viewTransitionName = 'conversa'; root.expande = ''; setTimeout(() => { closeChat(id); delete root.expande; }, 900); }} aria-label={t('Abrir em página inteira')} data-dica={t('Abrir em página inteira')} style={iconLink}><Icon as={Maximize2} size={18} /></Go><IconButton label={t('Fechar conversa')} icon={X} onClick={() => closeChat(id)} />
            </header>
          )} />
        </section>
      ))}
    </div>
  );
}
