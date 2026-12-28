// Mesmo nome da arte original. Não incorporar as miniaturas pequenas no JavaScript.
const thumbs = import.meta.glob<string>('../art/mini/*.webp', { eager: true, query: '?no-inline', import: 'default' });
export const mini = (key: string) => thumbs['../art/mini/' + key + '.webp'];
