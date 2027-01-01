import * as stylex from '@stylexjs/stylex';
import { useWide } from '../lib/view';
import { ArrowLeft, PanelRight, Phone, Video } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Chat } from '../../core/types';
import { typing } from '../layout/live';
import { t } from '../lib/i18n';
import { deckTheme } from '../theme/themes';
import { bp, c } from '../theme/tokens.stylex';
import { Button, Go, Icon, IconButton, iconLink } from '../ui/controls';
import { Menu } from '../ui/kit';
import { show } from '../ui/modal';
import { call } from './call-state';
import { ChatFace } from './ChatFace';
import { GroupHead } from './StoryFace';
import { around, chatStatus, whoIn } from './chat-lib';
import { canCall, ChatInfo, useChatMenu } from './ChatInfo';

const s = stylex.create({
  // A cabeça é da cor da lista e do topo: a conversa é a folha que encaixa por baixo.
  box: { flexShrink: 0, display: 'flex', alignItems: 'center', gap: { default: 4, [bp.phone]: 0 }, minHeight: { default: 80, [bp.phone]: 68 }, paddingInline: { default: '16px 16px', [bp.phone]: '4px 4px' }, backgroundColor: 'transparent', color: c.ink }, back: { display: { default: 'none', [bp.compact]: 'grid' } },
  who: { display: 'flex', alignItems: 'center', gap: 8, flexGrow: 1, minWidth: 0, minHeight: 56, marginInlineStart: { default: -8, [bp.phone]: 0 }, paddingInline: { default: 8, [bp.phone]: 4 }, textAlign: 'left', lineHeight: 1.35, borderRadius: 16, backgroundColor: { default: 'transparent', ':hover': 'var(--veu1)' }, transitionProperty: 'background-color', transitionDuration: '220ms', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link },
  near: { marginInlineStart: 0 }, body: { flexGrow: 1, minWidth: 0 }, name: { display: 'block', fontWeight: 700, fontSize: { default: 20, [bp.phone]: 16 }, lineHeight: 1.25, letterSpacing: '-.03em' }, cut: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, sub: { display: 'block', color: c.muted, fontSize: { default: 14, [bp.phone]: 13 } }, live: { color: c.live, fontWeight: 600 }, on: { backgroundColor: { default: c.solid, ':hover': c.solidHover }, color: c.onSolid },
});
/** Topo de uma conversa em página inteira, também usado nos canais das comunidades. */
export function ChatHead({ chat, back, extra, info, side }: { chat: Chat | undefined; back: string; extra?: ReactNode; /** Há uma coluna ao lado para os detalhes: diz se ficou com eles. */ info?: () => boolean; /** Se há lugar para essa coluna, diz se está aberta. */ side?: boolean | undefined }) {
  const menu = useChatMenu(chat), writing = typing.use()[chat?.id ?? ''], busy = !!writing || !!chat?.typing, /* Com a lista ao lado, a nota já se lê lá. */ beside = useWide(1081), state = !beside && chat && !chat.isGroup && !chat.secret ? chat.people[0]?.note?.text : undefined, open = () => { if (chat && !info?.()) show((close) => <ChatInfo id={chat.id} onClose={close} />); };
  return (
    <header data-topo-conversa {...stylex.props(deckTheme, s.box)}>
      <Go to={back} aria-label={t('Voltar às conversas')} style={[iconLink, s.back]}><Icon as={ArrowLeft} size={22} /></Go>
      {chat && <>{chat.stories && <GroupHead chat={chat} />}<button type="button" aria-label={t('Detalhes de {name}', { name: chat.name })} onClick={open} {...stylex.props(s.who, !!chat.stories && s.near)}>{!chat.stories && <ChatFace chat={chat} size={48} presence />}<span {...stylex.props(s.body)}><strong {...stylex.props(s.name, s.cut)}>{chat.name}</strong><span aria-live="polite" {...stylex.props(s.sub, s.cut, (busy || (!chat.isGroup && !chat.secret && chat.people[0]?.online) || (!!chat && around(chat).length > 0)) && s.live)}>{busy ? chatStatus(chat, writing) : [whoIn(chat), state].filter(Boolean).join(' · ')}</span></span></button>
        {extra}{canCall(chat) && (chat.room ? <Button small variant="yes" icon={Phone} onClick={() => call({ kind: 'chamada', chat: chat.id })}>{t('Entrar na chamada')}</Button> : <><IconButton label={t('Chamada de voz')} icon={Phone} onClick={() => call({ kind: 'chamada', chat: chat.id })} /><IconButton label={t('Videochamada')} icon={Video} onClick={() => call({ kind: 'chamada', chat: chat.id, video: true })} /></>)}{side !== undefined && <IconButton label={t('Detalhes ao lado')} icon={PanelRight} aria-pressed={side} style={side && s.on} onClick={open} />}<Menu label={t('Opções da conversa')} items={menu} /></>}
    </header>
  );
}
