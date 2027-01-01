// A pergunta do dia: a mesma para toda a gente, com as datas que se festejam cá e nas comunidades lá fora.
import { feast } from './feasts';
import { as, changed, notify, type Ctx } from './ctx';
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
const fest = (d: string) => { const [y, m, n] = d.split('-').map(Number) as [number, number, number]; return feast(y, m, n, FEASTS); };
/** A mesma pergunta para toda a gente, do princípio ao fim do dia. */
export const askOf = (now: number) => { const d = day(now); return { day: d, text: fest(d) ?? ASKS[Math.floor(now / DAY) % ASKS.length]! }; };
/** O mesmo, mas com a que alguém propôs e foi escolhida para esse dia. */
export const askFor = (x: Ctx, now: number): { day: string; text: string; by?: string } => { const a = askOf(now), q = x.db.asks.by('day', `rede:${a.day}`)[0]; return q ? { ...a, text: q.text, by: q.user } : a; };
/** Uma por dia, pela ordem da fila. A de toda a gente escolhe-se de véspera, para não mudar a meio do dia, e nunca tira o lugar a uma festa. */
export function turnAsks(x: Ctx) {
  const today = day(x.now), next = day(x.now + DAY), line = x.db.asks.all().filter((q) => q.state === 'fila').sort((a, b) => a.at - b.at), had = new Set<string>();
  for (const q of line) {
    const site = q.scope === 'rede', d = site ? next : today; if (had.has(q.scope)) continue; had.add(q.scope); if (x.db.asks.by('day', `${q.scope}:${d}`).length || (site && fest(d))) continue;
    x.db.asks.patch(q.id, { state: 'saiu', day: d }); const g = site ? undefined : x.db.groups.get(q.scope.slice(2)); if (!site && !g) { x.db.asks.del(q.id); continue; }
    notify(as(x, 'sistema'), q.user, 'perguntaSaiu', { href: g ? `/grupos/${g.id}` : '/pergunta', key: q.id, text: site ? `Amanhã toda a gente responde: «${q.text}»` : `Hoje responde-se a ela em ${g!.name}: «${q.text}»` }); changed(x, g ? x.db.members.by('group', `membro:${g.id}`).map((m) => m.user) : [q.user], 'posts');
  }
  // O que já saiu, e o que ninguém escolheu, não fica guardado para sempre. Cada resposta leva a sua pergunta consigo.
  for (const q of x.db.asks.all()) if (q.state === 'fila' ? !x.db.users.has(q.user) : q.at < x.now - (q.scope === 'amigos' ? 30 : 60) * DAY && (!q.day || q.day < day(x.now - 30 * DAY))) x.db.asks.del(q.id);
}
