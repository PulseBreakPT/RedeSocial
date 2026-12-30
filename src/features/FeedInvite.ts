import { createContext, type ComponentType } from 'react';
import type { Comment, EventView, Post } from '../../core/types';

// O resto da aplicação continua a usar o cartão compacto de evento.
export const FeedInvite = createContext<{
  Invite: ComponentType<{ event: EventView; post: Post }>;
  Like: ComponentType<{ item: Comment }>;
} | null>(null);
