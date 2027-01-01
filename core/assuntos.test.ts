import { expect, it } from 'vitest';
import { world } from './mundo';
import { alike, named, stem, topicsOf } from './assuntos';

it.each([
  ['Fiz a receita de bacalhau da minha avó.', 'comida'], ['Concerto de fado na sexta.', 'musica'], ['Acabei o livro e já tenho saudades.', 'livros'], ['Fui de comboio até ao Pinhão.', 'viagens'], ['Treino feito, amanhã há jogo.', 'desporto'], ['Trilho na serra com cascata.', 'natureza'], ['O meu gato não me larga.', 'animais'],
  ['Arraial de São João na rua.', 'festas'], ['Sueca depois do almoço.', 'jogos'], ['A horta já tem tomateiros.', 'casa'], ['Exposição de azulejos no museu.', 'artes'], ['O castelo da aldeia tem uma lenda.', 'historia'], ['Tenho exame amanhã.', 'estudos'], ['A mota não pega.', 'motores'], ['O meu computador morreu.', 'tecnologia'], ['Jantar com os meus netos.', 'familia'], ['Vi um filme português.', 'cinema'], ['Um pôr do sol destes!', 'natureza'],
])('%s fala de %s', (text, topic) => { expect(topicsOf(text)).toContain(topic); });
it.each(['Correu bem, obrigado a todos.', 'Hoje fico em casa.', 'Tenho uma série de coisas para fazer.', 'Conto contigo.', 'Linha do tempo nova.', 'Está um dia bonito.', 'Ela é uma grande pessoa.', 'Recebi o correio.'])('«%s» não fala de nenhum assunto em especial', (text) => { expect(topicsOf(text)).toEqual([]); });
it('duas palavras que sozinhas não chegam já dizem o assunto', () => { expect(topicsOf('O som estava alto.')).toEqual([]); expect(topicsOf('O som da banda estava alto.')).toEqual(['musica']); });
it('as etiquetas vêm primeiro e ninguém fica com mais de quatro assuntos', () => { const l = topicsOf('#domingo receita, livro, filme, futebol, gato, horta, museu'); expect(l[0]).toBe('domingo'); expect(l).toHaveLength(5); });
it('não aprende saúde, fé nem política de ninguém', () => { expect(topicsOf('Saí do hospital, fui à missa e votei nas eleições. A diabetes está controlada.')).toEqual([]); });
it('a pesquisa percebe plurais, diminutivos e palavras parecidas', () => { expect(stem('gatinhos')).toBe(stem('gatos')); expect(stem('cancoes')).toBe(stem('cancao')); expect(stem('restaurantes')).toBe(stem('restaurante')); expect(alike('tasca').has(stem('restaurantes'))).toBe(true); expect(alike('pedalar').has(stem('bicicletas'))).toBe(true); });
it('os nomes de que se fala saem do meio da frase, sem nomes de pessoas', () => {
  const keys = (t: string) => named(t).map((n) => n.key); expect(keys('Vamos todos ao Festival do Crato este ano')).toEqual(['festival_do_crato']); expect(keys('Hoje há São João na rua')).toEqual(['sao_joao']);
  expect(keys('Fui jantar com a Maria Silva e o Pedro')).toEqual([]); expect(keys('Gostei. Amanhã volto. Fui na Sexta')).toEqual([]); expect(keys('ISTO É TUDO GRITADO')).toEqual([]);
});
it('um tema sem etiqueta só entra Em alta com quatro pessoas, e abre a pesquisa', async () => {
  const w = world(['ana', 'rui', 'eva', 'gil', 'zex']), all = ['ana', 'rui', 'eva', 'gil'], top = async () => (await w.as('zex', 'getTrends', undefined)).find((k) => k.tag === 'festas_do_mar');
  for (const u of all.slice(0, 3)) await w.post(u, `Quem vai às Festas do Mar, pergunta ${u}`); expect(await top()).toBeUndefined(); await w.post('gil', 'Eu vou às Festas do Mar'); expect(await top()).toMatchObject({ word: 'Festas do Mar', people: 4 });
});
it('Perto diz as terras vizinhas com gente e percebe o nome do dia a dia', async () => {
  const w = world(); for (const [u, city] of [['ana', 'Porto'], ['rui', 'Gaia'], ['eva', 'Vila Nova de Gaia'], ['gil', 'Faro']]) w.db.users.patch(u!, { city: city! });
  const near = await w.as('ana', 'getNear', {}); expect(near.around).toEqual([{ name: 'Vila Nova de Gaia', km: expect.any(Number), n: 2 }]); expect(near.around[0]!.km).toBeLessThan(10);
  await w.post('rui', 'Da ribeira'); expect((await w.as('ana', 'getNear', { city: 'Vila Nova de Gaia' })).people.map((p) => p.id).sort()).toEqual(['eva', 'rui']); expect((await w.as('ana', 'getFeed', { scope: 'perto:Vila Nova de Gaia' })).items.map((p) => p.text)).toEqual(['Da ribeira']);
});
