import type { Reaction } from './types';

/** Campos só da resposta de leitura de um comentário. Não se guardam, por isso ficam fora de core/types.ts, como em ProfileView. */
declare module './types' {
  interface Comment { /** Quantas de cada reação. Falta quando quem comentou ou quem publicou as esconde. */ counts?: Partial<Record<Reaction, number>> }
}
