import type { InfiniteData } from '@tanstack/react-query';
import type { Page, Post } from '../../core/types';
import { queryClient } from './queries';
type Pages = InfiniteData<Page<Post>, string | undefined>;

/** Uma publicação própria confirmada só entra diretamente nos feeds a que se sabe que pertence: a de uma comunidade, nas novidades das comunidades; as outras, nos feeds sem filtros de pertença. */
export function addToFeed(p: Post) {
  const home=p.group?['grupos']:['paraTi','recente','amigos'];
  for(const [key,d] of queryClient.getQueriesData<Pages>({queryKey:['posts','getFeed']})) {
    const i=key[2] as {scope:string;fresh?:boolean};
    // Deixa o servidor decidir os filtros numa leitura futura, sem deslocar o feed aberto.
    if(i.fresh || !home.includes(i.scope)) { void queryClient.invalidateQueries({queryKey:key,exact:true,refetchType:'none'}); continue; }
    if(d?.pages.length && !d.pages.some(g=>g.items.some(k=>k.id===p.id))) queryClient.setQueryData(key,{...d,pages:d.pages.map((g,n)=>n?g:{...g,items:[p,...g.items]})});
  }
}
