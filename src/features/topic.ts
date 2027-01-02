import { t } from '../lib/i18n';
/** Os assuntos que o motor conhece, com o nome que se lê. O resto são etiquetas. */
export const TOPICS: Record<string, string> = { comida: 'Comida', musica: 'Música', livros: 'Livros', viagens: 'Viagens', desporto: 'Desporto', natureza: 'Natureza', fotografia: 'Fotografia', cinema: 'Cinema', jogos: 'Jogos', casa: 'Casa e jardim', tecnologia: 'Tecnologia', familia: 'Família', animais: 'Animais', festas: 'Festas', artes: 'Artes', historia: 'História e tradições', estudos: 'Estudos', motores: 'Carros e motas', danca: 'Dança', moda: 'Moda', campo: 'Campo' };
export const topicName = (k: string) => t(TOPICS[k] ?? `#${k}`);
/** A meio de uma frase. */
export const topicWord = (k: string) => (TOPICS[k] ? topicName(k).toLowerCase() : `#${k}`);
