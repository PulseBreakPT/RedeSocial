/** Valores já publicados de floor. Só se acrescentam entradas ao fim da lista. */
export const FIRST_COVER = 6;
export const COVER_KEYS = [
  'ria', 'grupo', 'calcada', 'esplanada', 'amigos', 'mesa', 'conversa', 'concerto',
  'janelas', 'papel', 'azul', 'grafite',
  'cafes-papel', 'cafes-azul', 'cafes-grafite', 'barco-papel', 'barco-azul', 'barco-grafite',
  'andorinha-papel', 'andorinha-azul', 'andorinha-grafite', 'cadeira-papel', 'cadeira-azul', 'cadeira-grafite',
] as const;
export type CoverKey = typeof COVER_KEYS[number];
export const LAST_COVER = FIRST_COVER + COVER_KEYS.length - 1;
