/** Índices persistentes de floor. Os seis padrões originais mantêm a numeração. */
export const FIRST_COVER = 6;
export const COVER_KEYS = ['ria', 'grupo', 'calcada', 'esplanada', 'amigos', 'mesa', 'conversa', 'concerto'] as const;
export const LAST_COVER = FIRST_COVER + COVER_KEYS.length - 1;
