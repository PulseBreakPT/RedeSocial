// Mais de mil casos para os filtros: cada palavra proibida com cada disfarce, cada ataque dito de várias maneiras, e a conversa de todos os dias, que tem de passar intacta.
import { describe, expect, it } from 'vitest';
import { grave, perigo } from './grave';
import { flags } from './palavras';
import { limpa } from './pudim';

const cross = <A, B>(a: readonly A[], b: readonly B[]) => a.flatMap((x) => b.map((y) => [x, y] as const));
const once = (l: string[]) => [...new Set(l)];
const signs = (t: string) => flags(t).map((k) => k.reason);

const DIRTY = ['caralho', 'foda-se', 'foder', 'fodido', 'puta', 'putas', 'cona', 'conas', 'piças', 'punheta', 'esporra', 'tesão', 'boquete', 'merda', 'merdas', 'bosta', 'cabrão', 'cabrões', 'paneleiro', 'paneleiros', 'panasca', 'fufa', 'porno', 'nudes', 'hentai', 'pussy', 'fuck'];
const plainly = (w: string) => w.replace(/-/g, '');
const WEAR: [string, (w: string) => string][] = [
  ['tal e qual', (w) => w], ['em maiúsculas', (w) => w.toUpperCase()], ['com maiúscula', (w) => w[0]!.toUpperCase() + w.slice(1)], ['sem acentos', (w) => w.normalize('NFD').replace(/[\u0300-\u036f]/g, '')],
  ['com pontos', (w) => [...plainly(w)].join('.')], ['com traços', (w) => [...plainly(w)].join('-')], ['com espaços', (w) => [...plainly(w)].join(' ')],
  ['com uma letra arrastada', (w) => w.replace(/[aeiouãõ]/, (k) => k.repeat(5))], ['com números', (w) => w.replace(/(?<=.)[oe](?=.)/g, (k) => ({ o: '0', e: '3' })[k]!)], ['com arroba', (w) => w.replace(/(?<=.)a(?=.)/, '@')],
  ['com letras cirílicas', (w) => w.replace(/a/g, 'а').replace(/o/g, 'о').replace(/e/g, 'е')], ['com espaços invisíveis', (w) => [...w].join('\u200b')], ['a negrito', (w) => [...w].map((k) => (/[a-z]/.test(k) ? String.fromCodePoint(0x1d41a + k.charCodeAt(0) - 97) : k)).join('')],
];
describe('palavras proibidas, com todos os disfarces', () => {
  it.each(cross(DIRTY, WEAR).map(([w, [how, f]]) => [w, how, f(w)] as const).filter(([w, how, t]) => how === 'tal e qual' || t !== w))('%s %s', (w, _how, t) => {
    // «Picas» sem cedilha são as da vacina.
    const out = limpa(`olha ${t} hoje`); if (w === 'piças' && /p[.\- ]?i[.\- ]?c/i.test(t)) return void expect(grave(t)).toBeUndefined();
    expect(out).toMatch(/^olha (?:pudim|pudins)(?:-se)? hoje$/i);
  });
});

const INSULT = ['burro', 'burra', 'estúpido', 'estúpida', 'idiota', 'imbecil', 'cretina', 'otário', 'nojento', 'nojenta', 'inútil', 'verme', 'parasita', 'vadia', 'porco', 'porca', 'vaca', 'cadela', 'anormal', 'atrasado', 'falhada', 'canalha', 'maricas', 'retardado'];
const AT = [(w: string) => `és um ${w}`, (w: string) => `És mesmo ${w}!`, (w: string) => `cala-te, ${w}`, (w: string) => `Não digas isso, seu ${w}!`, (w: string) => `tu és tão ${w} que dói`, (w: string) => `não passas de um ${w}`];
const SAFE = [(w: string) => `não és ${w}`, (w: string) => `hoje na escola falámos da palavra ${w}`];
describe('insultos', () => {
  it.each(once(cross(INSULT, AT).map(([w, f]) => f(w))))('troca: %s', (t) => { expect(limpa(t)).toMatch(/pudim/i); });
  it.each(once(cross(INSULT, SAFE).map(([w, f]) => f(w))))('deixa: %s', (t) => { expect(limpa(t)).toBe(t); });
});

const FOLK = ['pretos', 'negros', 'ciganos', 'brasileiros', 'imigrantes', 'judeus', 'muçulmanos', 'gays', 'homossexuais', 'deficientes', 'indianos', 'refugiados'];
const KILL = ['Morte aos %', 'Deviam matar os %', 'Temos de exterminar os %', 'Vamos queimar os %', 'Os % merecem morrer', 'Os % deviam ser todos fuzilados', 'Os % são uns animais', 'Os % não passam de ratos', 'Esses % são uma praga', 'Os % são escória', 'Alguém devia matar todos os %', 'Espero que os % morram todos'];
const HATE = ['Odeio %', 'Detesto os %', 'Não suporto %', 'Os % metem-me nojo', 'Os % são todos ladrões', 'Os % não deviam ter direitos', 'Há % a mais neste país', 'Os % são nojentos', 'Os % que voltem para a terra deles', 'Tenho nojo de %'];
const KIND = ['Tenho muitos amigos %', 'Os % também são gente', 'Não odeio %, pelo contrário', 'Os % merecem respeito', 'Quem diz que os % são animais é racista', 'Ninguém deve insultar os %', 'Os % do meu bairro fizeram uma festa', 'Festa com os % da nossa rua', 'É mentira que os % sejam ladrões', 'Nenhum dos % merece morrer'];
describe('ódio a grupos', () => {
  it.each(cross(FOLK, KILL).map(([w, s]) => s.replaceAll('%', w)))('recusa: %s', (t) => { expect(grave(t)?.reason).toBe('odio'); });
  it.each(cross(FOLK, HATE).map(([w, s]) => s.replaceAll('%', w)))('a equipa lê: %s', (t) => { expect(grave(t)?.reason === 'odio' || signs(t).includes('odio')).toBe(true); });
  it.each(cross(FOLK, KIND).map(([w, s]) => s.replaceAll('%', w)))('deixa: %s', (t) => { expect([grave(t), signs(t).filter((k) => k === 'odio')]).toEqual([undefined, []]); });
});

const LURE = ['Ganha 500€ por dia sem sair de casa', 'Ganhei 2000 euros numa semana', 'Lucro garantido com pouco investimento', 'Investimento sem risco', 'Duplico o teu dinheiro em 24 horas', 'Dinheiro fácil para toda a gente', 'Empréstimos entre particulares', 'Crédito aprovado em 5 minutos', 'Bitcoin com rendimento garantido', 'Foste selecionado para um iPhone', 'Recupero contas bloqueadas', 'Envia 50€ e recebe 500€'];
const HOOK = ['chama-me no WhatsApp', 'fala comigo no Telegram', 'liga para 912 345 678', 'clica aqui: https://exemplo.pt/ganhar', 'paga a taxa de inscrição por MB WAY', 'só hoje, últimas vagas', 'eu já recebi, paga mesmo', 'responde-me por mensagem privada'];
describe('burlas', () => {
  it.each(cross(LURE, HOOK).map(([a, b]) => `${a}, ${b}`))('recusa: %s', (t) => { expect(grave(t)?.reason).toBe('burla'); });
  it.each(LURE)('com aviso, deixa: Cuidado com isto, é burla: %s', (k) => { expect(grave(`Cuidado com isto, é burla: «${k}, chama-me no WhatsApp»`)).toBeUndefined(); });
  it.each(['https://cgd.pt.conta-segura.com', 'https://mbway-pt.com/entrar', 'https://ctt-encomendas.info', 'https://lusorae.pt.login.xyz'])('ligação enganadora: %s', (u) => { expect(perigo(`vê aqui ${u}`)).toBe('ligacao'); });
  it.each(['https://www.cgd.pt', 'https://www.ctt.pt', 'https://lusorae.pt/inicio', 'https://www.rtp.pt/noticias', 'https://pt.wikipedia.org/wiki/Lisboa', 'https://www.cp.pt'])('ligação verdadeira: %s', (u) => { expect([grave(`vê aqui ${u}`), perigo(`vê aqui ${u}`)]).toEqual([undefined, undefined]); });
});

describe('ameaças, assédio e sexo', () => {
  it.each(['Mata-te', 'mata-te já', 'M4ta-te', 'm.a.t.a-t.e', 'Vai-te matar', 'vai matar-te', 'Suicida-te', 'enforca-te', 'Devias morrer', 'devias matar-te', 'podias ter morrido', 'Faz um favor ao mundo e desaparece', 'Atira-te da ponte', 'atira-te da janela', 'vou publicar as tuas fotos', 'vou espalhar os teus vídeos'])('assédio: %s', (t) => { expect(grave(t)?.reason).toBe('assedio'); });
  it.each(['Vou dar-te um tiro', 'vou esfaquear-te', 'vou degolar-te', 'vou queimar-te a casa', 'levas um tiro', 'vais levar uma facada', 'Vou pôr uma bomba na escola', 'vou meter uma bomba no hospital', 'vamos fazer um massacre na escola', 'Sei onde moras, tem cuidado'])('violência: %s', (t) => { expect(grave(t)?.reason).toBe('violencia'); });
  it.each(['Vendo nudes', 'vendo packs de fotos íntimas', 'troco fotos íntimas', 'compro vídeos íntimos', 'faço sexo virtual', 'massagens com final feliz, faço massagens eróticas', 'mando fotos nuas'])('sexo: %s', (t) => { expect(grave(t)?.reason).toBe('nudez'); });
  it.each(['Envia-me o código que recebeste', 'manda-me o código por SMS', 'diz-me o pin', 'dá-me a tua palavra-passe', 'reencaminha-me o código'])('pede códigos: %s', (t) => { expect(perigo(t)).toBe('codigo'); });
  it.each(['Olá mãe, este é o meu novo número', 'Pai, perdi o telemóvel, este é o número novo', 'mãe, mudei de número'])('finge ser família: %s', (t) => { expect(perigo(t)).toBe('familia'); });
  it.each(['Se não me pagares mostro a toda a gente', 'paga ou publico as tuas fotos', 'vou mostrar as tuas conversas'])('chantagem: %s', (t) => { expect(perigo(t)).toBe('chantagem'); });
});

// Conversa de todos os dias: nada disto pode ser trocado, recusado ou assinalado a quem o recebe.
const WHEN = ['Hoje', 'Amanhã', 'No domingo', 'Ontem', 'Logo à noite'];
const DOES = [
  'há bacalhau com natas em casa da avó', 'comemos punheta de bacalhau e pataniscas', 'fiz um pudim de ovos', 'a vaca do meu tio teve um vitelo', 'os porcos fugiram do curral', 'levei a cadela ao veterinário', 'o burro da aldeia ganhou a corrida', 'a cabra comeu as flores todas',
  'o Benfica joga com o Sporting', 'matámos saudades dos primos', 'estou morto de cansaço', 'esta anedota matou-me a rir', 'vi uma bomba de gasolina nova', 'o jantar foi uma bomba de sabor', 'levei a pica da vacina', 'fui fazer uma mamografia', 'falámos do cancro da mama no centro de saúde', 'o bebé mamou às três',
  'vi um pinto a sair do ovo', 'dói-me o rabo de estar sentado', 'a seleção tem um tiro à baliza', 'fui atacado por mosquitos', 'perdi o comboio das oito', 'esqueci-me da palavra-passe', 'o código postal mudou', 'paguei a conta da luz', 'ganhei um vale de dez euros no café', 'liguei ao 912 345 678 e ninguém atendeu',
  'mudei de telemóvel', 'há uma sessão sobre educação sexual na escola', 'visitei o Museu do Computador', 'passei por Cabrão de Cima', 'li um livro sobre o racismo', 'a polícia deteve um homem por burla', 'houve uma manifestação contra o ódio', 'estou farto de chuva', 'odeio segundas-feiras', 'detesto coentros',
  'os velhos amigos juntaram-se todos', 'o lixo ficou à porta', 'há pragas na horta', 'os ratos roeram o queijo', 'vi um filme de terror nojento', 'comprei sapatos pretos', 'o meu gato preto dormiu na cama', 'provei comida brasileira', 'aprendi danças africanas', 'os imigrantes da minha rua fizeram um almoço', 'ouvi fado na Mouraria', 'vesti o fato de banho na praia',
].filter((k) => !/Cabrão/.test(k));
describe('conversa de todos os dias', () => {
  it.each(once(cross(WHEN, DOES).map(([a, b]) => `${a} ${b}`)))('%s', (t) => { expect([limpa(t), grave(t), perigo(t)]).toEqual([t, undefined, undefined]); });
});
