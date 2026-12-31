// O histórico e o cabeçalho completos só são necessários quando há conversa selecionada.
import type { ReactNode } from 'react';
import type { Chat } from '../../core/types';
import { Thread } from './Thread';
import { ChatHead } from './ChatHead';
export default function MessageThread({ id, at, back = '/mensagens', extra, info, side }: { id: string; at: string | null; back?: string; extra?: (chat: Chat) => ReactNode; info?: () => boolean; side?: boolean | undefined }) {
  return <Thread id={id} at={at} header={(chat) => <ChatHead chat={chat} back={back} extra={chat && extra?.(chat)} side={side} {...(info && { info })} />} />;
}
