// A entrada de uma página feita com fotografias que quem está a ver já podia ver. As sensíveis e as republicadas ficam de fora.
import './mural.css';
import type { ReactNode } from 'react';
import type { Post } from '../../core/types';
import { Photo } from '../ui/media';
import { useMark } from '../ui/motion';

export function Mural({ posts, children }: { posts: Post[] | undefined; /** O que aparece quando não há fotografias. */ children: ReactNode }) {
  const list = posts?.filter((p) => !p.sensitive && !p.repostOf).flatMap((p) => p.media.filter((m) => m.kind === 'foto')).slice(0, 4);
  useMark('data-capa-foto', !!list?.length);
  return list?.length ? <div data-cobre className="p-mural" aria-hidden><div data-capa data-n={list.length}>{list.map((m) => <span key={m.id}><Photo id={m.id} alt="" /></span>)}</div></div> : children;
}
