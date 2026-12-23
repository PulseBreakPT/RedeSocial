// Dados fictícios para a demonstração. Os tempos são minutos antes da primeira visita.
import type { Audience, Delivery, NoticeKind } from './types';

export interface RawPerson { id: string; name: string; bio: string; work?: string; city?: string; photo?: string; tone: number; online: boolean; seen: number }
export interface RawComment { id: string; author: string; text: string; at: number; likes: number; liked?: boolean }
export interface RawPost {
  id: string; author: string; group?: string; at: number; text: string; photo?: string; audience: Audience;
  poll?: { options: { id: string; label: string; votes: number }[]; mine?: string };
  likes: number; liked?: boolean; saved?: boolean; comments: RawComment[];
}
export interface RawStory { id: string; author: string; text: string; tone: number; at: number; seen?: boolean }
export interface RawMessage { id: string; from: string; text: string; photo?: string; at: number; status: Delivery; liked?: boolean }
export interface RawChat { id: string; name?: string; people: string[]; messages: RawMessage[]; unread: number }
export interface RawNotice { id: string; kind: NoticeKind; who: string; text: string; at: number; read: boolean; href: string }

export interface DB {
  me: string | null;
  people: Record<string, RawPerson>;
  friends: Record<string, 'amigo' | 'recebido' | 'enviado'>;
  groups: Record<string, { id: string; name: string; about: string; members: number; joined: boolean; tone: number }>;
  posts: RawPost[]; stories: RawStory[]; chats: RawChat[]; notices: RawNotice[];
}

export function seed(now: number): DB {
  const t = (min: number) => now - min * 60000;
  let n = 0;
  const id = (p: string) => `${p}${++n}`;
  const person = (pid: string, name: string, bio: string, work: string, city: string, tone: number, online: boolean, seen = 0): RawPerson =>
    ({ id: pid, name, bio, work, city, tone, online, seen: t(seen) });
  const cm = (author: string, min: number, text: string, likes = 0): RawComment => ({ id: id('c'), author, text, at: t(min), likes });
  const post = (author: string, min: number, text: string, likes: number, comments: RawComment[] = [], extra: Partial<RawPost> = {}): RawPost =>
    ({ id: id('p'), author, at: t(min), text, likes, comments, audience: 'publico', ...extra });
  const msg = (from: string, min: number, text: string, status: Delivery = 'lida'): RawMessage => ({ id: id('m'), from, text, at: t(min), status });

  const people = [
    person('ines', 'Inês Valadares', 'Projeto casas pequenas. Corro devagar.', 'Arquiteta', 'Porto', 4, true),
    person('tomas', 'Tomás Quintela', 'Trabalho com dados, cozinho ao domingo.', 'Analista de dados', 'Coimbra', 1, true),
    person('amelia', 'Amélia Rocha', 'Quarenta anos a ensinar Português. Agora leio o que quero.', 'Professora aposentada', 'Évora', 5, false, 42),
    person('rui', 'Rui Barroso', 'Som, cabos e concertos pequenos.', 'Técnico de som', 'Braga', 2, true),
    person('leonor', 'Leonor Pratas', 'Pão de massa-mãe e madrugadas.', 'Padeira', 'Setúbal', 3, false, 180),
    person('yara', 'Yara Monteiro', 'Escrevo código e legendas longas.', 'Programadora', 'Lisboa', 0, true),
    person('duarte', 'Duarte Falcão', 'Bicicleta para tudo.', 'Enfermeiro', 'Aveiro', 2, false, 15),
    person('beatriz', 'Beatriz Sá', 'Tradução, chá e listas.', 'Tradutora', 'Faro', 4, true),
    person('kilu', 'Kiluanje Neto', 'Futebol de rua à terça.', 'Treinador', 'Amadora', 1, false, 60),
    person('marta', 'Marta Figueira', 'Horta comunitária, sábados às nove.', 'Agrónoma', 'Leiria', 3, false, 300),
    person('sofia', 'Sofia Arrais', 'Guardo bilhetes de comboio.', 'Jornalista', 'Lisboa', 5, true),
    person('vasco', 'Vasco Teles', 'Restauro rádios antigos.', 'Eletricista', 'Viseu', 0, false, 900),
  ];

  const g = (gid: string, name: string, about: string, members: number, joined: boolean, tone: number) => ({ id: gid, name, about, members, joined, tone });
  const groups = [
    g('horta', 'Horta do Bairro', 'Turnos de rega, sementes para troca e o que está pronto a colher.', 84, true, 1),
    g('codigo', 'Código às Claras', 'Dúvidas de programação sem perguntas parvas.', 1260, true, 0),
    g('corrida', 'Correr Devagar', 'Treinos leves, sem cronómetro.', 312, true, 3),
    g('livros', 'Clube do Livro Curto', 'Um livro por mês, nunca com mais de 200 páginas.', 147, false, 4),
    g('comboios', 'Viajar de Comboio', 'Rotas, horários e janelas do lado certo.', 2045, false, 2),
    g('panela', 'Panela Ao Lume', 'Receitas que funcionam num dia de semana.', 938, false, 5),
  ];

  const posts = [
    post('ines', 14, 'Entreguei hoje o projeto da casa de 38 m². O truque foi desistir do corredor.', 46, [
      cm('tomas', 11, 'Queremos ver a planta!', 3), cm('amelia', 6, 'Nunca percebi para que servem os corredores, a não ser para guardar guarda-chuvas.', 12)]),
    post('yara', 52, 'Passei a tarde a corrigir um erro que afinal era um espaço a mais.\n\nUm. Espaço. A mais.', 118, [
      cm('tomas', 48, 'Os meus sentimentos.', 9), cm('rui', 30, 'No som é igual: é sempre o cabo.', 21)], { group: 'codigo' }),
    post('marta', 95, 'Que dia dá mais jeito para plantar as favas?', 17, [cm('leonor', 80, 'Domingo levo pão.', 6)], {
      group: 'horta', poll: { options: [{ id: 'a', label: 'Sábado de manhã', votes: 19 }, { id: 'b', label: 'Domingo de manhã', votes: 11 }, { id: 'c', label: 'Domingo à tarde', votes: 6 }] } }),
    post('rui', 170, 'Concerto na sexta, sala para sessenta pessoas, sem lugares marcados. Se vierem, digam-me: há três bilhetes na porta.', 33, [
      cm('sofia', 150, 'Fico com um, se ainda houver.', 1)], { audience: 'amigos' }),
    post('leonor', 260, 'Quatro da manhã, forno quente, rádio baixinho. É a melhor hora do dia e ninguém me convence do contrário.', 87),
    post('duarte', 340, 'Vinte e duas subidas esta semana de bicicleta para o hospital. As pernas já não se queixam, só negoceiam.', 58, [
      cm('ines', 320, 'Vou roubar essa frase.', 8)]),
    post('beatriz', 430, 'Alguém tem uma palavra portuguesa para "serendipity" que não seja "serendipidade"?', 41, [
      cm('amelia', 415, 'Acaso feliz. Duas palavras, mas chegam.', 34), cm('yara', 400, 'Achado?', 5)]),
    post('kilu', 540, 'Treino de terça passa para as 19h30 por causa da iluminação do campo. Tragam água e um amigo.', 22, [], { audience: 'amigos' }),
    post('sofia', 700, 'Linha do Douro, janela do lado direito a subir. Se só puderem fazer uma viagem de comboio este ano, é esta.', 134, [
      cm('vasco', 660, 'Confirmo. E a descer troca-se de lado.', 11)]),
    post('tomas', 860, 'Arroz de forno para seis, ficámos quatro. Aceito voluntários para amanhã.', 29, [cm('kilu', 850, 'Presente.', 4)], { audience: 'amigos' }),
    post('yara', 1180, 'Dica rápida: antes de pedir ajuda, escreve a pergunta como se fosses explicar a outra pessoa. Metade das vezes encontras a resposta a meio.', 203, [], { group: 'codigo' }),
    post('amelia', 1460, 'Emprestei um livro em 1994. Devolveram-mo hoje, com um pedido de desculpa e um marcador novo.', 412, [
      cm('beatriz', 1440, 'Que história bonita.', 15), cm('sofia', 1400, 'Posso escrever sobre isto?', 9)]),
    post('ines', 1700, 'Seis quilómetros sem olhar para o relógio. Recomendo.', 37, [], { group: 'corrida' }),
    post('marta', 2100, 'As couves aguentaram a geada. Há para quem vier no sábado.', 45, [], { group: 'horta' }),
    post('vasco', 2600, 'Rádio de 1957 a funcionar outra vez. Era só um condensador e muita paciência.', 96),
    post('duarte', 3050, 'Turno da noite feito. Bom dia a quem acorda, boa noite a mim.', 61),
  ];

  const st = (author: string, min: number, text: string, tone: number): RawStory => ({ id: id('s'), author, text, tone, at: t(min) });
  const stories = [
    st('ines', 40, 'Hoje a maqueta ficou de pé à primeira.', 1), st('ines', 25, 'À segunda, vá.', 4),
    st('rui', 90, 'Teste de som às 18h. Se ouvirem um apito, sou eu.', 0),
    st('leonor', 200, 'Fornada das seis: centeio com nozes. Restam cinco.', 5),
    st('yara', 130, 'Regra do dia: não mexer em nada à sexta à tarde.', 2),
    st('sofia', 320, 'Comboio atrasado, livro adiantado.', 3), st('sofia', 300, 'Acabei o livro. O comboio não.', 0),
    st('kilu', 410, 'Terça, 19h30. Quem falta paga as laranjas.', 1),
  ];

  const chats: RawChat[] = [
    { id: 'ines', people: ['ines'], unread: 2, messages: [
      msg('eu', 190, 'Como correu a apresentação?'), msg('ines', 184, 'Bem! Só perguntaram pelo corredor.'), msg('eu', 183, 'O que não existe?'),
      msg('ines', 182, 'Esse mesmo.'), msg('ines', 9, 'Jantamos na quinta?'), msg('ines', 8, 'O Tomás também vem')] },
    { id: 'jantar', name: 'Jantar de quinta', people: ['ines', 'tomas', 'rui'], unread: 1, messages: [
      msg('tomas', 120, 'Eu levo o arroz de forno. Outra vez.'), msg('rui', 112, 'Ninguém se queixou da última'), msg('eu', 100, 'Eu trato da sobremesa'), msg('ines', 21, 'Às 20h em minha casa?')] },
    { id: 'yara', people: ['yara'], unread: 0, messages: [
      msg('yara', 420, 'Já viste o erro do espaço a mais?'), msg('eu', 415, 'Vi. Doeu-me a mim também.'), msg('yara', 410, 'Da próxima vez pergunto-te logo')] },
    { id: 'beatriz', people: ['beatriz'], unread: 0, messages: [msg('eu', 1500, 'Obrigado pela revisão do texto!'), msg('beatriz', 1490, 'De nada. Só mudei três vírgulas e um "aonde".')] },
    { id: 'kilu', people: ['kilu'], unread: 0, messages: [msg('kilu', 1600, 'Terça há jogo. Contamos contigo?'), msg('eu', 1580, 'Conta comigo', 'entregue')] },
    { id: 'amelia', people: ['amelia'], unread: 0, messages: [msg('amelia', 4300, 'Guardei-lhe um livro. Tem 140 páginas, não há desculpa.'), msg('eu', 4200, 'Passo aí no fim de semana!')] },
  ];

  const nt = (kind: NoticeKind, who: string, min: number, text: string, href: string, read = false): RawNotice => ({ id: id('n'), kind, who, text, at: t(min), read, href });
  return {
    me: null,
    people: Object.fromEntries(people.map((p) => [p.id, p])),
    friends: { ines: 'amigo', tomas: 'amigo', amelia: 'amigo', rui: 'amigo', yara: 'amigo', duarte: 'amigo', beatriz: 'amigo', kilu: 'amigo', leonor: 'recebido', vasco: 'recebido' },
    groups: Object.fromEntries(groups.map((x) => [x.id, x])),
    posts, stories, chats,
    notices: [
      nt('amizade', 'leonor', 33, 'enviou-te um pedido de amizade', '/amigos'),
      nt('mencao', 'marta', 95, 'abriu uma sondagem em Horta do Bairro', '/grupos/horta'),
      nt('amizade', 'vasco', 240, 'enviou-te um pedido de amizade', '/amigos'),
      nt('grupo', 'yara', 1180, 'publicou em Código às Claras', '/grupos/codigo', true),
      nt('aceite', 'beatriz', 2900, 'aceitou o teu pedido de amizade', '/perfil/beatriz', true),
    ],
  };
}

export const REPLIES = [
  'Boa! Falamos melhor logo?', 'Ahah, a sério?', 'Combinado.', 'Deixa-me ver e já te digo.', 'Concordo contigo.',
  'Isso merece um café.', 'Obrigado por avisares!', 'Conta-me mais.', 'Perfeito, fica assim.',
];
export const FIRST_COMMENTS = ['Boa publicação!', 'Gostei disto.', 'Conta mais!'];
