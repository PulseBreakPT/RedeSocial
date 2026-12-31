import * as stylex from '@stylexjs/stylex';
import { ArrowLeft, Phone, Video } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Chat } from '../../core/types';
import { typing } from '../layout/live';
import { t } from '../lib/i18n';
import { bp, c } from '../theme/tokens.stylex';
import { Button, Go, Icon, IconButton, iconLink } from '../ui/controls';
import { Menu } from '../ui/kit';
import { show } from '../ui/modal';
import { call } from './call-state';
import { ChatFace } from './ChatFace';
import { chatStatus } from './chat-lib';
import { canCall, ChatInfo, useChatMenu } from './ChatInfo';

const s = stylex.create({ line2: { display: 'block' }, body: { flexGrow: 1, minWidth: 0 }, name: { fontWeight: 700, fontSize: { default: 20, [bp.phone]: 16 }, lineHeight: 1.25, letterSpacing: '-.03em' }, cut: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, sub: { color: c.muted, fontSize: 14 }, live: { color: c.live, fontWeight: 600 } });
const head = stylex.create({
  box: { flexShrink: 0, display: 'flex', alignItems: 'center', gap: { default: 8, [bp.phone]: 2 }, minHeight: { default: 80, [bp.phone]: 64 }, paddingInline: { default: 24, [bp.phone]: 6 }, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: c.rule }, back: { display: { default: 'none', [bp.compact]: 'grid' } }, who: { display: 'flex', alignItems: 'center', gap: 12, flexGrow: 1, minWidth: 0, textAlign: 'left', lineHeight: 1.35, borderRadius: 12, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link },
});
/** Topo de uma conversa em página inteira, também usado nos canais das comunidades. */
export function ChatHead({ chat, back, extra, info }: { chat: Chat | undefined; back: string; extra?: ReactNode; /** Há uma coluna ao lado para os detalhes: diz se ficou com eles. */ info?: () => boolean }) {
  const menu = useChatMenu(chat), writing = typing.use()[chat?.id ?? ''], busy = !!writing || !!chat?.typing;
  return (
    <header {...stylex.props(head.box)}>
      <Go to={back} aria-label={t('Voltar às conversas')} style={[iconLink, head.back]}><Icon as={ArrowLeft} size={22} /></Go>
      {chat && <><button type="button" aria-label={t('Detalhes de {name}', { name: chat.name })} onClick={() => { if (!info?.()) show((close) => <ChatInfo id={chat.id} onClose={close} />); }} {...stylex.props(head.who)}><ChatFace chat={chat} size={48} presence /><span {...stylex.props(s.body)}><strong {...stylex.props(s.name, s.cut, s.line2)}>{chat.name}</strong><span aria-live="polite" style={{ display: 'block' }} {...stylex.props(s.sub, s.cut, (busy || (!chat.isGroup && !chat.secret && chat.people[0]?.online)) && s.live)}>{chatStatus(chat, writing?.who)}</span></span></button>
        {extra}{canCall(chat) && (chat.room ? <Button small variant="yes" icon={Phone} onClick={() => call({ kind: 'chamada', chat: chat.id })}>{t('Entrar na chamada')}</Button> : <><IconButton label={t('Chamada de voz')} icon={Phone} onClick={() => call({ kind: 'chamada', chat: chat.id })} /><IconButton label={t('Videochamada')} icon={Video} onClick={() => call({ kind: 'chamada', chat: chat.id, video: true })} /></>)}<Menu label={t('Opções da conversa')} items={menu} /></>}
    </header>
  );
}
