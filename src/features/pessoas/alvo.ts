// O que um aviso pede, lido do próprio aviso. Fica à parte para a lista não trazer o campo de resposta.
import type { Notice } from '../../../core/types';

export type Target = { kind: 'comentario'; post: string; comment: string } | { kind: 'anos' };
const SAID = new Set(['comentario', 'resposta', 'mencao']);
/** A quem se responde dali. Uma menção numa publicação, numa história ou num canal não tem comentário a que responder, e abre-se. */
export function replyTo(n: Pick<Notice, 'kind' | 'href' | 'who'>): Target | undefined {
  if (!n.who[0]) return; if (n.kind === 'aniversario') return { kind: 'anos' };
  const m = SAID.has(n.kind) && /^\/p\/([^?/]+)\?(?:.*&)?c=([^&]+)/.exec(n.href); return m ? { kind: 'comentario', post: m[1]!, comment: m[2]! } : undefined;
}
/** O encontro ou a comunidade de um convite ainda por responder. */
export function inviteOf(n: Pick<Notice, 'kind' | 'href' | 'open'>): { kind: 'encontro' | 'comunidade'; id: string } | undefined {
  if (!n.open) return; const m = n.kind === 'evento' ? /^\/eventos\/([^?/]+)$/.exec(n.href) : n.kind === 'grupoConvite' ? /^\/grupos\/([^?/]+)$/.exec(n.href) : null; return m ? { kind: n.kind === 'evento' ? 'encontro' : 'comunidade', id: m[1]! } : undefined;
}
