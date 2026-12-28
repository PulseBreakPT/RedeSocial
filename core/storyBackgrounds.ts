/** Índices persistentes de story.tone. Os seis tons originais têm os valores 0 a 5. */
export const STORY_COLORS = 6;
export const STORY_ART = ['ria-vertical', 'varandas-vertical', 'esplanada-vertical', 'barco', 'cafes', 'andorinha', 'cadeira'] as const;
export type StoryArt = typeof STORY_ART[number];
export const LAST_STORY_TONE = STORY_COLORS + STORY_ART.length - 1;
