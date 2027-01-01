// Peças dos comentários: o que se vê enquanto um segue, o texto comprido recolhido e o que se apagou e ainda pode voltar.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Comment, MediaUse, Person, Words } from '../../../core/types';
import { fire } from '../../api/queries';
import { t } from '../../lib/i18n';
import { later } from '../../lib/later';
import { store } from '../../lib/store';
import { Avatar } from '../../ui/controls';
import { Photo } from '../../ui/media';
import { Rich } from '../../ui/Rich';
import './comentar.css';

/** O que já saiu do campo e ainda não chegou à lista. */
export interface Going { text: string; to?: Comment | undefined; media?: MediaUse | undefined; gif?: Words | undefined; /** Já foi aceite: falta só a lista trazê-lo. */ id?: string }
export function Sending({ what, me }: { what: Going; me: Person }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollIntoView?.({ block: 'nearest' }); }, []);
  return <div ref={box} className="q-vai" data-resposta-a={what.to ? '' : undefined}><Avatar who={me} size={what.to ? 32 : 40} /><div><div className="q-balao"><strong>{me.name}</strong>{what.gif ? <p>{what.gif.lines.join(' ')}</p> : what.text && <p><Rich text={what.text} /></p>}{what.media?.kind === 'foto' && <span><Photo id={what.media.id} lazy={false} /></span>}</div><small role="status">{what.id ? t('Enviado') : t('A enviar…')}</small></div></div>;
}
/** Um comentário comprido mostra o princípio; o resto abre ali mesmo. */
export function Said({ text, children }: { text: string; children: ReactNode }) {
  const long = text.length > 420 || text.split('\n').length > 8, [all, setAll] = useState(false);
  return <><p className={long && !all ? 'q-curto' : undefined}>{children}</p>{long && <button type="button" className="q-mais" aria-expanded={all} onClick={() => setAll(!all)}>{all ? t('Ver menos') : t('Ver mais')}</button>}</>;
}
const gone = store<ReadonlySet<string>>(new Set());
const without = (id: string) => gone.set((l) => { const n = new Set(l); n.delete(id); return n; });
/** Sai logo da lista e só se apaga a sério daí a pouco, para dar tempo de voltar atrás. */
export const dropComment = (id: string) => { gone.set((l) => new Set(l).add(id)); later(t('Comentário apagado.'), () => fire('deleteComment', { id }), () => without(id)); };
/** A lista sem o que se acabou de apagar. */
export function useKept(list: Comment[]): Comment[] {
  const out = gone.use(); if (!out.size) return list;
  return list.flatMap((k) => (out.has(k.id) ? [] : k.replies.some((r) => out.has(r.id)) ? [{ ...k, replies: k.replies.filter((r) => !out.has(r.id)) }] : [k]));
}
