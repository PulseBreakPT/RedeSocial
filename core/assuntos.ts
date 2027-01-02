// De que fala um texto. Um assunto só se reconhece com uma palavra que não deixa dúvidas, ou com duas que apontam para o mesmo lado:
// «correu bem», «estou em casa» ou «uma série de coisas» não são desporto, jardinagem nem cinema.
// A saúde, a fé e a política ficam de fora de propósito: o Lusorae não aprende isso de ninguém.
import { fold, hashtags } from './text';

/** Em cada assunto: as palavras certas e, depois da barra, as que precisam de companhia. Um * no fim aceita qualquer terminação. */
const WORDS: Record<string, string> = {
  comida: 'receit* cozinh* bacalhau* petisc* sardinh* almoc* jantar* sobremes* restaurante* pastel pasteis sopa* marisc* francesinha* queijo* enchido* doce* bolo* broa* caldo* arroz padaria* pastelaria* churrasc* grelhad* azeite polvo cozido fumeiro ementa forno | pao comer comi provar mesa tacho tempero* sal alho vinho* cafe fome lume panela* prato* massa sabor*',
  musica: 'concerto* guitarr* fado* fadist* cancao cancoes musica* viola acordeao concertina* piano bateria vinil playlist* filarmonica* cavaquinho* karaoke | som disco* radio banda* tocar cantar canto voz palco coro letra album ouvir',
  livros: 'livro* leitura* romance* biblioteca* poema* poesia* escritor* contos saramago | conto pagina* ler capitulo* autor* leio li historia*',
  viagens: 'viage* viaj* comboio* aeroporto* hostel interrail passaporte* miradouro* ferias roteiro* autocaravana* | rota mala* aviao voo hotel mapa bilhete* estrada cidade fronteira praia linha',
  desporto: 'futebol treino* treinar bicicleta* btt ciclis* natacao maratona* basquete* andebol hoquei surf* padel tenis ginasio benfica sporting corrida* patinagem campeonato* corri correr golo* futsal voleibol | jogo* bola equipa estadio km marcar correr* ganhar perder pista quilometros onda*',
  natureza: 'trilho* serra* passaro* floresta* caminhad* cascata* geres pinhal campismo acampar selvagem flor* | praia mar rio campo montanha verde vista* sol bosque ceu estrela* falesia* andar',
  fotografia: 'fotograf* camara* retrato* analogic* tripe lente* revelar | foto* imagem luz preto branco rolo enquadramento',
  cinema: 'filme* cinema* realizador* documentario* ator atriz atores netflix | serie* episodio* temporada* sala bilhete* ecra personagem* ver pipocas',
  jogos: 'xadrez sueca videojog* domino tabuleiro* bisca playstation xbox nintendo matraquilhos puzzle* sudoku consola* bilhar malha petanca chinquilho damas | jogo* cartas jogar equipa partida torneio* par',
  casa: 'horta* jardi* planta* vaso* tomateiro* canteiro* estufa* composto bricolage decoracao compostagem regar estrume limoeiro* semente* | casa* obra* terra parede* movel moveis mudanca* cozinha quarto* sala pintar prateleira* ferramenta* flor*',
  tecnologia: 'program* codigo* computador* telemovel* servidor* software aplicacao algoritmo* robot* linux arduino | erro* dados ecra rede teclado site internet instalar atualiza* cabo*',
  familia: 'familia* avo avos avozinha netos neto neta filha* filho* sobrinh* mae pai irmao irma irmaos primo* prima* bebe* padrinho* madrinha* tio* tia* | casa mesa crianca* juntos domingo saudades almoco* crescer',
  animais: 'cao caes cadela* gato* gata* gatinh* cachorr* patudo* animal animais veterinari* papagaio* periquito* coelho* cavalo* burro galinha* tartaruga* canil* ovelha* cabra* | trela passear pelo racao adotar ninhada rua ladrar ronronar',
  festas: 'arraia* romaria* marchas carnaval baile* bailaric* consoada magusto* natal casamento* batizado* procissao | festa* dancar danca* convivio juntar aniversario anos musica noite manjerico* sardinhas',
  artes: 'pintura* aguarela* desenho* ceramica* olaria azulejo* exposicao exposicoes museu* escultura* teatro* bordad* croche trico artesanato costura* ilustrac* | pintar tela arte* cores atelie barro linha* peca* palco pincel*',
  historia: 'patrimonio castelo* mosteiro* tradicao tradicoes lenda* descobrimentos arqueolog* ruina* antigamente folclore rancho cantares | historia* antig* seculo* aldeia* rei rainha pedra memoria* avos costume*',
  estudos: 'universidade* exame* faculdade* tese mestrado licenciatura curso* estudar escola* professor* aprender oficina* workshop* aula* caloiro* propina* | estudo* nota* apontamento* turma ler notas semestre matematica ingles aprendi',
  motores: 'automovel automoveis carro* mota* motard* scooter* carocha* vespa* rali classicos mecanico* oficina automovel trator* | motor* pneu* estrada gasolina conduzir garagem volante peca*',
  danca: 'dancar danca dancas dancarin* bailarin* ballet kizomba tango salsa hiphop coreograf* | baile* passo* palco ritmo ensaio* par musica',
  moda: 'vestido* roupa* moda sapatilha* sapato* calcas camisola* costureir* alfaiate outfit | loja* casaco* tecido* estilo cabelo* vestir usar',
  campo: 'agricultura agricultor* lavrador* vindima* ceifa* lavoura colheita* rebanho* pastor* azeitona* apicultor* colmeia* montado adega* | campo horta* trator* quinta* gado terra semear regar olival vinha* apanha',
};
/** Frases feitas onde as palavras perdem o sentido que tinham. */
const SAYINGS = ['camara municipal', 'correu bem', 'correu mal', 'correr bem', 'correr mal', 'corre bem', 'em casa', 'para casa', 'de casa', 'uma serie de', 'serie de', 'linha do tempo', 'linha de apoio', 'por conta', 'conto contigo', 'conto com', 'conto convosco', 'tem tudo a ver', 'ponto de vista', 'a vista', 'jogo de cintura', 'fazer sala', 'dar a mao', 'a luz de', 'dar a luz', 'boa onda', 'na boa onda', 'perder tempo', 'ao fim da rua', 'levar a mal', 'dar musica', 'grande pessoa', 'em conta', 'perder a cabeca', 'codigo postal', 'meu deus', 'curso de agua', 'em curso', 'bilhete de identidade', 'doce de pessoa', 'mais doce', 'ca para nos', 'por do sol'].map((k) => ` ${k} `);
const KEEP = new Set([' por do sol ']);

const exact = new Map<string, [string, number][]>(), starts = new Map<string, [string, string, number][]>(), phrases: [string, string, number][] = [];
const push = <K, V>(m: Map<K, V[]>, k: K, v: V) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
// As expressões com mais de uma palavra escrevem-se à parte, para não se confundirem com palavras soltas na lista.
const LONG: Record<string, string[]> = {
  comida: ['pequeno almoco', 'pao de lo', 'pao caseiro', 'caldo verde', 'bola de berlim', 'pastel de nata'], musica: ['festival de verao', 'ao vivo no'], livros: ['clube do livro', 'estou a ler', 'acabei de ler'], viagens: ['fim de semana fora', 'road trip', 'linha do douro', 'linha do tua', 'la fora de ferias'], desporto: ['fc porto', 'sc braga', 'jogo de futebol', 'jogo da selecao', 'a selecao'],
  natureza: ['por do sol', 'nascer do sol', 'observar aves', 'ar livre', 'serra da estrela'], cinema: ['curta metragem', 'serie nova', 'nova temporada'], jogos: ['jogos de cartas', 'jogo de cartas', 'jogo de tabuleiro', 'jogar as cartas'], casa: ['pintar a parede', 'obras em casa', 'casa nova'], tecnologia: ['inteligencia artificial', 'impressora 3d'], familia: ['dia da mae', 'dia do pai', 'meus avos', 'minha avo', 'meu avo'], festas: ['santos populares', 'sao joao', 'santo antonio', 'festa da terra', 'fogo de artificio', 'passagem de ano', 'feira medieval'], historia: ['25 de abril', 'rancho folclorico', 'calcada portuguesa'], motores: ['carro antigo', 'carros classicos'],
};
for (const [topic, line] of Object.entries(WORDS)) {
  const [sure, maybe] = line.split(' | ') as [string, string];
  for (const [part, w] of [[sure, 2], [maybe, 1]] as const) for (const raw of part.split(' ')) { const k = fold(raw); if (k.length < 2) continue; if (k.endsWith('*')) push(starts, k.slice(0, 3), [k.slice(0, -1), topic, w]); else push(exact, k, [topic, w]); }
  for (const p of LONG[topic] ?? []) phrases.push([` ${p} `, topic, 2]);
}
export const TOPIC_NAMES = Object.keys(WORDS);
const flat = (t: string) => ` ${fold(t).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
function weigh(text: string): string[] {
  let f = flat(text); const sum = new Map<string, number>(), used = new Set<string>(), add = (topic: string, n: number, by: string) => { const k = `${topic}:${by}`; if (used.has(k)) return; used.add(k); sum.set(topic, (sum.get(topic) ?? 0) + n); };
  for (const [p, topic, n] of phrases) if (f.includes(p)) add(topic, n, p); for (const s of SAYINGS) if (!KEEP.has(s)) while (f.includes(s)) f = f.replace(s, ' ');
  for (const w of new Set(f.split(' '))) { for (const [topic, n] of exact.get(w) ?? []) add(topic, n, w); if (w.length > 2) for (const [s, topic, n] of starts.get(w.slice(0, 3)) ?? []) if (w.startsWith(s) && w.length <= s.length + 5) add(topic, n, s); }
  return [...sum].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k);
}
// O Início lê os mesmos textos centenas de vezes: cada um só se pesa uma vez.
const seen = new Map<string, string[]>();
/** As etiquetas de um texto e, a seguir, os assuntos de que fala, do mais claro para o menos. */
export function topicsOf(t: string): string[] {
  if (!t) return []; const had = seen.get(t); if (had) return had; const out = [...new Set([...hashtags(t), ...weigh(t)])]; if (seen.size > 30_000) seen.clear(); seen.set(t, out); return out;
}

/** Palavras que dizem quase o mesmo, para uma pesquisa perceber a intenção. */
const ALIKE = ['comer jantar almoco almocar petisco petiscos restaurante comida tasca cozinha', 'cafe pastelaria lanche esplanada galao', 'passeio passear caminhada caminhar trilho percurso andar', 'praia mar areia surf onda costa', 'festa arraial romaria convivio baile bailarico', 'musica concerto canto banda fado cancao', 'bola futebol jogo partida', 'carro boleia viagem automovel', 'casa quarto apartamento', 'cao gato animal animais patudo cadela gata cachorro', 'ajuda ajudar preciso procuro alguem', 'livro leitura ler romance', 'filme cinema serie documentario', 'crianca filho filha escola miudo miuda', 'receita cozinhar bolo sobremesa doce', 'fotografia foto imagem retrato', 'video gravacao filmar', 'ferias viagem viajar roteiro escapadinha', 'comboio estacao autocarro transporte transportes metro', 'horta jardim plantas planta flores vaso', 'avo avos familia neto netos', 'bicicleta pedalar ciclismo btt', 'correr corrida maratona treino', 'mota motard scooter', 'trabalho emprego oficio', 'exposicao museu arte galeria', 'teatro peca palco', 'pintura desenho pintar desenhar aguarela', 'castelo mosteiro monumento patrimonio', 'aldeia terra vila', 'computador portatil programar tecnologia', 'telemovel smartphone aplicacao', 'perdido perdida desapareceu encontrei encontrado achado', 'voluntario voluntariado ajudar associacao', 'cartas sueca bisca domino', 'xadrez damas tabuleiro', 'piscina nadar natacao', 'neve frio inverno serra', 'calor verao sol', 'chuva temporal tempestade', 'natal consoada presepio', 'casamento noivos boda', 'anos aniversario parabens', 'bebe nascimento recem', 'tricotar croche costura bordado', 'pesca pescar peixe', 'campismo acampar tenda autocaravana', 'mercado feira', 'amigo amigos amizade companhia', 'saudade saudades longe emigrante emigrantes', 'vizinho vizinhos bairro rua', 'danca dancar folclore rancho'].map((l) => l.split(' '));
/** A mesma palavra, tenha ela o plural, o feminino ou o diminutivo que tiver: «gatinhos» e «gata» são «gat». */
export const stem = (w: string) => { let k = w; if (k.length > 4) k = k.replace(/(oes|aes|aos)$/, 'ao').replace(/ais$/, 'al').replace(/eis$/, 'el').replace(/ns$/, 'm').replace(/(r|z)es$/, '$1').replace(/s$/, ''); if (k.length > 6) k = k.replace(/(z?inh|zit|it)[oa]$/, ''); return k.length > 3 ? k.replace(/[oae]$/, '') : k; };
const byStem = new Map<string, Set<string>>(); for (const l of ALIKE) { const all = l.map(stem); for (const k of all) { const s = byStem.get(k) ?? new Set<string>(); all.forEach((o) => s.add(o)); byStem.set(k, s); } }
/** As raízes que querem dizer o mesmo que esta palavra, com ela incluída. */
export const alike = (w: string): Set<string> => byStem.get(stem(w)) ?? new Set([stem(w)]);

/** Nomes de pessoa, para o que se diz de alguém nunca virar tema do momento. */
const PEOPLE = new Set('ana maria joao jose antonio manuel pedro paulo luis carlos rui miguel tiago andre ricardo nuno bruno marco hugo diogo goncalo francisco duarte tomas martim afonso rodrigo guilherme gustavo vasco david daniel rafael gabriel samuel simao henrique fernando jorge mario sergio vitor filipe alexandre eduardo joaquim domingos ines beatriz mariana matilde leonor carolina sofia marta sara rita joana catarina raquel patricia andreia claudia sandra susana teresa isabel helena cristina paula fatima rosa lurdes graca conceicao fernanda luisa silvia monica vera diana daniela filipa margarida madalena francisca alice clara laura lara eva julia camila bianca silva santos ferreira pereira oliveira costa rodrigues martins sousa fernandes goncalves gomes lopes marques alves almeida ribeiro pinto carvalho teixeira moreira correia mendes nunes soares vieira monteiro cardoso rocha neves coelho cruz cunha pires ramos reis simoes antunes matos fonseca machado araujo barbosa tavares lourenco castro figueiredo azevedo freitas esteves batista guerreiro dias deus senhor senhora'.split(' '));
const PLAIN = new Set('hoje ontem amanha segunda terca quarta quinta sexta sabado domingo janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro lusorae portugal deus obrigado obrigada bom boa quem que como onde quando ola parabens alguem nao sim isto eu tu nos voces eles elas'.split(' '));
const NAMED = /(?<![.!?…:"«»\n\r]\s*)(?<=[\p{L}\p{N},;)]\s)(\p{Lu}[\p{L}\p{N}'’-]{2,}(?:\s(?:d[eoa]s?\s)?\p{Lu}[\p{L}\p{N}'’-]{1,}){0,3})/gu;
/** Os nomes próprios escritos a meio de uma frase (festas, terras, equipas, filmes), sem nomes de pessoas. */
export function named(text: string): { key: string; label: string }[] {
  const out = new Map<string, string>(); for (const m of text.replace(/[#@]\S+|https?:\/\/\S+/g, '. ').matchAll(NAMED)) { const label = m[1]!, key = fold(label), all = key.split(' ').filter((w) => !/^d[eoa]s?$/.test(w)), holy = /^(sao|santo|santa) /.test(key); if (label === label.toUpperCase() && label.length > 5) continue; if (all.length === 1 && PLAIN.has(key)) continue; if (!holy && all.some((w) => PEOPLE.has(w))) continue; out.set(key.replace(/[^\p{L}\p{N}]+/gu, '_'), label); } return [...out].map(([key, label]) => ({ key, label }));
}
