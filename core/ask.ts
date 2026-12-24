// A pergunta do dia: a mesma para toda a gente, com as datas que se festejam cá e nas comunidades lá fora.
import { feast } from './feasts';
import { DAY, day } from './text';

const FEASTS = {
  fixed: {
    '1-1': 'Qual é o teu primeiro plano para este ano?', '1-6': 'Bolo-rei ou bolo-rainha?', '2-14': 'Quem foi a última pessoa a quem disseste que gostas dela?', '3-8': 'Que mulher da tua vida merece hoje uma palavra tua?', '3-19': 'O que aprendeste com o teu pai, ou com quem fez as vezes dele?', '4-25': 'Que história do 25 de Abril se conta na tua família?', '5-1': 'Que trabalho sonhavas ter em criança?',
    '6-1': 'Que brincadeira de criança repetias hoje?', '6-10': 'O que é, para ti, sentires-te português?', '6-13': 'Santo António: sardinha no pão ou no prato?', '6-24': 'Que memória tens de uma noite de São João?', '6-29': 'Santo António, São João ou São Pedro: qual é o teu santo popular?', '7-26': 'Que frase dos teus avós ainda dizes?', '8-15': 'Qual é a festa da tua terra a que não faltas?',
    '10-5': 'Se fosses presidente da tua rua por um dia, o que mudavas?', '10-31': 'Que história de arrepiar se conta na tua terra?', '11-1': 'Pedias Pão por Deus em criança? O que te davam?', '11-11': 'Castanhas: assadas ou cozidas?', '12-1': 'Que momento da história de Portugal gostavas de ter visto ao vivo?', '12-8': 'Em tua casa, quando se montam a árvore e o presépio?', '12-24': 'O que não pode faltar na tua mesa de Consoada?', '12-25': 'Qual foi o melhor presente que deste a alguém?', '12-31': 'De que te vais lembrar deste ano?',
  } as Record<string, string>,
  moving: { [-47]: 'Qual foi o teu melhor disfarce de Carnaval?', [-2]: 'O que se come em tua casa na Sexta-feira Santa?', 0: 'Folar da Páscoa: doce ou de carne?', 39: 'Dia da Espiga: guardas o ramo atrás da porta?' } as Record<number, string>,
  mother: 'Que conselho da tua mãe, ou de quem fez as vezes dela, ainda segues?',
};
const ASKS = [
  'Que prato da tua avó ninguém consegue fazer igual?', 'Qual é o teu café preferido e quem costumas encontrar lá?', 'Que palavra só se diz na tua terra?', 'Qual foi a última coisa que te fez rir a sério?', 'Se tivesses de levar alguém de fora a um só sítio em Portugal, qual era?', 'Que música põe toda a gente a cantar numa festa tua?', 'O que se faz ao domingo em tua casa?', 'Praia, campo ou esplanada?', 'Que provérbio ouviste mais vezes em criança?', 'Quem gostavas de juntar à mesa hoje?',
  'Qual é a tua sopa preferida?', 'Que jogo jogavas na rua quando eras criança?', 'Bacalhau: qual é a tua receita?', 'Que vizinho nunca vais esquecer, e porquê?', 'Onde é o melhor pastel de nata que já comeste?', 'O que levas sempre para um piquenique?', 'Que filme português recomendas a toda a gente?', 'Qual é o cheiro que te lembra casa?', 'Que coisa pequena te correu bem esta semana?', 'Marisco, carne ou legumes na brasa?',
  'Que viagem de comboio ou de carro repetias amanhã?', 'O que é que só um português percebe?', 'Que talento tens que quase ninguém conhece?', 'Qual foi o teu melhor verão?', 'De que tens mais saudades?', 'Que livro emprestaste e nunca voltou?', 'Arroz doce, leite-creme ou mousse?', 'Que tradição da tua família queres que continue?', 'Quem foi o teu melhor professor?', 'O que ias aprender se tivesses uma tarde livre por semana?',
];
/** A mesma pergunta para toda a gente, do princípio ao fim do dia. */
export const askOf = (now: number) => { const d = day(now), [y, m, n] = d.split('-').map(Number) as [number, number, number]; return { day: d, text: feast(y, m, n, FEASTS) ?? ASKS[Math.floor(now / DAY) % ASKS.length]! }; };
