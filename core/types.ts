import type { Decide, DocKind, Perm, Phase, Scope, WorkKind } from './lista';
// Linhas guardadas (…Row) e vistas que saem do motor. As vistas dependem sempre de quem pergunta.
export type Quem = 'todos' | 'amigos' | 'ninguem';
export const REACTIONS = ['gosto', 'adoro', 'riso', 'uau', 'triste', 'forca'] as const;
export type Reaction = (typeof REACTIONS)[number];
export const AUDIENCES = ['publico', 'amigos', 'proximos', 'eu'] as const;
export type Audience = (typeof AUDIENCES)[number];
export type Role = 'pessoa' | 'moderador' | 'admin';
export type NoticeGroup = 'interacoes' | 'mencoes' | 'amigos' | 'grupos' | 'eventos' | 'diretos' | 'mensagens' | 'sistema';

export type Campo = 'cidade' | 'trabalho' | 'pronomes' | 'ligacoes';
export interface Settings {
  privado: boolean; verAmigos: Quem; mensagens: Quem; mencoes: Quem; comentarios: Quem; pedidos: Quem; convites: Quem;
  online: boolean; lidas: boolean; esconderGostos: boolean; mapa: 'ninguem' | 'amigos' | 'proximos'; /** Quem vê o dia e o mês em que faz anos. Em falta vale 'ninguem'. */ aniversario?: 'ninguem' | 'amigos' | 'proximos';
  palavras: string[]; sensivel: boolean; feed: 'paraTi' | 'recente'; temas: Record<string, number>;
  avisos: Record<NoticeGroup, boolean>; email: boolean; resumo: boolean; silencio?: { de: number; ate: number }; /** Nada toca nem vibra até esta hora. */ sossego?: number;
  limite: number; pausa: number; lingua: string; som: boolean; legendas: boolean; autoplay: boolean;
  /** Pessoas, publicações e encontros que não quero rever nas memórias. */ semMemorias?: string[];
  /** Aparecer com a marcação no meu perfil só depois de eu aceitar. */ marcas?: 'logo' | 'pedir'; /** Quem pode fazer duetos e usar o som dos meus vídeos. Em falta vale 'todos'. */ dueto?: Quem; /** Guardar o que vi. Em falta vale sim. */ historico?: boolean; /** Deixar que @todos me avise mesmo em conversas silenciadas. Em falta vale sim. */ todos?: boolean; /** Até quando não quero sugestões no Início. */ semSugestoes?: number; /** Quer experimentar novidades antes dos outros. */ testes?: boolean; /** Quem vê cada informação do perfil. Em falta vale 'todos'. */ campos?: Partial<Record<Campo, Quem>>; /** Quem vê quem sigo e quem me segue, em números. Em falta vale 'todos'. */ seguidores?: Quem; /** Horas ao fim das quais desaparecem as mensagens das conversas que eu começar. Em falta vale 0: ficam. */ temporarias?: number;
}
/** Frase curta que os amigos veem por cima da cara. */
export interface Note { text: string; at: number; /** Em falta dura 24 horas. */ until?: number; /** Só para amigos próximos. */ close?: boolean }
export interface UserRow {
  id: string; handle: string; name: string; bio: string; work?: string; city?: string; pronouns?: string; links: { label: string; url: string }[];
  photo?: string; cover?: string; tone: number; /** Chão de calçada escolhido para a capa. */ floor?: number; verified: boolean; role: Role; at: number; seen: number; birth: string;
  /** Dispensou a ajuda dos primeiros dias. */ settled?: boolean; /** A última ausência: desde quando e quando voltou. */ away?: { from: number; back: number };
  /** Versão dos termos que a pessoa aceitou ou de que já foi avisada. */ terms?: { v: string; at: number }; /** O que mudei no meu perfil, do mais antigo para o mais novo. Só eu vejo. */ changes?: { at: number; what: string; was: string }[];
  status: 'ativa' | 'desativada' | 'suspensa'; until?: number; settings: Settings; pinned: string[]; demo?: boolean;
  place?: { lat: number; lng: number; at: number; label?: string };
  /** Vou à terra: onde e em que dias. Só os amigos veem. */ trip?: { city: string; from: string; to: string };
  /** Frase curta por cima da cara, só para amigos e só durante um dia. */
  note?: Note;
  /** Etiquetas que a pessoa segue. */ tags?: string[]; /** Frases começadas que a pessoa acabou, para puxar conversa. */ hooks?: Hook[];
  /** Ordem escolhida para as publicações do perfil. O que for mais novo do que `at` aparece antes. */ order?: { ids: string[]; at: number };
  /** Contacto de confiança: quem pode tratar da conta se a pessoa morrer, e o que a própria quer que aconteça. */ legacy?: { who: string; then: 'memoria' | 'apagar'; at: number; /** Só chega a quem a recebe depois de a conta ficar em memória. */ letter?: string };
  /** Conta de alguém que morreu: fica visível, mas ninguém a usa. */ memorial?: { at: number; keeper?: string; tribute?: { text: string; at: number } };
}
export type EdgeKind = 'amigo' | 'pedido' | 'segue' | 'bloqueia' | 'silencia' | 'restringe' | 'proximo' | 'favorito' | 'aviso' | 'oculta' | 'aceno';
export interface Hook { q: string; a: string }
export interface EdgeRow { id: string; kind: EdgeKind; from: string; to: string; at: number; /** Silenciar ou restringir só por uns tempos. */ until?: number; /** A frase que foi com o pedido de amizade. */ note?: string }
/** Álbum a várias mãos: de um grupo de amigos ou de uma comunidade. */
export interface AlbumRow { id: string; user: string; name: string; about?: string; with: string[]; group?: string; photos: { media: MediaUse; by: string; at: number }[]; /** A fotografia da capa. Sem ela, a mais recente. */ cover?: string; at: number; last: number }
/** Cápsula do tempo: fica fechada até `open`, também para quem a fez. */
export interface CapsuleRow { id: string; user: string; title: string; with: string[]; open: number; at: number; told?: boolean; parts: { id: string; by: string; text: string; media: MediaUse[]; at: number }[] }
export interface ChallengeRow { id: string; group: string; by: string; title: string; about: string; kind: 'fotografia' | 'criatividade' | 'desporto' | 'conhecimento'; at: number; until: number; ended?: number }
export type Why = 'amigos' | 'grupos' | 'cidade' | 'interesses' | 'novo';
/** Uma novidade que se perdeu, com quem ela é. */
export interface Missed { kind: 'respostas' | 'anos' | 'publicou' | 'encontro' | 'grupo'; id: string; who: Person[]; n: number; text: string; href: string; at: number }
export interface ListRow { id: string; user: string; name: string; people: string[]; at: number }

export type MediaKind = 'foto' | 'video' | 'audio' | 'ficheiro';
export interface MediaRow { id: string; owner: string; kind: MediaKind; mime: string; name: string; size: number; w?: number; h?: number; dur?: number; ai?: boolean; at: number }
/** Edição não destrutiva: o ficheiro fica intacto e isto diz como o mostrar. */
export interface MediaUse {
  id: string; kind: MediaKind; alt?: string; name?: string; size?: number; w?: number; h?: number; dur?: number;
  filter?: string; from?: number; to?: number; captions?: { at: number; to: number; text: string }[]; tags?: { user: string; x: number; y: number }[]; /** Segundo do vídeo que faz de capa. */ cover?: number;
}
export interface Poll { options: { id: string; label: string }[]; until?: number; multi?: boolean; /** Vê-se quem escolheu o quê. */ open?: boolean; /** Já se avisou que terminou. */ told?: boolean }
export interface LinkCard { url: string; title: string; text?: string; site: string }
/** Vídeo feito só de palavras: o ecrã anima cada frase ao ritmo da música. */
export const WORD_STYLES = ['corte', 'subida', 'eco', 'palavra', 'salto'] as const;
export interface Words { lines: string[]; tone: number; style: (typeof WORD_STYLES)[number] }

export interface PostRow {
  id: string; author: string; at: number; created: number; text: string; audience: Audience; status: 'publicado' | 'agendado' | 'rascunho' | 'arquivado' | 'pendente' | 'removido';
  group?: string; /** Desafio da comunidade a que responde. */ challenge?: string; media: MediaUse[]; poll?: Poll; link?: LinkCard; event?: string; question?: boolean; /** Resposta à pergunta que toda a gente recebeu nesse dia. */ daily?: { day: string; text: string }; place?: string; words?: Words; music?: string;
  short?: boolean; tagged: string[]; co: string[]; coAsked: string[]; quote?: string; repost?: string; edits: { at: number; text: string }[];
  comments: Quem | 'mencionados'; /** A moderação deixou-a só para quem já segue ou é amigo. */ low?: boolean; /** A moderação fechou as respostas. */ lock?: boolean; hideCounts?: boolean; ai?: boolean; sensitive?: boolean; /** O que está tapado, nas palavras de quem publicou. */ warn?: string; /** Pessoas que não a veem, mesmo cabendo na audiência. */ but?: string[]; /** Marcados que ainda não quiseram aparecer com isto no perfil. */ tagAsked?: string[]; /** Comentário que respondeu à pergunta. */ answer?: string; pinned?: boolean; lang?: string; reason?: string; views: number;
  /** Continuação de um fio: `id` é a primeira publicação e `n` o lugar nele. */ chain?: { id: string; n: number };
  /** Vídeo ao lado do qual este se mostra. */ duet?: string; /** Vídeo de onde vem o som. */ sound?: string;
}
export interface CommentRow { id: string; post: string; parent?: string; /** A resposta a que se respondeu, quando não é o primeiro comentário. */ reply?: string; author: string; text: string; media?: MediaUse; gif?: Words; at: number; edited?: number; /** O que dizia antes de cada correção. */ was?: { at: number; text: string }[]; pinned?: boolean; hidden?: boolean }
export interface ReactionRow { id: string; target: string; user: string; kind: Reaction; at: number }
export interface VoteRow { id: string; target: string; user: string; options: string[]; at: number }
export interface SaveRow { id: string; user: string; post: string; box?: string; at: number; /** Hora a que pediu para se lembrar disto. */ remind?: number; /** Nota só minha. */ note?: string }
export interface BoxRow { id: string; user: string; name: string; at: number; shared: string[]; /** A publicação que escolhi para a capa. */ cover?: string }
export interface ViewRow { id: string; post: string; user: string; at: number; ms: number; /** Última vez. */ last?: number; /** Fora do histórico, mas conta como vista. */ off?: boolean }
export interface HideRow { id: string; user: string; target: string; at: number }
/** Marcas pessoais: guardar, pôr à frente, calar ou pedir que me lembrem. */
export const MARKS = ['evento', 'lembraEvento', 'grupo', 'verGrupo', 'semGrupo', 'calaGrupo', 'canal', 'pessoa', 'lembraAnos', 'som', 'semTendencia', 'momento', 'responder', 'direto'] as const;
export type MarkKind = (typeof MARKS)[number];
export interface MarkRow { id: string; user: string; kind: MarkKind; target: string; at: number; /** Hora do lembrete. */ when?: number }
export const LIVE_TOPICS = ['conversa', 'musica', 'cozinha', 'desporto', 'jogos', 'passeio', 'artes'] as const;
export type LiveTopic = (typeof LIVE_TOPICS)[number];
/** Um direto marcado para mais tarde. */
export interface LiveRow { id: string; host: string; title: string; at: number; audience: 'publico' | 'amigos'; group?: string; topic?: LiveTopic }
export interface SignalRow { id: string; authors: Record<string, number>; topics: Record<string, number>; at: number }

export const STICKERS = ['texto', 'sondagem', 'quiz', 'pergunta', 'resposta', 'escala', 'contagem', 'junta', 'link', 'mencao', 'local', 'tema', 'hora', 'musica', 'gif', 'foto', 'emoji', 'tempo'] as const;
export type StickerKind = (typeof STICKERS)[number];
/** Tudo o que se pousa numa história. `x` e `y` são o centro, de 0 a 1; as medidas contam-se pela largura da tela, para ficar igual em qualquer ecrã. */
export interface Sticker {
  id: string; kind: StickerKind; text: string; options?: string[]; at?: number; url?: string; y: number; x?: number; size?: number; turn?: number; /** Estilo, que muda a cada toque. */ skin?: number;
  /** Quiz: a opção certa. Só se conhece depois de responder. */ right?: number; /** Escala: o que se arrasta. */ emoji?: string; /** Resposta partilhada: a pergunta. */ note?: string; gif?: Words; media?: MediaUse;
  /** Junta o teu: o primeiro autocolante desta corrente. */ chain?: string;
  font?: number; color?: string; back?: 0 | 1 | 2 | 3; align?: 'esquerda' | 'centro' | 'direita'; /** Entrada do texto. */ move?: number;
}
export const PENS = ['caneta', 'seta', 'marcador', 'neon', 'borracha', 'cheio'] as const;
/** Um traço. Os pontos vão seguidos, x e y, em milésimos da largura da tela. Em «cheio», que pinta tudo, `w` é a opacidade. */
export interface Stroke { pen: (typeof PENS)[number]; color: string; w: number; p: number[] }
/** Onde a fotografia ou o vídeo ficou na tela. */
export interface Frame { x: number; y: number; size: number; turn: number; flip?: boolean }
export interface StoryRow {
  id: string; author: string; at: number; until: number; text: string; tone: number; media?: MediaUse; stickers: Sticker[]; music?: string; frame?: Frame; /** Cores por trás da fotografia, de cima para baixo. */ back?: string[]; ink?: Stroke[]; edited?: boolean;
  audience: 'publico' | 'amigos' | 'proximos'; once?: boolean; removed?: boolean; ai?: boolean; /** Segundos no ecrã. */ secs?: number; /** Quem não vê, mesmo que pudesse. */ but?: string[];
}
export interface StoryViewRow { id: string; story: string; user: string; at: number; reaction?: Reaction; answers: Record<string, string> }
export interface HighlightRow { id: string; user: string; name: string; stories: string[]; at: number; /** A história que faz de capa. */ cover?: string }

export type ChatKind = 'privada' | 'conversa' | 'canal' | 'voz' | 'difusao';
export interface ChatRow {
  id: string; kind: ChatKind; name?: string; about?: string; photo?: string; tone: number; group?: string; owner: string; admins: string[]; at: number; last: number;
  pinned: string[]; vanish: number; secret?: boolean; invite?: string; /** Até quando serve a ligação de convite. */ inviteUntil?: number; /** Quem entra pela ligação espera que o aceitem. */ ask?: boolean; asks?: string[]; /** O que qualquer participante pode fazer, e se só quem administra escreve. */ can?: ChatCan; closed?: boolean; /** Lugar do canal na lista da comunidade. */ order?: number; theme?: ChatTheme; /** A reação do toque duplo nesta conversa. */ quick?: Reaction;
}
export interface ChatCan { juntar?: boolean; fixar?: boolean; mudar?: boolean; soEquipa?: boolean }
export const THEMES = ['azulejo', 'calcada', 'mar', 'vinha', 'renda', 'cortica', 'serra', 'noite'] as const;
export type ChatTheme = (typeof THEMES)[number];
export interface ChatMemberRow {
  id: string; chat: string; user: string; state: 'ativa' | 'pedido' | 'saiu'; at: number; read: number; got: number;
  muted?: number; pinned?: boolean; archived?: boolean; locked?: boolean; nick?: string; cleared?: number; keys?: string; /** Listas minhas onde está esta conversa. */ lists?: string[];
}
export type MessageKind = 'texto' | 'voz' | 'sistema' | 'chamada' | 'local' | 'autocolante' | 'sondagem' | 'publicacao' | 'cifrada' | 'gif' | 'jogo' | 'marcada';
export const GAMES = ['galo', 'quatro', 'ppt', 'forca'] as const;
export type GameKind = (typeof GAMES)[number];
/** `board` tem um caráter por casa: '.' vazia, '0' e '1' para cada jogador. Em pedra, papel ou tesoura contam as rondas; na forca são as letras já ditas. */
export interface GameRow { kind: GameKind; players: string[]; turn: 0 | 1; board: string; line?: number[]; winner?: 0 | 1; draw?: boolean; picks?: (number | null)[]; rounds?: number[][]; /** Forca: a palavra que o primeiro jogador escolheu. */ word?: string }
export interface CallPlan { at: number; video: boolean; title: string; going: string[]; not: string[]; cancelled?: boolean; reminded?: boolean; /** Repete-se até ser desmarcada. */ every?: 'semana'; /** A seguinte já foi posta na conversa. */ next?: boolean }
export interface MessageRow {
  id: string; chat: string; from: string; at: number; kind: MessageKind; text: string; media: MediaUse[]; reply?: string; forwarded?: boolean; edited?: number; deleted?: boolean;
  poll?: Poll; place?: { lat: number; lng: number; label?: string; live?: number }; post?: string; story?: string; note?: string; until?: number; once?: boolean; opened: string[]; hiddenFor: string[]; starred: string[];
  call?: { room: string; video: boolean; secs: number; state: 'perdida' | 'recusada' | 'feita' }; due?: number; gif?: Words; game?: GameRow; plan?: CallPlan; /** O que dizia antes de cada correção. */ was?: { text: string; at: number }[]; /** Ver uma vez: a que horas cada pessoa abriu. */ openedAt?: Record<string, number>;
}

export type GroupRole = 'dono' | 'admin' | 'moderador' | 'membro';
export interface GroupRow {
  id: string; name: string; about: string; rules: string[]; topic: string; tone: number; floor?: number; photo?: string; cover?: string; privacy: 'publico' | 'privado' | 'secreto';
  /** Círculo de amigos: secreto, e só quem o criou convida. */ circle?: boolean; /** Em pausa: lê-se, mas não se escreve. */ frozen?: { at: number; by: string; why: string };
  askJoin: boolean; askPost: boolean; at: number; roles: { id: string; name: string; tone: number; /** Cada membro pode escolhê-la para si. */ open?: boolean }[]; crowd: number; /** O que se diz a quem chega. */ welcome?: string; /** O que fez quem modera, do mais antigo para o mais novo. */ log?: { at: number; by: string; do: string; who?: string }[];
}
export interface MemberRow { id: string; group: string; user: string; state: 'membro' | 'pedido' | 'convidado' | 'banido'; role: GroupRole; badge?: string; at: number; by?: string; /** Última vez que abriu a comunidade. */ seen?: number; /** Banido só até esta altura. */ until?: number }
export interface EventRow { id: string; name: string; about: string; at: number; until?: number; place: string; url?: string; group?: string; host: string; audience: 'publico' | 'amigos' | 'grupo' | 'convidados'; made: number; tone: number; cancelled?: boolean; reminded?: boolean; /** A data que tinha antes de mudar. */ was?: number; plan?: EventStep[]; cover?: string;
  /** Já se avisou de véspera. */ eve?: boolean; /** Dias à escolha, enquanto não há data certa. */ days?: EventDay[]; seats?: number; every?: Every; chat?: string;
  /** Quem mais organiza. */ co?: string[]; /** O que mudou desde que foi marcado. */ log?: { at: number; by: string; what: string }[]; /** Quem disse que já chegou. */ here?: string[]; /** Como era antes de se mudar só esta data. */ base?: { at: number; until?: number; place: string; name: string; about: string };
  bring?: { id: string; what: string; /** Quem juntou à lista. */ by: string; /** Quem leva. */ who?: string }[]; photos?: { media: MediaUse; by: string; at: number }[];
}
/** Um momento do programa, com a hora escrita como no relógio. */
export interface EventStep { at: string; what: string }
export interface EventDay { id: string; at: number }
export type Every = 'semana' | 'quinzena' | 'mes'
export interface RsvpRow { id: string; event: string; user: string; state: 'vou' | 'talvez' | 'nao' | 'convidado' | /** Está cheio: entra quando houver lugar. */ 'espera'; at: number }

export type RoomKind = 'chamada' | 'sala' | 'direto' | 'voz';
export interface RoomRow { id: string; kind: RoomKind; host: string; title: string; video: boolean; chat?: string; group?: string; audience: 'publico' | 'amigos' | 'grupo' | 'conversa'; at: number; ended?: number; /** Está a ser gravada. */ taping?: boolean; /** Segundos de espera entre comentários. */ slow?: number; /** Quem não pode comentar. */ hush?: string[]; /** Quem ajuda a tratar da sala. */ co?: string[]; record?: MediaUse; peak: number; hearts: number; /** Chamada aberta por uma ligação de convite. */ link?: string; /** O que se está a ver em conjunto. */ watch?: { post: string; playing: boolean; pos: number; at: number; by: string; /** Os vídeos que vêm a seguir. */ queue?: string[] }; /** Direto e sala: a frase que quem abriu deixou à vista. */ pin?: string }
/** Ligação permanente para uma chamada: quem a tiver pode entrar enquanto não for retirada. */
export interface CallLinkRow { id: string; user: string; title: string; video: boolean; at: number; /** Deixa de funcionar nesta altura. */ until?: number; /** Porta fechada: só entra quem já lá está. */ locked?: boolean }
export interface RoomMemberRow { id: string; room: string; user: string; role: 'anfitriao' | 'orador' | 'ouvinte'; peer: string; mic: boolean; cam: boolean; hand: boolean; /** Quando levantou a mão: fala primeiro quem pediu primeiro. */ handAt?: number; at: number }
export interface RoomLineRow { id: string; room: string; user: string; text: string; at: number; /** É uma pergunta para quem está em direto. */ ask?: boolean; done?: boolean }

export interface NoticeRow {
  id: string; user: string; kind: NoticeKind; who: string[]; key: string; at: number; read: boolean; href: string; text?: string; name?: string; /** Adiado: só volta a aparecer nesta altura. */ until?: number;
}
export type NoticeKind =
  | 'termos' | 'oficial'
  | 'gosto' | 'comentario' | 'resposta' | 'gostoComentario' | 'mencao' | 'marcado' | 'republicou' | 'citou' | 'coautor' | 'amizade' | 'aceite' | 'seguidor'
  | 'grupoConvite' | 'grupoPedido' | 'grupoAceite' | 'grupoPublicou' | 'grupoPendente' | 'evento' | 'lembrete' | 'vespera' | 'eventoMudou' | 'vaga' | 'alinhou' | 'podeNosDias' | 'terra' | 'historia' | 'direto' | 'chamada'
  | 'moderacao' | 'recurso' | 'nota' | 'tutela' | 'memoria' | 'resumo' | 'nivel' | 'publicou' | 'aniversario' | 'parabens' | 'aceno' | 'dueto' | 'somUsado' | 'chamadaMarcada' | 'confianca' | 'memorial' | 'juntou' | 'contagem' | 'escolhida' | 'sondagem' | 'guardado' | 'apresentou' | 'capsula' | 'capsulaCom' | 'album' | 'albumFotos';
export interface WishRow { id: string; to: string; from: string; year: number; text: string; at: number }
export interface Birthday { person: Person; /** MM-DD, sem ano. */ date: string; days: number; wished: boolean }
export interface Wall { open: boolean; today: boolean; wishes: { id: string; person: Person; text: string; at: number; canDelete: boolean }[] }

export interface ReportRow { id: string; by: string; target: string; what: 'publicacao' | 'comentario' | 'pessoa' | 'mensagem' | 'historia' | 'grupo' | 'evento' | 'canal' | 'direto'; /** Quem está a tratar disto. */ on?: string; /** Caso a que este se juntou. */ part?: string; due?: number; /** Limitar: o quê, até quando e, se for o contacto, com quem. */ scope?: Scope[]; until?: number; with?: string; /** Medida levantada antes do fim. */ lifted?: { at: number; by: string; why: string }; /** O que a triagem sugeriu e o que a equipa achou. */ hint?: { said: Decide; ok: boolean; right?: Decide; by: string; at: number }; /** Amostra de qualidade. */ check?: { by: string; at: number; ok: boolean; note: string }; /** Quantas vezes voltou a abrir. */ back?: number; level?: 1 | 2 | 3; /** Passou para a administração. */ up?: boolean; /** Quem decidiu da primeira vez: a segunda revisão é de outra pessoa. */ again?: string; talk?: { at: number; by: 'equipa' | 'pessoa'; text: string }[]; log?: { at: number; who: string; what: string }[]; owner: string; reason: string; note: string; proof: string; at: number; auto?: boolean; /** Denúncia de quem não tem conta: `by` é «fora». O código guarda-se cifrado; o contacto apaga-se com o tempo. */ outside?: { code: string; name?: string; email?: string }; weight: number; state: 'aberta' | 'fechada'; decision?: string; mod?: string; closed?: number }
export interface AppealRow { id: string; user: string; report: string; text: string; at: number; state: 'aberto' | 'aceite' | 'recusado'; mod?: string; answer?: string; on?: string; talk?: { at: number; by: 'equipa' | 'pessoa'; text: string }[] }
/** Pedido à moderação: pôr uma conta em memória, ou desfazer um engano. */
export interface MemorialRow { id: string; kind: 'memoria' | 'engano'; who: string; by: string; note: string; at: number; state: 'aberto' | 'aceite' | 'recusado' | 'cancelado'; mod?: string; answer?: string; closed?: number; /** Carta deixada pela pessoa ao contacto de confiança. */ letter?: { to: string; name: string; text: string } }
export interface NoteRow { id: string; post: string; author: string; text: string; source: string; at: number }
export interface GuardRow { id: string; child: string; parent: string; state: 'pedido' | 'ativa'; limit: number; from?: number; to?: number; at: number; /** Mais tempo que se pediu, em minutos. */ ask?: { mins: number; at: number }; /** Até quando se deu mais tempo, por cima do limite e do descanso. */ extra?: number }
export interface UsageRow { id: string; user: string; day: string; secs: number }
/** Nota da equipa sobre uma conta. A pessoa pode pedir para a ler: apaga-se com a conta. */
export interface StaffNoteRow { id: string; about: string; by: string; text: string; at: number }
export type Brake = 'contas' | 'publicar' | 'ficheiros' | 'diretos';
/** O que vale para o Largo inteiro: o aviso geral e o que está em pausa. */
export interface SiteRow { id: 'aviso' | Brake; text: string; by: string; at: number; until?: number; href?: string }
export interface SiteStrip { id: string; text: string; href?: string; /** Não se fecha: explica porque é que algo não funciona. */ fixed?: boolean }
export interface AuditRow { id: string; at: number; who: string; what: string; target: string; /** O que mudou, quando se pode comparar. */ was?: string; now?: string }
/** O que se sabe de quem é da equipa, além do cargo de base que está na conta. */
export interface StaffRow { id: string; cargo?: string; skill?: string; free?: 'sim' | 'ocupado' | 'ausente'; /** Acesso suspenso. */ off?: { at: number; by: string; why: string }; /** Convite por aceitar. */ invite?: { by: string; at: number; cargo?: string }; /** De turno desde. */ shift?: number }
export interface CargoRow { id: string; name: string; about: string; can: Perm[]; at: number; by: string; log: { at: number; who: string; was: Perm[]; now: Perm[] }[]; gone?: boolean }
export interface WorkLine { at: number; who: string; what: string; text?: string; /** A pessoa também lê. */ open?: boolean }
export interface WorkRow {
  id: string; kind: WorkKind; topic?: string; title: string; text: string; level: 1 | 2 | 3; state: 'aberto' | 'espera' | 'resolvido' | 'recusado'; by: string; at: number; on?: string; /** Cargo que deve tratar disto. */ area?: Perm; due?: number; /** De quem se trata. */ who?: string;
  /** Alertas iguais juntam-se por esta chave. */ key?: string; n?: number; last?: number; snooze?: number; mute?: number; links: string[]; part?: string; done?: number; log: WorkLine[]; up?: boolean;
  /** Pedido feito sem conta. */ outside?: { code: string; email?: string; handle?: string }; phase?: Phase; impact?: string; service?: string; report?: string; /** Privacidade: identidade confirmada e pedido aprovado. */ checked?: string; ok?: string; /** Reposição de uma cópia: qual. */ copy?: string;
}
export interface DocRow { id: string; kind: DocKind; title: string; text: string; state: 'rascunho' | 'agendado' | 'publicado' | 'pausa' | 'arquivado'; data: Record<string, unknown>; v: number; at: number; by: string; /** O que está à vista, enquanto se escreve a versão seguinte. */ live?: { v: number; title: string; text: string; data: Record<string, unknown>; at: number; by: string }; versions: { v: number; title: string; text: string; data: Record<string, unknown>; at: number; by: string }[]; when?: number; sent?: number; read?: Record<string, number> }
/** Prova guardada, para não se perder quando o conteúdo expira ou é apagado. */
export interface ProofRow { id: string; report?: string; what: string; target: string; owner: string; text: string; media: MediaRow[]; why: string; child: boolean; at: number; by: string; until: number }
export interface TagRow { id: string; why: string; by: string; at: number }
/** Uma hora de pedidos: só somas. */
export interface BeatRow { id: string; at: number; n: number; bad: number; ms: number; p95: number }


// ---------- vistas ----------
export type Friendship = 'eu' | 'amigo' | 'recebido' | 'enviado' | 'nenhum';
export interface Person {
  id: string; handle: string; name: string; photo?: string; tone: number; floor?: number; online: boolean; lastSeen?: number; verified: boolean; work?: string; city?: string; bio: string;
  friendship: Friendship; following: boolean; followsMe: boolean; close: boolean; mutual?: number; hasStory?: boolean; note?: Note; /** A conta está em memória. */ memorial?: boolean;
}
export interface Me extends Person {
  settings: Settings; role: Role; /** O que o meu cargo deixa fazer no painel. */ can?: Perm[]; /** Convite para a equipa. */ invited?: boolean; birth: string; age: number; minor: boolean; guard?: 'falta' | 'pedido' | 'ativa'; /** Já pedi mais tempo e espero resposta. */ asked?: boolean; limit: number; usedToday: number; blockedNow?: string; /** Recados para toda a gente. */ site?: SiteStrip[];
  links: { label: string; url: string }[]; hooks: Hook[]; pronouns?: string; cover?: string; place?: UserRow['place']; tags: string[]; ordered: boolean; /** Só numa conta em memória: o que aconteceu ao aviso de engano. */ contest?: { state: MemorialRow['state']; answer?: string };
}
export interface Profile extends Person {
  tribute?: { text: string; at: number; by?: Person }; keeper: boolean;
  birthday?: string; trip?: UserRow['trip']; hooks: Hook[]; /** Até quando está silenciada, se for só por uns tempos. */ mutedUntil?: number;
  pronouns?: string; links: { label: string; url: string }[]; cover?: string; since: number; counts: { posts: number; friends: number; /** Nulo quando a pessoa não mostra estes números. */ followers: number | null; following: number | null };
  canMessage: boolean; hidden: boolean; blocked: boolean; muted: boolean; restricted: boolean; favorite: boolean; bell: boolean; highlights: { id: string; name: string; cover?: Story }[]; badges: { id: string; name: string; why: string }[]; role: Role;
}
export interface Comment { id: string; author: Person; text: string; media?: MediaUse; gif?: Words; at: number; edited: boolean; pinned: boolean; hidden: boolean; parent?: string; /** A quem responde, dentro da mesma conversa. */ to?: { id: string; name: string }; likes: number; mine?: Reaction; canDelete: boolean; canPin: boolean; /** A resposta escolhida por quem perguntou. */ best: boolean; /** Quem publicou gostou. */ loved: boolean; replies: Comment[]; was?: { at: number; text: string }[] }
/** «Para ti» por partes: a minha gente, as minhas comunidades, quem ainda não conheço e, no fim, o que já vi ou é antigo. */
export type Part = 'gente' | 'grupos' | 'novos' | 'antes';
export interface Post {
  id: string; author: Person; co: Person[]; at: number; edited: boolean; text: string; audience: Audience; status: PostRow['status']; group?: { id: string; name: string }; /** Desafio a que responde. */ challenge?: { id: string; title: string };
  media: (MediaUse & { people?: { person: Person; x: number; y: number }[] })[]; poll?: { options: { id: string; label: string; votes: number }[]; mine: string[]; until?: number; multi: boolean; total: number; closed: boolean; open: boolean };
  link?: LinkCard; event?: EventView; question: boolean; daily?: { day: string; text: string }; place?: string; words?: Words; music?: string; short: boolean; quote?: Post | null; repostOf?: Post | null; reposts: number; reposted: boolean;
  counts: Partial<Record<Reaction, number>>; likes: number | null; mine?: Reaction; friendsWho: Person[]; saved: boolean; /** O que escrevi para mim ao guardar. */ savedNote?: string; commentCount: number; top: Comment[]; canComment: boolean; ai: boolean;
  sensitive: boolean; pinned: boolean; views: number; why: string[]; /** A parte do «Para ti» onde aparece. */ part?: Part; note?: { id: string; text: string; source: string }; canModerate: boolean; coAsked: boolean; tagAsked: boolean; warn?: string; /** Só para quem publicou: a quem se escondeu e quem está marcado. */ but?: Person[]; tagged?: Person[]; answered: boolean; /** Já lhe tinha passado pelos olhos. */ seen: boolean; remind?: number; lang?: string; reason?: string;
  /** Fio: na primeira publicação, quantas partes tem; nas seguintes, a que fio pertence e o lugar. */ chain?: { id: string; n: number; total: number };
  duet?: Post | null; canDuet: boolean; /** Só nos vídeos: de onde vem o som e quantos mais o usam. */ sound?: Sound | null;
}
export interface Sound { id: string; author: Person; original: boolean; uses: number; music?: string; media?: MediaUse }
export interface Activity { id: string; at: number; post: Post | null; reaction?: Reaction; comment?: { id: string; text: string } }
export interface GameView { kind: GameKind; players: Person[]; board: string; mine: boolean; seat?: 0 | 1; open: boolean; over: boolean; draw: boolean; winner?: 0 | 1; line: number[]; rounds: number[][]; picked: boolean[]; turn: 0 | 1; /** Forca: letras por descobrir vêm como '_'. */ word?: string; /** Forca: letras que não estão na palavra. */ missed?: string; /** Jogos ganhos por cada um, deste tipo e nesta conversa. */ score?: [number, number] }
export interface PlanView { at: number; video: boolean; title: string; going: Person[]; /** Quem disse que não pode. */ cant: Person[]; every?: 'semana'; mine?: 'vou' | 'nao'; cancelled: boolean; canCancel: boolean; soon: boolean; over: boolean }
export interface Story { id: string; at: number; until: number; text: string; tone: number; media?: MediaUse; frame?: Frame; back?: string[]; ink?: Stroke[]; /** Ainda se pode editar. */ fresh?: boolean; edited?: boolean; secs?: number; stickers: (Sticker & { mine?: string; tally?: Record<string, number>; /** Junta o teu: quem já juntou. */ faces?: Person[]; joined?: number })[]; music?: string; seen: boolean; mine?: Reaction; audience: StoryRow['audience']; once: boolean; views?: number; ai: boolean; /** Só para quem a fez. */ but?: Person[] }
export interface Reel { author: Person; stories: Story[]; seen: boolean; close: boolean }
export type Delivery = 'agendada' | 'enviada' | 'entregue' | 'lida';
export interface Message {
  id: string; from: Person; mine: boolean; at: number; kind: MessageKind; text: string; media: MediaUse[]; status: Delivery; readBy: string[]; edited: boolean; deleted: boolean; forwarded: boolean; starred: boolean; pinned: boolean;
  reply?: { id: string; name: string; text: string }; reactions: { kind: Reaction; n: number; mine: boolean }[]; poll?: Post['poll']; place?: MessageRow['place']; post?: Post | null; story?: { id: string; text: string; /** Quem escreveu enviou a sua própria história. */ sent: boolean } | null; note?: string; until?: number; once?: 'fechada' | 'aberta'; call?: MessageRow['call']; system?: string; gif?: Words; game?: GameView; plan?: PlanView; was?: MessageRow['was']; /** Ver uma vez: o que é, e quem já abriu (só para quem enviou). */ onceKind?: MediaKind; openedBy?: { who: Person; at?: number }[];
}
export interface Chat {
  id: string; kind: ChatKind; name: string; about?: string; people: Person[]; isGroup: boolean; group?: string; photo?: string; tone: number; last?: Message; unread: number; mentioned: boolean; typing?: Person; muted: boolean; pinned: boolean; archived: boolean; locked: boolean; request: boolean;
  vanish: number; secret: boolean; admin: boolean; canWrite: boolean; pins: { id: string; text: string }[]; invite?: string; nicks: Record<string, string>; room?: string; members: number; closed: boolean; keys?: Record<string, string>; theme?: ChatTheme; quick?: Reaction; lists: string[]; /** Fui eu que a criei, ou passaram-ma. */ own: boolean; can: ChatCan; ask: boolean; asks?: Person[]; inviteUntil?: number; /** Quem escreve aqui pode chamar toda a gente com @todos. */ canAll: boolean;
  /** Num pedido: o que temos em comum com quem escreveu. */ meet?: { friends: Person[]; mutual: number; groups: string[]; since: number };
}
export interface Group {
  id: string; name: string; about: string; rules: string[]; topic: string; tone: number; floor?: number; photo?: string; cover?: string; privacy: GroupRow['privacy']; members: number; joined: boolean; state: MemberRow['state'] | 'fora'; role?: GroupRole; badge?: string;
  /** Espaço só de alguns amigos. */ circle?: boolean; /** Porque é que me pode interessar. */ why?: Why;
  askJoin: boolean; askPost: boolean; roles: GroupRow['roles']; friends: Person[]; pending: number; canSee: boolean; /** Está em pausa, e porquê. */ frozen?: string; welcome?: string; /** Publicações dos outros desde a última visita. */ fresh?: number; /** A última coisa que lá se disse. */ latest?: { id: string; who: Person; text: string; at: number }; /** Quando entrei. */ since?: number;
}
export interface GroupMember { person: Person; role: GroupRole; badge?: string; state: MemberRow['state']; at: number; until?: number }
export interface EventView { id: string; name: string; about: string; at: number; until?: number; place: string; url?: string; host: Person; group?: { id: string; name: string }; going: number; maybe: number; mine: RsvpRow['state'] | 'nada'; friends: Person[]; tone: number; cancelled: boolean; canEdit: boolean; audience: EventRow['audience']; was?: number; plan?: EventStep[]; cover?: string; /** Guardei para depois. */ saved: boolean; co: Person[]; /** Quantas pessoas já chegaram, e se eu sou uma delas. */ here: number; mineHere: boolean;
  /** Quando deixa de contar como próximo. */ end: number; waiting: number; /** Lugar na lista de espera. */ queue?: number; seats?: number; free?: number; every?: Every; days?: { id: string; at: number; n: number; mine: boolean; best: boolean; who: Person[] }[];
}
export interface Room { id: string; kind: RoomKind; title: string; host: Person; video: boolean; at: number; ended: boolean; members: { person: Person; role: RoomMemberRow['role']; peer: string; mic: boolean; cam: boolean; hand: boolean; /** Lugar na fila de quem pediu a palavra. */ turn?: number }[]; watching: number; hearts: number; slow?: number; hush?: string[]; co?: string[]; /** Posso tratar dos comentários e de quem fala. */ lead?: boolean; mine?: RoomMemberRow['role']; lines: { id: string; who: Person; text: string; at: number; ask?: boolean; done?: boolean }[]; pin?: { id: string; who: Person; text: string }; locked?: boolean; chat?: string; group?: string; /** Está a ser gravada. */ taping?: boolean; record?: MediaUse; link?: string; watch?: { post: Post | null; playing: boolean; /** Segundos no momento em que esta vista saiu. */ pos: number; by: Person; at: number; next: Post[] } }
export interface Notice { id: string; kind: NoticeKind; who: Person[]; more: number; at: number; read: boolean; href: string; text?: string; name?: string; /** Ainda espera uma resposta minha. */ open?: boolean }
export interface Page<T> { items: T[]; next?: string }

export type Topic = 'me' | 'posts' | 'people' | 'chats' | 'notices' | 'groups' | 'albums' | 'reels' | 'events' | 'rooms' | 'mod' | 'search';
export type Live =
  | { t: 'mudou'; topics: Topic[]; id?: string }
  | { t: 'novo'; post: string; who: Pick<Person, 'id' | 'name' | 'tone' | 'photo'> } | { t: 'escreve'; chat: string; who: string } | { t: 'mensagem'; chat: string; from: string; text: string; name: string; quiet: boolean }
  | { t: 'aviso'; notice: string; who: string; what: string; name?: string; href: string } | { t: 'toca'; room: string } | { t: 'parou'; room: string } | { t: 'sinal'; room: string; from: string; to: string; data: unknown }
  | { t: 'sala'; room: string; line?: { name: string; text: string }; heart?: number; emoji?: { who: string; e: string } } | { t: 'saiu' };
