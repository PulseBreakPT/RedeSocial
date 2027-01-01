import type { Table } from './cartas';
import type { MesaView, PalavraView, QuemView } from './mesas';
// Linhas guardadas (…Row) e vistas que saem do motor. As vistas dependem sempre de quem pergunta.
export type Quem = 'todos' | 'amigos' | 'ninguem';
export const REACTIONS = ['gosto', 'adoro', 'riso', 'uau', 'triste', 'forca'] as const;
export type Reaction = (typeof REACTIONS)[number];
export const AUDIENCES = ['publico', 'amigos', 'proximos', 'eu'] as const;
export type Audience = (typeof AUDIENCES)[number];
export type Role = 'pessoa' | 'moderador' | 'admin';
export interface StaffInviteRow { id:string; who:string; by:string; roles:{id:string;version:number}[]; at:number; until:number; state:'pending'|'accepted'|'declined'|'cancelled'; answered?:number; reason:string }
export interface StaffRoleRow { id:string; name:string; permissions: import('./staffAccess').Capability[]; at:number; by:string; version:number }
export type NoticeGroup = 'interacoes' | 'mencoes' | 'amigos' | 'grupos' | 'eventos' | 'diretos' | 'mensagens' | 'sistema';

export type Campo = 'cidade' | 'trabalho' | 'pronomes' | 'ligacoes';
export interface Settings {
  prioridade?: 'equilibrio' | 'amigos' | 'assuntos' | 'terra';
  resumoHora?: number; soProximos?: boolean;
  privado: boolean; verAmigos: Quem; mensagens: Quem; mencoes: Quem; comentarios: Quem; pedidos: Quem; convites: Quem;
  online: boolean; lidas: boolean; esconderGostos: boolean; mapa: 'ninguem' | 'amigos' | 'proximos'; /** Quem vê o dia e o mês em que faz anos. Em falta vale 'ninguem'. */ aniversario?: 'ninguem' | 'amigos' | 'proximos';
  palavras: string[]; sensivel: boolean; feed: 'paraTi' | 'recente'; temas: Record<string, number>;
  avisos: Record<NoticeGroup, boolean>; email: boolean; resumo: boolean; silencio?: { de: number; ate: number }; /** Nada toca nem vibra até esta hora. */ sossego?: number;
  limite: number; pausa: number; lingua: string; som: boolean; legendas: boolean; autoplay: boolean;
  /** Pessoas, publicações e encontros que não quero rever nas memórias. */ semMemorias?: string[];
  /** Aparecer com a marcação no meu perfil só depois de eu aceitar. */ marcas?: 'logo' | 'pedir'; /** Quem pode fazer duetos e usar o som dos meus vídeos. Em falta vale 'todos'. */ dueto?: Quem; /** Guardar o que vi. Em falta vale sim. */ historico?: boolean; /** Contar aos meus amigos as novidades: novas amizades, fotografia nova e comunidades onde entro. Em falta vale sim, a não ser que ninguém veja a minha lista de amigos. */ novidades?: boolean; /** Deixar que @todos me avise mesmo em conversas silenciadas. Em falta vale sim. */ todos?: boolean; /** Os meus amigos podem saber que vi uma história ou um vídeo. Em falta vale não. */ vistos?: boolean; /** Até quando não quero sugestões no Início. */ semSugestoes?: number; /** Quem vê cada informação do perfil. Em falta vale 'todos'. */ campos?: Partial<Record<Campo, Quem>>; /** Quem vê quem sigo e quem me segue, em números. Em falta vale 'todos'. */ seguidores?: Quem; /** Horas ao fim das quais desaparecem as mensagens das conversas que eu começar. Em falta vale 0: ficam. */ temporarias?: number;
}
/** Frase curta que os amigos veem por cima da cara. */
export interface Note { text: string; at: number; /** Em falta dura 24 horas. */ until?: number; /** Só para amigos próximos. */ close?: boolean }
export interface UserRow {
  /** Autocolantes que a pessoa recortou, do mais recente para o mais antigo. */ stickers?: MediaUse[];
  impressions?: Record<string,{count:number;at:number}>;
  /** O que foi recusado no último dia, sem o texto: só quando e porquê. */ recusas?: { at: number; why: string }[];
  recentRequests?: {who:string;at:number}[];
  inactiveWarning?:number; studyCounted?:boolean;
  id: string; handle: string; name: string; bio: string; work?: string; city?: string; pronouns?: string; links: { label: string; url: string }[];
  photo?: string; cover?: string; tone: number; /** Chão de calçada escolhido para a capa. */ floor?: number; verified: boolean; role: Role; staffRoles?: string[]; at: number; seen: number; birth: string;
  /** Dispensou a ajuda dos primeiros dias. */ settled?: boolean; /** A última ausência: desde quando e quando voltou. */ away?: { from: number; back: number };
  /** Registo legado ambíguo: nunca serve de prova de aceitação. */ terms?: { v: string; at: number }; /** Aceitação explícita da versão dos termos no registo ou reconfirmação deliberada. */ termsAccepted?: { v: string; at: number }; /** Versão do aviso criado na lista autenticada, não aceitação. */ termsNotice?: { v: string; at: number }; /** O que mudei no meu perfil, do mais antigo para o mais novo. Só eu vejo. */ changes?: { at: number; what: string; was: string }[];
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
export type EdgeKind = 'amigo' | 'pedido' | 'segue' | 'bloqueia' | 'silencia' | 'restringe' | 'proximo' | 'favorito' | 'aviso' | 'oculta' | 'aceno' | /** Um pedido de amizade que não aceitei: a mesma pessoa só pode repetir quando isto acabar. */ 'recusou';
export interface Hook { q: string; a: string }
export interface EdgeRow { id: string; kind: EdgeKind; from: string; to: string; at: number; /** Silenciar ou restringir só por uns tempos. */ until?: number; /** A frase que foi com o pedido de amizade. */ note?: string }
/** Álbum a várias mãos: de um grupo de amigos ou de uma comunidade. */
export interface AlbumRow { id: string; user: string; name: string; about?: string; with: string[]; group?: string; photos: { media: MediaUse; by: string; at: number; /** O momento a que pertence. */ moment?: string; /** A legenda e quem a escreveu por último. */ say?: string; sayBy?: string }[]; /** As partes em que se divide, com o dia e o sítio de cada uma. */ moments?: { id: string; name: string; by: string; day?: string; place?: string; lat?: number; lng?: number }[]; /** A fotografia da capa. Sem ela, a mais recente. */ cover?: string; at: number; last: number }
/** Cápsula do tempo: fica fechada até `open`, também para quem a fez. */
export interface CapsuleRow { id: string; user: string; title: string; with: string[]; open: number; at: number; /** Abre quando um encontro começa, ou quando todos puserem a sua parte. Sem isto, abre no dia marcado. */ how?: 'encontro' | 'todos'; event?: string; told?: boolean; parts: { id: string; by: string; text: string; media: MediaUse[]; at: number }[] }
export interface ChallengeRow { id: string; group: string; by: string; title: string; about: string; kind: 'fotografia' | 'criatividade' | 'desporto' | 'conhecimento'; at: number; until: number; ended?: number; /** Já se disse a quem participou que acabou. */ told?: boolean; /** As partes em que se divide, por ordem. */ steps?: string[]; /** Faz-se com mais alguém, e não cada um por si. */ mode?: 'dois' | 'equipa'; teams?: { id: string; people: string[]; asked: string[] }[] }
export type Why = 'amigos' | 'grupos' | 'cidade' | 'interesses' | 'novo';
/** Uma novidade que se perdeu, com quem ela é. */
export interface Missed { kind: 'respostas' | 'anos' | 'publicou' | 'encontro' | 'grupo'; id: string; who: Person[]; n: number; text: string; href: string; at: number }
/** Uma novidade de um amigo: fez uma amizade, mudou de fotografia ou entrou numa comunidade. */
export interface Happening { kind: 'amizade' | 'fotografia' | 'comunidade'; id: string; who: Person; /** Com quem ficou amigo. */ other?: Person; group?: { id: string; name: string; tone: number; photo?: string }; at: number }
export interface ListRow { id: string; user: string; name: string; people: string[]; at: number }

export type MediaKind = 'foto' | 'video' | 'audio' | 'ficheiro';
export interface MediaRow { id: string; owner: string; kind: MediaKind; mime: string; name: string; size: number; w?: number; h?: number; dur?: number; ai?: boolean; /** Quanto parece ter nudez, de 0 a 100. Só existe depois de verificada. */ nu?: number; /** O desenho da imagem em poucos sinais, para reconhecer a mesma. Não dá para voltar à imagem. */ marcas?: string[]; /** Tamanho da cópia leve de um vídeo. Zero quando não valeu a pena fazê-la. */ leve?: number; at: number }
/** O sinal de uma imagem que a equipa retirou. */
export interface VedadaRow { id: string; at: number }
/** Edição não destrutiva: o ficheiro fica intacto e isto diz como o mostrar. */
export interface MediaUse {
  id: string; kind: MediaKind; alt?: string; name?: string; size?: number; w?: number; h?: number; dur?: number;
  filter?: string; from?: number; to?: number; captions?: { at: number; to: number; text: string }[]; tags?: { user: string; x: number; y: number }[]; /** Segundo do vídeo que faz de capa. */ cover?: number; /** Doze cores para mostrar enquanto a fotografia não chega. */ tom?: string;
}
export interface Poll { options: { id: string; label: string; /** Quem a juntou depois. Nunca sai daqui. */ by?: string }[]; /** Quem vê pode juntar opções. */ grow?: boolean; until?: number; multi?: boolean; /** Vê-se quem escolheu o quê. */ open?: boolean; /** Já se avisou que terminou. */ told?: boolean; /** Ficou empatada e ganhou uma hora para desempatar. */ extra?: boolean }
export interface LinkCard { published?: number; url: string; title: string; text?: string; site: string }
/** Vídeo feito só de palavras: o ecrã anima cada frase ao ritmo da música. */
export const WORD_STYLES = ['corte', 'subida', 'eco', 'palavra', 'salto'] as const;
export interface Words { lines: string[]; tone: number; style: (typeof WORD_STYLES)[number] }

/** De quanto em quanto tempo uma publicação da equipa volta a sair. */
export const RECUR = ['dia', 'semana', 'quinzena', 'mes'] as const;
export type Recur = (typeof RECUR)[number];
export interface PostRow { reviewBy?:string; pendingPlace?: string;
  /** Segundos entre dois comentários da mesma pessoa. */ slow?: number; /** Repete-se: a seguinte nasce quando esta sai. */ every?: Recur; /** A anterior da mesma série. */ prev?: string; /** A mesma publicação feita noutra comunidade ao mesmo tempo. */ mirror?: string;
  /** Publicação sem nome: `author` fica `anonimo` e só aqui está quem a escreveu. */ veil?: string; /** O nome inventado com que quis assinar. */ alias?: string;
  id: string; author: string; at: number; created: number; text: string; audience: Audience; status: 'publicado' | 'agendado' | 'rascunho' | 'arquivado' | 'pendente' | 'removido';
  group?: string; /** Desafio da comunidade a que responde. */ challenge?: string; /** E a que etapa dele. */ step?: number; media: MediaUse[]; poll?: Poll; link?: LinkCard; event?: string; question?: boolean; /** Resposta à pergunta que toda a gente recebeu nesse dia. */ daily?: { day: string; text: string }; /** Pergunta de um amigo ou de uma comunidade a que responde. */ asked?: { id: string; text: string }; place?: string; words?: Words; music?: string;
  short?: boolean; tagged: string[]; co: string[]; coAsked: string[]; quote?: string; repost?: string; edits: { at: number; text: string }[];
  comments: Quem | 'mencionados'; hideCounts?: boolean; ai?: boolean; sensitive?: boolean; /** O que está tapado, nas palavras de quem publicou. */ warn?: string; /** Pessoas que não a veem, mesmo cabendo na audiência. */ but?: string[]; /** Marcados que ainda não quiseram aparecer com isto no perfil. */ tagAsked?: string[]; /** Comentário que respondeu à pergunta. */ answer?: string; pinned?: boolean; lang?: string; reason?: string; views: number;
  /** Continuação de um fio: `id` é a primeira publicação e `n` o lugar nele. */ chain?: { id: string; n: number };
  /** Vídeo ao lado do qual este se mostra. */ duet?: string; /** Vídeo de onde vem o som. */ sound?: string;
}
export interface CommentRow { /** Resposta de quem publicou sem nome. */ veil?: string; id: string; post: string; parent?: string; /** A resposta a que se respondeu, quando não é o primeiro comentário. */ reply?: string; author: string; text: string; media?: MediaUse; gif?: Words; at: number; edited?: number; /** O que dizia antes de cada correção. */ was?: { at: number; text: string }[]; pinned?: boolean; hidden?: boolean }
/** Nas mensagens, `kind` também pode ser um emoji. Nas publicações, comentários e histórias são sempre as seis reações. */
export interface ReactionRow { id: string; target: string; user: string; kind: Reaction; at: number }
export interface VoteRow { id: string; target: string; user: string; options: string[]; at: number }
export interface SaveRow { id: string; user: string; post: string; box?: string; at: number; /** Hora a que pediu para se lembrar disto. */ remind?: number; /** Nota só minha. */ note?: string }
export interface BoxRow { id: string; user: string; name: string; at: number; shared: string[]; /** A publicação que escolhi para a capa. */ cover?: string }
export interface ViewRow { worth?: boolean; id: string; post: string; user: string; at: number; ms: number; /** Última vez. */ last?: number; /** Fora do histórico, mas conta como vista. */ off?: boolean }
export interface HideRow { id: string; user: string; target: string; at: number }
/** Marcas pessoais: guardar, pôr à frente, calar ou pedir que me lembrem. */
export const MARKS = ['evento', 'lembraEvento', 'grupo', 'verGrupo', 'semGrupo', 'calaGrupo', 'tudoGrupo', 'canal', 'pessoa', 'lembraAnos', 'som', 'semTendencia', 'momento', 'responder', 'direto'] as const;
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
  audience: 'publico' | 'amigos' | 'proximos' | 'grupo'; /** Numa história para um grupo, a conversa dele. */ chat?: string; once?: boolean; removed?: boolean; ai?: boolean; /** Segundos no ecrã. */ secs?: number; /** Quem não vê, mesmo que pudesse. */ but?: string[]; /** Já se disse o resultado das perguntas a quem as fez. */ told?: boolean;
}
export interface StoryViewRow { id: string; story: string; user: string; at: number; reaction?: Reaction; answers: Record<string, string> }
export interface HighlightRow { id: string; user: string; name: string; stories: string[]; at: number; /** A história que faz de capa. */ cover?: string }

export type ChatKind = 'privada' | 'conversa' | 'canal' | 'voz' | 'difusao';
export const RECENT = [25, 50, 100] as const;
export interface ChatRow { /** A comunidade a que o grupo está ligado, ou pediu para se ligar. */ club?: { group: string; state: 'pedido' | 'ligado'; by: string; at: number }; invited?: string[]; expires?: number; slow?: boolean; history?: boolean; /** Quantas mensagens anteriores vê quem entra, quando não vê todas. */ recent?: number; /** Até quando fica fixada cada mensagem que tem prazo. */ pinUntil?: Record<string, number>; /** Quem ligou a proteção contra guardar e reencaminhar. Basta uma pessoa. */ guard?: string[];
  id: string; kind: ChatKind; name?: string; about?: string; photo?: string; tone: number; group?: string; owner: string; admins: string[]; at: number; last: number;
  pinned: string[]; vanish: number; secret?: boolean; invite?: string; /** Até quando serve a ligação de convite. */ inviteUntil?: number; /** Quem entra pela ligação espera que o aceitem. */ ask?: boolean; asks?: string[]; /** O que qualquer participante pode fazer, e se só quem administra escreve. */ can?: ChatCan; closed?: boolean; /** Lugar do canal na lista da comunidade. */ order?: number; /** A categoria onde está arrumado. */ section?: string; /** Canal reservado: só estas pessoas e quem administra a comunidade. */ only?: string[]; /** Deixou de ser reservado nesta altura: o que se disse antes fica só para quem já lá estava. */ shut?: { at: number; who: string[] }; theme?: ChatTheme; /** A reação do toque duplo nesta conversa. */ quick?: Reaction;
}
export interface ChatCan { juntar?: boolean; fixar?: boolean; mudar?: boolean; soEquipa?: boolean }
export const THEMES = ['azulejo', 'calcada', 'mar', 'vinha', 'renda', 'cortica', 'serra', 'noite', 'ria', 'varandas', 'esplanada'] as const;
export type ChatTheme = (typeof THEMES)[number];
export interface ChatMemberRow {
  id: string; chat: string; user: string; state: 'ativa' | 'pedido' | 'saiu'; at: number; read: number; got: number;
  /** Última vez que abri a conversa. `read` é até onde li, e uma reação não é uma mensagem. */ looked?: number; muted?: number; pinned?: boolean; archived?: boolean; locked?: boolean; nick?: string; /** A etiqueta que pus a mim neste grupo, à vista de todos. */ tag?: string; cleared?: number; keys?: string; /** Listas minhas onde está esta conversa. */ lists?: string[];
}
export type MessageKind = 'texto' | 'voz' | 'sistema' | 'chamada' | 'local' | 'autocolante' | 'sondagem' | 'publicacao' | 'cifrada' | 'gif' | 'jogo' | 'marcada' | 'recado';
export const GAMES = ['galo', 'quatro', 'ppt', 'forca', 'sueca', 'domino', 'palavra', 'quem'] as const;
export type GameKind = (typeof GAMES)[number];
/** `board` tem um caráter por casa: '.' vazia, '0' e '1' para cada jogador. Em pedra, papel ou tesoura contam as rondas; na forca são as letras já ditas. */
export interface GameRow { kind: GameKind; players: string[]; turn: 0 | 1; board: string; line?: number[]; winner?: 0 | 1; draw?: boolean; picks?: (number | null)[]; rounds?: number[][]; /** Forca: a palavra que o primeiro jogador escolheu. */ word?: string; /** Sueca e dominó. */ mesa?: Table; /** A palavra de cinco letras, com as tentativas de todos. */ palavra?: { word: string; tries: { by: string; word: string; at: number }[] }; /** Cinco perguntas, com as respostas de cada pessoa. */ quem?: { asks: { q: number; order: number[] }[]; said: Record<string, { picks: number[]; at: number }> } }
export interface CallPlan { at: number; video: boolean; title: string; going: string[]; not: string[]; cancelled?: boolean; reminded?: boolean; /** Repete-se até ser desmarcada. */ every?: 'semana'; /** A seguinte já foi posta na conversa. */ next?: boolean }
export interface MessageRow {
  id: string; chat: string; from: string; at: number; kind: MessageKind; text: string; media: MediaUse[]; reply?: string; forwarded?: boolean; edited?: number; deleted?: boolean;
  poll?: Poll; place?: { lat: number; lng: number; label?: string; live?: number }; post?: string; story?: string; note?: string; /** Quantas vezes já passou de conversa em conversa. */ hops?: number; until?: number; once?: boolean; opened: string[]; hiddenFor: string[]; starred: string[];
  call?: { room: string; video: boolean; secs: number; state: 'perdida' | 'recusada' | 'feita' }; due?: number; /** Agendamento não libertado por termos em falta; exige reagendamento/envio explícito. */ termsHold?: boolean; gif?: Words; game?: GameRow; plan?: CallPlan; /** O que dizia antes de cada correção. */ was?: { text: string; at: number }[]; /** Ver uma vez: a que horas cada pessoa abriu. */ openedAt?: Record<string, number>;
}

export type GroupRole = 'dono' | 'admin' | 'moderador' | 'membro';
/** O melhor da comunidade, arrumado por temas. */
export interface GuideRow { /** É um curso: lê-se por ordem e cada um marca o que já fez. */ course?: boolean; id: string; title: string; about?: string; posts: string[]; at: number }
/** O que a comunidade decide sozinha. A equipa fica sempre de fora. */
export interface GroupAuto { /** Entra logo quem já tem um amigo cá dentro. */ friends?: boolean; /** Contas com menos dias do que isto esperam sempre pela equipa. */ fresh?: number; /** Publicações de cada pessoa em 24 horas. */ cap?: number; /** O que leva ligações espera pela equipa. */ links?: boolean; /** A primeira publicação de cada pessoa espera pela equipa. */ first?: boolean; /** Etiquetas que aparecem sozinhas: quem chegou há pouco e quem mais participa. */ badges?: boolean }
export const CONDS = ['conta', 'membro', 'primeira', 'ligacao', 'imagem', 'semImagem', 'curta', 'palavra', 'vezes'] as const;
/** Uma condição. `n` são dias, letras ou publicações; `t` são expressões separadas por vírgulas. */
export interface Cond { k: (typeof CONDS)[number]; n?: number; t?: string }
/** Uma regra que junta condições: só atua quando se cumprem todas. */
export interface ComboRow { id: string; on: 'publicacao' | 'comentario' | 'tudo'; when: Cond[]; then: 'espera' | 'recusa' | 'avisa'; /** O que se diz a quem é recusado. */ say?: string }
export interface AlertRow { id: string; post: string; comment?: string; why: string; at: number }
/** O que a equipa anotou sobre um membro. Apaga-se ao fim de um ano, e com a conta. */
export interface MemberNoteRow { id: string; group: string; who: string; by: string; text: string; at: number }
export interface GroupRow { /** Por onde se entra: as conversas ou, por omissão, as publicações. */ opens?: 'conversa' | 'publicacoes'; /** Os membros podem oferecer-se para ajudar outros. */ mentoring?: boolean; /** Expressões que avisam a equipa, sem travar nada. */ watch?: string; alerts?: AlertRow[]; combos?: ComboRow[]; /** Páginas que andam com esta comunidade. */ pages?: string[]; /** Passou a pública nesta altura: o que já lá estava fica só para quem já lá estava. */ sealed?: number; /** Vai passar a pública a esta hora. */ opening?: number; /** Até que altura já se deram as boas-vindas. */ greeted?: number; /** Até três perguntas à entrada. `question` é a primeira. */ questions?: string[]; /** Dá para publicar sem nome. */ nameless?: boolean; auto?: GroupAuto; guides?: GuideRow[]; question?:string; excluded?:string;
  id: string; name: string; about: string; rules: string[]; topic: string; tone: number; floor?: number; photo?: string; cover?: string; privacy: 'publico' | 'privado' | 'secreto';
  /** Círculo de amigos: secreto, e só quem o criou convida. */ circle?: boolean; /** Em pausa: lê-se, mas não se escreve. */ frozen?: { at: number; by: string; why: string; /** Foi a própria equipa da comunidade: ela continua a escrever. */ own?: boolean; until?: number };
  askJoin: boolean; askPost: boolean; at: number; roles: { id: string; name: string; tone: number; /** Cada membro pode escolhê-la para si. */ open?: boolean }[]; crowd: number; /** O que se diz a quem chega. */ welcome?: string; /** O que fez quem modera, do mais antigo para o mais novo. */ log?: { at: number; by: string; do: string; who?: string }[];
}
export interface MemberRow { /** As lições que já fez. Só o próprio as vê. */ done?: string[]; /** Oferece-se para mentoria. */ mentor?: { about: string; seats: number }; /** Uma resposta por cada pergunta. */ answers?: { q: string; a: string }[]; /** Até esta altura lê, mas não escreve. */ hush?: number; answer?:string; id: string; group: string; user: string; state: 'membro' | 'pedido' | 'convidado' | 'banido'; role: GroupRole; badge?: string; at: number; by?: string; /** Última vez que abriu a comunidade. */ seen?: number; /** Banido só até esta altura. */ until?: number; /** Quando leu as regras da comunidade e disse que sim. */ agreed?: number }
/** Quem respondeu sem conta. `id` é a impressão da chave que ficou no navegador dessa pessoa. */
export interface OutRow { id: string; name: string; state: 'vou' | 'talvez'; n: number; at: number }
/** Um pedido de mentoria, ou uma a decorrer. Quando acaba, a linha desaparece. */
/** Uma pergunta feita por alguém. `scope`: `rede`, `amigos` ou `g:` e a comunidade. */
export interface AskRow { id: string; scope: string; user: string; text: string; at: number; /** À espera de quem decide, na fila, ou já saiu. */ state: 'espera' | 'fila' | 'saiu'; /** O dia em que sai. */ day?: string }
export interface MentorshipRow { id: string; group: string; mentor: string; learner: string; note: string; state: 'pedido' | 'ativa'; at: number; /** O que os dois querem conseguir. */ goals?: { id: string; text: string; done?: number }[]; sessions?: { id: string; at: number; by: string; about?: string; told?: boolean }[] }
export interface EventRow { /** A ligação por onde responde quem não tem conta. */ open?: string; outs?: OutRow[]; minimum?:number; access?:string; rain?:string; id: string; name: string; about: string; at: number; until?: number; place: string; url?: string; group?: string; host: string; audience: 'publico' | 'amigos' | 'grupo' | 'convidados'; made: number; tone: number; cancelled?: boolean; reminded?: boolean; /** A data que tinha antes de mudar. */ was?: number; plan?: EventStep[]; cover?: string;
  /** Café que já passou a repetir-se. */ kept?: boolean; /** Já se avisou de véspera. */ eve?: boolean; /** Já se disse a quem hesita que restam poucos lugares. */ nudged?: boolean; /** Já se disse a quem organiza que ainda ninguém vai. */ lone?: boolean; /** A conversa de quem foi já se arrumou no arquivo. */ hushed?: boolean; /** Dias à escolha, enquanto não há data certa. */ days?: EventDay[]; seats?: number; every?: Every; chat?: string;
  /** Quantos acompanhantes cada pessoa pode levar. Em falta vale um. */ plus?: number; /** Quem mais organiza. */ co?: string[]; /** O que mudou desde que foi marcado. */ log?: { at: number; by: string; what: string }[]; /** Quem disse que já chegou. */ here?: string[]; /** Como era antes de se mudar só esta data. */ base?: { at: number; until?: number; place: string; name: string; about: string };
  bring?: { id: string; what: string; /** Quem juntou à lista. */ by: string; /** Quem leva. */ who?: string }[]; photos?: { media: MediaUse; by: string; at: number }[];
}
/** Um momento do programa, com a hora escrita como no relógio. */
export interface EventStep { at: string; what: string }
export interface EventDay { id: string; at: number }
export type Every = 'semana' | 'quinzena' | 'mes'
export interface RsvpRow { guest?:boolean; /** Quantas pessoas leva. Em falta, com `guest`, é uma. */ n?: number; solo?:boolean; ride?:string; id: string; event: string; user: string; state: 'vou' | 'talvez' | 'nao' | 'convidado' | /** Está cheio: entra quando houver lugar. */ 'espera'; at: number; /** A data mudou depois de ter dito que ia: falta confirmar. */ ask?: boolean }

export type RoomKind = 'chamada' | 'sala' | 'direto' | 'voz';
/** Alguém sem conta numa chamada. Desaparece quando sai. */
export interface GuestRow { id: string; name: string; at: number; state: 'espera' | 'dentro'; peer: string; mic: boolean; cam: boolean }
export interface RoomRow { guests?: GuestRow[]; /** A quem já se disse que não, nesta chamada. */ barred?: string[]; id: string; kind: RoomKind; host: string; title: string; video: boolean; chat?: string; group?: string; audience: 'publico' | 'amigos' | 'grupo' | 'conversa'; at: number; ended?: number; /** Está a ser gravada. */ taping?: boolean; /** Segundos de espera entre comentários. */ slow?: number; /** Quem não pode comentar. */ hush?: string[]; /** Quem ajuda a tratar da sala. */ co?: string[]; record?: MediaUse; peak: number; hearts: number; /** Chamada aberta por uma ligação de convite. */ link?: string; /** Desde quando está só quem abriu, sem ninguém a ouvir. */ lone?: number; /** O que se está a ver em conjunto. */ watch?: { post: string; playing: boolean; pos: number; at: number; by: string; /** Os vídeos que vêm a seguir. */ queue?: string[] }; /** Direto e sala: a frase que quem abriu deixou à vista. */ pin?: string }
/** Ligação permanente para uma chamada: quem a tiver pode entrar enquanto não for retirada. */
export interface CallLinkRow { /** O segredo da ligação por onde entra quem não tem conta. */ guest?: string; id: string; user: string; title: string; video: boolean; at: number; /** Deixa de funcionar nesta altura. */ until?: number; /** Porta fechada: só entra quem já lá está. */ locked?: boolean }
export interface RoomMemberRow { /** Está a partilhar o ecrã: o nome da imagem dele na ligação. */ share?: string; id: string; room: string; user: string; role: 'anfitriao' | 'orador' | 'ouvinte'; peer: string; mic: boolean; cam: boolean; hand: boolean; /** Quando levantou a mão: fala primeiro quem pediu primeiro. */ handAt?: number; /** Já teve a palavra nesta sala. */ spoke?: boolean; at: number }
export interface RoomLineRow { id: string; room: string; user: string; text: string; at: number; /** É uma pergunta para quem está em direto. */ ask?: boolean; done?: boolean }

export interface NoticeRow { digest?:boolean;
  id: string; user: string; kind: NoticeKind; who: string[]; key: string; at: number; read: boolean; href: string; text?: string; name?: string; /** Adiado: só volta a aparecer nesta altura. */ until?: number; /** A pessoa abriu mesmo este aviso, em vez de o dar por visto com os outros. */ opened?: boolean;
}
export type NoticeKind =
  | 'edicao' | 'acolher' | 'grupoDestaque' | 'grupoAlerta' | 'grupoMudou' | 'termos' | 'rajada'
  | 'gosto' | 'comentario' | 'resposta' | 'gostoComentario' | 'mencao' | 'marcado' | 'republicou' | 'citou' | 'coautor' | 'amizade' | 'aceite' | 'seguidor'
  | 'grupoConvite' | 'grupoPedido' | 'grupoAceite' | 'grupoPublicou' | 'grupoPendente' | 'evento' | 'lembrete' | 'vespera' | 'eventoMudou' | 'vaga' | 'alinhou' | 'podeNosDias' | 'terra' | 'historia' | 'direto' | 'chamada'
  | 'moderacao' | 'recurso' | 'nota' | 'tutela' | 'memoria' | 'resumo' | 'nivel' | 'publicou' | 'aniversario' | 'parabens' | 'aceno' | 'dueto' | 'somUsado' | 'chamadaMarcada' | 'confianca' | 'memorial' | 'juntou' | 'contagem' | 'escolhida' | 'sondagem' | 'guardado' | 'apresentou' | 'capsula' | 'capsulaCom' | 'capsulaFalta' | 'desafioFim' | 'desafioEquipa' | 'mentoriaSessao' | 'mentoriaFim' | 'perguntaResposta' | 'perguntaProposta' | 'perguntaSaiu' | 'apoio' | 'escudo' | 'album' | 'albumFotos';
export interface WishRow { id: string; to: string; from: string; year: number; text: string; at: number }
export interface Birthday { person: Person; /** MM-DD, sem ano. */ date: string; days: number; wished: boolean }
export interface Wall { open: boolean; today: boolean; wishes: { id: string; person: Person; text: string; at: number; canDelete: boolean }[] }

export interface ReportRow { id: string; by: string; target: string; what: 'publicacao' | 'comentario' | 'pessoa' | 'mensagem' | 'historia' | 'grupo' | 'evento' | 'canal' | 'sala'; /** Fase interna, nunca exposta a denunciados. */ phase?: 'triagem' | 'investigacao' | 'informacao' | 'revisao'; /** Prazo operacional. */ due?: number; decisionWhy?: string; /** A decisão que efetivamente alterou o objeto; casos relacionados apontam para ela. */ actionCase?: string; previous?: { status?: PostRow['status'] | UserRow['status']; until?: number; flag?: boolean; reason?: string; frozen?: GroupRow['frozen'] }; appliedUntil?: number; /** Quem está a tratar disto. */ on?: string; level?: 1 | 2 | 3; /** Passou para a administração. */ up?: boolean; /** Quem decidiu da primeira vez: a segunda revisão é de outra pessoa. */ again?: string; talk?: { at: number; by: 'equipa' | 'pessoa'; text: string }[]; log?: { at: number; who: string; what: string }[]; owner: string; reason: string; note: string; proof: string; at: number; auto?: boolean; /** Denúncia de quem não tem conta: `by` é «fora». O código guarda-se cifrado; o contacto apaga-se com o tempo. */ outside?: { code: string; name?: string; email?: string }; weight: number; state: 'aberta' | 'fechada'; decision?: string; mod?: string; closed?: number }
export interface AppealRow { id: string; user: string; report: string; text: string; at: number; state: 'aberto' | 'aceite' | 'recusado'; mod?: string; answer?: string }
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
export interface AuditRow { id: string; at: number; who: string; what: string; target: string }


// ---------- vistas ----------
export type Friendship = 'eu' | 'amigo' | 'recebido' | 'enviado' | 'nenhum';
/** O mínimo para desenhar alguém. */
export type Face = Pick<Person, 'id' | 'name' | 'tone' | 'photo'>;
export interface Person {
  id: string; handle: string; name: string; photo?: string; tone: number; floor?: number; online: boolean; lastSeen?: number; verified: boolean; work?: string; city?: string; bio: string;
  friendship: Friendship; following: boolean; followsMe: boolean; close: boolean; mutual?: number; hasStory?: boolean; note?: Note; /** A conta está em memória. */ memorial?: boolean;
}
export interface Me extends Person {
  /** Versão do servidor que necessita de aceitação explícita, se aplicável. */ pendingTerms?:string;
  settings: Settings; role: Role; staffPermissions?: import('./staffAccess').Capability[]; staffSessionVerified?: boolean; birth: string; age: number; minor: boolean; guard?: 'falta' | 'pedido' | 'ativa'; /** Já pedi mais tempo e espero resposta. */ asked?: boolean; limit: number; usedToday: number; blockedNow?: string; /** Recados para toda a gente. */ site?: SiteStrip[];
  links: { label: string; url: string }[]; hooks: Hook[]; pronouns?: string; cover?: string; place?: UserRow['place']; tags: string[]; ordered: boolean; /** Só numa conta em memória: o que aconteceu ao aviso de engano. */ contest?: { state: MemorialRow['state']; answer?: string };
}
export interface Profile extends Person {
  tribute?: { text: string; at: number; by?: Person }; keeper: boolean;
  birthday?: string; trip?: UserRow['trip']; hooks: Hook[]; /** Até quando está silenciada, se for só por uns tempos. */ mutedUntil?: number;
  pronouns?: string; links: { label: string; url: string }[]; cover?: string; since: number; counts: { posts: number; friends: number; /** Nulo quando a pessoa não mostra estes números. */ followers: number | null; following: number | null };
  /** Mudou de nome há poucos dias. O nome antigo não se diz. */ renamed?: number; /** Alguém que já é meu amigo usa o mesmo nome. */ twin?: string; canMessage: boolean; hidden: boolean; blocked: boolean; muted: boolean; restricted: boolean; favorite: boolean; bell: boolean; highlights: { id: string; name: string; cover?: Story }[]; badges: { id: string; name: string; why: string }[]; role: Role;
}
export interface Comment { /** Foi a própria pessoa que o escreveu, sem nome. */ own?: true; folded?: boolean; hideLikes?: boolean; id: string; author: Person; text: string; media?: MediaUse; gif?: Words; at: number; edited: boolean; pinned: boolean; hidden: boolean; parent?: string; /** A quem responde, dentro da mesma conversa. */ to?: { id: string; name: string }; likes: number; mine?: Reaction; canDelete: boolean; canPin: boolean; /** A resposta escolhida por quem perguntou. */ best: boolean; /** Quem publicou gostou. */ loved: boolean; /** Só para quem publicou: é a primeira vez que esta pessoa lhe comenta alguma coisa. */ first?: boolean; /** Quantas pessoas escreveram o mesmo, palavra por palavra. */ same?: number; replies: Comment[]; was?: { at: number; text: string }[] }
/** «Para ti» por partes: a minha gente, as minhas comunidades, quem ainda não conheço e, no fim, o que já vi ou é antigo. */
export type Part = 'gente' | 'grupos' | 'novos' | 'antes';
/** O que se passa numa publicação, para quem a vê. Só vai o que tem alguma coisa para dizer. */
export interface Signals { /** Quando a vi pela última vez. */ since?: number; /** Comentários desde então. */ fresh?: number; /** Desses, os que me respondem. */ toMe?: number; /** Pessoas que comentaram no último quarto de hora. */ talking?: number; /** Reações na última hora. */ hot?: number; /** Amigos que já votaram, só em sondagens com nomes à vista. */ voted?: number; /** Já comentei. */ spoke?: true; /** Quando a guardei. */ saved?: number; /** Amigos que viram este vídeo e deixam que se saiba. */ watched?: Some }
/** O que se passa neste instante: quem está em direto e a sala onde estão amigos meus a falar. */
export interface Agora { live: { who: string; room: string }[]; voice?: Some & { room: string; name: string } }
export interface Some { n: number; who: Face[] }
export interface Pulse { /** Quem me respondeu hoje, enquanto não vir, e onde. */ replied?: Some & { href: string }; /** Amigos que abriram conta esta semana. */ came?: Some; /** O assunto de que mais se fala na minha terra. */ local?: { tag: string; n: number; city: string } }
export interface Common { groups?: { n: number; names: string[]; id: string }; followers?: Some; topics?: string[]; event?: { id: string; name: string }; photos?: number; unseen?: number; city?: string; since?: number }
export interface Post { signals?: Signals; /** Saiu sem nome. Só quem modera recebe `who`. */ veiled?: { mine?: true; who?: Person }; awaitingReview?:boolean; pendingPlace?: string;
  survey?: boolean; /** Segundos entre comentários. */ slow?: number; every?: Recur; tag?: AutoTag; /** Posso abrandar os comentários. */ canSlow?: boolean;
  id: string; author: Person; co: Person[]; at: number; edited: boolean; text: string; audience: Audience; status: PostRow['status']; group?: { id: string; name: string }; /** Desafio a que responde. */ challenge?: { id: string; title: string; step?: string };
  media: (MediaUse & { people?: { person: Person; x: number; y: number }[] })[]; poll?: { grow?: boolean; options: { id: string; label: string; votes: number; /** Posso tirá-la. */ drop?: boolean }[]; mine: string[]; until?: number; multi: boolean; total: number; closed: boolean; open: boolean; extra?: boolean };
  link?: LinkCard; event?: EventView; question: boolean; daily?: { day: string; text: string }; /** Pergunta de um amigo ou de uma comunidade a que responde. */ asked?: { id: string; text: string }; place?: string; words?: Words; music?: string; short: boolean; quote?: Post | null; repostOf?: Post | null; reposts: number; reposted: boolean;
  counts: Partial<Record<Reaction, number>>; likes: number | null; mine?: Reaction; friendsWho: Person[]; /** Quantos amigos meus reagiram. `friendsWho` só traz os primeiros. */ friendsLiked?: number; /** Quem comentou, com os amigos à frente, e quantos deles são meus amigos. */ talkers?: { who: Face[]; friends: number }; /** O que tenho em comum com quem publicou, quando não é meu amigo. */ known?: { friends: number; /** Amigos meus que seguem quem publicou. */ followers?: Some; group?: { id: string; name: string } }; saved: boolean; /** O que escrevi para mim ao guardar. */ savedNote?: string; commentCount: number; top: Comment[]; canComment: boolean; ai: boolean;
  sensitive: boolean; pinned: boolean; views: number; why: string[]; /** A parte do «Para ti» onde aparece. */ part?: Part; /** Quantas pessoas mais partilharam esta ligação. */ same?: number; /** Mudou depois de eu reagir. */ turned?: boolean; /** Fala de uma perda: pede cuidado a quem responde. */ tender?: boolean; /** É a primeira publicação de quem a escreveu nesta comunidade. */ debut?: boolean; note?: { id: string; text: string; source: string }; canModerate: boolean; coAsked: boolean; tagAsked: boolean; warn?: string; /** Só para quem publicou: a quem se escondeu e quem está marcado. */ but?: Person[]; tagged?: Person[]; answered: boolean; /** Já lhe tinha passado pelos olhos. */ seen: boolean; remind?: number; lang?: string; reason?: string;
  /** Fio: na primeira publicação, quantas partes tem; nas seguintes, a que fio pertence e o lugar. */ chain?: { id: string; n: number; total: number };
  duet?: Post | null; canDuet: boolean; /** Só nos vídeos: de onde vem o som e quantos mais o usam. */ sound?: Sound | null;
}
export interface Sound { id: string; author: Person; original: boolean; uses: number; music?: string; media?: MediaUse }
export interface Activity { id: string; at: number; post: Post | null; reaction?: Reaction; comment?: { id: string; text: string } }
export interface GameView { kind: GameKind; players: Person[]; board: string; mine: boolean; seat?: 0 | 1; open: boolean; over: boolean; draw: boolean; winner?: 0 | 1; line: number[]; rounds: number[][]; picked: boolean[]; turn: 0 | 1; /** Forca: letras por descobrir vêm como '_'. */ word?: string; /** Forca: letras que não estão na palavra. */ missed?: string; /** Jogos ganhos por cada um, deste tipo e nesta conversa. */ score?: [number, number]; mesa?: MesaView; palavra?: PalavraView; quem?: QuemView }
export interface PlanView { at: number; video: boolean; title: string; going: Person[]; /** Quem disse que não pode. */ cant: Person[]; every?: 'semana'; mine?: 'vou' | 'nao'; cancelled: boolean; canCancel: boolean; soon: boolean; over: boolean }
export interface Story { id: string; at: number; until: number; text: string; tone: number; media?: MediaUse; frame?: Frame; back?: string[]; ink?: Stroke[]; /** Ainda se pode editar. */ fresh?: boolean; edited?: boolean; secs?: number; stickers: (Sticker & { mine?: string; tally?: Record<string, number>; /** Junta o teu: quem já juntou. */ faces?: Person[]; joined?: number })[]; music?: string; seen: boolean; mine?: Reaction; audience: StoryRow['audience']; /** O grupo com quem foi partilhada. */ chat?: { id: string; name: string }; once: boolean; views?: number; /** Amigos que também a viram e deixam que se saiba. */ pals?: Some; ai: boolean; /** Só para quem a fez. */ but?: Person[] }
export interface Reel { author: Person; stories: Story[]; seen: boolean; close: boolean }
export type Delivery = 'agendada' | 'enviada' | 'entregue' | 'lida';
export interface Message {
  id: string; from: Person; mine: boolean; at: number; kind: MessageKind; text: string; media: MediaUse[]; status: Delivery; termsHold?:boolean; encryptedAttachmentLinked?: boolean; readBy: string[]; edited: boolean; deleted: boolean; forwarded: boolean; /** Já passou por muitas conversas. */ far?: boolean; starred: boolean; pinned: boolean;
  reply?: { id: string; name: string; text: string; /** Veio de um grupo onde ainda estou. */ from?: { id: string; name: string; group?: string } }; reactions: { /** Uma das seis reações ou um emoji. */ kind: string; n: number; mine: boolean }[]; poll?: Post['poll']; place?: MessageRow['place']; post?: Post | null; story?: { id: string; text: string; /** Quem escreveu enviou a sua própria história. */ sent: boolean; /** A imagem dela, enquanto a posso ver. */ media?: MediaUse; tone: number } | null; note?: string; until?: number; once?: 'fechada' | 'aberta'; call?: MessageRow['call']; system?: string; gif?: Words; game?: GameView; plan?: PlanView; was?: MessageRow['was']; /** Ver uma vez: o que é, e quem já abriu (só para quem enviou). */ onceKind?: MediaKind; openedBy?: { who: Person; at?: number }[];
}
export interface Chat { /** A categoria do canal. */ section?: string; /** Canal reservado. `who` só vai para quem administra. */ reserved?: { who?: string[] }; /** Quem está agora nesta sala de voz. */ inRoom?: Person[]; expires?: number; slow?: boolean; history?: boolean; recent?: number; /** Ninguém guarda nem reencaminha o que aqui se diz. */ guard?: boolean; /** Fui eu que o liguei. */ guardMine?: boolean; /** Histórias no ar partilhadas com este grupo. */ stories?: { n: number; seen: boolean }; /** Dá para partilhar uma história só com este grupo. */ tellable?: boolean; /** A comunidade a que está ligado. */ club?: { id: string; name: string; state: 'pedido' | 'ligado' };
  id: string; kind: ChatKind; name: string; about?: string; people: Person[]; isGroup: boolean; group?: string; photo?: string; tone: number; last?: Message; unread: number; mentioned: boolean; /** Mensagens por ler que falam de mim. */ mentions?: number; /** Chamadas que não atendi, ainda por ver. */ missed?: number; /** Reações às minhas mensagens desde que lá estive. */ reacted?: number; /** O que vem nos ficheiros por ler. */ files?: Partial<Record<MediaKind, number>>; typing?: Person; muted: boolean; pinned: boolean; archived: boolean; locked: boolean; request: boolean;
  vanish: number; secret: boolean; admin: boolean; canWrite: boolean; pins: { id: string; text: string; until?: number }[]; invite?: string; nicks: Record<string, string>; /** As etiquetas que cada pessoa pôs a si neste grupo. */ tags?: Record<string, string>; room?: string; members: number; closed: boolean; keys?: Record<string, string>; theme?: ChatTheme; quick?: Reaction; lists: string[]; /** Fui eu que a criei, ou passaram-ma. */ own: boolean; can: ChatCan; ask: boolean; asks?: Person[]; inviteUntil?: number; /** Quem escreve aqui pode chamar toda a gente com @todos. */ canAll: boolean; /** Há quanto tempo espera por mim uma pergunta. */ owed?: number; /** Um amigo que pediu sossego: a mensagem chega, mas não toca. */ calm?: boolean;
  /** Num pedido: o que temos em comum com quem escreveu. */ meet?: { friends: Person[]; mutual: number; groups: string[]; since: number; /** Alguém que já é meu amigo usa o mesmo nome. */ twin?: string };
}
export type GroupNews = 'tudo' | 'destaques' | 'nada';
export interface GroupLink { id: string; name: string; tone: number; photo?: string; floor?: number; members: number; topic: string }
export interface Group { /** Abre nas conversas em vez de abrir nas publicações. */ opens?: 'conversa'; mentoring?: boolean; /** Que avisos quero desta comunidade. */ news?: GroupNews; /** A pausa é da própria equipa. */ pause?: { until?: number }; watch?: string; combos?: ComboRow[]; alerts?: number; pages?: GroupLink[]; opening?: number; sealed?: number; questions?: string[]; nameless?: boolean; auto?: GroupAuto; guides?: number; /** Posso ler, mas não escrever, até esta altura. */ hush?: number; question?:string; excluded?:string; helpers?:number;
  id: string; name: string; about: string; rules: string[]; topic: string; tone: number; floor?: number; photo?: string; cover?: string; privacy: GroupRow['privacy']; members: number; joined: boolean; state: MemberRow['state'] | 'fora'; role?: GroupRole; badge?: string;
  /** Espaço só de alguns amigos. */ circle?: boolean; /** Porque é que me pode interessar. */ why?: Why;
  askJoin: boolean; askPost: boolean; roles: GroupRow['roles']; friends: Person[]; pending: number; canSee: boolean; /** Está em pausa, e porquê. */ frozen?: string; welcome?: string; /** Publicações dos outros desde a última visita. */ fresh?: number; /** A última coisa que lá se disse. */ latest?: { id: string; who: Person; text: string; at: number }; /** Quem está cá agora, quantos entraram esta semana e quantas conversas andam. Só na página da comunidade. */ here?: number; joinedWeek?: number; talks?: number; /** Quando entrei. */ since?: number; /** Falta ler as regras antes da primeira publicação. */ agree?: boolean;
}
/** Etiqueta que aparece sozinha. */
export type AutoTag = 'novo' | 'ativo';
export interface GroupMember { tag?: AutoTag; /** Quantas anotações a equipa tem. */ notes?: number; answers?: { q: string; a: string }[]; hush?: number; answer?:string; person: Person; role: GroupRole; badge?: string; state: MemberRow['state']; at: number; until?: number }
export interface EventView { /** Aceita respostas de quem não tem conta. */ open?: boolean; /** Quantas pessoas responderam sem conta que vão. */ outsiders?: number; minimum?:number; access?:string; rain?:string; guest?:boolean; /** Quantas pessoas levo. */ n?: number; /** Quantas cada pessoa pode levar. */ plus: number; solo?:boolean; ride?:string; id: string; name: string; about: string; at: number; until?: number; place: string; url?: string; host: Person; group?: { id: string; name: string }; going: number; maybe: number; mine: RsvpRow['state'] | 'nada'; friends: Person[]; tone: number; cancelled: boolean; canEdit: boolean; audience: EventRow['audience']; was?: number; plan?: EventStep[]; cover?: string; /** Guardei para depois. */ saved: boolean; co: Person[]; /** Quantas pessoas já chegaram, e se eu sou uma delas. */ here: number; mineHere: boolean;
  /** Quando deixa de contar como próximo. */ end: number; waiting: number; /** Lugar na lista de espera. */ queue?: number; /** A data mudou e ainda não disse se vou à mesma. */ confirm?: boolean; /** Quantas pessoas ainda não confirmaram a data nova. */ unsure?: number; /** O feriado que calha nesse dia. */ holiday?: string; seats?: number; free?: number; every?: Every; days?: { id: string; at: number; n: number; mine: boolean; best: boolean; who: Person[] }[];
}
export interface Room { /** Quem bateu à porta sem ter conta. Só para quem a pode abrir. */ knocking?: { id: string; name: string }[]; /** Recebe quem não tem conta. */ open?: boolean; /** A ligação para quem não tem conta. Só a vê quem a abriu. */ door?: string; id: string; kind: RoomKind; title: string; host: Person; video: boolean; at: number; ended: boolean; members: { person: Person; role: RoomMemberRow['role']; peer: string; /** Entrou sem conta. */ guest?: true; /** Partilha o ecrã nesta imagem. */ share?: string; mic: boolean; cam: boolean; hand: boolean; /** Lugar na fila de quem pediu a palavra. */ turn?: number }[]; watching: number; hearts: number; slow?: number; hush?: string[]; co?: string[]; /** Posso tratar dos comentários e de quem fala. */ lead?: boolean; mine?: RoomMemberRow['role']; lines: { id: string; who: Person; text: string; at: number; ask?: boolean; done?: boolean }[]; pin?: { id: string; who: Person; text: string }; locked?: boolean; chat?: string; group?: string; /** Está a ser gravada. */ taping?: boolean; record?: MediaUse; link?: string; watch?: { post: Post | null; playing: boolean; /** Segundos no momento em que esta vista saiu. */ pos: number; by: Person; at: number; next: Post[] } }
export interface Notice { id: string; kind: NoticeKind; who: Person[]; more: number; at: number; read: boolean; href: string; text?: string; name?: string; /** Ainda espera uma resposta minha. */ open?: boolean; /** Como reagiu quem reagiu por último. */ face?: Reaction; /** A fotografia da publicação de que se fala. */ pic?: string }
export interface Page<T> { items: T[]; next?: string }

export type Topic = 'me' | 'posts' | 'people' | 'chats' | 'notices' | 'groups' | 'albums' | 'reels' | 'events' | 'rooms' | 'mod' | 'search';
export type Live =
  | { t: 'mudou'; topics: Topic[]; id?: string }
  | { t: 'novo'; post: string; who: Face } | { t: 'escreve'; chat: string; who: string } | { t: 'mensagem'; chat: string; from: string; text: string; name: string; face: Face; quiet: boolean }
  | { t: 'aviso'; notice: string; who: string; what: string; name?: string; href: string; /** A cara de quem foi, quando foi alguém. */ face?: Face } | { t: 'toca'; room: string } | { t: 'parou'; room: string } | { t: 'sinal'; room: string; from: string; to: string; data: unknown }
  | { t: 'sala'; room: string; line?: { name: string; text: string }; heart?: number; emoji?: { who: string; e: string }; /** Um som que alguém tocou para todos. */ sound?: { who: string; s: string } } | { t: 'saiu' };
