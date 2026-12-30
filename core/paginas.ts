// Uma página é uma comunidade pública onde só a equipa publica: um artista, um clube, um projeto.
// Quem lá está segue e comenta. É o assunto que a distingue, por isso nada muda no que se guarda.
import type * as T from './types';

export const PAGES = { artista: 'Página de artista', clube: 'Página de clube', projeto: 'Página de projeto' } as const;
export type PageKind = keyof typeof PAGES;
/** De que é a página, ou nada se for uma comunidade como as outras. */
export const pageOf = (g: Pick<T.GroupRow, 'topic' | 'privacy'> & { circle?: boolean | undefined }): PageKind | undefined =>
  g.privacy === 'publico' && !g.circle ? (Object.keys(PAGES) as PageKind[]).find((k) => PAGES[k] === g.topic) : undefined;
