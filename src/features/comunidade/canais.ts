// Como se arruma a lista de canais. Só contas, para se poderem experimentar à parte.
import type { Chat } from '../../../core/types';

export interface Parte { id: string; /** Sem nome, são os canais que ninguém pôs numa categoria. */ name?: string; voice?: boolean; list: Chat[] }
/** As conversas soltas primeiro, depois cada categoria pela ordem em que aparece, e no fim as salas de voz soltas. Dentro de cada parte, as favoritas à frente. */
export function arrumar(list: Chat[], star: (id: string) => boolean): Parte[] {
  const parts = new Map<string, Parte>([['conversas', { id: 'conversas', list: [] }]]), loose: Parte = { id: 'voz', voice: true, list: [] };
  for (const ch of list) {
    if (!ch.section) { (ch.kind === 'voz' ? loose : parts.get('conversas')!).list.push(ch); continue; }
    const id = `c:${ch.section}`, part = parts.get(id); if (part) part.list.push(ch); else parts.set(id, { id, name: ch.section, list: [ch] });
  }
  return [...parts.values(), loose].filter((p) => p.list.length).map((p) => ({ ...p, list: [...p.list].sort((a, b) => Number(star(b.id)) - Number(star(a.id))) }));
}
/** Com a categoria fechada continua a ver-se o que interessa: onde estou, o que tem novidades e onde há gente a falar. */
export const aVista = (ch: Chat, at: string | undefined) => ch.id === at || (ch.unread > 0 && !ch.muted) || ch.mentioned || !!ch.inRoom?.length;
