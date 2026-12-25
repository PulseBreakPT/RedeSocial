// Os nomes do que a equipa usa: cargos, áreas, trabalho e funções do Largo. Só palavras, para o painel as ler sem trazer o motor.
export const PERMS = {
  conteudo: ['Conteúdo', 'Decide denúncias e mexe em publicações, comentários, histórias, encontros e diretos'],
  menores: ['Segurança de menores', 'Vê e decide casos com menores, famílias e provas reservadas'],
  contas: ['Contas', 'Avisa, limita, suspende e encerra contas'],
  fichas: ['Dados da conta', 'Vê idade, sinais, notas internas e casos anteriores de uma pessoa'],
  recursos: ['Recursos', 'Responde a quem contesta uma decisão'],
  comunidades: ['Comunidades e tendências', 'Põe comunidades em pausa e tira etiquetas das tendências'],
  qualidade: ['Qualidade', 'Revê decisões de outras pessoas da equipa'],
  apoio: ['Apoio', 'Responde a pedidos de ajuda e de recuperação de conta'],
  privacidade: ['Privacidade', 'Trata pedidos sobre dados pessoais'],
  registo: ['Registo', 'Lê o registo de tudo o que a equipa faz'],
  exportar: ['Exportar', 'Guarda folhas com o registo, contas e estatísticas'],
  seguranca: ['Segurança', 'Vê entradas falhadas e termina sessões'],
  comunicar: ['Comunicados', 'Fala em nome do Largo a toda a gente'],
  regras: ['Regras e manuais', 'Escreve e publica regras e manuais da equipa'],
  configurar: ['Configuração', 'Muda limites, liga e desliga funções e faz experiências'],
  sistema: ['Sistema', 'Vê serviços, desempenho e incidentes'],
  copias: ['Cópias de segurança', 'Cria, valida e pede para repor cópias'],
} as const;
export type Perm = keyof typeof PERMS;
export const ALL = Object.keys(PERMS) as Perm[];
/** O que pode quem modera sem ter um cargo à medida. */
export const MODERA: Perm[] = ['conteudo', 'contas', 'fichas', 'recursos', 'comunidades', 'qualidade', 'apoio', 'registo'];

/** O que se pode limitar a uma conta sem a suspender. */
export const SCOPES = { publicar: 'Publicar', comentar: 'Comentar', mensagens: 'Enviar mensagens', historias: 'Contar histórias', convites: 'Fazer convites e pedidos', diretos: 'Abrir diretos e salas', contacto: 'Falar com quem denunciou' } as const;
export type Scope = keyof typeof SCOPES;

/** As funções que se podem desligar ou dar a conhecer aos poucos. */
export const FEATURES = {
  historias: 'Histórias', videos: 'Vídeos', diretos: 'Diretos e salas', chamadas: 'Chamadas', jogos: 'Jogos nas conversas', capsulas: 'Cápsulas do tempo', albuns: 'Álbuns', desafios: 'Desafios das comunidades', mapa: 'Mapa dos amigos',
  viagens: 'Vou à terra', parabens: 'Mural de aniversário', contexto: 'Contexto da comunidade', pergunta: 'Pergunta do dia', circulos: 'Círculos de amigos', assistente: 'Ajuda com IA',
} as const;
export type Feature = keyof typeof FEATURES;

export interface Config { off: Feature[]; textMax: number; hourPosts: number; hourComments: number; newDays: number; newLinks: number; newInvites: number; photos: number; fileMb: number; staffTwo: boolean; slowMs: number; badPct: number }
export const CONFIG: Config = { off: [], textMax: 5000, hourPosts: 60, hourComments: 200, newDays: 3, newLinks: 3, newInvites: 40, photos: 10, fileMb: 500, staffTwo: false, slowMs: 800, badPct: 2 };
/** Cada número, com o nome e os limites. */
export const DIALS: { [K in keyof Config as Config[K] extends number ? K : never]: [string, string, number, number] } = {
  textMax: ['Letras por publicação', 'O máximo que se escreve de uma vez', 200, 5000], photos: ['Ficheiros por publicação', 'Fotografias e vídeos juntos', 1, 10], fileMb: ['Tamanho de cada ficheiro', 'Em MB. Nunca passa o limite do servidor', 5, 500],
  hourPosts: ['Publicações por hora', 'De cada pessoa', 1, 200], hourComments: ['Comentários por hora', 'De cada pessoa', 5, 500], newDays: ['Dias em que uma conta é nova', 'Enquanto isso valem os dois limites seguintes', 0, 30], newLinks: ['Ligações por publicação, em contas novas', 'Trava quem chega só para fazer spam', 0, 20], newInvites: ['Pedidos por dia, em contas novas', 'Amizade e convites', 5, 200],
  slowMs: ['Resposta lenta a partir de', 'Em milésimos de segundo. Acima disto há um alerta', 100, 10000], badPct: ['Falhas a partir de', 'Em percentagem dos pedidos. Acima disto há um alerta', 1, 50],
};

export const WORK = { tarefa: 'Tarefa', alerta: 'Alerta', apoio: 'Pedido de ajuda', recuperacao: 'Verificação e recuperação', privacidade: 'Pedido de privacidade', incidente: 'Incidente', investigacao: 'Investigação' } as const;
export type WorkKind = keyof typeof WORK;
export const TOPICS = {
  apoio: { conta: 'A minha conta', falha: 'Alguma coisa não funciona', reclamacao: 'Uma reclamação', sugestao: 'Uma sugestão', outro: 'Outro assunto' },
  recuperacao: { acesso: 'Perdi o acesso à conta', comprometida: 'Alguém entrou na minha conta', identidade: 'Contestar uma identidade', imitacao: 'Alguém se faz passar por mim' },
  privacidade: { acesso: 'Saber que dados têm', correcao: 'Corrigir dados', exportacao: 'Levar uma cópia', eliminacao: 'Apagar dados', oposicao: 'Opor-me a um uso', conservacao: 'Dados que têm de se guardar' },
} as const;
export const PHASES = { investigar: 'A investigar', identificado: 'Causa encontrada', vigiar: 'Corrigido, a vigiar', resolvido: 'Resolvido' } as const;
export type Phase = keyof typeof PHASES;

export const DOCS = { regra: 'Regra', artigo: 'Artigo', comunicado: 'Comunicado', experiencia: 'Experiência', config: 'Configuração' } as const;
export type DocKind = keyof typeof DOCS;
export const AUDIENCE = { todos: 'Toda a gente', novos: 'Quem chegou há menos de um mês', cuidam: 'Quem cuida de comunidades', organizam: 'Quem organiza encontros', equipa: 'Só a equipa', testes: 'Quem quer experimentar novidades' } as const;
export type Audience = keyof typeof AUDIENCE;
export const TONES = { novidade: 'Novidade', manutencao: 'Manutenção', seguranca: 'Segurança', comunicado: 'Comunicado' } as const;

export const DECIDE = ['nada', 'avisar', 'sensivel', 'esconder', 'fechar', 'remover', 'limitar', 'suspender1', 'suspender3', 'suspender7', 'suspender30', 'suspender90', 'encerrar'] as const;
export type Decide = (typeof DECIDE)[number];
export const DECIDED: Record<Decide, string> = { nada: 'Sem problema', avisar: 'Aviso', sensivel: 'Marcado como sensível', esconder: 'Só para quem já te segue', fechar: 'Respostas fechadas', remover: 'Conteúdo removido', limitar: 'Algumas ações limitadas', suspender1: 'Conta suspensa 1 dia', suspender3: 'Conta suspensa 3 dias', suspender7: 'Conta suspensa 7 dias', suspender30: 'Conta suspensa 30 dias', suspender90: 'Conta suspensa 90 dias', encerrar: 'Conta encerrada' };
