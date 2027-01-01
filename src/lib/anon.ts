// Publicações sem nome. Quem as fez continua a mandar nelas; os outros só veem a alcunha, sem página para abrir.
import type { Person, Post } from '../../core/types';

export const ANON = 'anonimo', NO_PAGE = '/perfil/sem-nome';
type Signed = Pick<Post, 'author' | 'veiled'>;
export const myPost = (p: Signed, me: string) => p.author.id === me || !!p.veiled?.mine;
/** A cara com que se fala nesta publicação: quem a fez sem nome responde sem nome. */
export const myFace = <T extends Person>(p: Signed, me: T): Person => (p.veiled?.mine ? p.author : me);
